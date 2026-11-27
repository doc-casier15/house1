/* ============================================================
   DREAM HOUSE — single-file 3D architectural walkthrough
   ============================================================ */
'use strict';
if(typeof THREE === 'undefined'){ try{ document.getElementById('lstat').textContent = 'Could not load the 3D engine — check your internet connection and reload.'; }catch(e){} throw new Error('THREE not loaded'); }
const $ = id => document.getElementById(id);
const T = THREE;
// surface any runtime error in the loading screen instead of hanging silently
window.addEventListener('error', function(ev){
  try{ const e=$('lstat'); if(e && e.textContent!=='Ready'){ const L=$('loader'); if(L) L.classList.remove('done'); e.textContent='Error: ' + ((ev && ev.message) ? ev.message : 'unexpected error') + ' — please tell the developer.'; } }catch(_){}
});
const S = 0.01;                       // 1 plan unit = 1 cm
const X = v => (v - 999.5) * S;       // plan-x  -> world X
const Z = v => (v - 707) * S;         // plan-y  -> world Z
const clamp = (v,a,b) => v<a?a:v>b?b:v;
const rnd = (a,b) => a + Math.random()*(b-a);

const LSTAT = m => { const e=$('lstat'); if(e) e.textContent = m; };
const LP = p => { const b=$('lbar').firstElementChild; if(b) b.style.width = Math.round(p*100)+'%'; };

//==============================================================
// RENDERER / SCENE / CAMERA
//==============================================================
LSTAT('Creating renderer…'); LP(.1);
const renderer = new T.WebGLRenderer({antialias:true, powerPreference:'high-performance', stencil:false});
renderer.setPixelRatio(Math.min(devicePixelRatio||1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
if('outputEncoding' in renderer) renderer.outputEncoding = T.sRGBEncoding;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
document.body.prepend(renderer.domElement);

const scene = new T.Scene();
const cam = new T.PerspectiveCamera(45, 1, 0.05, 400);
cam.rotation.order = 'YXZ';
renderer.setSize(innerWidth, innerHeight);
cam.aspect = innerWidth/innerHeight; cam.updateProjectionMatrix();

const onGL = renderer.capabilities && renderer.capabilities.isWebGL2;
const maxAniso = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;

//==============================================================
// PROCEDURAL PBR TEXTURES  (canvas -> CanvasTexture)
//==============================================================
LSTAT('Generating materials…'); LP(.18);
function cv(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return [c, c.getContext('2d')]; }
function tex(canvas, rx, ry, srgb){
  const t = new T.CanvasTexture(canvas);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(rx||1, ry||1);
  t.anisotropy = maxAniso;
  if(srgb && 'encoding' in t) t.encoding = T.sRGBEncoding;
  return t;
}
function noise(ctx,w,h,amt,alpha){
  const img = ctx.getImageData(0,0,w,h), d = img.data;
  for(let i=0;i<d.length;i+=4){ const n=(Math.random()-.5)*amt*255; d[i]+=n; d[i+1]+=n; d[i+2]+=n; if(alpha!=null) d[i+3]=alpha; }
  ctx.putImageData(img,0,0);
}
const TEX = {};
// grass
(function(){ const [c,x]=cv(256,256); x.fillStyle='#5c8f3f'; x.fillRect(0,0,256,256);
  for(let i=0;i<2400;i++){ const g=['#4f7f34','#6ba047','#78ad4f','#456d2c','#86b95c'][i%5]; x.strokeStyle=g; x.lineWidth=1; const px=Math.random()*256, py=Math.random()*256; x.beginPath(); x.moveTo(px,py); x.lineTo(px+rnd(-2,2),py-rnd(3,7)); x.stroke(); }
  TEX.grass = c; })();
// paving / concrete
(function(){ const [c,x]=cv(256,256); x.fillStyle='#cfcabd'; x.fillRect(0,0,256,256);
  for(let i=0;i<1400;i++){ x.fillStyle=`rgba(${rnd(120,180)|0},${rnd(118,175)|0},${rnd(110,165)|0},.5)`; x.fillRect(Math.random()*256,Math.random()*256,rnd(1,4),rnd(1,4)); }
  x.strokeStyle='rgba(90,88,80,.35)'; x.lineWidth=2; for(let i=0;i<=256;i+=64){ x.beginPath(); x.moveTo(i,0); x.lineTo(i,256); x.stroke(); x.beginPath(); x.moveTo(0,i); x.lineTo(256,i); x.stroke(); }
  TEX.paving = c; })();
// plaster / wall
(function(){ const [c,x]=cv(256,256); x.fillStyle='#f2ece0'; x.fillRect(0,0,256,256);
  for(let i=0;i<500;i++){ x.fillStyle=`rgba(${rnd(200,240)|0},${rnd(196,232)|0},${rnd(184,220)|0},.35)`; x.beginPath(); x.arc(Math.random()*256,Math.random()*256,rnd(4,16),0,6.283); x.fill(); }
  noise(x,256,256,.05); TEX.plaster = c; })();
// wood (floor)
(function(){ const [c,x]=cv(256,256); x.fillStyle='#9a6b3f'; x.fillRect(0,0,256,256);
  for(let p=0;p<8;p++){ const y=p*32; x.fillStyle=['#a4744a','#8f6039','#9d6e44','#835734'][p%4]; x.fillRect(0,y,256,31);
    for(let i=0;i<60;i++){ x.strokeStyle=`rgba(${rnd(60,120)|0},${rnd(40,80)|0},${rnd(20,50)|0},.35)`; x.lineWidth=.8; x.beginPath(); const yy=y+rnd(2,30); x.moveTo(0,yy); x.bezierCurveTo(80,yy+rnd(-2,2),170,yy+rnd(-2,2),256,yy+rnd(-1,1)); x.stroke(); }
    x.strokeStyle='rgba(50,30,15,.45)'; x.lineWidth=1.5; x.beginPath(); x.moveTo(0,y+31); x.lineTo(256,y+31); x.stroke(); }
  TEX.wood = c; })();
// dark wood (furniture)
(function(){ const [c,x]=cv(128,128); x.fillStyle='#6b4426'; x.fillRect(0,0,128,128);
  for(let i=0;i<120;i++){ x.strokeStyle=`rgba(${rnd(30,70)|0},${rnd(18,45)|0},${rnd(8,25)|0},.4)`; x.lineWidth=1; x.beginPath(); const yy=Math.random()*128; x.moveTo(0,yy); x.bezierCurveTo(40,yy+rnd(-3,3),90,yy+rnd(-3,3),128,yy); x.stroke(); }
  TEX.wood2 = c; })();
// marble / tile (light)
(function(){ const [c,x]=cv(256,256); x.fillStyle='#eef1f2'; x.fillRect(0,0,256,256);
  for(let i=0;i<26;i++){ x.strokeStyle=`rgba(${rnd(150,200)|0},${rnd(160,205)|0},${rnd(170,215)|0},.55)`; x.lineWidth=rnd(.6,2.4); x.beginPath(); let px=Math.random()*256, py=Math.random()*256; x.moveTo(px,py); for(let k=0;k<4;k++){ px+=rnd(-70,70); py+=rnd(-70,70); x.lineTo(px,py);} x.stroke(); }
  x.strokeStyle='rgba(180,186,190,.7)'; x.lineWidth=2; x.strokeRect(2,2,252,252); TEX.marble = c; })();
// floor tile (square grid)
function tileTex(base, line, n){ const [c,x]=cv(256,256); x.fillStyle=base; x.fillRect(0,0,256,256); const s=256/n; x.strokeStyle=line; x.lineWidth=2;
  for(let i=0;i<=n;i++){ x.beginPath(); x.moveTo(i*s,0); x.lineTo(i*s,256); x.stroke(); x.beginPath(); x.moveTo(0,i*s); x.lineTo(256,i*s); x.stroke(); }
  noise(x,256,256,.04); return c; }
TEX.tileLight = tileTex('#eef0f1','rgba(170,178,184,.75)',4);
TEX.tileWarm  = tileTex('#e7ded0','rgba(170,160,142,.75)',4);
TEX.tileGrey  = tileTex('#b9bec2','rgba(140,146,152,.8)',4);
TEX.deck      = tileTex('#b7936a','rgba(120,95,65,.6)',10);
// roof tile
(function(){ const [c,x]=cv(128,128); x.fillStyle='#a95c46'; x.fillRect(0,0,128,128);
  for(let r=0;r<8;r++){ const y=r*16; for(let i=0;i<8;i++){ const px=i*16+((r%2)*8); x.fillStyle=['#b0604a','#a3543f','#bb6a52','#9c4e3a'][(r+i)%4]; x.beginPath(); x.moveTo(px,y+15); x.lineTo(px+8,y+1); x.lineTo(px+16,y+15); x.closePath(); x.fill(); } }
  x.strokeStyle='rgba(60,30,20,.4)'; for(let r=0;r<8;r++){ x.beginPath(); x.moveTo(0,r*16); x.lineTo(128,r*16); x.stroke(); } TEX.roof = c; })();
// fabric (bed / sofa)
function fabricTex(base, dark){ const [c,x]=cv(128,128); x.fillStyle=base; x.fillRect(0,0,128,128);
  for(let i=0;i<3000;i++){ x.fillStyle=Math.random()<.5?dark:base; x.fillRect(Math.random()*128,Math.random()*128,1,1); } return c; }
TEX.fabricCream = fabricTex('#e9e3d6','rgba(190,182,166,.5)');
TEX.fabricBlue  = fabricTex('#7d94ad','rgba(70,88,110,.5)');
TEX.fabricSand  = fabricTex('#cdbca4','rgba(150,132,108,.5)');
// hedge / foliage
(function(){ const [c,x]=cv(128,128); x.fillStyle='#2f6b33'; x.fillRect(0,0,128,128);
  for(let i=0;i<2500;i++){ x.fillStyle=['#357a38','#2a5f2d','#43904a','#1f4a22'][i%4]; x.beginPath(); x.arc(Math.random()*128,Math.random()*128,rnd(1,3.4),0,6.283); x.fill(); } TEX.hedge = c; })();
// water normal-ish ripple (used as roughness/bump via color)
(function(){ const [c,x]=cv(256,256); x.fillStyle='#2a9fd4'; x.fillRect(0,0,256,256);
  for(let i=0;i<400;i++){ x.strokeStyle=`rgba(255,255,255,${rnd(.04,.14)})`; x.lineWidth=rnd(1,3); x.beginPath(); const yy=Math.random()*256; x.moveTo(0,yy); x.bezierCurveTo(60,yy+rnd(-8,8),180,yy+rnd(-8,8),256,yy+rnd(-4,4)); x.stroke(); }
  TEX.water = c; })();
// bark
(function(){ const [c,x]=cv(64,128); x.fillStyle='#6b4a2f'; x.fillRect(0,0,64,128);
  for(let i=0;i<200;i++){ x.strokeStyle=`rgba(${rnd(40,90)|0},${rnd(28,60)|0},${rnd(14,36)|0},.6)`; x.lineWidth=rnd(1,3); const px=Math.random()*64; x.beginPath(); x.moveTo(px,0); x.lineTo(px+rnd(-4,4),128); x.stroke(); } TEX.bark = c; })();
// brick
(function(){ const [c,x]=cv(128,128); x.fillStyle='#8d6a55'; x.fillRect(0,0,128,128);
  for(let r=0;r<8;r++){ const y=r*16; for(let i=0;i<4;i++){ const px=i*32+((r%2)*16); x.fillStyle=['#a07a63','#8a6550','#966f59','#7d5a45'][(r+i)%4]; x.fillRect(px+2,y+2,28,12); } } TEX.brick = c; })();

function matTex(canvas, rx, ry, opts){
  const m = new T.MeshStandardMaterial(Object.assign({map: tex(canvas, rx||1, ry||1, true)}, opts||{}));
  return m;
}

//==============================================================
// ENVIRONMENT (sky gradient + PBR reflection map)
//==============================================================
const TMT = (renderer.capabilities.isWebGL2)?T : T;
const pmrem = new T.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();
function skyCanvas(c0, c1, sunHex, sunPos){
  const [c,x] = cv(1024,512);
  const g = x.createLinearGradient(0,0,0,512);
  g.addColorStop(0,c0); g.addColorStop(.5,c1); g.addColorStop(1,c1);
  x.fillStyle=g; x.fillRect(0,0,1024,512);
  // sun/glow disc
  if(sunHex!=null){
    const sx = (sunPos? sunPos[0]:.5)*1024, sy = (sunPos? sunPos[1]:.35)*512;
    const rg = x.createRadialGradient(sx,sy,0,sx,sy,260);
    rg.addColorStop(0,'rgba(255,252,238,.95)'); rg.addColorStop(.25,'rgba(255,236,190,.5)'); rg.addColorStop(1,'rgba(255,236,190,0)');
    x.fillStyle=rg; x.fillRect(0,0,1024,512);
  }
  return c;
}
function buildEnv(skyCanvasColor){
  const eq = new T.CanvasTexture(skyCanvasColor);
  eq.mapping = T.EquirectangularReflectionMapping;
  if('encoding' in eq) eq.encoding = T.sRGBEncoding;
  const rt = pmrem.fromEquirectangular(eq);
  eq.dispose();
  return rt.texture;
}

//==============================================================
// LIGHTS
//==============================================================
const hemi = new T.HemisphereLight(0xdfeaf5, 0x50503f, 0.55); scene.add(hemi);
const amb  = new T.AmbientLight(0xffffff, 0.16); scene.add(amb);
const sun  = new T.DirectionalLight(0xfff2dd, 2.1); sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.near = 1; sun.shadow.camera.far = 90;
sun.shadow.camera.left = -13; sun.shadow.camera.right = 13; sun.shadow.camera.top = 13; sun.shadow.camera.bottom = -13;
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
scene.add(sun); scene.add(sun.target);
const SC = sun.shadow.camera;

//==============================================================
// GEOMETRY HELPERS  (all coordinates are in original plan units, 1u = 1cm)
//==============================================================
const walls = [];          // [x1,y1,x2,y2] collision footprints (plan units)
const wallMeshes = [];     // paintable wall meshes
const labels = [];         // floating room label sprites
const animated = [];       // per-frame updaters
const roof = new T.Group(); roof.visible = true; scene.add(roof);
scene.add(roof);

const _mcache = new Map();
function sig(o){ if(!o) return ''; return Object.keys(o).sort().map(k=>{
  const v=o[k]; let s;
  if(v && v.isTexture) s='t#'+v.uuid; else if(v && v.isColor) s='c'+v.getHexString(); else s=String(v);
  return k+':'+s; }).join(','); }
function M(color, o){
  const key = color + '|' + sig(o);
  let m = _mcache.get(key);
  if(!m){
    const c = new T.Color(color);
    if(c.convertSRGBToLinear) c.convertSRGBToLinear();   // authored in sRGB, render linear
    const opt = Object.assign({roughness:0.82, metalness:0.0, envMapIntensity:0.9}, o||{});
    if(opt.emissive != null && typeof opt.emissive === 'number'){
      const e = new T.Color(opt.emissive); if(e.convertSRGBToLinear) e.convertSRGBToLinear(); opt.emissive = e;
    }
    m = new T.MeshStandardMaterial(Object.assign({color:c}, opt));
    _mcache.set(key, m);
  }
  return m;
}
// local-space box helper for grouped furniture (sizes/positions in METRES, local to group)
function LB(g, w, h, d, c, px, py, pz, o){
  const m = new T.Mesh(new T.BoxGeometry(w,h,d), (c&&c.isMaterial)?c:M(c,o));
  m.position.set(px||0, py||0, pz||0); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
function B(x1,y1,x2,y2,h,c,y0,o,g){
  y0 = y0||0; g = g||scene;
  const geo = new T.BoxGeometry(Math.abs(x2-x1)*S, h, Math.abs(y2-y1)*S);
  const mesh = new T.Mesh(geo, (c && c.isMaterial) ? c : M(c, o));
  mesh.position.set(X((x1+x2)/2), y0 + h/2, Z((y1+y2)/2));
  mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh;
}
function W(x1,y1,x2,y2,h,c,g){
  h = (h==null)?1.2:h; c = (c==null)?0xf2ece0:c; g = g||scene;
  const t = 8;
  if(h >= 0.6) walls.push(x1===x2 ? [x1-t,y1,x1+t,y2] : [x1,y1-t,x2,y1+t]);   // only tall walls block the walker (fences/railings stay walkable)
  const mesh = (x1===x2) ? B(x1-t,y1,x1+t,y2,h,c,0,null,g) : B(x1,y1-t,x2,y1+t,h,c,0,null,g);
  if(h >= 1) wallMeshes.push(mesh);
  return mesh;
}
function Wg(x1,y1,x2,y2,gaps,h,c){
  gaps = gaps||[]; h = (h==null)?1.2:h; c = (c==null)?0xf2ece0:c;
  const hz = (y1===y2), a = hz?x1:y1, b = hz?x2:y2; let p = a;
  [...gaps,[b,b]].forEach(([s,e])=>{ if(s>p){ hz?W(p,y1,s,y2,h,c):W(x1,p,x2,s,h,c); } p = e; });
  const d = 0x6b4a30;
  gaps.forEach(([s,e])=>{
    if(hz){ B(s-5,y1-8,s,y1+8,h,d); B(e,y1-8,e+5,y1+8,h,d); B(s,y1-8,e,y1+8,0.18,d,h-0.18); }
    else  { B(x1-8,s-5,x1+8,s,h,d); B(x1-8,e,x1+8,e+5,h,d); B(x1-8,s,x1+8,e,0.18,d,h-0.18); }
  });
}
function floorMat(canvas, wm, dm, o){
  const t = tex(canvas, Math.max(1,wm/2.2), Math.max(1,dm/2.2), true);
  return new T.MeshStandardMaterial(Object.assign({map:t, roughness:0.7, metalness:0.02, envMapIntensity:0.5}, o||{}));
}
function F(x1,y1,x2,y2,canvas,o){
  const wm = Math.abs(x2-x1)*S, dm = Math.abs(y2-y1)*S;
  const m = new T.Mesh(new T.PlaneGeometry(wm,dm), canvas.isMaterial?canvas:floorMat(canvas,wm,dm,o));
  m.rotation.x = -Math.PI/2; m.position.set(X((x1+x2)/2), 0.021, Z((y1+y2)/2));
  m.receiveShadow = true; scene.add(m); return m;
}
function cy(x,y,r,h,c,y0,o){ const m=new T.Mesh(new T.CylinderGeometry(r,r,h,20),M(c,o)); m.position.set(X(x),(y0||0)+h/2,Z(y)); m.castShadow=m.receiveShadow=true; scene.add(m); return m; }
function sp(x,y,r,c,y0,o,sy){ const m=new T.Mesh(new T.SphereGeometry(r,18,14),M(c,o)); m.position.set(X(x),y0||0,Z(y)); if(sy)m.scale.y=sy; m.castShadow=true; scene.add(m); return m; }
function at(x,y,ry){ const g=new T.Group(); g.position.set(X(x),0,Z(y)); if(ry) g.rotation.y=ry; scene.add(g); return g; }
function lazy(fn){ animated.push(fn); }

function L(txt,x,y,hgt,sc){
  hgt = hgt||1.7; sc = sc||2.6;
  const [c,g] = cv(512,128);
  g.fillStyle = 'rgba(16,20,26,.82)';
  g.beginPath(); if(g.roundRect) g.roundRect(6,22,500,84,26); else g.rect(6,22,500,84); g.fill();
  g.strokeStyle = 'rgba(230,187,114,.55)'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#f4f7fa'; g.font = '600 46px system-ui,sans-serif'; g.textAlign='center'; g.textBaseline='middle';
  g.fillText(txt, 256, 66, 470);
  const t = new T.CanvasTexture(c); if('encoding' in t) t.encoding = T.sRGBEncoding;
  const s = new T.Sprite(new T.SpriteMaterial({map:t, depthTest:false, transparent:true}));
  s.scale.set(sc, sc/4, 1); s.position.set(X(x), hgt, Z(y)); s.renderOrder = 20;
  labels.push(s); scene.add(s); return s;
}

//==============================================================
// GROUND + PROPERTY BOUNDARY
//==============================================================
LSTAT('Landscaping the property…'); LP(.28);
const PX1=142, PY1=142, PX2=1857, PY2=1273;   // property boundary

// far ground (grass)
(function(){
  const t = tex(TEX.grass, 90, 70, true);
  const m = new T.Mesh(new T.PlaneGeometry(60,50), new T.MeshStandardMaterial({map:t, roughness:0.95}));
  m.rotation.x = -Math.PI/2; m.position.set(X(1000), 0, Z(707)); m.receiveShadow = true; scene.add(m);
})();
// plot paving base
(function(){
  const t = tex(TEX.paving, 16, 11, true);
  const m = new T.Mesh(new T.PlaneGeometry((PX2-PX1)*S, (PY2-PY1)*S), new T.MeshStandardMaterial({map:t, roughness:0.9}));
  m.rotation.x = -Math.PI/2; m.position.set(X((PX1+PX2)/2), 0.005, Z((PY1+PY2)/2)); m.receiveShadow = true; scene.add(m);
})();
// compound wall + pillars
function compoundWall(){
  const wallC = 0xdcd3bd, t=9;
  const seg=(x1,y1,x2,y2)=>{ B(Math.min(x1,x2)-t,Math.min(y1,y2)-t/1,Math.max(x1,x2)+t,Math.max(y1,y2)+t/1,0.62,wallC,0); };
  // top wall with gaps: enter wicket(142-222), gate(878-1122), gate2(1778-1857)
  W(222,PY1,878,PY1,0.62,wallC); W(1122,PY1,1778,PY1,0.62,wallC);
  W(PX1,PY1,PX1,PY2,0.62,wallC); W(PX2,PY1,PX2,PY2,0.62,wallC); W(PX1,PY2,PX2,PY2,0.62,wallC);
  // wall coping
  const cop=(x1,y1,x2,y2)=>{ B(Math.min(x1,x2)-8,Math.min(y1,y2)-8,Math.max(x1,x2)+8,Math.max(y1,y2)+8,0.07,0xece3cd,0.62); };
  cop(222,PY1,878,PY1); cop(1122,PY1,1778,PY1); cop(PX1,PY1,PX1,PY2); cop(PX2,PY1,PX2,PY2); cop(PX1,PY2,PX2,PY2);
  // pillars at intervals
  const pil=(x,y)=>{ B(x-9,y-9,x+9,y+9,0.95,0xd0c6ad,0); B(x-12,y-12,x+12,y+12,0.09,0xece3cd,0.95); sp(x,y,.05,0xe6bb72,1.04); };
  for(let x=222;x<=1778;x+=139) pil(x,PY1);
  for(let y=PY1;y<=PY2;y+=141){ pil(PX1,y); pil(PX2,y); }
  [142,222,1778,1857].forEach(x=>pil(x,PY1));
}
compoundWall();

// ===== MAIN GATE : sliding car gate + wicket + gate house =====
const gateL = new T.Group(), gateR = new T.Group(); scene.add(gateL, gateR);
(function(){
  // gate posts
  [[878,902],[1098,1122]].forEach(([a,b])=>{
    B(a-6,131,b+6,161,1.42,0xcfc4a6,0); B(a,136,b,156,1.2,0xe4d8bb,0.1);
    B(a-8,129,b+8,163,0.1,0xf0e7d2,1.42); B(a+4,139,b-4,153,0.14,0xcfc4a6,1.52);
  });
  [[902,1098]].forEach(([a,b])=>{ B(a,148,b,156,0.32,0x2b1a10,1.42); });
  // welcome sign board
  const [c,g] = cv(640,160);
  g.fillStyle='#2b1a10'; g.fillRect(0,0,640,160);
  g.strokeStyle='#e8c46a'; g.lineWidth=6; g.strokeRect(8,8,624,144);
  g.fillStyle='#e8c46a'; g.font='700 66px system-ui,sans-serif'; g.textAlign='center'; g.textBaseline='middle';
  g.fillText('DREAM HOUSE', 320, 84);
  const sign = new T.Mesh(new T.PlaneGeometry(2.3,0.58), new T.MeshStandardMaterial({map:new T.CanvasTexture(c), side:T.DoubleSide}));
  sign.position.set(X(1000),1.16,Z(151.5)); scene.add(sign);
  // sliding leaves (dark metal slats)
  const leaf=(sx,ex,grp)=>{
    for(let x=sx;x<ex;x+=13) B(x,157,x+5,161,1.05,0x1d2229,0.12,0,grp);
    [0.12,1.02].forEach(y=>B(sx-2,156,ex+2,162,0.06,0x11151a,y,0,grp));
    B(sx-2,156,ex+2,162,0.04,0xc79a46,0.55,0,grp);
  };
  leaf(954,1098,gateR); leaf(902,948,gateL);
  // gate lamps
  [[890,146],[1110,146]].forEach(([x,y])=>{
    cy(x,y,.02,.9,0x2a2a2a,0.12); const g2=new T.Mesh(new T.SphereGeometry(.07,12,10), new T.MeshStandardMaterial({color:0xfff2c0,emissive:0xffd070,emissiveIntensity:1.4})); g2.position.set(X(x),1.1,Z(y)); scene.add(g2);
  });
})();
L('Main Gate',1000,96,2.0,2.4);
L('Wicket',182,100,1.5,1.5);
L('Gate 2',1818,100,1.5,1.5);
// road outside the gate
(function(){ const t=tex(TEX.paving,20,1.4,true); const m=new T.Mesh(new T.PlaneGeometry(46,1.1), new T.MeshStandardMaterial({map:t,roughness:0.95,color:0x6d7176}));
  m.rotation.x=-Math.PI/2; m.position.set(X(1000),0.004,Z(-60)); m.receiveShadow=true; scene.add(m);
  for(let x=-200;x<2500;x+=150) B(x,Z(-60)/S+707 -2, x+80, Z(-60)/S+707 +2, 0.006, 0xf0e6b0, 0.005);
})();
// internal column fences
W(414,142,414,580,0.5,0xdcd3bd); W(1585,142,1585,580,0.5,0xdcd3bd);
W(142,458,414,458,0.5,0xdcd3bd); W(1585,457,1857,457,0.5,0xdcd3bd);

//==============================================================
// LAWN, GARDENS, HEDGES
//==============================================================
function lawn(x1,y1,x2,y2,rep){ const t=tex(TEX.grass,rep||6,rep||4,true);
  const m=new T.Mesh(new T.PlaneGeometry((x2-x1)*S,(y2-y1)*S), new T.MeshStandardMaterial({map:t,roughness:0.95}));
  m.rotation.x=-Math.PI/2; m.position.set(X((x1+x2)/2),0.012,Z((y1+y2)/2)); m.receiveShadow=true; scene.add(m); return m; }

function hedge(x1,y1,x2,y2,h){ h=h||0.5;
  const hz=(y1===y2)||Math.abs(y1-y2)<1;
  const m = hz ? B(x1,y1-12,x2,y1+12,h,0) : B(x1-12,y1,x1+12,y2,h,0);
  m.material = matTex(TEX.hedge, (hz?Math.abs(x2-x1):Math.abs(y2-y1))*S, 0.8, {bumpMap:tex(TEX.hedge,4,1), bumpScale:0.02});
  m.material.needsUpdate=true; return m;
}
function flowerBed(x1,y1,x2,y2){
  B(x1,y1,x2,y2,0.16,0x6d5c42,0);
  const cols=[0xe0537a,0xf2b705,0x8a6fd1,0xe8602c,0xffffff,0xd94f7a];
  const g=new T.SphereGeometry(.06,8,6);
  const n = Math.max(14, ((x2-x1)*(y2-y1))/9000|0);
  for(let i=0;i<n;i++){
    const m=new T.Mesh(g, M(cols[i%cols.length])); m.position.set(rnd(X(x1+18),X(x2-18)), 0.22, rnd(Z(y1+18),Z(y2-18))); m.castShadow=true; scene.add(m);
    if(i%3===0) sp((m.position.x)/S+999.5, (m.position.z)/S+707, .1, 0x2f7d3a, 0.18);
  }
}
// gardens (centre-left, preserved from original)
lawn(414,142,890,345,7); lawn(414,360,890,580,7);
flowerBed(440,175,600,320); flowerBed(700,175,860,320); flowerBed(440,395,640,555); flowerBed(700,395,860,555);
B(414,345,890,360,0.1,0xcfc6b0,0);
hedge(430,355,875,355,0.42);
L('Garden',652,250,1.35,2.0); L('Garden',652,470,1.35,2.0);
// paving around house perimeter
(function(){ /* handled by plot paving */ })();

//==============================================================
// BAPPA TEMPLE COURTYARD
//==============================================================
(function(){
  const t = tex(TEX.paving, 8, 4, true);
  const m = new T.Mesh(new T.PlaneGeometry((890-414)*S,(826-580)*S), new T.MeshStandardMaterial({map:t, roughness:0.9, color:0xf0e6cf}));
  m.rotation.x=-Math.PI/2; m.position.set(X((414+890)/2),0.014,Z((580+826)/2)); m.receiveShadow=true; scene.add(m);
  W(414,826,890,826,0.34,0xdcd3bd);
  // ornate railing along the front
  for(let x=430;x<890;x+=70){ cy(x,824,.03,.5,0xe4d8bb,0.02); }
  B(418,820,890,828,0.05,0xe4d8bb,0.52);
})();

//==============================================================
// DRIVEWAY / PARKING / POOL
//==============================================================
(function(){
  const t = tex(TEX.paving, 3, 9, true);
  const d = new T.Mesh(new T.PlaneGeometry((1110-890)*S,(826-142)*S), new T.MeshStandardMaterial({map:t, roughness:0.92, color:0xcac3b3}));
  d.rotation.x=-Math.PI/2; d.position.set(X(1000),0.011,Z(484)); d.receiveShadow=true; scene.add(d);
  B(890,760,1110,826,0.06,0xd8ccb2,0.005);
  W(890,142,890,580,0.5,0xdcd3bd); W(1110,142,1110,352,0.5,0xdcd3bd);
})();
// parking
(function(){
  const t = tex(TEX.paving, 4, 2, true);
  const p = new T.Mesh(new T.PlaneGeometry((1585-1110)*S,(352-142)*S), new T.MeshStandardMaterial({map:t, roughness:0.85, color:0x646a71}));
  p.rotation.x=-Math.PI/2; p.position.set(X(1347),0.013,Z(247)); p.receiveShadow=true; scene.add(p);
  for(let i=0;i<4;i++) B(1160+i*105,170,1166+i*105,330,0.008,0xf2efe6,0.016);
})();
// pool
(function(){
  B(1110,352,1585,580,0.09,0xd7d0c0,0.004);            // deck
  const dt = tex(TEX.deck, 8, 4, true);
  const deck = new T.Mesh(new T.PlaneGeometry((1585-1110)*S,(580-352)*S), new T.MeshStandardMaterial({map:dt, roughness:0.85}));
  deck.rotation.x=-Math.PI/2; deck.position.set(X(1347),0.014,Z(466)); deck.receiveShadow=true; scene.add(deck);
  B(1150,385,1550,550,0.16,0xeef4f6,0.004);            // coping
  // basin
  B(1162,397,1538,538,0.5,0x3f7f97,0.004,{roughness:0.3});
  // water
  const wm = M(0x2fa8d6, {roughness:0.06, metalness:0.15, transparent:true, opacity:0.9, envMapIntensity:1.8, map:tex(TEX.water,3,2,true)});
  const w = new T.Mesh(new T.PlaneGeometry((1530-1170)*S,(530-405)*S), wm);
  w.rotation.x=-Math.PI/2; w.position.set(X(1350),0.5,Z(467)); scene.add(w);
  lazy((t)=>{ w.position.y = 0.5 + Math.sin(t*0.0011)*0.006; });
  // pool step + ladder
  B(1170,492,1230,536,0.34,0xe6eef2,0.02);
  [[1150,430],[1152,448]].forEach(([x,y])=>cy(x,y,.015,.5,0xd0d0d0,0.16,{metalness:0.8,roughness:0.25}));
  L('Pool',1347,470,1.4,2.2);
})();

//==============================================================
// TREES · PALMS · SHRUBS · DECOR
//==============================================================
const trunkMat = matTex(TEX.bark, 1, 2, {roughness:0.95});
function foliageMat(){ const g = [0x2f7d3a,0x37883f,0x276e33,0x3f9349,0x2b7434][(Math.random()*5)|0]; return M(g, {roughness:0.93, flatShading:true}); }
function tree(x,y,r){
  r = r||0.55;
  const g = at(x,y);
  const hgt = 1.5 + r*1.6;
  const tr = new T.Mesh(new T.CylinderGeometry(r*0.10, r*0.16, hgt, 8), trunkMat);
  tr.position.y = hgt/2; tr.castShadow = true; g.add(tr);
  for(let i=0;i<3;i++){
    const a = i*2.1, rr = r*0.25;
    const br = new T.Mesh(new T.CylinderGeometry(r*0.04, r*0.06, hgt*0.5, 6), trunkMat);
    br.position.set(Math.cos(a)*rr, hgt*0.62, Math.sin(a)*rr); br.rotation.z = 0.6*Math.cos(a); br.rotation.x = 0.6*Math.sin(a);
    br.castShadow = true; g.add(br);
  }
  const blobs = [[0,hgt*0.95,0,1.0],[0.42,0.82,0.18,0.72],[-0.36,0.86,-0.16,0.66],[0.1,1.12,0.2,0.6],[-0.18,0.74,0.34,0.55]];
  blobs.forEach(([dx,dy,dz,k])=>{ const m=new T.Mesh(new T.IcosahedronGeometry(r*k+0.16, 1), foliageMat());
    m.position.set(dx*r*1.4, dy, dz*r*1.4); m.castShadow = true; g.add(m); });
  return g;
}
function palm(x,y,h){
  h = h||3.2; const g = at(x,y);
  const tr = new T.Mesh(new T.CylinderGeometry(0.06,0.11,h,10), matTex(TEX.bark,1,3,{roughness:0.95}));
  tr.position.y = h/2; tr.rotation.z = 0.05; tr.castShadow = true; g.add(tr);
  for(let i=0;i<9;i++){ const a=i/9*6.283;
    const fr = new T.Mesh(new T.BoxGeometry(0.09,0.02,1.0), M(0x2e7d3a,{roughness:0.9, side:T.DoubleSide}));
    fr.position.set(Math.cos(a)*0.42, h-0.05, Math.sin(a)*0.42); fr.rotation.y = -a; fr.rotation.x = -0.65;
    fr.castShadow = true; g.add(fr);
    const fr2 = new T.Mesh(new T.BoxGeometry(0.07,0.02,0.8), M(0x276b32,{roughness:0.9, side:T.DoubleSide}));
    fr2.position.set(Math.cos(a)*0.34, h-0.22, Math.sin(a)*0.34); fr2.rotation.y = -a; fr2.rotation.x = -0.28; g.add(fr2);
  }
  sp(x, y, 0.09, 0x8a6a2f, h); return g;
}
function shrub(x,y,s){ s=s||1; const g=at(x,y);
  [[0,0.22,0,1],[0.24,0.16,0.1,0.7],[-0.2,0.17,-0.12,0.68]].forEach(([dx,dy,dz,k])=>{
    const m=new T.Mesh(new T.IcosahedronGeometry(0.24*s*k,1), foliageMat()); m.position.set(dx*s,dy*s+0.1,dz*s); m.castShadow=true; g.add(m); });
}
function potPlant(x,y,s){ s=s||1; const g=at(x,y);
  const p=new T.Mesh(new T.CylinderGeometry(0.13*s,0.1*s,0.24*s,14), M(0xb5763f,{roughness:0.85})); p.position.y=0.12*s; p.castShadow=true; g.add(p);
  for(let i=0;i<5;i++){ const a=i*1.3; const l=new T.Mesh(new T.SphereGeometry(0.11*s,10,8), M([0x2e8b46,0x3fa356,0x277a3a][i%3])); l.position.set(Math.cos(a)*0.1*s,0.4*s+i*0.05*s,Math.sin(a)*0.1*s); l.castShadow=true; g.add(l); }
}
// trees around the plot
for(let x=210;x<1850;x+=163) tree(x, 1352+((x%3)*40), 0.5+((x%3)*0.09));
[[200,760,0.55],[340,1130,0.5],[1660,1130,0.55],[1810,760,0.5]].forEach(([x,y,r])=>tree(x,y,r));
palm(300,1240,3.4); palm(1760,1300,3.2); palm(300,1300,3.0);
shrub(470,500,1); shrub(830,500,1); shrub(470,620,0.9); shrub(830,620,0.9);
// garden benches
function bench(x,y){ const g=at(x,y);
  LB(g, 1.4,0.07,0.42, 0x8a5f38, 0,0.44,0);
  LB(g, 1.4,0.5,0.06, 0x7a5230, 0,0.25,-0.19);
  [[-0.62,0],[0.62,0]].forEach(([px])=>{ LB(g,0.07,0.42,0.4,0x6e4a2e,px,0.21,0); });
}
bench(510,352); bench(795,352);
// fountain
(function(){ const g=at(652,352);
  cy2(g,652,352,.55,.14,0xb8b0a0,0.1); cy2(g,652,352,.5,.04,0x4db8e8,0.24,{transparent:true,opacity:0.8,roughness:0.1,metalness:0.2});
  cy2(g,652,352,.09,.5,0xb8b0a0,0.1); cy2(g,652,352,.3,.07,0xb8b0a0,0.6); cy2(g,652,352,.26,.03,0x4db8e8,0.67,{transparent:true,opacity:0.8,roughness:0.1});
  function cy2(grp,x,y,r,h,c,y0,o){ const m=new T.Mesh(new T.CylinderGeometry(r,r,h,28),M(c,o)); m.position.set(0,(y0||0)+h/2,0); m.castShadow=true; grp.add(m); }
})();
// pool loungers + umbrella
(function(){ [[1200,362],[1292,362]].forEach(([x,y])=>{ const g=at(x,y);
  LB(g,1.85,0.07,0.62,0xe9e6df,0,0.34,0);
  for(let i=0;i<4;i++) LB(g,1.6,0.03,0.5,0xdedbd4,0,0.38,-0.28+0.18*i);
  [[-0.7],[0.7]].forEach(([px])=>{ LB(g,0.06,0.3,0.5,0xb9b6ad,px,0.16,0); });
  const back=LB(g,1.6,0.06,0.55,0xdedbd4,0.1,0.55,-0.42); back.rotation.x=-0.85; });
  const u=at(1450,368); const pole=new T.Mesh(new T.CylinderGeometry(.03,.03,1.6,10), M(0x8a8a8a,{metalness:0.6,roughness:0.4})); pole.position.y=0.8; u.add(pole);
  const canopy=new T.Mesh(new T.ConeGeometry(.62,.3,20), M(0xdd5344,{side:T.DoubleSide,roughness:0.8})); canopy.position.y=1.62; canopy.castShadow=true; u.add(canopy);
})();
// street / garden lamps along the drive
for(let y=210;y<=740;y+=130) [900,1100].forEach(x=>{
  const g=at(x,y);
  const p=new T.Mesh(new T.CylinderGeometry(.02,.02,.9,10), M(0x2f3338,{metalness:0.5,roughness:0.5})); p.position.y=0.45; p.castShadow=true; g.add(p);
  const l=new T.Mesh(new T.SphereGeometry(.075,12,10), M(0xfff2c0,{emissive:0xffd070,emissiveIntensity:1.1})); l.position.y=1.0; g.add(l);
});

//==============================================================
// HOUSE SHELL  (footprint & walls preserved from the original model)
//==============================================================
LSTAT('Building the house…'); LP(.45);
const WH = 2.7;       // wall height (m) — realistic interior
const DOOR_H = 2.05, SILL = 0.95, HEADH = 2.15;
const WALLC = 0xf0e9dc;
const WALLMAT = matTex(TEX.plaster, 2.5, 1.4, {roughness:0.93, envMapIntensity:0.55});
WALLMAT.color = new T.Color(WALLC); WALLMAT.color.convertSRGBToLinear();
function setWallColor(hex){ WALLMAT.color.set(hex); if(WALLMAT.color.convertSRGBToLinear) WALLMAT.color.convertSRGBToLinear(); }

// wall with typed openings: items = [{a,b,t:'d'|'w'|'o'}]
function WL(x1,y1,x2,y2, items, h, c){
  h = h||WH; const hz = (y1===y2), t = 8;
  // collision footprints are split around doors & cased openings so the walker can pass through them
  const passOpen = hz ? (x1 < x2 ? [x1,x2] : [x2,x1]) : (y1 < y2 ? [y1,y2] : [y2,y1]);
  const pass = (items||[]).filter(it=>it.t==='d'||it.t==='o').slice().sort((p,q)=>p.a-q.a);
  let cp = Math.min(passOpen[0], passOpen[1]); const cend = Math.max(passOpen[0], passOpen[1]);
  const pushSeg=(a,b)=>{ if(b-a<=0.5) return; walls.push(hz?[a,y1-t,b,y1+t]:[x1-t,a,x1+t,b]); };
  pass.forEach(it=>{ const a=Math.min(it.a,it.b), b=Math.max(it.a,it.b); if(a>cp) pushSeg(cp,a); cp=Math.max(cp,b); });
  pushSeg(cp,cend);
  const mat = (c==null)? WALLMAT : c;
  const add=(s,e,h0,hh)=>{ if(e-s<=0.5 || hh<=0.02) return; const m = hz? B(s,y1-t,e,y1+t,hh,mat,h0) : B(x1-t,s,x1+t,e,hh,mat,h0); wallMeshes.push(m); return m; };
  const list = (items||[]).slice().sort((p,q)=>p.a-q.a);
  let p = hz?x1:y1; const end = hz?x2:y2;
  list.forEach(it=>{
    if(it.a>p) add(p,it.a,0,h);
    if(it.t==='d'){ add(it.a,it.b,DOOR_H,h-DOOR_H); }
    else if(it.t==='w'){ add(it.a,it.b,0,SILL); add(it.a,it.b,HEADH,h-HEADH); }
    p = it.b;
  });
  if(end>p) add(p,end,0,h);
  list.forEach(it=>{
    const mid=(it.a+it.b)/2, w=(it.b-it.a);
    const wx = hz ? mid : x1, wy = hz ? y1 : mid;
    if(it.t==='w') wing(wx, wy, hz, w);
    if(it.t==='d') doorg(wx, wy, hz, w);
  });
}
// oriented opening group (local +X runs along the wall)
function opening(cx, cy, hz){
  const g = new T.Group();
  g.position.set(X(cx), 0, Z(cy));
  if(!hz) g.rotation.y = -Math.PI/2;
  scene.add(g); return g;
}
// window: frame + glass + mullions
function wing(cx, cy, hz, w){
  w = w * S;                              // w comes in plan units (cm) -> metres
  const g = opening(cx, cy, hz);
  const fw = 0.06, gh = HEADH - SILL, midY = (SILL+HEADH)/2;
  const fm = M(0x6b4a30, {roughness:0.7});
  LB(g, w, fw, 0.16, fm, 0, SILL, 0);            // sill
  LB(g, w, fw, 0.16, fm, 0, HEADH, 0);           // head
  LB(g, fw, gh, 0.16, fm, -w/2+fw/2, midY, 0);   // jamb L
  LB(g, fw, gh, 0.16, fm,  w/2-fw/2, midY, 0);   // jamb R
  LB(g, fw*0.7, gh, 0.10, fm, 0, midY, 0);       // centre mullion
  LB(g, w, fw*0.7, 0.10, fm, 0, midY, 0);        // transom
  const gl = new T.Mesh(new T.BoxGeometry(w-fw*2, gh-fw*2, 0.03),
    M(0xbfe0ef, {transparent:true, opacity:0.3, roughness:0.05, metalness:0.25, envMapIntensity:2.2}));
  gl.position.set(0, midY, 0); g.add(gl);
  LB(g, w+0.12, 0.05, 0.26, M(0xdcd3bd,{roughness:0.9}), 0, SILL-0.03, 0.08);
  return g;
}
// door: frame + leaf (swung open) + handle
function doorg(cx, cy, hz, w){
  w = w * S;                              // w comes in plan units (cm) -> metres
  const g = opening(cx, cy, hz);
  const fm = M(0x6b4a30, {roughness:0.65});
  LB(g, w, 0.07, 0.16, fm, 0, DOOR_H, 0);
  LB(g, 0.06, DOOR_H, 0.16, fm, -w/2+0.03, DOOR_H/2, 0);
  LB(g, 0.06, DOOR_H, 0.16, fm,  w/2-0.03, DOOR_H/2, 0);
  const leafW = w-0.14, leafH = DOOR_H-0.1;
  const leaf = new T.Group(); leaf.position.set(-leafW/2, leafH/2, 0); g.add(leaf);
  const panel = new T.Mesh(new T.BoxGeometry(leafW, leafH, 0.045), matTex(TEX.wood2, 1.4, 1, {roughness:0.55}));
  panel.position.set(leafW/2, 0, 0); panel.castShadow = true; leaf.add(panel);
  [-1,1].forEach(s=>{ const p=new T.Mesh(new T.BoxGeometry(leafW*0.62, leafH*0.32, 0.055), M(0x5a3a22,{roughness:0.6})); p.position.set(leafW/2, s*leafH*0.22, 0); leaf.add(p); });
  const hd = new T.Mesh(new T.CylinderGeometry(0.016,0.016,0.09,10), M(0xc9a34e,{metalness:0.9,roughness:0.28}));
  hd.rotation.z = Math.PI/2; hd.position.set(leafW-0.09, 0, 0.05); leaf.add(hd);
  leaf.rotation.y = -1.15;
  return g;
}

// ---- brick/plaster base plinth ----
(function(){
  B(408,820,1591,1279,0.14,0x9d8f76,0);
  B(1104,574,1591,832,0.14,0x9d8f76,0);
  B(884,734,1116,832,0.14,0x9d8f76,0);
})();

// ---- floors ----
F(414,826,690,1022, TEX.wood);           // master bedroom
F(690,826,820,1022, TEX.tileLight);      // washroom 1
F(820,826,1320,1022, TEX.tileWarm);      // living room
F(890,740,1110,826, TEX.tileWarm);       // foyer
F(1320,826,1480,1022, TEX.wood);         // bedroom 2 (left)
F(1480,930,1585,1022, TEX.wood);         // bedroom 2 (below washroom)
F(1480,826,1585,930, TEX.tileLight);     // washroom 2
F(414,1022,651,1273, TEX.tileGrey);      // pond courtyard
F(651,1022,870,1273, TEX.wood);          // guest bedroom
F(870,1022,1085,1273, TEX.tileWarm);     // dining
F(1085,1022,1400,1273, TEX.tileLight);   // kitchen
F(1400,1022,1585,1273, TEX.tileGrey);    // store
F(1110,580,1585,826, TEX.tileWarm);      // function hall

// ---- structural walls ----
WL(414,826,890,826,[{a:430,b:490,t:'w'},{a:560,b:650,t:'d'}]);      // master front (temple courtyard) + window + suite door
WL(1110,826,1585,826,[{a:1120,b:1200,t:'w'}]);                     // hall <-> bedroom2
WL(890,760,890,826,[]); WL(1110,760,1110,826,[]);
WL(890,760,1110,760,[{a:945,b:1055,t:'d'}]);                        // main entrance
WL(414,826,414,1273,[{a:860,b:970,t:'w'},{a:1080,b:1180,t:'w'}]);   // west exterior
WL(414,1273,1585,1273,[{a:700,b:820,t:'w'},{a:930,b:1020,t:'w'},{a:1190,b:1300,t:'w'},{a:1450,b:1530,t:'w'}]); // south exterior
WL(1585,580,1585,1273,[{a:648,b:762,t:'w'},{a:945,b:1010,t:'w'},{a:1120,b:1205,t:'w'}]);  // east exterior
WL(1110,580,1585,580,[{a:1175,b:1265,t:'w'},{a:1335,b:1425,t:'w'},{a:1465,b:1555,t:'w'}]); // hall north
WL(1110,580,1110,826,[{a:640,b:730,t:'d'}]);                        // hall west wall + door
WL(414,1022,1585,1022,[{a:455,b:545,t:'d'},{a:920,b:1040,t:'o'},{a:1100,b:1190,t:'o'}]);   // central spine wall
WL(690,826,690,1022,[{a:880,b:960,t:'d'}]);
WL(820,826,820,1022,[]);
WL(1320,826,1320,1022,[{a:905,b:990,t:'d'}]);
WL(1480,826,1480,930,[]);
WL(1480,930,1585,930,[{a:1495,b:1575,t:'d'}]);
WL(651,1022,651,1273,[]);
WL(870,1022,870,1273,[{a:1085,b:1170,t:'d'}]);
WL(1085,1022,1085,1273,[{a:1055,b:1165,t:'o'}]);
WL(1400,1022,1400,1273,[{a:1095,b:1180,t:'d'}]);

// ---- entrance portico ----
(function(){
  const px=[946,1054];
  px.forEach(x=>{ cy(x,806,.075,WH-0.1,0xf0e9dc,0.14); B(x-11,795,x+11,817,0.1,0xece3cd,WH-0.1); });
  B(935,752,1065,764,0.12,0xece3cd,WH-0.16,0,roof);
  B(915,740,1085,776,0.16,0xe3d9c4,WH,0,roof);
  B(890,742,1110,774,0.9,0xd8ccb2,0.06);   // steps landing
  B(880,724,1120,748,0.3,0xcfc4a6,0.02);   // step 1
  B(892,700,1108,726,0.16,0xc6bba0,0.01);  // step 2
})();

// ---- flat RCC roof + parapet + services ----
(function(){
  const blocks=[[414,826,1585,1022],[651,1022,1585,1273],[1110,580,1585,826],[890,760,1110,826]];
  blocks.forEach(r=>{
    const m=B(r[0]-6,r[1]-6,r[2]+6,r[3]+6,0.14,0xd9d0bd,WH,0,roof);
    m.material = matTex(TEX.paving, Math.abs(r[2]-r[0])*S/2, Math.abs(r[3]-r[1])*S/2, {roughness:0.95, color:0xd9d0bd});
  });
  const pp=[[1110,580],[1585,580],[1585,1273],[651,1273],[651,1022],[414,1022],[414,826],[890,826],[890,760],[1110,760],[1110,580]];
  for(let i=0;i<pp.length-1;i++){ const [a,b]=pp[i],[c,d]=pp[i+1];
    B(Math.min(a,c)-7,Math.min(b,d)-7,Math.max(a,c)+7,Math.max(b,d)+7,0.42,0xe8e0cc,WH+0.14,0,roof); }
  // water tank + AC + solar
  const tk=new T.Mesh(new T.CylinderGeometry(.42,.42,.85,20), M(0x2b2b2b,{roughness:0.6})); tk.position.set(X(1480),WH+0.62,Z(1150)); tk.castShadow=true; roof.add(tk);
  const tkcap=new T.Mesh(new T.CylinderGeometry(.45,.45,.08,20), M(0x1c1c1c,{roughness:0.6})); tkcap.position.set(X(1480),WH+1.08,Z(1150)); roof.add(tkcap);
  const ac=B(1200,860,1290,930,0.42,0xd8dde0,WH+0.18,0,roof);
  const sol=B(700,1080,1000,1180,0.06,0x24323f,WH+0.22,0,roof); sol.rotation.x=-0.26;
})();

// ---- room labels (3D) ----
const RLBL = [
  ['Living Room',1070,905,2.35,2.2],['Master Bedroom',552,920,2.35,2.5],['Washroom',755,925,2.3,1.5],
  ['Bedroom 2',1400,965,2.35,1.9],['Washroom',1532,880,2.3,1.4],['Guest Bedroom',760,1150,2.35,2.5],
  ['Dining',975,1120,2.3,1.5],['Kitchen',1245,1150,2.3,1.6],['Store',1490,1150,2.3,1.3],
  ['Pond Courtyard',532,1140,2.3,2.2],['Entrance Foyer',1000,790,2.3,1.9],['Function Hall',1347,700,2.4,2.4]
];
RLBL.forEach(([n,x,y,h,s])=>L(n,x,y,h,s));
L('Main Door',1000,730,2.5,1.7);

// ---- pond courtyard ----
(function(){
  const pw=new T.Mesh(new T.CylinderGeometry(.85,.85,.06,40), M(0x2f9fcf,{transparent:true,opacity:0.88,roughness:0.08,metalness:0.15,envMapIntensity:1.8, map:tex(TEX.water,2,2,true)}));
  pw.scale.z=1.15; pw.position.set(X(532),0.16,Z(1148)); scene.add(pw);
  B(462,1078,602,1218,0.14,0x9a9a8f,0.04);
  for(let i=0;i<12;i++){ const a=i*0.524, r=new T.Mesh(new T.SphereGeometry(.11,10,8), M(0x8a8a7e,{roughness:0.95}));
    r.position.set(X(532)+Math.cos(a)*0.9, 0.18, Z(1148)+Math.sin(a)*1.05); r.castShadow=true; scene.add(r); }
})();

// ---- function hall: stage + ceiling fixtures ----
(function(){
  B(1130,592,1565,640,0.14,0x8c2f39,0.07);
  B(1200,596,1500,606,1.0,0x1c1c1c,0.2);
  B(1205,599,1495,603,0.7,0xd9b268,0.9,{emissive:0x2a1c08,emissiveIntensity:0.4});
  [[1135,600],[1560,600],[1135,650],[1560,650]].forEach(([x,y])=>{ const m=new T.Mesh(new T.CylinderGeometry(.14,.14,WH-0.1,14),M(0xe8e0cc,{roughness:0.8})); m.position.set(X(x),(WH-0.1)/2,Z(y)); m.castShadow=true; scene.add(m); });
})();

//==============================================================
// FURNITURE & FIXTURES
//==============================================================
LSTAT('Furnishing every room…'); LP(.62);
const FAB_CREAM = matTex(TEX.fabricCream,1,1,{roughness:0.97});
const FAB_BLUE  = matTex(TEX.fabricBlue,1,1,{roughness:0.97});
const FAB_SAND  = matTex(TEX.fabricSand,1,1,{roughness:0.97});
const MAT_MARBLE= matTex(TEX.marble,1,1,{roughness:0.22,metalness:0.06,envMapIntensity:1.2});
const MAT_WOODD = matTex(TEX.wood2,1,1,{roughness:0.58});
const MAT_WOODL = matTex(TEX.wood,1,1,{roughness:0.6});
const MAT_STEEL = M(0x929aa1,{metalness:0.85,roughness:0.34});
const MAT_CHROME= M(0xc9ced3,{metalness:0.95,roughness:0.16});
const MAT_GLASS = M(0xa9d2e3,{transparent:true,opacity:0.26,roughness:0.04,metalness:0.25,envMapIntensity:2.4});
const MAT_LACQ  = M(0xf2f3f4,{roughness:0.35,metalness:0.05});
const MAT_DARK  = M(0x2a2e33,{roughness:0.5,metalness:0.3});

function rug(cx,cy,w,d,c){ const m=new T.Mesh(new T.BoxGeometry(w,0.014,d), M(c,{roughness:0.99})); m.position.set(X(cx),0.032,Z(cy)); m.receiveShadow=true; scene.add(m); return m; }

// --- bed (head at local -Z) ---
function bed(cx,cy,w,d,rot,fabc){
  const g = at(cx,cy,rot); const fb = fabc||FAB_CREAM;
  LB(g, w, 0.26, d, 0x6b4a30, 0, 0.13, 0);
  LB(g, w-0.05, 0.24, d-0.05, fb, 0, 0.36, 0);
  LB(g, w+0.05, 1.15, 0.09, MAT_WOODD, 0, 0.55, -d/2-0.03);
  const duv = new T.Mesh(new T.BoxGeometry(w+0.05, 0.16, d*0.6), matTex(fabc.map.image,1,1,{roughness:0.97,color:0xd7ccb8}));
  duv.position.set(0,0.48, d*0.2); duv.castShadow=duv.receiveShadow=true; g.add(duv);
  [-1,1].forEach(s=>{ const p=new T.Mesh(new T.BoxGeometry(w*0.42,0.13,0.36), M(0xf7f4ee,{roughness:0.95})); p.position.set(s*w*0.24,0.52,-d/2+0.3); p.castShadow=true; g.add(p); });
  LB(g, w+0.06, 0.11, 0.42, 0xb9a184, 0, 0.52, d*0.34);
  return g;
}
function nightstand(x,y,rot){ const g=at(x,y,rot);
  LB(g,0.46,0.5,0.4,MAT_WOODD,0,0.25,0); LB(g,0.5,0.04,0.44,MAT_WOODD,0,0.52,0);
  LB(g,0.3,0.16,0.02,MAT_CHROME,0,0.34,0.21); LB(g,0.02,0.16,0.3,MAT_CHROME,0.15,0.34,0);
  const base=new T.Mesh(new T.CylinderGeometry(0.06,0.08,0.03,14),MAT_CHROME); base.position.y=0.56; g.add(base);
  const stem=new T.Mesh(new T.CylinderGeometry(0.012,0.012,0.22,10),MAT_CHROME); stem.position.y=0.67; g.add(stem);
  const sh=new T.Mesh(new T.CylinderGeometry(0.1,0.13,0.16,14),M(0xfaf3e0,{transparent:true,opacity:0.85,roughness:0.4,emissive:0x3a2c10,emissiveIntensity:0.6})); sh.position.y=0.84; g.add(sh);
  const lt=new T.PointLight(0xffdb9a, 0.4, 3.2); lt.position.set(0,0.84,0); g.add(lt);
  return g;
}
function wardrobe(cx,cy,w,d,rot){
  const g=at(cx,cy,rot); const h=2.24;
  LB(g, w, h, d, MAT_WOODD, 0, h/2, 0);
  LB(g, w+0.03, 0.05, d+0.03, M(0x5a3a22,{roughness:0.6}), 0, h+0.02, 0);
  [-1,1].forEach(s=>{ const dr=LB(g, w/2-0.03, h-0.14, 0.03, M(0x7d5730,{roughness:0.5}), s*w/4, h/2, d/2+0.02);
    const hd=new T.Mesh(new T.CylinderGeometry(0.014,0.014,0.3,10),MAT_CHROME); hd.position.set(s*(w/4-0.08), h*0.55, d/2+0.05); g.add(hd); });
  return g;
}
function sofa(cx,cy,w,d,rot,fabc,seats){ const g=at(cx,cy,rot); const fb=fabc||FAB_BLUE; seats=seats||3;
  LB(g,w,0.34,d,0x4a5f74,0,0.19,0);                       // base
  LB(g,w-0.16,0.15,d-0.18,fb,0,0.42,0);                   // seat cushion
  LB(g,w,0.62,0.22,0x415a70,0,0.31,-d/2+0.11);            // back
  [-1,1].forEach(s=>LB(g,0.2,0.5,d,0x415a70,s*(w/2-0.1),0.28,0)); // arms
  const cw=(w-0.4)/seats;
  for(let i=0;i<seats;i++) LB(g,cw-0.06,0.14,d-0.22, new T.Color? fb: fb, -w/2+0.2+cw*(i+0.5),0.55,-d/2+0.2);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>LB(g,0.07,0.16,0.07,0x2b2118,a*(w/2-0.14),0.08,b*(d/2-0.14)));
  return g;
}
function coffeeTable(cx,cy,w,d){ const g=at(cx,cy);
  LB(g,w,0.05,d,MAT_WOODL,0,0.4,0); LB(g,w*0.7,0.05,d*0.7,MAT_WOODL,0,0.16,0);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>LB(g,0.05,0.4,0.05,MAT_WOODD,a*(w/2-0.06),0.2,b*(d/2-0.06)));
  LB(g,0.16,0.02,0.16,M(0xdad2c4,{roughness:0.4}),-w*0.18,0.44,0);
  return g;
}
function armchair(cx,cy,rot,fabc){ const g=at(cx,cy,rot); const fb=fabc||FAB_SAND;
  LB(g,0.8,0.32,0.8,0x6b5b47,0,0.18,0); LB(g,0.66,0.16,0.66,fb,0,0.4,0);
  LB(g,0.8,0.55,0.2,0x6b5b47,0,0.3,-0.3); [-1,1].forEach(s=>LB(g,0.16,0.46,0.8,0x6b5b47,s*0.32,0.26,0));
  return g;
}
function tvWall(cx,cy,w,rot,size){ const g=at(cx,cy,rot);
  LB(g,w,0.5,0.42,MAT_WOODD,0,0.25,0);                     // console
  LB(g,w,0.03,0.44,MAT_WOODD,0,0.51,0);
  const sw = size||1.0, sh = sw*0.58;
  LB(g,sw+0.05,sh+0.05,0.05,MAT_DARK,0,1.15,0.02);
  const sc = LB(g,sw,sh,0.02, M(0x05070a,{roughness:0.25, metalness:0.4, emissive:0x14202c, emissiveIntensity:0.7}),0,1.15,0.06);
  const gl=new T.PointLight(0x86b6ff,0.35,3); gl.position.set(0,1.1,0.3); g.add(gl);
  return g;
}
function shelf(cx,cy,w,d,rot,shelves){ const g=at(cx,cy,rot); const h=1.9; shelves=shelves||4;
  LB(g,w,h,d,MAT_WOODD,0,h/2,0);
  for(let i=1;i<shelves;i++) LB(g,w-0.08,0.03,d-0.06,0x8a6a45,0,h*i/shelves,0);
  // books
  for(let i=0;i<shelves*3;i++){
    const bw=0.05+Math.random()*0.06, bh=0.22+Math.random()*0.1;
    LB(g,bw,bh,0.16, [0xb5493f,0x3d6b8f,0x4d7a4a,0xa8813a,0x6b4a8a][i%5], -w/2+0.12+ (i%(shelves*3))*0.09, 0.14+bh/2 + Math.floor(i/ (shelves*3) )*0 , 0);
  }
  return g;
}
function chair(cx,cy,rot,fb){ const g=at(cx,cy,rot);
  LB(g,0.44,0.06,0.44,MAT_WOODD,0,0.44,0);
  [[-.17,-.17],[.17,-.17],[-.17,.17],[.17,.17]].forEach(([x,z])=>LB(g,0.045,0.44,0.045,MAT_WOODD,x,0.22,z));
  LB(g,0.44,0.52,0.05,(fb||MAT_WOODD),0,0.72,-0.2);
  return g;
}
function officeChair(cx,cy,rot){ const g=at(cx,cy,rot);
  const st=new T.Mesh(new T.CylinderGeometry(0.035,0.035,0.42,12),MAT_STEEL); st.position.y=0.22; g.add(st);
  LB(g,0.5,0.1,0.5,0x23282e,0,0.44,0);
  LB(g,0.46,0.5,0.08,0x2b3138,0,0.72,-0.22);
  for(let i=0;i<5;i++){ const a=i*1.2566; LB(g,0.3,0.04,0.06,0x1c2025,Math.cos(a)*0.15,0.06,Math.sin(a)*0.15).rotation.y=-a; }
  return g;
}
function desk(cx,cy,w,rot){ const g=at(cx,cy,rot); const d=0.65;
  LB(g,w,0.05,d,MAT_WOODL,0,0.74,0);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>LB(g,0.05,0.74,0.05,MAT_STEEL,a*(w/2-0.06),0.37,b*(d/2-0.06)));
  LB(g,0.55,0.34,0.03,M(0x0b0f13,{roughness:0.3,metalness:0.3,emissive:0x123047,emissiveIntensity:0.6}),0,1.0,-d/2+0.12);
  LB(g,0.16,0.02,0.16,MAT_DARK,0,0.44,0);
  return g;
}
function roundTable(cx,cy,r){ const g=at(cx,cy);
  const top=new T.Mesh(new T.CylinderGeometry(r,r*0.98,0.06,28), MAT_WOODL); top.position.y=0.74; top.castShadow=top.receiveShadow=true; g.add(top);
  const st=new T.Mesh(new T.CylinderGeometry(0.07,0.09,0.72,12),MAT_WOODD); st.position.y=0.37; g.add(st);
  const bs=new T.Mesh(new T.CylinderGeometry(r*0.42,r*0.42,0.05,20),MAT_WOODD); bs.position.y=0.03; g.add(bs);
  const cloth=new T.Mesh(new T.CylinderGeometry(r*0.72,r*0.95,0.72,28,1,true), M(0xf0ead9,{side:T.DoubleSide,roughness:0.95})); cloth.position.y=0.37; g.add(cloth);
  return g;
}
function pendant(cx,cy,y,mat,rad){ const g=at(cx,cy);
  const cord=new T.Mesh(new T.CylinderGeometry(0.006,0.006,Math.max(0.1,WH-y),8),M(0x22262b)); cord.position.y=y+(WH-y)/2; g.add(cord);
  const sh=new T.Mesh(new T.CylinderGeometry(rad*0.55,rad,0.2,20,1,true), M(mat||0x2b2f34,{side:T.DoubleSide,metalness:0.6,roughness:0.35})); sh.position.y=y; g.add(sh);
  const bulb=new T.Mesh(new T.SphereGeometry(rad*0.4,14,10), M(0xfff0c8,{emissive:0xffd98a,emissiveIntensity:1.6})); bulb.position.y=y-0.02; g.add(bulb);
  const l=new T.PointLight(0xffe2b0, 0.85, 6.5, 2); l.position.set(0,y-0.1,0); g.add(l);
  return g;
}
function ceilFan(cx,cy){ const g=at(cx,cy); const y=WH-0.16;
  const rod=new T.Mesh(new T.CylinderGeometry(0.02,0.02,0.16,8),MAT_STEEL); rod.position.y=y+0.08; g.add(rod);
  const hub=new T.Mesh(new T.CylinderGeometry(0.09,0.09,0.08,16),M(0x33383e,{metalness:0.6,roughness:0.4})); hub.position.y=y; g.add(hub);
  const blades=new T.Group(); blades.position.y=y; g.add(blades);
  for(let i=0;i<3;i++){ const b=new T.Mesh(new T.BoxGeometry(0.62,0.012,0.14), M(0xb08a52,{roughness:0.6})); b.position.set(Math.cos(i*2.094)*0.34,0,Math.sin(i*2.094)*0.34); b.rotation.y=-i*2.094; b.castShadow=true; blades.add(b); }
  const l=new T.Mesh(new T.SphereGeometry(0.07,12,10), M(0xfff0c8,{emissive:0xffd98a,emissiveIntensity:1.1})); l.position.y=y-0.1; g.add(l);
  const pl=new T.PointLight(0xffe2b0,0.5,5); pl.position.set(0,y-0.2,0); g.add(pl);
  lazy((t)=>{ blades.rotation.y += 0.02; });
  return g;
}
function wc(cx,cy,rot){ const g=at(cx,cy,rot);
  LB(g,0.38,0.42,0.62,0xf6f7f7,0,0.21,0);
  const bowl=new T.Mesh(new T.CylinderGeometry(0.19,0.15,0.36,20),M(0xffffff,{roughness:0.15})); bowl.position.set(0,0.24,0.18); bowl.scale.z=1.35; g.add(bowl);
  LB(g,0.4,0.5,0.16,0xf6f7f7,0,0.5,-0.24);
  return g;
}
function vanity(cx,cy,w,rot){ const g=at(cx,cy,rot);
  LB(g,w,0.8,0.5,MAT_LACQ,0,0.4,0); LB(g,w+0.03,0.05,0.54,MAT_MARBLE,0,0.82,0);
  for(let i=0;i<Math.max(2,w/0.5|0);i++) LB(g,w/(Math.max(2,w/0.5|0))-0.03,0.16,0.02,MAT_CHROME,-w/2+ (w/(Math.max(2,w/0.5|0)))*(i+0.5),0.45,0.26);
  const bas=new T.Mesh(new T.CylinderGeometry(0.17,0.13,0.12,20),M(0xffffff,{roughness:0.12})); bas.position.set(0,0.9,0.02); bas.scale.z=0.75; bas.scale.x=1.2; g.add(bas);
  const fc=new T.Mesh(new T.CylinderGeometry(0.014,0.014,0.24,10),MAT_CHROME); fc.position.set(0,1.02,-0.16); g.add(fc);
  const sp=new T.Mesh(new T.CylinderGeometry(0.012,0.012,0.14,10),MAT_CHROME); sp.rotation.x=1.5708; sp.position.set(0,1.14,-0.09); g.add(sp);
  const mir=new T.Mesh(new T.BoxGeometry(w*0.7,0.7,0.02), M(0xdff0f6,{metalness:0.9,roughness:0.05,envMapIntensity:2})); mir.position.set(0,1.55,-0.22); g.add(mir);
  return g;
}
function shower(x1,y1,x2,y2){ const cx=(x1+x2)/2, cy=(y1+y2)/2;
  B(x1,y1,x2,y2,0.04,0xd8dee2,0.03);
  const gm=M(0xcfe6f0,{transparent:true,opacity:0.22,roughness:0.03,metalness:0.2,envMapIntensity:2.4});
  B(cx-1,y1,x2,y2,2.0,gm,0.03).material=gm;
  const g=at(cx,y1+6); const head=new T.Mesh(new T.CylinderGeometry(0.09,0.09,0.02,16),MAT_CHROME); head.position.set(0,2.05,0.18); g.add(head);
  const arm=new T.Mesh(new T.CylinderGeometry(0.012,0.012,0.3,8),MAT_CHROME); arm.rotation.x=1.5708; arm.position.set(0,2.1,0.02); g.add(arm);
  return g;
}
function fridge(cx,cy,rot){ const g=at(cx,cy,rot); const h=1.85;
  LB(g,0.72,h,0.7,MAT_STEEL,0,h/2,0);
  LB(g,0.72,h*0.62,0.02,M(0x6f767c,{metalness:0.7,roughness:0.4}),0,h*0.69,0.36);
  LB(g,0.72,h*0.36,0.02,M(0x6f767c,{metalness:0.7,roughness:0.4}),0,h*0.19,0.36);
  LB(g,0.03,0.5,0.04,MAT_CHROME,0.3,h*0.62,0.38); LB(g,0.03,0.4,0.04,MAT_CHROME,0.3,h*0.28,0.38);
  return g;
}
// --- kitchen L-run ---
function kitchen(){
  const top=0.9, dep=0.6;
  // base cabinets along north wall (y=1022)
  B(1092,1028,1396,1028+dep/S,0.86,0xe7e9ea,0.02);
  B(1089,1026,1399,1030+dep/S,0.05,0x2f353b,0.88);
  // east return
  B(1396-dep/S,1028,1396,1200,0.86,0xe7e9ea,0.02);
  B(1396-dep/S-2,1026,1399,1202,0.05,0x2f353b,0.88);
  // upper cabinets north
  B(1092,1028,1396,1028+30,0.72,0xf1f2f3,1.5);
  // handles
  for(let x=1105;x<1390;x+=90){ B(x,1090,x+50,1092,0.02,MAT_CHROME,0.62); B(x,1028,x+50,1030,0.02,MAT_CHROME,1.75); }
  // sink
  B(1230,1030,1300,1085,0.03,0xb9c0c6,0.89);
  B(1238,1036,1292,1080,0.16,0x8f979d,0.9);
  cy(1265,1042,.012,.26,MAT_CHROME,1.0); sp(1265,1052,.02,MAT_CHROME,1.06);
  // hob + hood
  B(1150,1032,1215,1082,0.02,0x11151a,0.9);
  [[1165,1046],[1200,1046],[1165,1068],[1200,1068]].forEach(([x,y])=>cy(x,y,.05,.015,0x3a3f45,0.91));
  B(1145,1028,1220,1050,0.22,0xb9bfc4,1.46);
  B(1150,1030,1215,1036,1.0,0xb9bfc4,2.05);
  // microwave
  B(1305,1032,1360,1080,0.36,0x22262b,1.06);
  B(1308,1078,1357,1081,0.28,0x111418,1.1);
  // backsplash
  B(1092,1030,1396,1034,0.68,MAT_MARBLE,0.94);
  // fridge
  fridge(1098,1220,0);
  // small island / prep
  B(1180,1150,1330,1200,0.86,0xe7e9ea,0.02);
  B(1176,1146,1334,1204,0.05,0x2f353b,0.88);
  B(1180,1150,1330,1156,0.02,MAT_CHROME,0.6);
  kitchenSmall();
}
function kitchenSmall(){
  // dining/kitchen extras: wall clock & jars
  const c=at(1240,1035); c.rotation.y=Math.PI;
  cy(1240,1032,.12,.02,M(0xf5f5f5,{roughness:0.3}),2.2);
}
// --- store room ---
function store(){
  B(1408,1050,1578,1075,1.9,0xcfd5da,0);
  for(let y=1100;y<1260;y+=55) B(1408,y,1500,y+45,1.2,0xc7ccd1,0);
  B(1508,1245,1578,1268,0.85,MAT_LACQ,0.02);
  box(1420,1085,0x9a6a45); box(1470,1085,0x7f8f9a); box(1520,1100,0x9a7a45);
  box(1430,1160,0x8a7f6a); box(1480,1210,0x6f7f8a); box(1540,1180,0x9a5f45);
  function box(x,y,c){ B(x,y,x+42,y+34,0.32,c,0); B(x+6,y+6,x+36,y+28,0.03,c===0x9a6a45?0xb98b5e:c,0.32); }
}
// --- furnishing per room ---
// Master bedroom
bed(550,912,1.8,1.5,0,FAB_CREAM);
nightstand(437,852,0); nightstand(663,852,0);
wardrobe(615,1012,1.3,0.6,0);
rug(552,930,2.2,1.2,0x8f7f6a);
pendant(552,925,2.25,0x2b2f34,0.26);

// Washroom 1
vanity(760,860,1.0,0);
wc(792,980,0);
shower(700,940,772,1012);
LB(at(720,880),0.02,1.4,0.9,MAT_GLASS,0,0.72,0);
pendant(755,940,2.3,0xcfd6da,0.14);

// Living room
sofa(905,872,2.2,0.9,0,FAB_BLUE,3);
coffeeTable(905,955,1.1,0.55);
rug(910,930,2.6,1.5,0x6f7a86);
tvWall(872,1010,0.95,Math.PI,0.85);
armchair(1180,900,Math.PI,FAB_SAND);
shelf(1150,970,1.2,0.35,Math.PI,4);
ceilFan(1050,925);
potPlant(840,1000,1.3); potPlant(1300,850,1.1);
LB(at(1250,1000),0.03,1.6,0.9,MAT_GLASS,0,0.02,0);

// Foyer
LB(at(1000,782),1.1,0.8,0.35,MAT_WOODD,0,0.4,0);
rug(1000,790,1.6,0.7,0x7a6a55);
potPlant(916,760,1.2); potPlant(1084,760,1.2);
pendant(1000,790,2.3,0xd9b268,0.2);

// Bedroom 2
bed(1400,910,1.5,1.5,0,FAB_BLUE);
nightstand(1334,860,0);
wardrobe(1400,1012,1.4,0.6,0);
rug(1400,930,2.0,1.2,0x8a96a2);
pendant(1400,910,2.25,0x2b2f34,0.24);
// Bedroom 2 nook (below washroom)
LB(at(1530,975),1.0,0.5,0.45,MAT_WOODD,0,0.25,0);
officeChair(1530,1010,Math.PI);

// Washroom 2
vanity(1520,880,0.9,0);
wc(1560,905,0);
pendant(1532,860,2.3,0xcfd6da,0.12);

// Guest bedroom
bed(755,1110,1.5,1.5,0,FAB_SAND);
nightstand(672,1052,0);
wardrobe(760,1250,1.6,0.6,Math.PI);
rug(755,1120,1.9,1.2,0x8a7f6a);
pendant(760,1148,2.25,0x2b2f34,0.24);

// Dining
roundTable(975,1150,0.62);
[[975,1112,0],[975,1188,Math.PI],[920,1150,1.5708],[1030,1150,-1.5708]].forEach(([x,y,r])=>chair(x,y,r));
pendant(975,1150,2.2,0xd9b268,0.22);
potPlant(895,1250,1.1);

// Kitchen
kitchen();

// Store
store();

// Function Hall — banquet tables + chairs
[[1230,700],[1347,700],[1465,700],[1230,780],[1347,780],[1465,780]].forEach(([x,y])=>{
  roundTable(x,y,0.5);
  for(let i=0;i<6;i++){ const a=i*1.047+0.4; chair(x+Math.cos(a)*0.85, y+Math.sin(a)*0.85, -a+Math.PI/2); }
});
pendant(1300,700,2.3,0xd9b268,0.3); pendant(1430,700,2.3,0xd9b268,0.3);
pendant(1300,780,2.3,0xd9b268,0.3); pendant(1430,780,2.3,0xd9b268,0.3);
B(1135,598,1165,626,0.6,0x11151a,0.4); B(1530,598,1560,626,0.6,0x11151a,0.4);

// Pond courtyard decor
potPlant(450,1060,1.2); potPlant(618,1240,1.1);
at(470,1060); ceilFan?0:0;
LB(at(560,1052),1.0,0.4,0.42,MAT_WOODL,0,0.36,0);

// Y's Workspaces (left & right)
function workspace(x1,y1,x2,y2,dir){
  const rows=[y1+240,y1+620,y1+1000];
  rows.forEach(ry=>{
    const cx=(x1+x2)/2;
    desk(cx,ry,1.8,dir? 0 : Math.PI);
    officeChair(cx, ry + (dir? 0.7 : -0.7), dir? Math.PI : 0);
    if(dir){ shelf(x1+120, ry+260, 1.4,0.35,0,4); potPlant(x2-60, ry+40, 1.1); }
    else { shelf(x2-120, ry-260, 1.4,0.35,Math.PI,4); potPlant(x1+60, ry-40, 1.1); }
  });
}
workspace(142,458,414,1273,true);
workspace(1585,457,1857,1273,false);
ceilFan(278,780); ceilFan(1721,780);
pendant(278,300,2.3,0x2b2f34,0.24); pendant(1721,300,2.3,0x2b2f34,0.24);

// garden feature benches already placed; Bappa shrine
function bappaTemple(x,y){
  const g=at(x,y,.06);
  const add=(geo,c,px,py,pz,o)=>{ const m=new T.Mesh(geo,M(c,o)); m.position.set(px,py,pz); m.castShadow=m.receiveShadow=true; g.add(m); return m; };
  add(new T.BoxGeometry(2.0,0.12,1.5),0xd9c9a3,0,0.06,0);
  add(new T.BoxGeometry(1.7,0.12,1.25),0xe4d5b3,0,0.18,0);
  add(new T.BoxGeometry(1.5,0.12,1.1),0xd9c9a3,0,0.3,0);
  add(new T.BoxGeometry(1.0,0.7,0.8),0xf3e6c8,0,0.72,0);
  [[-0.55,0.42],[0.55,0.42],[-0.55,-0.42],[0.55,-0.42]].forEach(([a,b])=>add(new T.CylinderGeometry(0.06,0.06,0.7,10),0xe8d9b5,a,0.72,b));
  for(let i=0;i<6;i++) add(new T.CylinderGeometry(0.42-i*0.062,0.5-i*0.062,0.17,18), i%2?0xe8a15a:0xf0d9a8, 0,1.22+i*0.17,0);
  add(new T.SphereGeometry(0.1,12,10),0xd4a24a,0,2.4,0);
  add(new T.CylinderGeometry(0.012,0.012,0.5,6),0x555555,0,2.65,0);
  const flag=add(new T.BoxGeometry(0.22,0.12,0.01),0xff7a00,0.12,2.82,0);
  // idol
  add(new T.BoxGeometry(0.8,0.16,0.6),0xd9c9a3,0,0.86,0);
  const idol=add(new T.ConeGeometry(0.24,0.7,16),0xe8602c,0,1.28,0); idol.rotation.z=0.08;
  add(new T.SphereGeometry(0.15,14,12),0xf0b24a,0,1.66,0);
  // lamps
  [[-0.9,0.6],[0.9,0.6]].forEach(([a,b])=>{ add(new T.CylinderGeometry(0.03,0.03,1.0,8),0xd9772b,a,0.5,b);
    add(new T.SphereGeometry(0.07,10,8),0xffe27a,a,0.95,b,{emissive:0xffd070,emissiveIntensity:1.2}); });
  lazy((t)=>{ flag.rotation.y = Math.sin(t*0.002)*0.4; });
}
bappaTemple(700,700);
L('Bappa Temple',700,700,2.9,1.9);

//==============================================================
// VEHICLES  (parked cars + one car that drives in through the gate)
//==============================================================
function car(bodyColor, brake){
  const g = new T.Group();
  const Lz = 4.42, Wx = 1.86;
  const body  = M(bodyColor,{metalness:0.55, roughness:0.3, envMapIntensity:1.3});
  const glass = M(0x0e141b,{metalness:0.4, roughness:0.06, transparent:true, opacity:0.86, envMapIntensity:1.8});
  const trim  = M(0x14171b,{roughness:0.55, metalness:0.35});
  LB(g, Wx, 0.52, Lz, body, 0, 0.62, 0);
  LB(g, Wx*0.96, 0.3, Lz*0.96, body, 0, 0.94, -0.02);
  LB(g, Wx*0.84, 0.5, Lz*0.44, glass, 0, 1.2, -0.12);
  LB(g, Wx*0.78, 0.09, Lz*0.4, body, 0, 1.45, -0.12);
  const wm = M(0x191c20,{roughness:0.9}), rim = M(0xcfd3d7,{metalness:0.9, roughness:0.25});
  const wheel=(x,z)=>{ const w=new T.Mesh(new T.CylinderGeometry(0.35,0.35,0.24,20),wm); w.rotation.z=Math.PI/2; w.position.set(x,0.35,z); w.castShadow=true; g.add(w);
    const r=new T.Mesh(new T.CylinderGeometry(0.2,0.2,0.26,16),rim); r.rotation.z=Math.PI/2; r.position.set(x*1.03,0.35,z); g.add(r); };
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>wheel(a*(Wx/2-0.03), b*(Lz/2-0.95)));
  const hl = new T.PointLight(0xffe6a8, 0.5, 7); hl.position.set(0,0.7,Lz/2+0.3); g.add(hl);
  [-1,1].forEach(s=>{
    LB(g,0.36,0.15,0.06, M(0xfff4d6,{emissive:0xffeeb0,emissiveIntensity:0.7,roughness:0.3}), s*0.55,0.78, Lz/2-0.01);
    LB(g,0.36,0.15,0.06, M(0xd0392a,{emissive:0xff2a1a,emissiveIntensity:brake?1.8:0.5,roughness:0.35}), s*0.55,0.78, -Lz/2+0.01);
  });
  LB(g, Wx*0.66, 0.16, 0.05, trim, 0, 0.66, Lz/2);
  LB(g, Wx, 0.13, 0.16, trim, 0, 0.46, Lz/2-0.05);
  LB(g, Wx, 0.13, 0.16, trim, 0, 0.46, -Lz/2+0.05);
  LB(g, 0.46, 0.13, 0.03, M(0xf3f3ec,{roughness:0.5}), 0, 0.54, Lz/2+0.02);
  return g;
}
function carAt(x,y,ry,c,b){ const g=car(c,b); g.position.set(X(x),0,Z(y)); g.rotation.y=ry; scene.add(g); return g; }
carAt(1330, 248, Math.PI/2, 0x27507d);      // parked in the parking bay
carAt(1000, 620, Math.PI,   0x9aa0a6);      // parked on the driveway
// a car that drives in through the gate and parks (one-way, no infinite loop)
(function(){
  const pts=[[1000,-95],[1000,140],[1075,205],[1240,225],[1420,235],[1420,300]];
  const curve = new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(X(p[0]),0,Z(p[1]))), false,'catmullrom',0.5);
  const c2 = car(0x2f3b46,false); scene.add(c2);
  const len = curve.getLength(); let u = 0, parked = false;
  // final parking pose (just past the last point, facing into the bay)
  const endPt = curve.getPointAt(1), endTg = curve.getTangentAt(1);
  const endRot = Math.atan2(endTg.x, endTg.z);
  lazy((t,dt)=>{
    if(parked) return;
    dt=dt||0.016; u = Math.min(1, u + (6.0*dt)/len);
    const p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    c2.position.set(p.x, 0, p.z); c2.rotation.y = Math.atan2(tg.x, tg.z);
    if(u>=1){ parked = true; c2.position.copy(endPt); c2.rotation.y = endRot; }
  });
})();

//==============================================================
// WALKTHROUGH  ·  first-person controller
//==============================================================
const RAD = 26;                       // player radius in plan units (0.26 m)
function blocked(px,py){
  for(let i=0;i<walls.length;i++){ const w=walls[i];
    if(px>w[0]-RAD && px<w[2]+RAD && py>w[1]-RAD && py<w[3]+RAD) return true; }
  return false;
}
const walk = { px:1000, py:650, yaw:Math.PI, pitch:-0.05, bob:0 };

// room identification
const ROOMS = [
  {n:'Entrance Foyer', x1:890, y1:740, x2:1110, y2:826},
  {n:'Function Hall',  x1:1110,y1:580, x2:1585,y2:826},
  {n:'Master Bedroom', x1:414, y1:826, x2:690, y2:1022},
  {n:'Washroom',       x1:690, y1:826, x2:820, y2:1022},
  {n:'Living Room',    x1:820, y1:826, x2:1320,y2:1022},
  {n:'Washroom',       x1:1480,y1:826, x2:1585,y2:930},
  {n:'Bedroom 2',      x1:1320,y1:826, x2:1585,y2:1022},
  {n:'Pond Courtyard', x1:414, y1:1022,x2:651, y2:1273},
  {n:'Guest Bedroom',  x1:651, y1:1022,x2:870, y2:1273},
  {n:'Dining',         x1:870, y1:1022,x2:1085,y2:1273},
  {n:'Kitchen',        x1:1085,y1:1022,x2:1400,y2:1273},
  {n:'Store',          x1:1400,y1:1022,x2:1585,y2:1273},
  {n:'Garden',         x1:414, y1:142, x2:890, y2:580},
  {n:'Temple Courtyard',x1:414,y1:580, x2:890, y2:826},
  {n:'Parking',        x1:1110,y1:142, x2:1585,y2:352},
  {n:'Swimming Pool',  x1:1110,y1:352, x2:1585,y2:580},
  {n:'Driveway',       x1:890, y1:142, x2:1110,y2:826},
  {n:'West Studio',    x1:142, y1:458, x2:414, y2:1273},
  {n:'East Studio',    x1:1585,y1:457, x2:1857,y2:1273}
];
function roomAt(px,py){
  for(const r of ROOMS){ if(px>=r.x1&&px<=r.x2&&py>=r.y1&&py<=r.y2) return r.n; }
  if(py<142) return 'Main Gate';
  return 'Grounds';
}
let curRoom='';
function setRoom(n){ if(n!==curRoom){ curRoom=n; const e=$('roomname'); if(e) e.textContent=n; } }

const keys={};
addEventListener('keydown', e=>{
  const k=e.key.toLowerCase(); keys[k]=true;
  if(k==='arrowup'||k==='arrowdown'||k==='arrowleft'||k==='arrowright'||k===' ') e.preventDefault();
  if(k==='f') toggleFull();
  if(k==='v'){ setMode(view.mode==='walk'?'overview':'walk'); }
  if(k==='escape'){ document.querySelectorAll('.panel.open').forEach(p=>p.classList.remove('open')); $('veil').classList.remove('on'); closeBlueprint(); }
});
addEventListener('keyup', e=>{ keys[e.key.toLowerCase()]=false; });
addEventListener('blur', ()=>{ for(const k in keys) keys[k]=false; joy.active=false; joy.x=joy.y=0; });

// joystick
const joyEl=$('joy'), joyH=joyEl?joyEl.firstElementChild:null, joy={active:false,x:0,y:0};
function joyMove(e){
  const r=joyEl.getBoundingClientRect();
  let x=(e.clientX-(r.left+r.width/2))/(r.width*0.5), y=(e.clientY-(r.top+r.height/2))/(r.height*0.5);
  const m=Math.hypot(x,y); if(m>1){ x/=m; y/=m; }
  joy.x=x; joy.y=y; joy.active = Math.hypot(x,y)>0.16;
  if(joyH) joyH.style.transform='translate('+(x*r.width*0.27)+'px,'+(y*r.height*0.27)+'px)';
}
if(joyEl){
  joyEl.addEventListener('pointerdown', e=>{ joy.active=true; try{joyEl.setPointerCapture(e.pointerId);}catch(_){} joyMove(e); e.preventDefault(); });
  joyEl.addEventListener('pointermove', e=>{ if(joy.active && e.buttons) joyMove(e); });
  const end=()=>{ joy.active=false; joy.x=joy.y=0; if(joyH) joyH.style.transform=''; };
  joyEl.addEventListener('pointerup', end); joyEl.addEventListener('pointercancel', end);
}

function updateWalk(dt){
  let f=0,s=0;
  if(keys['w']||keys['arrowup'])   f+=1;
  if(keys['s']||keys['arrowdown']) f-=1;
  if(keys['d']||keys['arrowright'])s+=1;
  if(keys['a']||keys['arrowleft']) s-=1;
  if(joy.active){ f += -joy.y; s += joy.x; }
  const mag=Math.hypot(f,s); if(mag>1){ f/=mag; s/=mag; }
  const moving = mag>0.02;
  const sp = CFG.speed;
  const yaw = walk.yaw;
  const fx=-Math.sin(yaw), fz=-Math.cos(yaw), rx=Math.cos(yaw), rz=-Math.sin(yaw);
  const dx=(fx*f+rx*s)*sp*dt*100, dy=(fz*f+rz*s)*sp*dt*100;
  if(!blocked(walk.px+dx, walk.py+dy)){ walk.px+=dx; walk.py+=dy; }
  else { if(!blocked(walk.px+dx, walk.py)) walk.px+=dx; if(!blocked(walk.px, walk.py+dy)) walk.py+=dy; }
  walk.px=clamp(walk.px,-160,2140); walk.py=clamp(walk.py,-160,1420);
  walk.bob += dt*(moving?9.5:0);
  const eye = CFG.eye + 0.85 + (CFG.bob && moving ? Math.sin(walk.bob)*0.035 : 0);
  cam.position.set(X(walk.px), eye, Z(walk.py));
  cam.rotation.set(walk.pitch, walk.yaw, 0);
  setRoom(roomAt(walk.px, walk.py));
}

//==============================================================
// CINEMATIC TOUR  ·  smooth arc-length camera path
//==============================================================
const TOUR = [
  [1000,-40,8.0,'Main Gate'],[1000,200,4.5,'Driveway'],[640,250,3.2,'Garden'],[700,690,2.7,'Temple Courtyard'],
  [605,812,2.1,'Master Bedroom'],[552,905,1.75,'Master Bedroom'],[690,918,1.7,'Washroom'],[500,1000,1.85,'Pond Courtyard'],
  [532,1148,1.75,'Pond Courtyard'],[500,1000,1.85,'Master Bedroom'],[605,812,2.1,'Temple Courtyard'],[1000,652,2.5,'Driveway'],
  [1000,790,1.72,'Entrance Foyer'],[1000,905,1.72,'Living Room'],[975,1016,1.72,'Dining'],[1245,1130,1.72,'Kitchen'],
  [1400,1130,1.72,'Store'],[1085,1130,1.72,'Kitchen'],[975,1122,1.72,'Dining'],[870,1120,1.72,'Guest Bedroom'],
  [760,1140,1.72,'Guest Bedroom'],[870,1120,1.72,'Dining'],[1000,1000,1.72,'Living Room'],[1250,950,1.72,'Living Room'],
  [1320,947,1.72,'Bedroom 2'],[1420,960,1.72,'Bedroom 2'],[1535,945,1.7,'Washroom'],[1420,960,1.72,'Bedroom 2'],
  [1250,950,1.72,'Living Room'],[1000,905,1.72,'Living Room'],[1000,790,1.72,'Entrance Foyer'],[1000,690,2.4,'Driveway'],
  [1110,685,2.0,'Function Hall'],[1347,700,2.2,'Function Hall'],[1000,650,2.6,'Driveway'],[1000,470,2.6,'Swimming Pool'],
  [1347,466,2.4,'Swimming Pool'],[1347,250,2.4,'Parking'],[1000,650,2.6,'Driveway'],[470,690,2.6,'Temple Courtyard'],
  [278,780,2.0,'West Studio'],[1500,760,2.6,'Function Hall'],[1721,780,2.0,'East Studio'],[1347,466,3.0,'Swimming Pool'],
  [1000,120,9.0,'Dream House']
];
let tourCurve=null, tourKf=[];
const tour = { on:false, paused:false, u:0 };
function buildTour(){
  if(tourCurve) return;
  const v = TOUR.map(p=>new T.Vector3(X(p[0]), p[2], Z(p[1])));
  tourCurve = new T.CatmullRomCurve3(v, false, 'catmullrom', 0.5);
  const cl=[0]; let acc=0;
  for(let i=1;i<v.length;i++){ acc+=v[i].distanceTo(v[i-1]); cl.push(acc); }
  tourKf = cl.map(c=>c/acc);
}
function startTour(){
  buildTour();
  tour.on=true; tour.paused=false; tour.u=0;
  $('t-pause').classList.remove('on');
  setMode('tour');
  toast('Cinematic tour started');
}
function stopTour(){ tour.on=false; setMode('overview'); }
function updateTour(dt){
  if(tour.paused) return;
  const base = 90;                               // seconds at speed 1
  tour.u += (CFG.tspeed * dt) / base;
  let idx=0;
  for(let i=0;i<tourKf.length;i++){ if(tour.u>=tourKf[i]-1e-6) idx=i; }
  if(tour.u>=1){
    tour.u=1;
    const p=tourCurve.getPointAt(1); cam.position.copy(p);
    const tg=tourCurve.getTangentAt(1); cam.lookAt(p.x+tg.x, p.y+tg.y, p.z+tg.z);
    _tourHud(idx,1); stopTour(); toast('Tour complete'); return;
  }
  const p = tourCurve.getPointAt(tour.u);
  const la = tourCurve.getPointAt(Math.min(tour.u+0.02,1));
  cam.position.copy(p);
  if(la.distanceToSquared(p) > 1e-6) cam.lookAt(la); else { const tg=tourCurve.getTangentAt(tour.u); cam.lookAt(p.x+tg.x,p.y+tg.y,p.z+tg.z); }
  _tourHud(idx, tour.u);
}
function _tourHud(idx,u){
  const nm = TOUR[Math.min(idx,TOUR.length-1)][3];
  $('t-room').textContent = nm;
  $('t-step').textContent = 'Step '+(idx+1)+' / '+TOUR.length;
  $('tprog').firstElementChild.style.width = (u*100).toFixed(1)+'%';
  setRoom(nm);
}

//==============================================================
// VIEW MODES  ·  overview / walk / tour
//==============================================================
const view = { mode:'overview', orb:{ yaw:0.62, pitch:0.42, dist:16.5, auto:5 }, tgt:new T.Vector3(X(1000),1.5,Z(905)) };
function setMode(m){
  view.mode = m;
  document.body.classList.toggle('walking', m==='walk');
  document.body.classList.toggle('touring', m==='tour');
  $('d-walk').classList.toggle('on', m==='walk');
  $('d-tour').classList.toggle('on', m==='tour');
  $('d-rooms').classList.remove('on'); $('d-set').classList.remove('on');
  if(m==='walk'){ setRoom(roomAt(walk.px, walk.py)); }
  else if(m==='overview'){ setRoom('Overview'); }
}
function updateOverview(dt){
  const o=view.orb, t=view.tgt;
  if(o.auto>0) o.auto-=dt; else o.yaw += 0.045*dt;
  cam.position.set(
    t.x + Math.cos(o.pitch)*Math.sin(o.yaw)*o.dist,
    t.y + Math.sin(o.pitch)*o.dist,
    t.z + Math.cos(o.pitch)*Math.cos(o.yaw)*o.dist
  );
  cam.lookAt(t);
  if(cam.fov!==CFG.fov){ cam.fov=CFG.fov; cam.updateProjectionMatrix(); }
}
function resetView(){ view.orb.yaw=0.62; view.orb.pitch=0.42; view.orb.dist=16.5; view.orb.auto=4; view.tgt.set(X(1000),1.5,Z(905)); }
function topView(){ view.orb.yaw=0.001; view.orb.pitch=1.5; view.orb.dist=21; view.orb.auto=8; view.tgt.set(X(1000),0,Z(905)); }

// pointer look (drag) + pinch zoom
const el = renderer.domElement;
const look = { active:false, id:-1, x:0, y:0 };
el.addEventListener('pointerdown', e=>{
  if(look.active) return;
  look.active=true; look.id=e.pointerId; look.x=e.clientX; look.y=e.clientY;
  try{ el.setPointerCapture(e.pointerId); }catch(_){}
});
el.addEventListener('pointermove', e=>{
  if(!look.active || e.pointerId!==look.id) return;
  const dx=e.clientX-look.x, dy=e.clientY-look.y; look.x=e.clientX; look.y=e.clientY;
  if(view.mode==='walk'){ const k=0.0026*CFG.look; walk.yaw -= dx*k; walk.pitch -= dy*k*(CFG.invert?-1:1); walk.pitch=clamp(walk.pitch,-1.2,1.2); }
  else if(view.mode==='overview'){ view.orb.yaw -= dx*0.005; view.orb.pitch = clamp(view.orb.pitch + dy*0.005, -0.12, 1.5); view.orb.auto=3; }
});
const lookEnd = e=>{ if(look.active && (!e || e.pointerId===look.id)) look.active=false; };
el.addEventListener('pointerup', lookEnd); el.addEventListener('pointercancel', ()=>{ look.active=false; });
let pinch0=0;
el.addEventListener('touchmove', e=>{
  if(e.touches.length>=2){
    const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX, e.touches[0].clientY-e.touches[1].clientY);
    if(pinch0){ CFG.fov=clamp(CFG.fov*(pinch0/d),55,95); cam.fov=CFG.fov; cam.updateProjectionMatrix(); }
    pinch0=d; e.preventDefault();
  }
}, {passive:false});
el.addEventListener('touchend', ()=>{ pinch0=0; });
addEventListener('wheel', e=>{ if(view.mode==='overview'){ view.orb.dist=clamp(view.orb.dist*(1+Math.sign(e.deltaY)*0.1),5,70); view.orb.auto=3; } }, {passive:true});
addEventListener('resize', ()=>{ cam.aspect=innerWidth/innerHeight; cam.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight); });

//==============================================================
// TIME OF DAY · QUALITY · ENVIRONMENT
//==============================================================
const TOD = [
  { name:'Day',    sky:['#8cc4ef','#dcecfb'], sun:[ -600,900,500], c:0xfff2dd, si:2.2, hi:0.55, ai:0.18, fog:0xcfe3f5, fd:0.0016, ex:1.02, bg:0xbfd8ef },
  { name:'Sunset', sky:['#f2a35e','#f7dcb6'], sun:[-1000,260,300], c:0xffb066, si:1.7, hi:0.42, ai:0.16, fog:0xe6b184, fd:0.0024, ex:1.06, bg:0xe7b487 },
  { name:'Night',  sky:['#0a1730','#1c3452'], sun:[ -400,600,-500], c:0x9fb6e0, si:0.45,hi:0.30, ai:0.12, fog:0x0c1726, fd:0.0030, ex:1.15, bg:0x0d1a2c }
];
const sunDir = new T.Vector3(-0.5,0.75,0.42);
let envTex = null;
function updateSun(){
  const c = new T.Vector3(X(1000), 0, Z(950));
  sun.target.position.copy(c);
  sun.position.copy(c).addScaledVector(sunDir, 36);
  sun.target.updateMatrixWorld();
}
function applyTOD(i){
  CFG.tod = i|0; const p = TOD[CFG.tod];
  const sky = skyCanvas(p.sky[0], p.sky[1], 1, [0.5, 0.30]);
  const env = buildEnv(sky);
  if(envTex && envTex.dispose) envTex.dispose();
  envTex = env;
  scene.environment = CFG.env ? envTex : null;
  scene.background = new T.Color(p.bg);
  if(scene.background.convertSRGBToLinear) scene.background.convertSRGBToLinear();
  scene.fog = new T.FogExp2(p.fog, p.fd);
  sun.color.set(p.c); if(sun.color.convertSRGBToLinear) sun.color.convertSRGBToLinear();
  sun.intensity = p.si;
  sunDir.set(p.sun[0], p.sun[1], p.sun[2]).normalize();
  hemi.intensity = p.hi; amb.intensity = p.ai;
  renderer.toneMappingExposure = p.ex;
  renderer.toneMapping = (CFG.tod===2) ? T.NoToneMapping : T.ACESFilmicToneMapping;
  updateSun();
}
function applyQuality(q){
  CFG.qual = q;
  const pr = q==='high' ? Math.min(devicePixelRatio||1,2) : q==='med' ? Math.min(devicePixelRatio||1,1.5) : 1;
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight);
  const size = q==='high'?2048 : q==='med'?1024 : 512;
  sun.shadow.mapSize.set(size,size);
  if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; }
  applyShadows(CFG.shadows && q!=='low');
}
function applyShadows(on){
  CFG.shadows = !!on;
  renderer.shadowMap.enabled = CFG.shadows;
  sun.castShadow = CFG.shadows;
  renderer.shadowMap.needsUpdate = true;
}
function applyReflections(on){ CFG.env = !!on; scene.environment = CFG.env ? envTex : null; }
function setRoofVis(on){ CFG.roof = !!on; roof.visible = CFG.roof; }
function setLabelVis(on){ CFG.labels = !!on; labels.forEach(s=>s.visible = CFG.labels); }

const WALL_COLORS = ['#f0e9dc','#e7d9c4','#dfe7ea','#e8e0d0','#f3e6d0','#d9e3d6'];
function applyWall(hex){ CFG.wall = hex; setWallColor(hex); }

//==============================================================
// SMALL UI UTILITIES
//==============================================================
let toastT=0;
function toast(m){ const t=$('toast'); t.textContent=m; t.classList.add('on'); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('on'),2200); }
function toggleFull(){
  const d=document;
  if(!d.fullscreenElement && !d.webkitFullscreenElement){
    (d.documentElement.requestFullscreen||d.documentElement.webkitRequestFullscreen||function(){}).call(d.documentElement);
  } else {
    (d.exitFullscreen||d.webkitExitFullscreen||function(){}).call(d);
  }
}

//==============================================================
// MAIN LOOP
//==============================================================
let lastT = 0;
function frame(now){
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT)/1000 || 0.016); lastT = now;
  for(let i=0;i<animated.length;i++) animated[i](now, dt);
  if(view.mode==='walk') updateWalk(dt);
  else if(view.mode==='tour') updateTour(dt);
  else updateOverview(dt);
  renderer.render(scene, cam);
}

//==============================================================
// SETTINGS STATE + PERSISTENCE
//==============================================================
const DEF = { tod:0, roof:true, labels:true, wall:'#f0e9dc', qual:'high', shadows:true, env:true,
  speed:2.2, look:1, eye:0.85, fov:70, bob:false, invert:false, joyRight:false, tspeed:2.0 };
let CFG = Object.assign({}, DEF);
try{ const s = JSON.parse(localStorage.getItem('dreamhouse')||'null'); if(s) CFG = Object.assign(CFG, s); }catch(_){}
function save(){ try{ localStorage.setItem('dreamhouse', JSON.stringify(CFG)); }catch(_){} }

//==============================================================
// BLUEPRINT  ·  inline SVG drawings (identical layout to the 3D model)
//==============================================================
const BP = (function(){
  const TH = 8;                                   // wall thickness (plan units)
  const HOUSE_WALLS = [
    [414,826,890,826,[[430,490,'w'],[560,650,'d']]],
    [1110,826,1585,826,[[1120,1200,'w']]],
    [890,760,890,826,null],[1110,760,1110,826,null],
    [890,760,1110,760,[[945,1055,'d']]],
    [414,826,414,1273,[[860,970,'w'],[1080,1180,'w']]],
    [414,1273,1585,1273,[[700,820,'w'],[930,1020,'w'],[1190,1300,'w'],[1450,1530,'w']]],
    [1585,580,1585,1273,[[648,762,'w'],[945,1010,'w'],[1120,1205,'w']]],
    [1110,580,1585,580,[[1175,1265,'w'],[1335,1425,'w'],[1465,1555,'w']]],
    [1110,580,1110,826,[[640,730,'d']]],
    [414,1022,1585,1022,[[455,545,'d'],[920,1040,'o'],[1100,1190,'o']]],
    [690,826,690,1022,[[880,960,'d']]],
    [820,826,820,1022,null],
    [1320,826,1320,1022,[[905,990,'d']]],
    [1480,826,1480,930,null],
    [1480,930,1585,930,[[1495,1575,'d']]],
    [651,1022,651,1273,null],
    [870,1022,870,1273,[[1085,1170,'d']]],
    [1085,1022,1085,1273,[[1055,1165,'o']]],
    [1400,1022,1400,1273,[[1095,1180,'d']]]
  ];
  const ROOM_BOX = [
    ['Master Bedroom',414,826,690,1022],['Washroom',690,826,820,1022],['Living Room',820,826,1320,1022],
    ['Entrance Foyer',890,740,1110,826],['Bedroom 2',1320,826,1585,1022],['Washroom',1480,826,1585,930],
    ['Pond Courtyard',414,1022,651,1273],['Guest Bedroom',651,1022,870,1273],['Dining',870,1022,1085,1273],
    ['Kitchen',1085,1022,1400,1273],['Store',1400,1022,1585,1273],['Function Hall',1110,580,1585,826]
  ];
  const SITE_BOX = [
    ['Garden',414,142,890,580,'g'],['Bappa Temple Court',414,580,890,826,'p'],['Driveway',890,142,1110,826,'p'],
    ['Parking',1110,142,1585,352,'p'],['Swimming Pool',1110,352,1585,580,'w'],['Court',142,1273,414,1273,'p'],
    ['Studio (West)',142,458,414,1273,'p'],['Studio (East)',1585,457,1857,1273,'p']
  ];
  const FURN = [
    // Master Bedroom
    [455,830,180,190],[418,832,40,40],[645,832,40,40],[640,900,45,110],
    // Washroom 1
    [700,850,40,60],[700,950,40,60],[762,832,55,55],
    // Living Room
    [850,845,260,90],[950,975,130,60],[900,1000,300,25],[1150,850,120,150],
    // Entrance Foyer
    [900,744,80,40],
    // Bedroom 2
    [1335,935,160,85],[1330,832,40,45],[1525,940,45,80],
    // Washroom 2
    [1490,835,40,45],[1530,838,50,55],
    // Guest Bedroom
    [690,1050,150,190],[660,1030,140,45],[830,1055,40,110],
    // Dining
    [905,1095,150,150],[880,1075,50,40],[880,1195,50,40],[1055,1075,40,40],[1055,1195,40,40],
    // Kitchen
    [1090,1030,300,60],[1340,1095,52,170],[1150,1170,150,60],[1360,1032,38,58],
    // Store
    [1410,1032,40,230],[1548,1032,35,230],
    // Function Hall
    [1160,620,180,90],[1180,720,140,60],[1420,600,150,150]
  ];
  const ORIENT = 'Helvetica,Arial,sans-serif';

  function wallLayer(list){
    let out='';
    list.forEach(w=>{ const [x1,y1,x2,y2]=w, hz=(y1===y2);
      out += hz ? '<rect x="'+Math.min(x1,x2)+'" y="'+(y1-TH/2)+'" width="'+Math.abs(x2-x1)+'" height="'+TH+'" fill="#141414"/>'
                : '<rect x="'+(x1-TH/2)+'" y="'+Math.min(y1,y2)+'" width="'+TH+'" height="'+Math.abs(y2-y1)+'" fill="#141414"/>';
    });
    list.forEach(w=>{ const [x1,y1,x2,y2,ops]=w; if(!ops) return; const hz=(y1===y2);
      ops.forEach(o=>{ const a=o[0], b=o[1], t=o[2], L=b-a;
        out += hz ? '<rect x="'+a+'" y="'+(y1-TH/2-1)+'" width="'+L+'" height="'+(TH+2)+'" fill="#fff"/>'
                  : '<rect x="'+(x1-TH/2-1)+'" y="'+a+'" width="'+(TH+2)+'" height="'+L+'" fill="#fff"/>';
        if(t==='d'){
          if(hz){ out += '<line x1="'+a+'" y1="'+y1+'" x2="'+a+'" y2="'+(y1+L)+'" stroke="#141414" stroke-width="1.8"/>'
                       + '<path d="M '+a+' '+(y1+L)+' A '+L+' '+L+' 0 0 1 '+(a+L)+' '+y1+'" fill="none" stroke="#141414" stroke-width="1.3"/>'; }
          else  { out += '<line x1="'+x1+'" y1="'+a+'" x2="'+(x1+L)+'" y2="'+a+'" stroke="#141414" stroke-width="1.8"/>'
                       + '<path d="M '+(x1+L)+' '+a+' A '+L+' '+L+' 0 0 0 '+x1+' '+(a+L)+'" fill="none" stroke="#141414" stroke-width="1.3"/>'; }
        } else if(t==='w'){
          if(hz){ out += '<line x1="'+a+'" y1="'+(y1-TH/2)+'" x2="'+b+'" y2="'+(y1-TH/2)+'" stroke="#141414" stroke-width="1.1"/>'
                       + '<line x1="'+a+'" y1="'+(y1+TH/2)+'" x2="'+b+'" y2="'+(y1+TH/2)+'" stroke="#141414" stroke-width="1.1"/>'
                       + '<line x1="'+a+'" y1="'+y1+'" x2="'+b+'" y2="'+y1+'" stroke="#141414" stroke-width="0.8"/>'; }
          else  { out += '<line x1="'+(x1-TH/2)+'" y1="'+a+'" x2="'+(x1-TH/2)+'" y2="'+b+'" stroke="#141414" stroke-width="1.1"/>'
                       + '<line x1="'+(x1+TH/2)+'" y1="'+a+'" x2="'+(x1+TH/2)+'" y2="'+b+'" stroke="#141414" stroke-width="1.1"/>'
                       + '<line x1="'+x1+'" y1="'+a+'" x2="'+x1+'" y2="'+b+'" stroke="#141414" stroke-width="0.8"/>'; }
        }
      });
    });
    return out;
  }
  function labels(){
    let out='';
    ROOM_BOX.forEach(r=>{ const cx=(r[1]+r[3])/2, cy=(r[2]+r[4])/2, ar=((r[3]-r[1])*(r[4]-r[2])/10000).toFixed(1);
      out += '<text x="'+cx+'" y="'+(cy-6)+'" text-anchor="middle" font-family="'+ORIENT+'" font-size="30" font-weight="700" fill="#161616">'+r[0]+'</text>';
      out += '<text x="'+cx+'" y="'+(cy+26)+'" text-anchor="middle" font-family="'+ORIENT+'" font-size="21" fill="#555">'+ar+' m² (est.)</text>';
    });
    return out;
  }
  function furn(){
    let out='';
    FURN.forEach(f=>{ if(f[2]>0) out += '<rect x="'+f[0]+'" y="'+f[1]+'" width="'+f[2]+'" height="'+f[3]+'" fill="none" stroke="#9aa0a6" stroke-width="1.4" stroke-dasharray="7 4"/>'; });
    return out;
  }
  function dims(){
    let out='';
    // top dimension (house width)
    out += '<line x1="414" y1="700" x2="1585" y2="700" stroke="#333" stroke-width="1.2"/>';
    out += '<line x1="414" y1="690" x2="414" y2="712" stroke="#333" stroke-width="1.2"/><line x1="1585" y1="690" x2="1585" y2="712" stroke="#333" stroke-width="1.2"/>';
    out += '<text x="999" y="692" text-anchor="middle" font-family="'+ORIENT+'" font-size="22" fill="#333">≈ 11.71 m (est.)</text>';
    // left dimension (house depth)
    out += '<line x1="360" y1="826" x2="360" y2="1273" stroke="#333" stroke-width="1.2"/>';
    out += '<line x1="350" y1="826" x2="372" y2="826" stroke="#333" stroke-width="1.2"/><line x1="350" y1="1273" x2="372" y2="1273" stroke="#333" stroke-width="1.2"/>';
    out += '<text x="352" y="1055" text-anchor="middle" font-family="'+ORIENT+'" font-size="22" fill="#333" transform="rotate(-90 352 1055)">≈ 4.47 m (est.)</text>';
    return out;
  }
  function north(x,y){
    return '<g transform="translate('+x+','+y+')">'
      + '<circle cx="0" cy="0" r="42" fill="#fff" stroke="#141414" stroke-width="1.6"/>'
      + '<path d="M0 -36 L11 8 L0 0 L-11 8 Z" fill="#141414"/>'
      + '<text x="0" y="-48" text-anchor="middle" font-family="'+ORIENT+'" font-size="26" font-weight="700" fill="#141414">N</text></g>';
  }
  function scaleBar(x,y){
    let out = '<g transform="translate('+x+','+y+')" font-family="'+ORIENT+'">';
    for(let i=0;i<4;i++){ out += '<rect x="'+(i*100)+'" y="0" width="100" height="16" fill="'+(i%2?'#141414':'#fff')+'" stroke="#141414" stroke-width="1"/>'; }
    ['0','1','2','3','4 m'].forEach((t,i)=>{ out += '<text x="'+(i*100)+'" y="38" text-anchor="middle" font-size="20" fill="#141414">'+t+'</text>'; });
    out += '</g>';
    return out;
  }
  function legend(x,y){
    const items=[['#141414','Wall (poché)',20],['none','Door + swing',20],['none','Window',20],['#9aa0a6','Furniture (est.)',20]];
    let out = '<g transform="translate('+x+','+y+')" font-family="'+ORIENT+'" font-size="20" fill="#222">';
    out += '<text x="0" y="-14" font-size="22" font-weight="700" fill="#141414">LEGEND</text>';
    const rows=[
      ['<rect x="0" y="4" width="26" height="8" fill="#141414"/>','Wall'],
      ['<path d="M0 26 L0 6 A20 20 0 0 1 20 26" fill="none" stroke="#141414" stroke-width="1.4"/>','Door + swing'],
      ['<rect x="0" y="8" width="26" height="6" fill="#fff" stroke="#141414"/><line x1="0" y1="11" x2="26" y2="11" stroke="#141414"/>','Window'],
      ['<rect x="0" y="4" width="26" height="12" fill="none" stroke="#9aa0a6" stroke-width="1.4" stroke-dasharray="6 4"/>','Furniture (est.)'],
      ['<rect x="0" y="6" width="26" height="6" fill="#cfe8f5" stroke="#2f9fcf"/>','Water / pool']
    ];
    rows.forEach((r,i)=>{ out += '<g transform="translate(0,'+(i*30)+')">'+r[0]+'<text x="40" y="15" fill="#222">'+r[1]+'</text></g>'; });
    out += '</g>';
    return out;
  }
  function titleBlock(x,y,t){
    return '<g transform="translate('+x+','+y+')" font-family="'+ORIENT+'">'
      + '<rect x="0" y="0" width="560" height="150" fill="#fff" stroke="#141414" stroke-width="1.6"/>'
      + '<line x1="0" y1="54" x2="560" y2="54" stroke="#141414" stroke-width="1"/>'
      + '<text x="16" y="36" font-size="28" font-weight="700" fill="#141414">DREAM HOUSE — '+t+'</text>'
      + '<text x="16" y="86" font-size="19" fill="#333">Architectural plan · derived from the live 3D model</text>'
      + '<text x="16" y="112" font-size="18" fill="#333">All dimensions estimated (1 unit = 1 cm). Not for construction.</text>'
      + '<text x="16" y="138" font-size="18" fill="#333">Scale bar = metres · Sheet '+t+'</text>'
      + '</g>';
  }
  function sheet1(){  // SITE PLAN
    const vb='60 -60 1870 1460';
    let b='<rect x="60" y="-60" width="1870" height="1460" fill="#fff"/>';
    // site zones
    SITE_BOX.forEach(z=>{
      const fill = z[5]==='g' ? 'url(#hatchG)' : z[5]==='w' ? '#cfe8f5' : '#f4f2ec';
      b += '<rect x="'+z[1]+'" y="'+z[2]+'" width="'+(z[3]-z[1])+'" height="'+(z[4]-z[2])+'" fill="'+fill+'" stroke="#c9c4b8" stroke-width="1.4"/>';
      b += '<text x="'+((z[1]+z[3])/2)+'" y="'+((z[2]+z[4])/2)+'" text-anchor="middle" font-family="'+ORIENT+'" font-size="26" fill="#666">'+z[0]+'</text>';
    });
    // driveway extras + road
    b += '<rect x="890" y="118" width="220" height="24" fill="#3a3f45"/>';
    // compound wall
    const cw=[[222,142,878,142],[1122,142,1778,142],[142,142,142,1273],[1857,142,1857,1273],[142,1273,1857,1273]];
    cw.forEach(w=>{ b += (w[1]===w[3]) ? '<rect x="'+w[0]+'" y="'+(w[1]-7)+'" width="'+(w[2]-w[0])+'" height="14" fill="#141414"/>'
                                       : '<rect x="'+(w[0]-7)+'" y="'+w[1]+'" width="14" height="'+(w[3]-w[1])+'" fill="#141414"/>'; });
    b += '<text x="500" y="120" text-anchor="middle" font-family="'+ORIENT+'" font-size="24" fill="#333">WICKET</text>';
    b += '<text x="1000" y="120" text-anchor="middle" font-family="'+ORIENT+'" font-size="26" font-weight="700" fill="#333">MAIN GATE</text>';
    b += '<text x="1820" y="120" text-anchor="middle" font-family="'+ORIENT+'" font-size="24" fill="#333">GATE 2</text>';
    // house block (poché + rooms)
    b += wallLayer(HOUSE_WALLS);
    b += labels();
    b += dims();
    // pool water detail
    b += '<rect x="1162" y="397" width="376" height="141" fill="none" stroke="#2f9fcf" stroke-width="1.6"/>';
    // trees markers
    [[520,215],[780,215],[520,455],[780,455],[300,1100],[1700,1100],[700,690]].forEach(p=>{
      b += '<circle cx="'+p[0]+'" cy="'+p[1]+'" r="26" fill="none" stroke="#4f7f34" stroke-width="1.6"/><circle cx="'+p[0]+'" cy="'+p[1]+'" r="8" fill="#4f7f34"/>';
    });
    b += north(1760, 60);
    b += scaleBar(1240, 1330);
    b += legend(820, 1180);
    b += titleBlock(1220, 1150, 'Site Plan');
    // property dims
    b += '<text x="999" y="86" text-anchor="middle" font-family="'+ORIENT+'" font-size="22" fill="#333">≈ 17.15 m (est.)</text>';
    b += '<text x="96" y="700" text-anchor="middle" font-family="'+ORIENT+'" font-size="22" fill="#333" transform="rotate(-90 96 700)">≈ 11.31 m (est.)</text>';
    return {vb:vb, body:b, name:'Site Plan'};
  }
  function sheet2(){  // GROUND FLOOR PLAN
    const vb='330 660 1330 700';
    let b='<rect x="330" y="660" width="1330" height="700" fill="#fff"/>';
    b += furn();
    b += wallLayer(HOUSE_WALLS);
    b += labels();
    b += dims();
    b += '<rect x="462" y="1078" width="140" height="140" fill="#cfe8f5" stroke="#2f9fcf" stroke-width="1.4"/>';
    b += '<text x="532" y="1155" text-anchor="middle" font-family="'+ORIENT+'" font-size="20" fill="#2f6f8f">pond</text>';
    b += north(1620, 700);
    b += scaleBar(980, 1310);
    b += legend(1340, 1000);
    b += titleBlock(400, 1180, 'Ground Floor');
    return {vb:vb, body:b, name:'Ground Floor Plan'};
  }
  function wrap(sh){
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+sh.vb+'" style="background:#fff">'
      + '<defs><pattern id="hatchG" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="14" stroke="#dcd7ca" stroke-width="2"/></pattern></defs>'
      + '<g id="bpg">'+sh.body+'</g></svg>';
  }
  return { sheets:[null,null], render(i){ return wrap(i===0?sheet1():sheet2()); }, name(i){ return i===0?'Site Plan':'Ground Floor Plan'; } };
})();

const bpState = { i:0, k:1, tx:0, ty:0, w:800, h:600, drag:false, lx:0, ly:0 };
function bpRenderSheet(i){
  bpState.i = i;
  const stage = $('bpstage');
  const sh = BP.render(i);
  stage.innerHTML = sh;
  const svg = stage.querySelector('svg');
  const vb = svg.getAttribute('viewBox').split(/\s+/).map(Number);
  bpState.vw = vb[2]; bpState.vh = vb[3];
  // natural size based on stage
  setTimeout(bpFit, 20);
  $('bp-sheet').textContent = 'Sheet '+(i+1)+' · '+BP.name(i);
  toast(BP.name(i));
}
function bpFit(){
  const stage = $('bpstage'); if(!stage) return;
  const sw = stage.clientWidth, shh = stage.clientHeight;
  const k = Math.min(sw/bpState.vw, shh/bpState.vh) * 0.94;
  bpState.k = k;
  bpState.w = bpState.vw*k; bpState.h = bpState.vh*k;
  bpState.tx = (sw - bpState.w)/2; bpState.ty = (shh - bpState.h)/2;
  bpApply();
}
function bpApply(){
  const svg = $('bpstage').querySelector('svg'); if(!svg) return;
  svg.style.width = bpState.vw+'px'; svg.style.height = bpState.vh+'px';
  svg.style.transform = 'translate('+bpState.tx+'px,'+bpState.ty+'px) scale('+bpState.k+')';
}
function bpZoom(f){ bpState.k = clamp(bpState.k*f, 0.08, 6); bpApply(); }
function openBlueprint(){ $('bp').classList.add('open'); bpRenderSheet(bpState.i); }
function closeBlueprint(){ $('bp').classList.remove('open'); }
(function bpDrag(){
  const stage = $('bpstage'); if(!stage) return;
  stage.addEventListener('pointerdown', e=>{ bpState.drag=true; bpState.lx=e.clientX; bpState.ly=e.clientY; stage.classList.add('drag'); });
  stage.addEventListener('pointermove', e=>{ if(!bpState.drag) return; bpState.tx += e.clientX-bpState.lx; bpState.ty += e.clientY-bpState.ly; bpState.lx=e.clientX; bpState.ly=e.clientY; bpApply(); });
  const end=()=>{ bpState.drag=false; stage.classList.remove('drag'); };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end); stage.addEventListener('pointerleave', end);
  stage.addEventListener('wheel', e=>{ e.preventDefault(); bpZoom(e.deltaY<0?1.12:0.89); }, {passive:false});
})();
function bpPrint(){
  const sh = BP.render(bpState.i);
  const w = window.open('', '_blank');
  if(!w){ toast('Allow pop-ups to print'); return; }
  w.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Dream House — '+BP.name(bpState.i)+'</title>'
    + '<style>@page{size:A4 landscape;margin:8mm}html,body{margin:0;background:#fff}svg{width:100%;height:auto;display:block}</style></head><body>'
    + sh + '</body></html>');
  w.document.close(); w.focus();
  setTimeout(()=>{ try{ w.print(); }catch(_){} }, 400);
}

//==============================================================
// UI WIRING
//==============================================================
function openPanel(id){
  document.querySelectorAll('.panel.open').forEach(p=>p.classList.remove('open'));
  const p = $(id); if(p) p.classList.add('open');
  $('veil').classList.add('on');
  $('d-rooms').classList.toggle('on', id==='p-rooms');
  $('d-set').classList.toggle('on', id==='p-set');
}
function closePanels(){ document.querySelectorAll('.panel.open').forEach(p=>p.classList.remove('open')); $('veil').classList.remove('on'); $('d-rooms').classList.remove('on'); $('d-set').classList.remove('on'); }
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click', closePanels));
$('veil').addEventListener('click', closePanels);

$('d-walk').addEventListener('click', ()=>{ if(view.mode==='walk'){ setMode('overview'); } else { closePanels(); setMode('walk'); toast('Drag to look · WASD / joystick to walk'); } });
$('d-tour').addEventListener('click', ()=>{ if(tour.on) stopTour(); else { closePanels(); startTour(); } });
$('d-rooms').addEventListener('click', ()=>{ if($('p-rooms').classList.contains('open')) closePanels(); else openPanel('p-rooms'); });
$('d-set').addEventListener('click', ()=>{ if($('p-set').classList.contains('open')) closePanels(); else openPanel('p-set'); });
$('d-bp').addEventListener('click', openBlueprint);
$('btn-full').addEventListener('click', toggleFull);

// tour bar
$('t-pause').addEventListener('click', ()=>{ tour.paused=!tour.paused; $('t-pause').classList.toggle('on', tour.paused); toast(tour.paused?'Tour paused':'Tour resumed'); });
$('t-stop').addEventListener('click', ()=>{ stopTour(); toast('Tour stopped'); });
$('t-speed').addEventListener('input', e=>{ CFG.tspeed=+e.target.value; $('t-spv').textContent=CFG.tspeed.toFixed(1)+'×'; if($('c-tspeed')) $('c-tspeed').value=CFG.tspeed; save(); });

// blueprint bar
$('bp-sheet').addEventListener('click', ()=>bpRenderSheet((bpState.i+1)%2));
$('bp-in').addEventListener('click', ()=>bpZoom(1.25));
$('bp-out').addEventListener('click', ()=>bpZoom(0.8));
$('bp-fit').addEventListener('click', bpFit);
$('bp-print').addEventListener('click', bpPrint);
$('bp-close').addEventListener('click', closeBlueprint);

// rooms panel
const JUMP = [
  {n:'Main Gate', s:'Entrance', x:1000, y:100, yaw:Math.PI},
  {n:'Driveway', s:'Arrival court', x:1000, y:470, yaw:Math.PI},
  {n:'Garden', s:'Landscaped lawns', x:650, y:300, yaw:Math.PI*0.55},
  {n:'Temple Courtyard', s:'Bappa shrine', x:700, y:660, yaw:Math.PI/2},
  {n:'Entrance Foyer', s:'Main entry', x:1000, y:800, yaw:Math.PI},
  {n:'Living Room', s:'Family lounge', x:1000, y:930, yaw:Math.PI},
  {n:'Master Bedroom', s:'Private suite', x:552, y:900, yaw:Math.PI*1.2},
  {n:'Washroom', s:'Master bath', x:755, y:930, yaw:0.4},
  {n:'Bedroom 2', s:'With en-suite', x:1420, y:950, yaw:Math.PI*1.5},
  {n:'Guest Bedroom', s:'Guest suite', x:760, y:1140, yaw:0.5},
  {n:'Dining', s:'Formal dining', x:975, y:1150, yaw:Math.PI*1.5},
  {n:'Kitchen', s:'Modern kitchen', x:1245, y:1150, yaw:Math.PI},
  {n:'Store', s:'Utility store', x:1490, y:1150, yaw:Math.PI},
  {n:'Pond Courtyard', s:'Water feature', x:532, y:1140, yaw:0.3},
  {n:'Function Hall', s:'Banquet hall', x:1347, y:700, yaw:Math.PI/2},
  {n:'Parking', s:'Car park', x:1347, y:250, yaw:Math.PI*1.5},
  {n:'Swimming Pool', s:'Pool & deck', x:1347, y:466, yaw:Math.PI*1.5},
  {n:'West Studio', s:'Workspace', x:278, y:780, yaw:0},
  {n:'East Studio', s:'Workspace', x:1721, y:780, yaw:Math.PI}
];
(function buildRooms(){
  const list = $('rmlist'); if(!list) return;
  list.innerHTML = '';
  JUMP.forEach(j=>{
    const b=document.createElement('button');
    b.innerHTML='<b>'+j.n+'</b><span>'+j.s+'</span>';
    b.addEventListener('click', ()=>{ closePanels(); walk.px=j.x; walk.py=j.y; walk.yaw=j.yaw; walk.pitch=-0.05; setMode('walk'); toast('Walking in: '+j.n); });
    list.appendChild(b);
  });
})();

// settings controls
function swWire(id, key, apply){
  const e=$(id);
  const set=(v)=>{ e.classList.toggle('on', !!v); };
  e.addEventListener('click', ()=>{ CFG[key]=!CFG[key]; set(CFG[key]); if(apply) apply(CFG[key]); save(); });
  return set;
}
const swSet = {
  roof: swWire('sw-roof','roof', setRoofVis),
  labels: swWire('sw-lab','labels', setLabelVis),
  sh: swWire('sw-sh','shadows', on=>{ applyShadows(on && CFG.qual!=='low'); }),
  env: swWire('sw-env','env', applyReflections),
  bob: swWire('sw-bob','bob'),
  inv: swWire('sw-inv','invert'),
  jr: swWire('sw-jr','joyRight', on=>{
    const j=$('joy');
    if(on){ j.style.left='auto'; j.style.right='calc(20px + var(--safe-r))'; }
    else { j.style.right='auto'; j.style.left='calc(20px + var(--safe-l))'; }
  })
};
function segWire(id, attr, apply){
  const wrap=$(''+id);
  const btns=[...wrap.querySelectorAll('button')];
  btns.forEach(b=>b.addEventListener('click', ()=>{
    const v=b.getAttribute(attr); btns.forEach(x=>x.classList.toggle('on', x===b)); apply(v); save();
  }));
  return k=>btns.forEach(b=>b.classList.toggle('on', b.getAttribute(attr)===String(k)));
}
const segTod = segWire('tod','data-tod', v=>applyTOD(+v));
const segQual = segWire('qual','data-q', v=>applyQuality(v));

// wall colour swatches
(function(){
  const wrap=$('wc'); if(!wrap) return;
  WALL_COLORS.forEach(h=>{
    const d=document.createElement('div'); d.className='swatch'; d.style.background=h; d.dataset.hex=h; d.title=h;
    d.addEventListener('click', ()=>{ applyWall(h); wrap.querySelectorAll('.swatch').forEach(x=>x.classList.toggle('on', x.dataset.hex===h)); save(); });
    wrap.appendChild(d);
  });
})();

$('b-top').addEventListener('click', ()=>{ closePanels(); setMode('overview'); topView(); });
$('b-reset').addEventListener('click', ()=>{ closePanels(); setMode('overview'); resetView(); });
$('b-tourstart').addEventListener('click', ()=>{ closePanels(); startTour(); });
$('b-restore').addEventListener('click', ()=>{
  CFG = Object.assign({}, DEF); save();
  applyTOD(CFG.tod); applyQuality(CFG.qual); setRoofVis(CFG.roof); setLabelVis(CFG.labels);
  applyShadows(CFG.shadows); applyReflections(CFG.env); applyWall(CFG.wall);
  cam.fov=CFG.fov; cam.updateProjectionMatrix();
  $('joy').style.right='auto'; $('joy').style.left='calc(20px + var(--safe-l))';
  syncSettingsUI(); resetView(); toast('Defaults restored');
});

function sliderWire(id, key, apply){
  const e=$(id);
  e.addEventListener('input', ()=>{ CFG[key]=+e.value; if(apply) apply(+e.value); save(); });
  return v=>{ e.value=v; };
}
const slSet = {
  speed: sliderWire('c-speed','speed'),
  look: sliderWire('c-look','look'),
  eye: sliderWire('c-eye','eye'),
  fov: sliderWire('c-fov','fov', v=>{ cam.fov=v; cam.updateProjectionMatrix(); }),
  tspeed: sliderWire('c-tspeed','tspeed', v=>{ $('t-speed').value=v; $('t-spv').textContent=v.toFixed(1)+'×'; })
};

function syncSettingsUI(){
  segTod(CFG.tod); segQual(CFG.qual);
  swSet.roof(CFG.roof); swSet.labels(CFG.labels); swSet.sh(CFG.shadows);
  swSet.env(CFG.env); swSet.bob(CFG.bob); swSet.inv(CFG.invert); swSet.jr(CFG.joyRight);
  slSet.speed(CFG.speed); slSet.look(CFG.look); slSet.eye(CFG.eye); slSet.fov(CFG.fov); slSet.tspeed(CFG.tspeed);
  $('t-speed').value=CFG.tspeed; $('t-spv').textContent=(+CFG.tspeed).toFixed(1)+'×';
  document.querySelectorAll('#wc .swatch').forEach(x=>x.classList.toggle('on', x.dataset.hex===CFG.wall));
  if(CFG.joyRight){ $('joy').style.left='auto'; $('joy').style.right='calc(20px + var(--safe-r))'; }
}

//==============================================================
// BOOT
//==============================================================
function startApp(){
  applyWall(CFG.wall);
  applyTOD(CFG.tod);
  applyQuality(CFG.qual);
  setRoofVis(CFG.roof);
  setLabelVis(CFG.labels);
  applyReflections(CFG.env);
  cam.fov = CFG.fov; cam.updateProjectionMatrix();
  syncSettingsUI();
  setMode('overview');
  resetView();
  lastT = performance.now();
  requestAnimationFrame(frame);
  LP(1); LSTAT('Ready');
  requestAnimationFrame(()=>{ setTimeout(()=>{ const L=$('loader'); if(L) L.classList.add('done'); toast('Welcome to Dream House'); }, 350); });
}
try{ startApp(); }catch(err){ LSTAT('Error: '+(err && err.message ? err.message : err)); if(window.console) console.error(err); }
