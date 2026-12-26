import * as T from 'three';
import {instrument} from './mechanical/instrument.js';
import {ITEMS} from './mechanical/catalog.js';
import {mechanism} from './mechanical/mechanisms.js';
import {DEFAULTS} from './mechanical/motion.js';
import {createFoley} from './audio-events.js';
import {createFeed} from './scenes/feed.js';
import {pointerToCanvasUV} from './pointer-coordinates.js';
import {resolveSafeRegions,centeredBand,isPointInteractive} from './safe-layout.js';

const ready=dy.deferFeedReady();
const canvas=document.getElementById('game');
const view=instrument(canvas,{exporting:true});
const renderer=view.renderer;renderer.autoClear=false;renderer.setClearColor(0xeeede7,1);
const hudCanvas=document.createElement('canvas'), ctx=hudCanvas.getContext('2d');
hudCanvas.width=720;hudCanvas.height=1560;
function texture(){const t=new T.CanvasTexture(hudCanvas);t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearFilter;t.generateMipmaps=false;return t}
let hudTex=texture();const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,5);cam.position.z=1;
const mat=new T.MeshBasicMaterial({map:hudTex,transparent:true,depthTest:false,depthWrite:false});scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
const prefs={...DEFAULTS}, stockTone=[1,2,1,1,0], stockFinish=[0,1,0,2,0];
const stored=ITEMS.map((_,i)=>({snap:64,inertia:52,finish:stockFinish[i],tone:stockTone[i]}));
Object.assign(prefs,stored[0]);const foley=createFoley(prefs);
let W=390,H=844,dpr=1, regions=null,snap=null,rect={x:0,y:0,s:1},which=0,mode='feed',visible=false,readySent=false,dirty=true,raf=null,last=performance.now(),sim=0,layoutVersion=0,settingsOpen=false,active=null,detail=null,detailLoading=false,touch=new Map(),buttons=[],lastBuzz=-1000,buzzUntil=0,lastHud='',entryPending=false,font='Arial, sans-serif';
const models=ITEMS.map((_,i)=>mechanism(i,prefs,e=>{
  foley.hear(e);
  const n=performance.now();
  if(prefs.haptic&&visible&&n<buzzUntil&&n-lastBuzz>90&&!['slide','creak','wind'].includes(e.kind)&&typeof dy.vibrateShort==='function'){
    lastBuzz=n;try{dy.vibrateShort({})}catch(err){}
  }
  dirty=true;
}));
let m=models[0];const titleNames=['光阑','磁吸推牌','双稳拨杆','弹簧拉栓','翻转泡泡'];
const shortNames=['光阑','磁吸','拨杆','弹簧','泡泡'];
const colors=['#16564f','#bdbdb6','#282932'];
const fg='#222825',sub='#626660',accent='#de5729',green='#174c45';
function cancel(){for(const [id,v] of touch){if(v.drag)m.end(true,id)} touch.clear();buzzUntil=0;m.stop();dirty=true;}
function switchToy(i){if(i===which)return;cancel();Object.assign(stored[which],{snap:prefs.snap,inertia:prefs.inertia,finish:prefs.finish,tone:prefs.tone});which=i;m=models[i];m.time=sim;Object.assign(prefs,stored[i]);foley.prepare(which);dirty=true;lastHud='';}
function centerBand(top,bottom){return centeredBand(top,bottom,regions,null,mode,{gap:8});}
let top=0,bottom=0,metricsY=0,guideY=0,shelfY=0,entryY=0,headY=0;let layoutScale=1;
function layout(){
  W=Math.max(1,window.innerWidth);H=Math.max(1,window.innerHeight);dpr=Math.min(window.devicePixelRatio||1,1.5);
  renderer.setPixelRatio(dpr);renderer.setSize(W,H,false);
  const hw=Math.round(W*dpr),hh=Math.round(H*dpr);
  if(hudCanvas.width!==hw||hudCanvas.height!==hh){hudTex.dispose();hudCanvas.width=hw;hudCanvas.height=hh;hudTex=texture();mat.map=hudTex;mat.needsUpdate=true}
  regions=resolveSafeRegions({left:0,top:0,right:W,bottom:H},snap,mode);
  top=regions.safe.top+4;bottom=regions.safe.bottom-4;const avail=bottom-top;
  layoutScale=Math.max(.68,Math.min(1,avail/520,W/360));
  const k=layoutScale;headY=top+14*k;entryY=bottom-21*k;shelfY=mode==='feed'?entryY-53*k:entryY-5*k;
  metricsY=shelfY-(mode==="detail"?91:49)*k;guideY=metricsY-38*k;
  const modelTop=top+60*k,modelBottom=guideY-4*k;
  const center=(modelTop+modelBottom)/2;
  const band=centerBand(Math.max(modelTop,center-W*.32),Math.min(modelBottom,center+W*.32));
  const safeWidth=Math.min(W*.92,band.width);
  const size=Math.max(110,Math.min((modelBottom-modelTop)*1.42,safeWidth*1.47, W*1.16));
  rect={x:(W-size)/2,y:center-size/2,s:size};
  view.setHitRect({left:rect.x,top:rect.y,width:rect.s,height:rect.s});
  layoutVersion++;dirty=true;lastHud='';
  schedule();
}
function txt(t,x,y,size,color=fg,weight='400',align='center'){ctx.font=weight+' '+Math.round(size)+'px '+font;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(t,x,y);}
function fit(t,x,y,size,max,color=fg,weight='400'){ctx.font=weight+' '+Math.round(size)+'px '+font;while(ctx.measureText(t).width>max&&size>9){size--;ctx.font=weight+' '+Math.round(size)+'px '+font;}txt(t,x,y,size,color,weight);}
function round(x,y,w,h,r,fill,stroke=null){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}}
function button(id,label,x,y,w,h,chosen=false,primary=false){buttons.push({id,x,y,w,h});round(x,y,w,h,Math.min(17,h/2),primary?green:chosen?'#fffdf8':'#dfdfd8',chosen?'#b8bdb4':null);fit(label,x+w/2,y+h/2,Math.min(15,h*.48),w-5,primary?'#fffdf6':chosen?green:sub,chosen||primary?'600':'500');}
function row(ids,labels,y,h,selected=-1){let b=centerBand(y-h/2,y+h/2);let total=Math.min(b.width-8,W*(labels.length===3?.70:.88));let gap=4;let w=(total-gap*(labels.length-1))/labels.length,start=(W-total)/2;
 for(let i=0;i<labels.length;i++)button(ids[i],labels[i],start+i*(w+gap),y-h/2,w,h,i===selected);
}
function renderHud(){
  const key=[layoutVersion,which,m.score,m.metric,prefs.finish,prefs.muted,prefs.haptic,prefs.tone,prefs.snap,prefs.inertia,prefs.volume,settingsOpen,mode,font].join('|');
  if(lastHud===key)return;lastHud=key;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);buttons=[];const k=layoutScale;const center=W/2;
  let b=centerBand(headY-14*k,headY+30*k);fit('方寸 · 指尖解压',center,headY,20*k,b.width-8,fg,'700');
  fit(ITEMS[which].code+'  /  0'+(which+1),center,headY+25*k,12*k,b.width-6,sub,'500');
  const instructions=mode==='feed'?['轻点外圈或中心','轻点换挡','轻点拨动','轻点回弹','轻点泡泡'][which]:ITEMS[which].guide.join('  ·  ');
  b=centerBand(guideY-12*k,guideY+12*k);fit(instructions,center,guideY,14*k,b.width-8,sub,'500');
  b=centerBand(metricsY-20*k,metricsY+21*k);const side=Math.min(72,b.width*.24);
  ctx.fillStyle=accent;ctx.beginPath();ctx.arc(center-side-28*k,metricsY-10*k,3*k,0,Math.PI*2);ctx.fill();
  txt('解压次数',center-side,metricsY-10*k,10*k,sub);txt(String(m.score).padStart(4,'0'),center-side,metricsY+10*k,23*k,fg,'500');
  ctx.strokeStyle='#c8c9c1';ctx.beginPath();ctx.moveTo(center,metricsY-16*k);ctx.lineTo(center,metricsY+18*k);ctx.stroke();
  txt(ITEMS[which].meter,center+side,metricsY-10*k,10*k,sub);txt(String(m.metric),center+side,metricsY+10*k,22*k,fg,'500');
  if(mode==='feed'){
    row(['toy0','toy1','toy2','toy3','toy4'],shortNames,shelfY,36*k,which);
    b=centerBand(entryY-19*k,entryY+19*k);const width=Math.min(224*k,b.width-10);button('entry','解锁完整手感  ›',center-width/2,entryY-19*k,width,38*k,false,true);
  }else{
    row(['toy0','toy1','toy2','toy3','toy4'],shortNames,shelfY-42*k,36*k,which);
    row(['tune','sound','haptic'],['手感设置',prefs.muted?'声音关':'声音开',prefs.haptic?'振动开':'振动关'],shelfY,34*k,-1);
  }
  if(settingsOpen&&mode==='detail'){
    ctx.fillStyle='rgba(21,26,23,.22)';ctx.fillRect(0,0,W,H);buttons=[];const band=centerBand(top+8,bottom-8);const width=Math.min(W*.88,band.width-8,340),height=Math.min(bottom-top-8,370),x=(W-width)/2,y=(top+bottom-height)/2;
    round(x,y,width,height,20,'#fbfaf5','#dddcd1');txt('手感与声音',center,y+25,18,fg,'700');
    row(['tone0','tone1','tone2'],['温润','清脆','厚重'],y+65,34,prefs.tone);
    row(['finish0','finish1','finish2'],['松石绿','钛银','曜石黑'],y+108,34,prefs.finish);
    for(const [key,label,yy] of [['snap','力度',y+158],['inertia','惯性',y+207],['volume','音量',y+256]]){
      txt(label,center-width*.24,yy,13,sub,'600');txt(prefs[key]+'%',center,yy,15,fg);
      button(key+'-', '−',center+width*.08,yy-17,36,34);button(key+'+', '+',center+width*.26,yy-17,36,34);
    }
    const ww=Math.min(160,width-20);button('close','返回玩具',center-ww/2,y+height-48,ww,36,false,true);
  }
  hudTex.needsUpdate=true;
}
function clickButton(id){
  if(id.startsWith('toy')){switchToy(+id.slice(3));return;}
  if(id==='entry'&&!entryPending){entryPending=true;dy.enterDetail().catch(e=>console.warn('detail',String(e))).finally(()=>entryPending=false);return;}
  if(id==='tune'){settingsOpen=true;dirty=true;return;}if(id==='close'){settingsOpen=false;dirty=true;return;}
  if(id==='sound'){prefs.muted=!prefs.muted;foley.silence(prefs.muted);dirty=true;return;}
  if(id==='haptic'){prefs.haptic=!prefs.haptic;dirty=true;return;}
  if(id.startsWith('tone')){prefs.tone=+id.slice(4);foley.prepare(which);dirty=true;return;}
  if(id.startsWith('finish')){prefs.finish=+id.slice(6);dirty=true;return;}
  for(const key of ['snap','inertia','volume'])if(id===key+'-'||id===key+'+'){prefs[key]=Math.max(0,Math.min(100,prefs[key]+(id.endsWith('+')?10:-10)));dirty=true;}
}
function buttonAt(p){return buttons.find(b=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h)}
function modelPoint(p){return view.hit(p.x,p.y)}
function acceptable(p){return isPointInteractive(p,regions,null,mode,{gap:0})}
function tap(p,e){
  const b=buttonAt(p);if(b){clickButton(b.id);return}
  if(settingsOpen||!acceptable(p))return;
  const pt=modelPoint(p);if(!m.hit(pt))return;
  buzzUntil=performance.now()+900;foley.prepare(which);
  m.begin(pt,e.pointerId||0);m.end(false,e.pointerId||0); dirty=true;
}
function detailPointer(type,p,e){
  const id=e.pointerId||0; const prior=touch.get(id);
  if(type==='pointerdown'){
    if(buttonAt(p)){touch.set(id,{x:p.x,y:p.y,button:buttonAt(p).id});return;}
    if(settingsOpen||!acceptable(p)||(touch.size&&which!==4))return;
    const pt=modelPoint(p);if(!m.hit(pt))return;
    buzzUntil=performance.now()+1500;foley.prepare(which);m.begin(pt,id);touch.set(id,{drag:true,x:p.x,y:p.y});dirty=true;
  }else if(prior&&type==='pointermove'&&prior.drag){buzzUntil=performance.now()+1500;prior.pending=p;dirty=true;}
  else if(prior&&(type==='pointerup'||type==='pointercancel')){
    if(prior.drag){if(prior.pending)m.trace(modelPoint(prior.pending),id);m.end(type==='pointercancel',id);buzzUntil=performance.now()+900;}
    else if(type==='pointerup'&&buttonAt(p)?.id===prior.button)clickButton(prior.button);
    touch.delete(id);dirty=true;
  }
}
const app={tap,detailPointer};const feed=createFeed(app);active=feed;
let feedStart=null;
for(const type of ['pointerdown','pointermove','pointerup','pointercancel']){
 canvas.addEventListener(type,e=>{
   if(!visible||!active||active.name!==mode)return;const uv=pointerToCanvasUV(e,canvas);if(!uv)return;
   const p={x:uv.x*W,y:uv.y*H};
   if(mode==='feed'){
     if(type==='pointerdown'){feedStart={x:p.x,y:p.y,id:e.pointerId};return;}
     if(type==='pointercancel'){feedStart=null;return;}
     if(type==='pointermove'){if(feedStart&&Math.hypot(p.x-feedStart.x,p.y-feedStart.y)>12)feedStart=null;return;}
     const start=feedStart;feedStart=null;if(!start||start.id!==e.pointerId||Math.hypot(p.x-start.x,p.y-start.y)>12)return;
   }
   active.pointer(type,p,e);schedule();
 });
}
function syncMode(){
  if(mode==='feed'){active=feed;return;}
  if(detail){active=detail;return;}
  active=null;if(detailLoading)return;detailLoading=true;
  import('./scenes/detail.js').then(mod=>{detail=mod.createDetail(app);if(mode==='detail')active=detail;dirty=true;lastHud='';schedule()}).catch(e=>{console.error('detail load',e);detailLoading=false;});
}
function schedule(){if(visible&&raf===null)raf=requestAnimationFrame(frame)}
function frame(now){
  raf=null;if(!visible)return;const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;sim+=dt;
  for(const [id,t] of touch)if(t.drag&&t.pending){m.trace(modelPoint(t.pending),id);t.pending=null;}
  const isMoving=m.active||m.held; m.advanceTo(sim);
  if(isMoving||dirty||!readySent){
    renderer.setViewport(0,0,W,H);renderer.setScissorTest(false);renderer.clear();
    renderer.setViewport(rect.x,H-rect.y-rect.s,rect.s,rect.s);view.draw(m.frame);
    renderer.setViewport(0,0,W,H);renderer.clearDepth();renderHud();renderer.render(scene,cam);dirty=false;
    if(!readySent&&active&&active.name===mode){readySent=true;ready();}
  }
  schedule();
}
dy.watchSafeArea(s=>{snap=s;layout()});
dy.onLifecycleChange(s=>{
  const next=s.scene||'feed';const changed=next!==mode;
  if(changed||!s.visible){cancel();feedStart=null;settingsOpen=false;}
  visible=s.visible;mode=next;foley.silence(!visible||prefs.muted);
  if(!visible){if(raf!==null)cancelAnimationFrame(raf);raf=null;return;}
  last=performance.now();if(changed||!active)syncMode();layout();dirty=true;schedule();
});
window.addEventListener('resize',layout);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancel();if(raf!==null)cancelAnimationFrame(raf);raf=null;});
canvas.addEventListener('webglcontextrestored',()=>{dirty=true;lastHud='';layout();schedule()});
if(typeof dy.setPreferredFramesPerSecond==='function')dy.setPreferredFramesPerSecond(60);
try{const family=dy.loadFont?.('fonts/FangcunUI.ttf');if(family)font=JSON.stringify(family)+', sans-serif';else if(typeof FontFace==='function'&&document.fonts){new FontFace('FangcunUI','url(fonts/FangcunUI.ttf)').load().then(f=>{document.fonts.add(f);font='FangcunUI, sans-serif';dirty=true;lastHud='';schedule()}).catch(e=>console.warn('font',String(e)));}}catch(err){console.warn('font unavailable',String(err))}
layout();schedule();

setTimeout(()=>{dirty=true;lastHud='';schedule()},300);
setTimeout(()=>{dirty=true;lastHud='';schedule()},900);