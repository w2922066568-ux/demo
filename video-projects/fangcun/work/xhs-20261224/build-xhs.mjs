  
  import fs from 'node:fs';
  import path from 'node:path';
  import {fileURLToPath} from 'node:url';
  import {build,transform} from '../../node_modules/esbuild/lib/main.js';
  const here=path.dirname(fileURLToPath(import.meta.url)), root=path.resolve(here,'../..');
  const src=path.join(here,'src'), assets=path.join(here,'assets'), dist=path.join(here,'dist');
  for(const d of [src,assets,dist,path.join(dist,'critical')])fs.mkdirSync(d,{recursive:true});
  for(const f of fs.readdirSync(path.join(root,'src')))fs.copyFileSync(path.join(root,'src',f),path.join(src,f));
  for(const f of ['previews.json','sound.json'])fs.copyFileSync(path.join(root,'assets',f),path.join(assets,f));
  let read=f=>fs.readFileSync(path.join(src,f),'utf8').replace(/\r\n/g,'\n'), write=(f,s)=>fs.writeFileSync(path.join(src,f),s);
  function rep(s,a,b){if(!s.includes(a))throw Error('source anchor not found: '+a.slice(0,80));return s.replace(a,b)}
  let previews=JSON.parse(fs.readFileSync(path.join(assets,'previews.json')));
  for(let i=0;i<previews.length;i++)fs.writeFileSync(path.join(dist,'critical','toy'+i+'.webp'),Buffer.from(previews[i].split(',')[1],'base64'));
  fs.writeFileSync(path.join(assets,'previews.json'),JSON.stringify(previews.map((x,i)=>'./critical/toy'+i+'.webp')));
  const bridge = [
  "const mini=()=>window.xhs&&window.xhs.miniTool;",
  "const versionOf=o=>Math.floor((Number(o&&o.miniToolEnv&&o.miniToolEnv.buildVersion)||0)/1000);",
  "let version=versionOf(window.xhs&&window.xhs.launchOptions);",
  "let winInfo=window.xhs&&window.xhs.launchOptions&&window.xhs.launchOptions.miniToolEnv&&window.xhs.launchOptions.miniToolEnv.windowInfo;",
  "function allowed(name,min){const a=mini();return version>=min&&a&&typeof a[name]==='function'}",
  "async function discover(){const a=mini();if(!version&&a&&typeof a.getLaunchOptions==='function'){try{const o=await a.getLaunchOptions();version=versionOf(o);winInfo=o&&o.miniToolEnv&&o.miniToolEnv.windowInfo}catch(e){}}return version}",
  "function applyWindow(info){if(!info)return;const b=info.menuButtons||{},s=info.safeArea||{};const ok=r=>r&&r.width>0&&r.height>0&&Number.isFinite(r.bottom);const rs=ok(b.capsule)?[b.capsule]:[b.back,b.me,b.share].filter(ok);const top=rs.reduce((v,r)=>Math.max(v,r.bottom),Number(s.top)||0);const bottom=Math.max(0,(Number(info.windowHeight)||0)-(Number(s.bottom)||Number(info.windowHeight)||0));document.documentElement.style.setProperty('--host-top',Math.ceil(top+8)+'px');document.documentElement.style.setProperty('--host-bottom',Math.ceil(bottom+12)+'px')}",
  "let windowTimer=0;function safeWindow(){applyWindow(winInfo);clearTimeout(windowTimer);windowTimer=setTimeout(async()=>{if(allowed('getWindowInfo',9490)){try{winInfo=await mini().getWindowInfo();applyWindow(winInfo);resize()}catch(e){}}},100)}",
  "let lastHaptic=-Infinity,hapticEpoch=0,releaseUntil=0;const hapticTimers=new Set();",
  "function clearHaptics(){hapticEpoch++;releaseUntil=0;for(const t of hapticTimers)clearTimeout(t);hapticTimers.clear()}",
  "function haptic(type,preview=false){if(!allowed('vibrateShort',9500)||!prefs.haptic||document.hidden||(!preview&&(!vibing||(!hands.size&&performance.now()>releaseUntil))))return false;const now=performance.now();if(now-lastHaptic< (type==='light'?105:80))return false;lastHaptic=now;try{Promise.resolve(mini().vibrateShort({type})).catch(()=>{});return true}catch(e){return false}}",
  "function hapticEvent(e){const type=({tooth:'light',mark:'medium',up:'light',down:'medium',lock:'heavy',brake:'heavy',magnet:'medium',slam:'heavy',on:'heavy',off:'heavy',taut:'light',spring:'heavy',popIn:'medium',popOut:'light'})[e.kind];if(!type||!vibing||!prefs.haptic||!allowed('vibrateShort',9500))return;const after=Math.max(0,Math.min(250,(e.after||0)*1000));if(after<5){haptic(type);return}const epoch=hapticEpoch;const t=setTimeout(()=>{hapticTimers.delete(t);if(epoch===hapticEpoch)haptic(type)},after);hapticTimers.add(t)}",
  "let mutation=0,saveTimer=0,writeQueue=Promise.resolve();",
  "function persist(data){if(!allowed('setStorage',9460))return;writeQueue=writeQueue.then(()=>mini().setStorage({key:storageKey,data})).catch(()=>{})}",
  "function save(){for(const key of Object.keys(shelf[selection]))shelf[selection][key]=prefs[key];mutation++;clearTimeout(saveTimer);const serialized=JSON.stringify({global:prefs,shelf});saveTimer=setTimeout(()=>persist(serialized),160)}",
  "async function restorePrefs(){const stamp=mutation;await discover();safeWindow();$('touchRow').hidden=!allowed('vibrateShort',9500);if(!allowed('getStorage',9460))return;try{const result=await mini().getStorage({key:storageKey});if(mutation!==stamp||!result||typeof result.data!=='string')return;const saved=JSON.parse(result.data);loadInto(prefs,saved.global);shelf.forEach((p,i)=>loadInto(p,saved.shelf&&saved.shelf[i]));Object.assign(prefs,shelf[selection]);sync(false);view.draw(m.frame)}catch(e){}}"
  ].join('\n');
  let main=read('main.js');
  main=rep(main,"const touch=('vibrate' in navigator)&&navigator.maxTouchPoints>0","const touch=()=>allowed('vibrateShort',9500)");
  main=rep(main,main.slice(main.indexOf("try{\n  const saved=JSON.parse(localStorage"),main.indexOf("function noise()")),bridge+"\nObject.assign(prefs,shelf[0])\n");
  main=rep(main,main.slice(main.indexOf("function buzz("),main.indexOf("const list=")),[
  "function feedback(e){",
  "  audio.hear(e)",
  "  if(e.kind==='slide'||e.kind==='creak'||e.kind==='wind')return",
  "  lastPulse=e.time; hapticEvent(e)",
  "}\n"].join('\n'));
  main=rep(main,"vibing=e.pointerType==='touch'","vibing=e.pointerType==='touch'||e.pointerType==='pen';releaseUntil=0;hapticEpoch++");
  main=rep(main,"hands.delete(e.pointerId)\n  m.end(cancel,e.pointerId)","hands.delete(e.pointerId)\n  if(!hands.size)releaseUntil=performance.now()+1600;\n  if(cancel)clearHaptics();\n  m.end(cancel,e.pointerId)");
  main=rep(main,"hands.clear();spaceHeld=false;vibing=false","hands.clear();spaceHeld=false;vibing=false;clearHaptics()");
  main=rep(main,"$('touchRow').hidden=!touch","$('touchRow').hidden=!touch()");
  main=rep(main,"if(k==='haptic'&&prefs[k])try{navigator.vibrate(12)}catch{}","if(k==='haptic'){clearHaptics();if(prefs[k])haptic('medium',true)}");
  main=rep(main,"new ResizeObserver(resize).observe(stage)","if(typeof ResizeObserver==='function')new ResizeObserver(resize).observe(stage)\nwindow.addEventListener('resize',safeWindow)\napplyWindow(winInfo)");
  main=rep(main,"if(e.target.tagName==='BUTTON'&&e.code==='Space'&&e.target.matches(':focus-visible'))return","if(e.target.tagName==='BUTTON'&&e.code==='Space')return");
  main=rep(main,"view=instrument(canvas)","view=instrument(canvas,{pixelBudget:1400})");
  main=rep(main,"const budget=matchMedia('(pointer:coarse)').matches?2.55:2.1\n  const ratio=hardware?Math.min(budget,Math.max(1.46,scale*1.14)):Math.min(1.48,scale)","const ratio=hardware?Math.min(quality,scale,Math.sqrt(1900000/Math.max(1,box.width*box.width))):Math.min(1.35,scale)");
  main=rep(main,"let noticeTimer","let quality=1.5,slowFrames=0,lastWorkFrame=0,noticeTimer");
  main=rep(main,"const box=canvas.getBoundingClientRect()","const framing=$('framing'); if(!CSS.supports('aspect-ratio','1'))framing.style.height=framing.getBoundingClientRect().width+'px';\n  const box=canvas.getBoundingClientRect()");
  main=rep(main,"view.draw({...m.frame,x:tiltX,y:tiltY})","try{view.draw({...m.frame,x:tiltX,y:tiltY})}catch(err){if(hardware){useLite();note('已切换到轻量显示');view.draw(m.frame)}else throw err}\n    if(hardware&&wasMoving&&lastWorkFrame&&now-lastWorkFrame<.25){slowFrames=dt>.042?slowFrames+1:Math.max(0,slowFrames-1);if(slowFrames>=16){slowFrames=0;if(quality>1){quality=1;resize()}else{useLite();note('已切换到轻量显示')}}}lastWorkFrame=wasMoving?now:0");
  main=rep(main,"function useLite(){\n  const alt","function useLite(){\n  if(view&&view.dispose)try{view.dispose()}catch(e){}\n  const alt");
  main=rep(main,"view.draw(m.frame)\n  meter()","try{view.draw(m.frame)}catch(err){if(hardware){useLite();view.draw(m.frame);note('已切换到轻量显示')}else throw err}\n  meter()");
  main=rep(main,"  if(!d){","  if(d&&(e.pointerType==='touch'||e.pointerType==='pen'))releaseUntil=performance.now()+1600\n  if(!d){");
  main=rep(main,"const shelfButtons=ITEMS.map","$('collection').textContent=''\nconst shelfButtons=ITEMS.map");
  main=rep(main,"  $('collection').append(b)","  $('collection').appendChild(b)");
  main=rep(main,"  b.append(preview)","  b.appendChild(preview)");
  main=rep(main,"  select(i)\n    if(e.detail>0)b.blur()","  select(i)\n    if(e.detail>0)b.blur()"); // unchanged but assert
  main=rep(main,"  if(audio.unavailable)note('此浏览器未开启声音，请在系统浏览器中打开')","  if(audio.unavailable)note('当前环境声音不可用，仍可继续操作')");
  main=rep(main,"select(0,true)","select(0,true)\n$('startup').hidden=true;stage.removeAttribute('aria-busy');document.documentElement.classList.add('ready');restorePrefs();");
  main=rep(main,"view.draw(m.frame)}catch(e){}}","view.draw(m.frame)}catch(e){}}"); // bridge anchor
  // CSS compatibility: old WebViews use margin, explicit size and basic vars. Detect Flex gap by real layout.
  main=rep(main,"noise()\nlet quality","noise()\nfunction flexGap(){const f=document.createElement('div');f.style.cssText='position:absolute;visibility:hidden;display:flex;flex-direction:column;row-gap:1px';f.appendChild(document.createElement('div'));f.appendChild(document.createElement('div'));document.body.appendChild(f);const ok=f.scrollHeight===1;f.remove();if(ok)document.documentElement.classList.add('flex-gap')}\nflexGap()\nlet quality");
  write('main.js',main);
  let instr=read('instrument.js');instr=rep(instr,'makeDecal(3072), hubTex=makeDecal(2048)','makeDecal(1536), hubTex=makeDecal(1024)');instr=rep(instr,'tex.generateMipmaps=true','tex.generateMipmaps=false');instr=rep(instr,'tex.minFilter=T.LinearMipmapLinearFilter','tex.minFilter=T.LinearFilter');instr=rep(instr,'  const scene=new T.Scene()','  renderer.debug.onShaderError=()=>{throw Error("Shader unavailable")};\n  const scene=new T.Scene()');write('instrument.js',instr);
  let sh=read('shop.js');sh=rep(sh,'painter,density=940','painter,density=640');sh=rep(sh,'tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4','tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter');write('shop.js',sh);
  let mat=read('materials.js');mat=rep(mat,"Object.fromEntries([...flags,...(decal?['SCALE']:[])].map(k=>[k,1]))","[...flags,...(decal?['SCALE']:[])].reduce((acc,k)=>{acc[k]=1;return acc},{})");write('materials.js',mat);
  let fall=read('fallback.js');fall=rep(fall,'const dial=cache(2048),hub=cache(1536)','const dial=cache(1024),hub=cache(768)');write('fallback.js',fall);
  let audio=read('audio.js');
  // Move decoding to audio setup; keep exact supplied mechanical samples, no additional music.
  audio=rep(audio,'const pool={}\nfor(const name','const pool={}\nfunction preparePool(){if(Object.keys(pool).length)return;\nfor(const name');
  audio=rep(audio,'export const TIMBRES=', '}\nexport const TIMBRES=');
  audio=rep(audio,'  setup(ctx,offline=false){','  setup(ctx,offline=false){\n    preparePool();');
  write('audio.js',audio);
  // Preserve original UI; remove inline script, keep first display actual preview.
  let html=read('index.html');
  html=rep(html,'<div id="stage">','<div id="stage" aria-busy="true">');
  html=rep(html,'<div id="framing"><canvas','<div id="framing"><div id="startup" role="status"><img src="./critical/toy0.webp" alt="光阑解压玩具"><span>方寸 · 正在准备光阑</span><small>若长时间未就绪，请退出后重新打开</small></div><canvas');
  html=rep(html,'<nav id="collection" aria-label="选择玩具"></nav>','<nav id="collection" aria-label="选择玩具">'+previews.map((_,i)=>'<button disabled type="button"><img alt="" src="./critical/toy'+i+'.webp"></button>').join('')+'</nav>');
  html=rep(html,'<script>/* SCRIPT */</script>','<script defer src="./app.js"></script>');
  html=rep(html,'<style>/* STYLE */</style>','<link rel="stylesheet" href="./style.css">');
  fs.writeFileSync(path.join(dist,'index.html'),html);
  const css=read('style.css')+'\n'+read('collection.css')+'\n'+
  [
  '#startup{position:absolute;top:0;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;color:#626660;z-index:3;background:transparent}',
  '#startup img{width:66%;max-width:310px;max-height:68%;object-fit:contain}#startup span{font-size:14px;letter-spacing:.06em;margin-top:10px}#startup small{font-size:11px;margin-top:5px;opacity:.8}',
  'html:not(.ready) header nav,html:not(.ready) footer{pointer-events:none}html:not(.ready) header nav button,html:not(.ready) footer button{pointer-events:none;opacity:.45}html:not(.ready) #model{visibility:hidden}',
  '#app::before,#stage,.shade{top:0;right:0;bottom:0;left:0}#swatches button::before{top:4px;right:4px;bottom:4px;left:4px}#swatches button::after{top:0;right:0;bottom:0;left:0}',
  '#app:not([data-item="0"]) #aperture i,#app:not([data-item="0"]) #aperture em{display:none}',
  'button:focus,input:focus{outline:2px solid #174c45}button:focus:not(:focus-visible),input:focus:not(:focus-visible){outline:none}',
  'input[type=range],input[type=checkbox],input[type=range]::-webkit-slider-thumb{-webkit-appearance:none}',
  'html:not(.flex-gap) .brand>*+*{margin-left:7px}html:not(.flex-gap) nav>*+*{margin-left:8px}html:not(.flex-gap) .meter>*+*{margin-left:10px}html:not(.flex-gap) #guide>*+*{margin-left:12px}html:not(.flex-gap) #guide span>*+*{margin-left:6px}html:not(.flex-gap) #collection>*+*{margin-left:4px}html:not(.flex-gap) #swatches>*+*{margin-left:3px}html:not(.flex-gap) #collection{width:auto;white-space:nowrap}',
  ':root{--safe-top:var(--safe-area-inset-top,env(safe-area-inset-top,0px));--safe-bottom:var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px))}',
  '@supports(width:max(1px,2px)){:root{--top:max(var(--host-top,0px),calc(var(--safe-top) + 10px),24px);--bottom:max(var(--host-bottom,0px),calc(var(--safe-bottom) + 15px),4.15vh)}@media(max-aspect-ratio:1/1){:root{--top:max(var(--host-top,0px),calc(var(--safe-top) + 12px),3.7vh);--bottom:max(var(--host-bottom,0px),calc(var(--safe-bottom) + 16px),4.65vh)}}}',
  '@supports not (width:min(1px,2px)){:root{--rim:54vh;--center:41%;--dock:54px;--top:var(--host-top,24px);--bottom:var(--host-bottom,22px);--inset:20px;--guide:calc(var(--bottom) + 80px)}#framing{height:calc(var(--rim)*1.54);width:calc(var(--rim)*1.54);max-width:100vw}#panel{width:calc(100vw - 32px);max-width:348px}#guide{width:auto}#collection{width:auto;max-width:97%;border-radius:18px}#app[data-item="3"]{--rim:46vh;--center:40%}.focus #framing{width:90vw;height:90vw;max-width:100vh;max-height:100vh}.focus[data-item="3"] #framing{width:82vw;height:82vw}@media(max-aspect-ratio:1/1){:root{--rim:73vw;--center:38%;--dock:50px;--shelf:calc(var(--bottom) + 55px);--guide:calc(var(--shelf) + 67px)}#app[data-item="3"]{--rim:68vw;--center:37%}.brand h1{font-size:20px}#framing{max-width:100vw}}}',
  '@media(max-width:380px){#collection{gap:3px}#collection button{width:46px;min-width:0}.round{width:36px;height:36px}header nav{gap:5px}}',
  '@media(max-height:620px) and (max-aspect-ratio:1/1){:root{--center:43%;--dock:46px;--rim:70vw;--shelf:calc(var(--bottom) + 49px);--guide:calc(var(--shelf) + 55px)}#app[data-item="3"]{--center:42%;--rim:65vw}.readout{min-height:36px}.meter{min-height:38px}#guide{font-size:12px}}'
  ].join('\n');
  const c=await transform(css,{loader:'css',minify:true,target:['chrome61','ios18.4']});fs.writeFileSync(path.join(dist,'style.css'),c.code);
  const j=await build({entryPoints:[path.join(src,'main.js')],bundle:true,write:false,minify:true,format:'iife',target:['es2017','chrome61'],legalComments:'none',charset:'utf8',logLevel:'warning'});
  const license=fs.readFileSync(path.join(root,'node_modules/three/LICENSE'),'utf8');fs.writeFileSync(path.join(dist,'app.js'),'/*! Three.js\n'+license+'\n*/\n'+j.outputFiles[0].text);
  console.log('Built',fs.readdirSync(dist),fs.statSync(path.join(dist,'app.js')).size);
  