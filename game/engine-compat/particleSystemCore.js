// Renderer-agnostic particle simulation for the browser effects adapter.
// Rendering stays outside this module so deterministic updates remain testable.
(function initParticleSystemCoreLib(root, factory) {
  const api = factory();

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(
  typeof globalThis !== "undefined" ? globalThis : this,
  function createParticleSystemCoreApi() {
    class Particle {
      constructor() {
        this.alive = false;
        this.x = 0;
        this.y = 0;
        this.vx = 0;
        this.vy = 0;
        this.life = 0;
        this.maxLife = 0;
        this.size = 4;
        this.color = "#fff";
        this.alpha = 1;
        this.frame = null;
        this.screen = false;
        this.drag = 0.98;
        this.gravity = 0;
        this.tag = null;
        this._pi = -1; // slot in the particle pool
        this._ai = -1; // slot in the dense active-index list
      }
    }

    class ParticleSystemCore {
      constructor(options) {
        const opts = options || {};
        this.poolSize = Math.max(1, Number(opts.poolSize) || 2048);
        this.maxPoolSize = Math.max(
          this.poolSize,
          Number(opts.maxPoolSize) || 16384,
        );
        this.random =
          typeof opts.random === "function" ? opts.random : Math.random;
        this.particles = new Array(this.poolSize);
        for (let i = 0; i < this.poolSize; i++) {
          this.particles[i] = new Particle();
          this.particles[i]._pi = i;
        }
        // Free list for O(1) allocation without overwriting alive particles
        this._freeList = [];
        for (let i = this.poolSize - 1; i >= 0; i--) this._freeList.push(i);
        // Dense list of live particle indices. update()/draw iterate this, not the
        // whole pool, so cost scales with live particles rather than pool size.
        // Each particle stores its slot in _active via `_ai` for O(1) swap-removal.
        this._active = [];
        this._activeCount = 0;
        // Burst config reuse buffer to avoid Object.assign allocations
        this._burstCfg = {};
      }

      // Returns the pool index of a fresh slot, already registered as live.
      _alloc() {
        let idx;
        if (this._freeList.length > 0) {
          idx = this._freeList.pop();
        } else if (this.poolSize < this.maxPoolSize) {
          // Pool exhausted: grow if under max
          const growBy = Math.min(
            this.poolSize,
            this.maxPoolSize - this.poolSize,
          );
          const oldSize = this.poolSize;
          this.poolSize += growBy;
          for (let i = oldSize; i < this.poolSize; i++) {
            this.particles[i] = new Particle();
            this.particles[i]._pi = i;
            if (i > oldSize) this._freeList.push(i);
          }
          idx = oldSize;
        } else if (this._active.length > 0) {
          // Hard cap reached: recycle the oldest live particle in place.
          idx = this._active[0];
          this._retire(0);
        } else {
          idx = 0;
        }
        const slot = this._active.length;
        this._active.push(idx);
        this.particles[idx]._ai = slot;
        return idx;
      }

      // Swap-remove the live particle at _active[slot], marking it dead.
      _retire(slot) {
        const idx = this._active[slot];
        const p = this.particles[idx];
        p.alive = false;
        const last = this._active.length - 1;
        if (slot !== last) {
          const moved = this._active[last];
          this._active[slot] = moved;
          this.particles[moved]._ai = slot;
        }
        this._active.pop();
        this._activeCount = this._active.length;
        this._freeList.push(idx);
      }

      spawn(x, y, opts) {
        const cfg = opts || {};
        const p = this.particles[this._alloc()];
        p.alive = true;
        this._activeCount = this._active.length;
        p.x = x;
        p.y = y;
        p.vx =
          cfg.vx != null ? cfg.vx : (this.random() - 0.5) * (cfg.spreadX || 60);
        p.vy =
          cfg.vy != null ? cfg.vy : (this.random() - 0.5) * (cfg.spreadY || 60);
        p.maxLife = cfg.life || 300 + this.random() * 400;
        p.life = p.maxLife;
        p.size = cfg.size || 2 + this.random() * 6;
        p.color = cfg.color || "#fff";
        p.alpha = 1;
        p.frame = cfg.frame || null;
        p.screen = !!cfg.screen;
        p.drag = cfg.drag || 0.98;
        p.gravity = cfg.gravity || 0;
        p.tag = cfg.tag || null;
        return p;
      }

      spawnBurst(x, y, opts) {
        const cfg = opts || {};
        const count = cfg.count || 24;
        const bc = this._burstCfg;
        // Copy config once, reuse for all particles in burst
        for (const k in cfg) bc[k] = cfg[k];
        for (let i = 0; i < count; i++) {
          const angle = this.random() * Math.PI * 2;
          const speed = (cfg.speed || 80) * (0.3 + this.random());
          bc.vx = Math.cos(angle) * speed;
          bc.vy = Math.sin(angle) * speed;
          this.spawn(x, y, bc);
        }
        // Clean reuse buffer
        for (const k in bc) delete bc[k];
      }

      update(dtMs) {
        const dt = Number(dtMs) || 0;
        const dtSec = dt * 0.001;
        // Iterate the dense active list. Walk backwards so swap-removal of a dead
        // particle never skips the entry swapped into its place.
        const active = this._active;
        for (let s = active.length - 1; s >= 0; s--) {
          const p = this.particles[active[s]];
          p.life -= dt;
          if (p.life <= 0) {
            this._retire(s);
            continue;
          }
          p.vx *= p.drag;
          p.vy *= p.drag;
          p.vy += p.gravity * dtSec;
          p.x += p.vx * dtSec;
          p.y += p.vy * dtSec;
          p.alpha = p.life / p.maxLife;
        }
        this._activeCount = active.length;
      }

      // Allocation-free iteration for the render loop. Preferred over
      // activeParticles() in per-frame code — it allocates nothing.
      forEachActive(cb) {
        const active = this._active;
        for (let s = 0; s < active.length; s++) cb(this.particles[active[s]]);
      }

      activeParticles() {
        const active = this._active;
        const result = new Array(active.length);
        for (let s = 0; s < active.length; s++)
          result[s] = this.particles[active[s]];
        return result;
      }

      activeCount() {
        return this._activeCount;
      }

      clear() {
        const active = this._active;
        for (let s = 0; s < active.length; s++)
          this.particles[active[s]].alive = false;
        active.length = 0;
        this._freeList.length = 0;
        for (let i = this.poolSize - 1; i >= 0; i--) this._freeList.push(i);
        this._activeCount = 0;
      }
    }

    return {
      Particle: Particle,
      ParticleSystemCore: ParticleSystemCore,
    };
  },
);
