// Minimal mock of browser + THREE so the app script runs headless and we can enumerate meshes.
const fs = require('fs');
const { JSDOM } = require('jsdom');

// --- DOM mock ---
const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { pretendToBeVisual: true });
global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;
global.devicePixelRatio = 1;
global.innerWidth = 1280; global.innerHeight = 720;
global.requestAnimationFrame = (fn)=>0;
global.performance = { now: ()=>Date.now() };
global.localStorage = { getItem:()=>null, setItem:()=>{} };
global.addEventListener = ()=>{};
global.removeEventListener = ()=>{};
dom.window.requestAnimationFrame = global.requestAnimationFrame;
dom.window.devicePixelRatio = 1;
dom.window.innerWidth=1280; dom.window.innerHeight=720;
dom.window.localStorage = global.localStorage;
dom.window.addEventListener = ()=>{};
dom.window.performance = global.performance;
// ensure $ works by giving lstat/lbar/loader etc minimal elements
['lstat','lbar','loader','brand','topright','roomhud','roomname','dock','p-rooms','rmlist','p-set','bp','bpstage','joy','cross','toast','movetip','veil','tourbar','tprog','t-spv','t-room'].forEach(id=>{
  const e=dom.window.document.createElement('div'); e.id=id; dom.window.document.body.appendChild(e);
});
// lbar needs a firstElementChild
const lbar = dom.window.document.getElementById('lbar');
const i = dom.window.document.createElement('i'); lbar.appendChild(i);
// canvas 2d mock
function makeCanvas(w,h){
  const c = { width:w||256, height:h||256, style:{} };
  const ctx = {
    canvas:c, fillStyle:'', strokeStyle:'', font:'', textAlign:'', textBaseline:'', lineWidth:1, globalAlpha:1,
    fillRect(){}, clearRect(){}, strokeRect(){}, beginPath(){}, moveTo(){}, lineTo(){}, bezierCurveTo(){},
    closePath(){}, fill(){}, stroke(){}, arc(){}, rect(){}, roundRect(){}, fillText(){}, strokeText(){},
    createLinearGradient(){ return {addColorStop(){}}; }, createRadialGradient(){ return {addColorStop(){}}; },
    getImageData(x,y,w,h){ return { data:new Uint8ClampedArray(w*h*4) }; },
    putImageData(){}, save(){}, restore(){}, translate(){}, rotate(){}, scale(){}, setLineDash(){},
  };
  c.getContext = ()=>ctx;
  return c;
}
dom.window.document.createElement = (function(orig){
  return function(tag){
    if(tag==='canvas') return makeCanvas();
    return orig.call(dom.window.document, tag);
  };
})(dom.window.document.createElement);

// --- THREE mock ---
class Vector3 { constructor(x,y,z){this.x=x||0;this.y=y||0;this.z=z||0;} clone(){return new Vector3(this.x,this.y,this.z);} copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;} set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;} multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this;} length(){return Math.hypot(this.x,this.y,this.z);} distanceTo(v){return Math.hypot(this.x-v.x,this.y-v.y,this.z-v.z);} }
class Color { constructor(c){ this.set(c||0); } set(c){ if(typeof c==='number'){ this.r=((c>>16)&255)/255; this.g=((c>>8)&255)/255; this.b=(c&255)/255; } else if(c && c.r!=null){this.r=c.r;this.g=c.g;this.b=c.b;} return this;} getHex(){return (Math.round(this.r*255)<<16)|(Math.round(this.g*255)<<8)|Math.round(this.b*255);} getHexString(){return this.getHex().toString(16).padStart(6,'0');} convertSRGBToLinear(){ this.r=srgb2lin(this.r); this.g=srgb2lin(this.g); this.b=srgb2lin(this.b); return this; } }
function srgb2lin(c){ return c<=0.04045 ? c/12.92 : Math.pow((c+0.055)/1.055,2.4); }
class Texture { constructor(){ this.encoding=0; this.repeat={x:1,y:1,set(x,y){this.x=x;this.y=y;return this;}}; this.offset={x:0,y:0,set(x,y){this.x=x;this.y=y;return this;}}; this.center={x:0,y:0,set(x,y){this.x=x;this.y=y;return this;}}; this.wrapS=0; this.wrapT=0; this.magFilter=0; this.minFilter=0; this.anisotropy=0; this.uuid=Math.random().toString(36); this.image={}; this.needsUpdate=false; this.flipY=true; this.colorSpace=''; } }
class CanvasTexture extends Texture { constructor(c){ super(); this.image=c||{}; } }
class Material { constructor(o){ Object.assign(this,o||{}); this.color = new Color(o&&o.color); this.emissive = o&&o.emissive!=null ? (typeof o.emissive==='number'?new Color(o.emissive):o.emissive) : null; this.map = o&&o.map||null; this.bumpMap=o&&o.bumpMap||null; this.transparent=!!(o&&o.transparent); this.opacity=o&&o.opacity!=null?o.opacity:1; this.roughness=o&&o.roughness!=null?o.roughness:1; this.metalness=o&&o.metalness!=null?o.metalness:0; this.envMapIntensity=o&&o.envMapIntensity!=null?o.envMapIntensity:1; this.side=o&&o.side||0; this.isMaterial=true; this.needsUpdate=false; } }
class MeshStandardMaterial extends Material { constructor(o){ super(o); } }
class MeshBasicMaterial extends Material { constructor(o){ super(o); } }
class SpriteMaterial extends Material { constructor(o){ super(o); } }
class Geometry { constructor(){ this.parameters={}; } }
class BoxGeometry extends Geometry { constructor(w,h,d){ super(); this.parameters={width:w,height:h,depth:d}; this._w=w;this._h=h;this._d=d; } }
class PlaneGeometry extends Geometry { constructor(w,h){ super(); this._w=w;this._h=h; } }
class CylinderGeometry extends Geometry { constructor(rt,rb,h,s){ super(); this._rt=rt;this._rb=rb;this._h=h;this._s=s; } }
class SphereGeometry extends Geometry { constructor(r,w,h){ super(); this._r=r; } }
class ConeGeometry extends Geometry { constructor(r,h,s){ super(); this._r=r;this._h=h; } }
class IcosahedronGeometry extends Geometry { constructor(r,d){ super(); this._r=r; } }
class CircleGeometry extends Geometry { constructor(r,s){ super(); this._r=r; } }
class RingGeometry extends Geometry { constructor(a,b,c,d){ super(); } }

const MESHES = [];
const V3 = Vector3;
const rotObj = ()=>({ x:0,y:0,z:0, order:'XYZ', set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} });
class Mesh { constructor(geo,mat){ this.geometry=geo||{}; this.material=mat||{}; this.position=new V3(); this.rotation=rotObj(); this.scale=new V3(1,1,1); this.castShadow=false; this.receiveShadow=false; this.parent=null; this.isMesh=true; this.renderOrder=0; this.visible=true; this.matrixWorld={elements:new Array(16).fill(0)}; this._id=MESHES.length; MESHES.push(this); }
  add(){} clone(){return this;} lookAt(){} updateMatrix(){} updateMatrixWorld(){} }
class Sprite { constructor(mat){ this.material=mat||{}; this.position=new V3(); this.scale=new V3(1,1,1); this.rotation=rotObj(); this.isSprite=true; this.renderOrder=0; this.parent=null; this.visible=true; this.updateMatrixWorld=function(){}; } }
class Group { constructor(){ this.position=new V3(); this.rotation=rotObj(); this.scale=new V3(1,1,1); this.children=[]; this.parent=null; this.visible=true; this.matrixWorld={elements:new Array(16).fill(0)}; } add(c){ if(c) c.parent=this; this.children.push(c); return this;} traverse(fn){ fn(this); (this.children||[]).forEach(c=>{ if(c.traverse) c.traverse(fn); else fn(c); }); } lookAt(){} updateMatrix(){} updateMatrixWorld(){} getObjectByName(){return null;} remove(){} }
class Scene extends Group { constructor(){ super(); this.background=null; this.fog=null; this.environment=null; } }
class PerspectiveCamera { constructor(fov,aspect,n,f){ this.fov=fov; this.aspect=aspect; this.near=n; this.far=f; this.position=new Vector3(); this.rotation={x:0,y:0,z:0,order:'YXZ'}; this.projectionMatrix={}; this.updateProjectionMatrix=function(){}; } }
class WebGLRenderer { constructor(o){ this.domElement=makeCanvas(); this.capabilities={ isWebGL2:true, getMaxAnisotropy:()=>8 }; this.shadowMap={enabled:false,type:0}; this.outputEncoding=0; this.toneMapping=0; this.toneMappingExposure=1; this.setPixelRatio=function(){}; this.setSize=function(){}; this.render=function(){}; this.dispose=function(){}; } }
class PMREMGenerator { constructor(){ this.fromScene=()=>({texture:new Texture()}); this.compileEquirectangularShader=function(){}; this.dispose=function(){}; } }
class HemisphereLight { constructor(a,b,i){ this.color=new Color(a); this.intensity=i||1; this.position=new Vector3(); } }
class AmbientLight { constructor(c,i){ this.color=new Color(c); this.intensity=i||1; } }
class DirectionalLight { constructor(c,i){ this.color=new Color(c); this.intensity=i||1; this.position=new Vector3(); this.castShadow=false; const cam={left:-10,right:10,top:10,bottom:-10,near:0.1,far:200,updateProjectionMatrix:()=>{}}; this.shadow={camera:cam, mapSize:{x:2048,y:2048,set(x,y){this.x=x;this.y=y;return this;}}, bias:0, radius:1 }; } }
class PointLight { constructor(c,i,d){ this.color=new Color(c); this.intensity=i||1; this.distance=d||0; this.position=new Vector3(); } }
class CatmullRomCurve3 { constructor(pts,closed,tension){ this.points=pts||[]; this.closed=!!closed; this.tension=tension||0.5; } getPointAt(u){ return new Vector3(); } getTangentAt(u){ return new Vector3(); } getLength(){ return 100; } getSpacedPoints(){ return []; } getUtoTmapping(){ return 0; } }
class FogExp2 { constructor(c,d){ this.color=new Color(c); this.density=d; } }
class Path { constructor(){ this.moveTo=()=>this; this.lineTo=()=>this; this.absarc=()=>this; } }
class Shape extends Path { constructor(){ super(); } }
const THREE = {
  sRGBEncoding:1, ACESFilmicToneMapping:1, PCFSoftShadowMap:1, DoubleSide:2,
  Vector3, Color, Texture, CanvasTexture, Material, MeshStandardMaterial, MeshBasicMaterial, SpriteMaterial,
  BoxGeometry, PlaneGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, IcosahedronGeometry, CircleGeometry, RingGeometry,
  Mesh, Sprite, Group, Scene, PerspectiveCamera, WebGLRenderer, PMREMGenerator,
  HemisphereLight, AmbientLight, DirectionalLight, PointLight,
  CatmullRomCurve3, FogExp2, Shape, Path,
  SRGBColorSpace:1, NoColorSpace:0, NoToneMapping:0,
};
global.THREE = THREE;
dom.window.THREE = THREE;

// run app script
const code = fs.readFileSync('_main.js','utf8');
try {
  eval(code);
} catch(e) { console.error('SCRIPT ERROR:', e && e.stack ? e.stack.split('\n').slice(0,6).join('\n') : e); }

// --- analyze meshes ---
console.log('\n=== TOTAL MESHES:', MESHES.length, '===');
// compute bounding size per mesh from geometry params (only boxes for now) and color
const out = [];
MESHES.forEach((m,idx)=>{
  const g = m.geometry;
  let w=0,h=0,d=0, kind='?';
  if(g instanceof BoxGeometry){ w=g._w; h=g._h; d=g._d; kind='box'; }
  else if(g instanceof PlaneGeometry){ w=g._w; h=0.001; d=g._h; kind='plane'; }
  else if(g instanceof CylinderGeometry){ w=Math.max(g._rt,g._rb)*2; h=g._h; d=w; kind='cyl'; }
  else if(g instanceof SphereGeometry){ w=g._r*2; h=w; d=w; kind='sph'; }
  else if(g instanceof ConeGeometry){ w=g._r*2; h=g._h; d=w; kind='cone'; }
  else if(g instanceof IcosahedronGeometry){ w=g._r*2; h=w; d=w; kind='ico'; }
  // account for scale
  const sx=m.scale.x||1, sy=m.scale.y||1, sz=m.scale.z||1;
  w*=sx; h*=sy; d*=sz;
  const diag = Math.hypot(w,h,d);
  let col = 'na';
  try { if(m.material && m.material.color) col='#'+m.material.color.getHexString(); else if(m.material && m.material.map) col='tex'; } catch(e){}
  // name parent chain
  let pname=''; let p=m.parent; let depth=0;
  while(p && depth<3){ pname += (p.type||'grp')+'/'; p=p.parent; depth++; }
  out.push({idx, kind, w:+w.toFixed(2),h:+h.toFixed(2),d:+d.toFixed(2), diag:+diag.toFixed(2), col, px:+m.position.x.toFixed(1), py:+m.position.y.toFixed(1), pz:+m.position.z.toFixed(1), parent:pname});
});
// find long thin brown boxes
const browns = out.filter(o=> o.kind==='box' && o.diag>2 && (o.col.startsWith('#') && (
  parseInt(o.col.slice(1,3),16)>parseInt(o.col.slice(3,5),16) && parseInt(o.col.slice(3,5),16)>=parseInt(o.col.slice(5,7),16)*0.7
)));
console.log('\n--- long brownish boxes (diag>2m) ---');
browns.sort((a,b)=>b.diag-a.diag).slice(0,40).forEach(o=>console.log(JSON.stringify(o)));
console.log('\n--- largest boxes overall (diag>3m) ---');
out.filter(o=>o.diag>3).sort((a,b)=>b.diag-a.diag).slice(0,30).forEach(o=>console.log(JSON.stringify(o)));
