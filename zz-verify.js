const { chromium } = require('playwright');
const http=require('http'), fs=require('fs'), path=require('path');
const ROOT='/home/davidk/Documents/CODE/GITHUB/PennyQuest';
const OUT='/tmp/claude-1000/-home-davidk-Documents-CODE-GITHUB-PennyQuest/2a16d320-350f-42e3-94f0-c8ef7a6ebc2d/scratchpad';
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf','.json':'application/json','.mp3':'audio/mpeg','.webmanifest':'application/manifest+json','.gif':'image/gif','.jpg':'image/jpeg'};
const server=http.createServer((q,r)=>{const rel=decodeURIComponent(q.url.split('?')[0]);const p=path.join(ROOT,rel==='/'?'index.html':rel);
 fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);r.end('nf');}else{r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});r.end(d);}});});
(async()=>{
  await new Promise(r=>server.listen(8207,r));
  const b=await chromium.launch();
  const pg=await b.newPage({viewport:{width:1000,height:760}});
  const errs=[]; pg.on('pageerror',e=>errs.push(e.message));
  // menuWantsTileBg = Math.random() >= 0.2 -> pin low to force the rain.
  await pg.addInitScript(()=>{ Math.random=()=>0.05; });
  await pg.goto('http://localhost:8207/index.html',{waitUntil:'networkidle'});
  await pg.waitForTimeout(2800);

  const drops = await pg.evaluate(()=>document.querySelectorAll('.penny-rain-coin').length);
  console.log('drops:', drops);
  const rm = await pg.evaluate(()=>{
    document.body.classList.add('reduce-motion');
    const c=document.querySelector('.penny-rain-coin');
    const cs=getComputedStyle(c); const frame=parseFloat(cs.width);
    const [bw]=cs.backgroundSize.split(' ').map(parseFloat);
    const i=parseInt(cs.getPropertyValue('--spr-i'),10);
    const ok=Math.abs(bw-frame*55)/(frame*55)<0.005;
    document.body.classList.remove('reduce-motion');
    return {anim:cs.animationName, geometryOk:ok, i};
  });
  console.log('reduce-motion:', JSON.stringify(rm));

  // Verify geometry for every drop: size must be 55 frames wide, and the
  // offset must be exactly -index * frame. Any mismatch = broken sprite.
  const geo = await pg.evaluate(()=>{
    const bad=[]; const seen={};
    document.querySelectorAll('.penny-rain-coin').forEach((c,n)=>{
      const cs=getComputedStyle(c);
      const frame=parseFloat(cs.width);
      const [bw]=cs.backgroundSize.split(' ').map(parseFloat);
      const px=parseFloat(cs.backgroundPosition.split(' ')[0]);
      const i=parseInt(cs.getPropertyValue('--spr-i'),10);
      seen[i]=(seen[i]||0)+1;
      const expW=frame*55, expX=-i*frame;
      // Compare as ratios, not absolute px: getComputedStyle rounds width to
      // 2dp, so expW built from that rounded frame drifts ~0.1% on big drops.
      const wErr=Math.abs(bw-expW)/expW, xErr=i===0?Math.abs(px):Math.abs(px-expX)/Math.abs(expX||1);
      if(wErr>0.005 || xErr>0.005)
        bad.push({n,i,frame:+frame.toFixed(2),bw:+bw.toFixed(2),expW:+expW.toFixed(2),px:+px.toFixed(2),expX:+expX.toFixed(2),wErr:+(wErr*100).toFixed(3),xErr:+(xErr*100).toFixed(3)});
    });
    let worstW=0, worstX=0;
    document.querySelectorAll('.penny-rain-coin').forEach((c)=>{
      const cs=getComputedStyle(c); const frame=parseFloat(cs.width);
      const [bw]=cs.backgroundSize.split(' ').map(parseFloat);
      const px=parseFloat(cs.backgroundPosition.split(' ')[0]);
      const i=parseInt(cs.getPropertyValue('--spr-i'),10);
      worstW=Math.max(worstW, Math.abs(bw-frame*55)/(frame*55));
      if(i>0) worstX=Math.max(worstX, Math.abs(px-(-i*frame))/(i*frame));
    });
    return {bad, seen, worstW:+(worstW*100).toFixed(3), worstX:+(worstX*100).toFixed(3)};
  });
  console.log('frame indices used:', JSON.stringify(geo.seen));
  console.log('geometry mismatches:', geo.bad.length, geo.bad.length?JSON.stringify(geo.bad.slice(0,2)):'');
  console.log('worst error: width', geo.worstW+'%', ' offset', geo.worstX+'%');

  // Sample real pixels from a drop to prove a penny is actually painted.
  await pg.evaluate(()=>{
    const s=document.querySelector('.main-menu'); if(s) s.classList.remove('main-menu-tiled');
    const c=document.querySelector('.main-menu-card'); if(c) c.style.visibility='hidden';
    document.body.style.background='#000';
    const bd=document.querySelector('.table-backdrop'); if(bd) bd.style.display='none';
    document.querySelectorAll('.scanlines,.vignette').forEach(n=>n.style.display='none');
    const r=document.querySelector('.penny-rain'); r.style.opacity='1';
    document.querySelectorAll('.penny-rain-coin').forEach((c,i)=>{
      c.style.animationPlayState='paused';
      c.style.animationDelay=`-${(1.5+(i%9)*0.45).toFixed(2)}s`;
    });
  });
  await pg.waitForTimeout(400);
  // Crop to where the drops actually are instead of assuming a band.
  const box = await pg.evaluate(()=>{
    const r=[...document.querySelectorAll('.penny-rain-coin')].map(c=>c.getBoundingClientRect())
      .filter(b=>b.top>-40 && b.top<innerHeight);
    if(!r.length) return null;
    const top=Math.max(0,Math.min(...r.map(b=>b.top))-10);
    const bot=Math.min(innerHeight,Math.max(...r.map(b=>b.bottom))+10);
    return {count:r.length, y:Math.round(top), h:Math.round(bot-top)};
  });
  console.log('drop band:', JSON.stringify(box));
  if(box) await pg.screenshot({path:OUT+'/verify-band.png', clip:{x:0,y:box.y,width:1000,height:Math.min(box.h,700)}});

  // Blow up two drops (a copper and a red) to pixel level on a flat ground.
  await pg.evaluate(()=>{
    const all=[...document.querySelectorAll('.penny-rain-coin')];
    const copper=all.find(c=>getComputedStyle(c).getPropertyValue('--spr-i').trim()==='11');
    const red=all.find(c=>getComputedStyle(c).getPropertyValue('--spr-i').trim()==='12');
    const stage=document.createElement('div');
    stage.id='zz-stage';
    stage.style.cssText='position:fixed;left:0;top:0;width:420px;height:220px;background:#111;z-index:99999;display:flex;gap:40px;align-items:center;justify-content:center';
    [copper,red].forEach(src=>{
      const c=src.cloneNode(true);
      c.style.cssText='position:static;animation:none;filter:none;width:160px;height:160px;image-rendering:pixelated';
      // Re-apply the same formula at the blown-up size.
      const i=getComputedStyle(src).getPropertyValue('--spr-i').trim();
      c.style.setProperty('--spr-i', i);
      c.style.backgroundSize=(160*55)+'px 160px';
      c.style.backgroundPosition=(-i*160)+'px 0';
      stage.appendChild(c);
    });
    document.body.appendChild(stage);
  });
  await pg.waitForTimeout(300);
  await pg.screenshot({path:OUT+'/verify-zoom.png', clip:{x:0,y:0,width:420,height:220}});

  // Isolate ONE drop, blow it up, and compare against the atlas frame directly.
  const cmp = await pg.evaluate(async ()=>{
    const img=new Image(); img.src='/assets/images/ui-icons.png';
    await img.decode();
    const cut=(idx)=>{const cv=document.createElement('canvas');cv.width=16;cv.height=16;
      const x=cv.getContext('2d');x.imageSmoothingEnabled=false;
      x.drawImage(img, idx*16,0,16,16, 0,0,16,16);
      return x.getImageData(0,0,16,16).data;};
    const nonEmpty=(d)=>{let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>16)n++;return n;};
    const p=cut(11), r=cut(12);
    return {pennyPixels:nonEmpty(p), redPixels:nonEmpty(r),
            pennyMid:[p[(8*16+8)*4],p[(8*16+8)*4+1],p[(8*16+8)*4+2]],
            redMid:[r[(8*16+8)*4],r[(8*16+8)*4+1],r[(8*16+8)*4+2]]};
  });
  console.log('atlas frame 11 (penny): opaque px =', cmp.pennyPixels, 'centre rgb =', cmp.pennyMid.join(','));
  console.log('atlas frame 12 (redpenny2): opaque px =', cmp.redPixels, 'centre rgb =', cmp.redMid.join(','));
  console.log('errors:', errs.length?errs.slice(0,3).join(' | '):'none');
  await b.close(); server.close();
})();
