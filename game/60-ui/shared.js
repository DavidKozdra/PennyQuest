// Small presentation helpers shared by every screen: accessibility settings,
// motion effects, safe HTML rendering, number formatting, and pointer tilt.
const scene = document.getElementById("scene");
function shake() {
  if (G.settings.reduceFlash) return;
  scene.classList.remove("shake");
  void scene.offsetWidth;
  scene.classList.add("shake");
}
function flash() {
  if (G.settings.reduceFlash) return;
  document.body.classList.remove("flash");
  void document.body.offsetWidth;
  document.body.classList.add("flash");
  setTimeout(() => document.body.classList.remove("flash"), 200);
}
function applySettings() {
  if (!LOCALES[G.settings.language]) G.settings.language = "en";
  document.body.classList.toggle("reduce-motion", !!G.settings.reduceMotion);
  document.body.classList.toggle("high-contrast", !!G.settings.highContrast);
  document.body.classList.toggle("large-text", !!G.settings.largeText);
  // Most interface type is intentionally specified in rem for consistent
  // pixel-art sizing, so changing body's inherited font-size has no effect.
  // Fold the accessibility boost into the root rem scale instead. Keep the
  // saved UI-scale value untouched so its slider still reports user intent.
  const uiScale = Math.max(1, Math.min(2.5, Number(G.settings.uiScale) || 1.5));
  const textScale = G.settings.largeText ? 1.15 : 1;
  const accessibleScale = uiScale * textScale;
  document.documentElement.style.setProperty(
    "--ui-scale",
    String(accessibleScale),
  );
  document.documentElement.style.setProperty("--text-scale", String(textScale));
  document.documentElement.lang = G.settings.language;
  document.body.dataset.filter = G.settings.visualFilter || "film";
  // A toggled reduce-motion needs to swap the menu's animated GIF backdrop
  // immediately if it's the currently visible screen — renderMenuBackground()
  // is a no-op when the menu screen hasn't been created yet.
  renderMenuBackground();
}

const FINE_POINTER = matchMedia("(pointer:fine)").matches;
function attachTilt(card, maxY = 22, maxX = 18) {
  if (!FINE_POINTER) return;
  card.addEventListener("mousemove", (e) => {
    const r = card.getBoundingClientRect();
    const pxr = (e.clientX - r.left) / r.width,
      pyr = (e.clientY - r.top) / r.height;
    card.style.setProperty("--mx", `${pxr * 100}%`);
    card.style.setProperty("--my", `${pyr * 100}%`);
    card.style.setProperty("--ry", `${(pxr - 0.5) * maxY}deg`);
    card.style.setProperty("--rx", `${-(pyr - 0.5) * maxX}deg`);
  });
  card.addEventListener("mouseleave", () => {
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
  });
}

// Toasts default to textContent so arbitrary strings can never inject markup.
// Pass { html: true } to embed an icon() sprite; interpolate any dynamic value
// through escapeHtml() when you do.
function toast(msg, opts) {
  const box = document.getElementById("toasts");
  const el = document.createElement("div");
  const extraClass =
    opts && typeof opts.className === "string" ? opts.className.trim() : "";
  el.className = `toast${extraClass ? ` ${extraClass}` : ""}`;
  if (opts && opts.html) el.innerHTML = msg;
  else el.textContent = msg;
  box.appendChild(el);
  const requestedDuration = Number(opts && opts.duration);
  const duration =
    Number.isFinite(requestedDuration) && requestedDuration > 0
      ? requestedDuration
      : 2600;
  setTimeout(() => el.remove(), duration);
}

const fmt$ = (cents) => {
  const value = Number(cents);
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe < 0 ? "-" : ""}$${(Math.abs(safe) / 100).toFixed(2)}`;
};
function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
}
