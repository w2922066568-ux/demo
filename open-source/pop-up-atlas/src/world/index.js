import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createAtlas,WIDTH,DEPTH} from './wfc.js';
import {makeBook,paperMaterial,stockTexture,pageY,BX,BZ} from './paper.js';
import {buildSpread} from './landscape.js';
import {createStage} from './stage.js';
import {makeFlora} from './flora.js';
import {routeAround} from './navigation.js';
import {assetUrl} from '../assets.js';

const clamp=THREE.MathUtils.clamp;
const seeded=[713,5683,9219];
function makeHalo() {
  const cv=document.createElement('canvas');cv.width=cv.height=96;const ctx=cv.getContext('2d');
  const g=ctx.createRadialGradient(48,48,0,48,48,48);
  g.addColorStop(0,'rgba(255,237,186,.97)');g.addColorStop(.12,'rgba(255,200,106,.86)');
  g.addColorStop(.26,'rgba(255,164,67,.38)');g.addColorStop(.57,'rgba(255,151,58,.14)');g.addColorStop(1,'rgba(255,151,58,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;return t;
}
export async function createWorld(canvas,{onFold=()=>{},onStep=()=>{},onChange=()=>{}}={}) {
  const stage=createStage(canvas),{scene,renderer,camera}=stage;
  const textureLoader=new THREE.TextureLoader();
  const [gltf,paper,print]=await Promise.all([new GLTFLoader().loadAsync(assetUrl('models/atlas.glb')),
    textureLoader.loadAsync(assetUrl('art/paper-fiber.webp')).catch(()=>stockTexture()),textureLoader.loadAsync(assetUrl('art/atlas-print.webp')).catch(()=>null)]);
  paper.colorSpace=THREE.SRGBColorSpace;paper.wrapS=paper.wrapT=THREE.RepeatWrapping;paper.repeat.set(.38,.38);
  if(print)print.wrapS=print.wrapT=THREE.RepeatWrapping;
  const bookMat=paperMaterial(paper,false,print),groundMat=paperMaterial(paper,true,print);
  const book=makeBook(bookMat);scene.add(book);
  const batches=new Map(),tmp=new THREE.Object3D(),col=new THREE.Color();
  const hero=gltf.scene.getObjectByName('Traveler').clone();hero.castShadow=true;hero.receiveShadow=true;scene.add(hero);
  for(const obj of [...gltf.scene.children,...makeFlora(bookMat)]){
    if(!obj.isMesh || obj.name==='Traveler')continue;
    let material=obj.material;
    if(obj.name==='HeroChalet'){
      // The Blender kit assigns distinct paper colours to the actual glazing.
      // Illuminate those facets while preserving the printed timber mullions.
      const pos=obj.geometry.getAttribute('position'),stock=obj.geometry.getAttribute('color');
      const glass=new Float32Array(pos.count),hues=['#e7a342','#ffe6a0','#ffd477','#f7bd60'].map(hex=>new THREE.Color(hex));
      for(let i=0;i<pos.count;i++){
        const front=Math.abs(pos.getZ(i)-.565)<.009,side=Math.abs(Math.abs(pos.getX(i))-1.11)<.014;
        if((front||side)&&hues.some(c=>Math.hypot(c.r-stock.getX(i),c.g-stock.getY(i),c.b-stock.getZ(i))<.035))glass[i]=1;
      }
      obj.geometry.setAttribute('windowInk',new THREE.BufferAttribute(glass,1));material=obj.material.clone();
      material.onBeforeCompile=s=>{
        s.vertexShader='attribute float windowInk; varying float litPane;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n litPane=windowInk;');
        s.fragmentShader='varying float litPane;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=litPane*vec3(.68,.30,.065);');
      };
    }
    const group=new THREE.InstancedMesh(obj.geometry,material,220);
    group.frustumCulled=false;group.count=0;group.castShadow=true;group.receiveShadow=true;
    group.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(group);
    batches.set(obj.name,group);
  }
  const glowMat=new THREE.MeshBasicMaterial({map:makeHalo(),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
  const glows=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),glowMat,32);
  glows.frustumCulled=false;glows.count=0;scene.add(glows);
  const light=new THREE.PointLight(0xffaf53,1.85,3.2,2);scene.add(light);
  const sc=document.createElement('canvas');sc.width=sc.height=64;const sc2=sc.getContext('2d'),sg=sc2.createRadialGradient(32,32,3,32,32,32);
  sg.addColorStop(0,'rgba(31,37,32,.55)');sg.addColorStop(.60,'rgba(45,49,38,.22)');sg.addColorStop(1,'rgba(45,49,38,0)');sc2.fillStyle=sg;sc2.fillRect(0,0,64,64);
  const feetShadow=new THREE.Mesh(new THREE.PlaneGeometry(.66,.32),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sc),transparent:true,depthWrite:false}));
  feetShadow.rotation.x=-Math.PI/2;scene.add(feetShadow);
  hero.geometry.computeBoundingBox();const sole=hero.geometry.boundingBox.min.y*1.68;
  const targetMarker=new THREE.Mesh(new THREE.RingGeometry(.095,.113,36),new THREE.MeshBasicMaterial({color:'#9a5a39',transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));
  targetMarker.rotation.x=-Math.PI/2;targetMarker.visible=false;scene.add(targetMarker);

  let region=0,atlas=createAtlas(seeded[0]),page=1,distance=0,clock=0,manual=false,paused=false,disposed=false,demo=false;
  let heading=0,stepDistance=0,announce=0,moving=false,markerAge=0,seen=new Set(['0,0']),lastTime=performance.now();
  const active=new Map(),keys=new Set(),velocity=new THREE.Vector2(),input=new THREE.Vector2(),direction=new THREE.Vector2(1,0);
  const player=new THREE.Vector2(-2.26,1.99),origin=new THREE.Vector2(),waypoints=[];
  const ndc=new THREE.Vector2(),raycaster=new THREE.Raycaster(),hit=new THREE.Vector3();
  const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-.38);
  const lightPosition=new THREE.Vector3();
  const frames=[],renderStats={drawCalls:0,triangles:0};
  let folds=0,overshoots=0,pagesGenerated=0,heroYaw=.2,posePending=true;
  const ease=(a,b,t)=>a+(b-a)*t;
  function loadCurrent() {
    const range=(v,extent,unit)=>[Math.floor((v-extent)/unit+.5),Math.floor((v+extent)/unit+.5)];
    const [xmin,xmax]=range(origin.x,BX-.23,WIDTH),[zmin,zmax]=range(origin.y,BZ-.22,DEPTH);
    const required=new Set();
    for(let iz=zmin;iz<=zmax;iz++)for(let ix=xmin;ix<=xmax;ix++){
      const key=ix+','+iz;required.add(key);
      if(!active.has(key)) {
        const spread=buildSpread(atlas(ix,iz),region,groundMat);
        // Each crest is an independent hinged tip rising from the printed river.
        if(batches.has('RiverFold'))for(let i=0;i<8;i++){
          const z=(i-3.5)*1.08;
          spread.props.push({name:'RiverFold',x:spread.tile.river(z)+Math.sin(i*2.4)*.32,z,scale:.71+.18*(i%3),yaw:Math.sin(i*.8)*.25,base:.135,angle:1,target:1,velocity:0});
        }
        if(distance>.2)for(const p of spread.props){
          const x=ix*WIDTH+p.x-origin.x,z=iz*DEPTH+p.z-origin.y;
          if(Math.abs(x)>BX-.24 || Math.abs(z)>BZ-.24) p.angle=p.target=0;
        }
        active.set(key,spread);scene.add(spread.mesh);pagesGenerated++;
      }
    }
    for(const [key,spread] of active)if(!required.has(key)){
      spread.mesh.geometry.dispose();scene.remove(spread.mesh);active.delete(key);
    }
  }
  function spreadAt(x,z) {return active.get(Math.floor(x/WIDTH+.5)+','+Math.floor(z/DEPTH+.5));}
  function obstacle(x,z,resolve) {
    const s=spreadAt(x,z);
    if(!s)return false;
    const lx=x-s.tile.x*WIDTH,lz=z-s.tile.z*DEPTH;
    for(const p of s.solids){
      if(p.angle<.45)continue;
      const dx=(lx-p.x)/p.rx,dz=(lz-p.z)/p.rz,q=dx*dx+dz*dz;
      if(q>=1)continue;
      if(resolve){const fix=1/Math.sqrt(Math.max(.00001,q))-1;resolve.x+=dx*p.rx*fix;resolve.y+=dz*p.rz*fix;}
      return true;
    }
    return false;
  }
  function surfaceAt(x,z) {
    const s=spreadAt(x,z);let y=.006;
    if(s){
      const px=x-s.tile.x*WIDTH,pz=z-s.tile.z*DEPTH;
      const road=1-THREE.MathUtils.smoothstep(Math.abs(pz-s.tile.path(px)),.272,.36);
      const stream=1-THREE.MathUtils.smoothstep(Math.abs(px-s.tile.river(pz)),.61,.78);
      y+=s.relief(px,pz)+Math.max(.112*road,.12*stream);
      const dx=x-s.tile.x*WIDTH-s.bridge.x,dz=z-s.tile.z*DEPTH-s.bridge.z;
      const ang=-Math.atan((s.tile.path(s.bridge.x+.08)-s.tile.path(s.bridge.x-.08))/.16);
      const bx=dx*Math.cos(ang)-dz*Math.sin(ang),bz=dx*Math.sin(ang)+dz*Math.cos(ang);
      if(Math.abs(bx)<2.22 && Math.abs(bz)<.57){
        const across=1-THREE.MathUtils.smoothstep(Math.abs(bz),.40,.57);
        const onto=1-THREE.MathUtils.smoothstep(Math.abs(bx),1.62,2.20);
        const base=pageY(s.tile.x*WIDTH+s.bridge.x-origin.x,s.tile.z*DEPTH+s.bridge.z-origin.y);
        const deck=base+.085+1.17*(.34+.23*Math.max(0,1-(bx/1.626)**2));
        y=ease(y,deck-pageY(x-origin.x,z-origin.y),across*onto*clamp(s.props[0].angle,0,1));
      }
    }
    return pageY(x-origin.x,z-origin.y)+y;
  }
  function emitStatus() {
    onChange({distance,page,heading,moving,region,x:player.x,z:player.y,folds});
  }
  function halo(x,y,z,size) {
    const n=glows.count;if(n>=32)return;
    tmp.position.set(x,y,z);tmp.quaternion.copy(camera.quaternion);tmp.scale.setScalar(size);tmp.updateMatrix();glows.setMatrixAt(n,tmp.matrix);glows.count++;
  }
  function pose(dt) {
    const lx=player.x-origin.x,lz=player.y-origin.y;
    stage.pose(lx,lz,dt);
    for(const mesh of batches.values())mesh.count=0;
    glows.count=0;
    let animated=false;
    for(const spread of active.values()) {
      const ox=spread.tile.x*WIDTH-origin.x,oz=spread.tile.z*DEPTH-origin.y;
      spread.mesh.position.set(ox,0,oz);
      spread.mesh.visible=Math.abs(ox)<(WIDTH/2+BX) && Math.abs(oz)<(DEPTH/2+BZ);
      for(const p of spread.props) {
        const x=p.x+ox,z=p.z+oz;
        if(Math.abs(x)>BX-.06||Math.abs(z)>BZ-.04) {p.angle=p.target=p.velocity=0;continue;}
        const edgeX=BX-Math.abs(x),edgeZ=BZ-Math.abs(z);
        const ahead=(x-lx)*direction.x+(z-lz)*direction.y;
        const edge=Math.min(edgeX,edgeZ*1.2);
        let goal=p.target;
        if(distance<.3) goal=1;
        else if(edge<.30 || ahead < -5.0 || ahead>6.60) goal=0;
        else if(edge>.49 && ahead>-4.55 && ahead<5.95) goal=1;
        if(goal!==p.target) {
          p.target=goal;folds++;
          if(!paused)onFold({opening:Boolean(goal),strength:clamp((p.scale||1)*.63,.24,1),pitch:.84+(Math.abs(p.x*1.33+p.z*2.7)%1)*.32,pan:clamp(x/BX,-1,1)});
        }
        const previous=p.angle;
        if(Math.abs(p.angle-p.target)>.0007 || Math.abs(p.velocity)>.007) {
          // Closed-form underdamped spring, invariant with respect to display frequency.
          const w=14.2,damp=8.05,dis=p.angle-p.target,wave=Math.sqrt(w*w-damp*damp),decay=Math.exp(-damp*dt);
          const a=dis,b=(p.velocity+damp*dis)/wave,c=Math.cos(wave*dt),s=Math.sin(wave*dt);
          p.angle=p.target+decay*(a*c+b*s);
          p.velocity=decay*((-damp*a+wave*b)*c+(-damp*b-wave*a)*s);animated=true;
          if((previous<=1 && p.angle>1)||(previous>=0 && p.angle<0))overshoots++;
        }else {p.angle=p.target;p.velocity=0;}
        const inst=batches.get(p.name)||(p.name==='HeroChalet'?batches.get('HouseCream'):null);if(!inst||inst.count>=220)continue;
        // A folded structure retains its hinge footprint in the page margin.
        const emergence=clamp(edge/.42,0,1),xw=p.scale*emergence;
        tmp.position.set(x,pageY(x,z)+p.base,z);
        tmp.rotation.order='YXZ';tmp.rotation.set(-(1-p.angle)*(Math.PI/2-.014),p.yaw,0,'YXZ');
        tmp.scale.set(xw,xw,xw*(.055+.945*clamp(p.angle,0,1)));tmp.updateMatrix();inst.setMatrixAt(inst.count,tmp.matrix);
        col.set(p.tint||'#ffffff');inst.setColorAt(inst.count,col);inst.count++;
        if(p.name==='Lantern'&&p.angle>.18) {
          lightPosition.set(.282,1.065,.135).applyMatrix4(tmp.matrix);
          const size=(.70+.04*Math.sin(clock*2.2+p.x))*xw;
          halo(lightPosition.x,lightPosition.y,lightPosition.z+.03,size);
        }
      }
    }
    for(const mesh of batches.values()) {mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
    const speed=velocity.length()/2.45;
    const targetYaw=moving ? .14+Math.atan2(direction.x,Math.max(.56,Math.abs(direction.y)))*.64+.24*Math.max(0,-direction.y):heroYaw;
    heroYaw=ease(heroYaw,targetYaw,1-Math.exp(-dt*9));
    const feetY=surfaceAt(player.x,player.y);feetShadow.position.set(lx,feetY+.008,lz);
    hero.position.set(lx,feetY-sole+Math.abs(Math.sin(stepDistance*5.1))*.028*speed,lz);
    hero.rotation.set(0,heroYaw,moving?Math.sin(stepDistance*5.1)*.055*speed:Math.sin(clock*1.1)*.008,'YXZ');hero.scale.setScalar(1.68);
    hero.updateMatrix();lightPosition.set(.225,.272,.13).applyMatrix4(hero.matrix);
    halo(lightPosition.x,lightPosition.y,lightPosition.z+.02,.57+.025*Math.sin(clock*2));
    light.position.copy(lightPosition);light.position.y+=.16;
    glows.instanceMatrix.needsUpdate=true;
    if(waypoints.length && markerAge<1.25){
      const dest=waypoints[waypoints.length-1];targetMarker.position.set(dest.x-origin.x,surfaceAt(dest.x,dest.y)+.025,dest.y-origin.y);
      targetMarker.visible=Math.abs(targetMarker.position.x)<BX && Math.abs(targetMarker.position.z)<BZ;
      targetMarker.scale.setScalar(1+.14*Math.sin(markerAge*8));targetMarker.material.opacity=Math.max(0,.9-markerAge*.68);
    } else targetMarker.visible=false;
    if(animated || moving || posePending)renderer.shadowMap.needsUpdate=true;
    posePending=false;Object.assign(renderStats,stage.render());
  }
  function update(dt) {
    const cmd=input.clone();
    if(demo){
      // An actual directed stroll through the terrain with two changes of bearing.
      const t=clock%32;
      if(t<7.5)cmd.set(1,-.05);else if(t<14.6)cmd.set(.32,-.85);else if(t<23)cmd.set(-1,.23);else cmd.set(.23,.86);
    }else if(keys.size) {
      const h=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
      const v=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
      cmd.set(h*.918+v*.396,v*.918-h*.396);
    }
    let speed=demo?1.27:2.45;
    if(cmd.lengthSq()>.001){waypoints.length=0;cmd.normalize();}
    else if(waypoints.length){
      cmd.copy(waypoints[0]).sub(player);const left=cmd.length();
      if(left<.10){waypoints.shift();cmd.set(0,0);}
      else {speed=Math.min(speed,Math.max(.35,left*6));cmd.normalize();}
    }
    velocity.lerp(cmd.multiplyScalar(speed),1-Math.exp(-dt*(cmd.lengthSq()>0?9.0:13.5)));
    if(velocity.lengthSq()<.001)velocity.set(0,0);
    const oldX=player.x,oldZ=player.y;
    player.addScaledVector(velocity,dt);obstacle(player.x,player.y,player);
    const traveled=Math.hypot(player.x-oldX,player.y-oldZ);distance+=traveled;moving=traveled>.0004;
    if(moving){direction.copy(velocity).normalize();heading=(Math.atan2(direction.x,-direction.y)*180/Math.PI+360)%360;}
    const prev=Math.floor(stepDistance/.49);stepDistance+=traveled;
    if(prev!==Math.floor(stepDistance/.49))onStep({speed:clamp(velocity.length()/2.45,0,1),pan:clamp((player.x-origin.x)/BX,-1,1)});
    const relativeX=player.x-origin.x,relativeZ=player.y-origin.y;
    const k=1-Math.exp(-dt*3.3);
    origin.x+=(relativeX-clamp(relativeX,-2.6,2.6))*k;
    origin.y+=(relativeZ-clamp(relativeZ,-1.63,1.63))*k;
    loadCurrent();
    const pageKey=Math.floor(player.x/WIDTH+.5)+','+Math.floor(player.y/DEPTH+.5);
    if(!seen.has(pageKey)){seen.add(pageKey);page=seen.size;}
    clock+=dt;markerAge+=dt;announce+=dt;
    if(announce>.10){emitStatus();announce=0;}
  }
  function step(seconds=1/60){if(disposed)return;const dt=clamp(Number(seconds)||1/60,1/1000,.12);
    if(!paused)update(dt);pose(paused?0:dt);}
  function pointer(e) {
    if(paused||e.button>0)return;
    const box=canvas.getBoundingClientRect();
    ndc.set((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2);
    raycaster.setFromCamera(ndc,camera);if(!raycaster.ray.intersectPlane(plane,hit))return;
    if(Math.abs(hit.x)>BX+.32||Math.abs(hit.z)>BZ+.32)return;
    demo=false;input.set(0,0);waypoints.length=0;markerAge=0;
    const dest=new THREE.Vector2(hit.x+origin.x,hit.z+origin.y);
    const src=spreadAt(player.x,player.y),dst=spreadAt(dest.x,dest.y);
    if(src&&src===dst) {
      const ox=src.tile.x*WIDTH,oz=src.tile.z*DEPTH;
      const side=Math.sign(player.x-ox-src.tile.river(player.y-oz)),other=Math.sign(dest.x-ox-src.tile.river(dest.y-oz));
      if(side!==other && Math.abs(dest.x-ox-src.tile.river(dest.y-oz))>.46)for(const sign of [side,-side]) {
        const x=src.bridge.x+1.38*sign;waypoints.push(new THREE.Vector2(ox+x,oz+src.tile.path(x)));
      }
    }
    waypoints.push(dest);
    let from=player;
    const routed=[];
    for(const to of waypoints){const path=routeAround(from,to,obstacle);routed.push(...path);if(path.length)from=path[path.length-1];}
    waypoints.splice(0,waypoints.length,...routed);
  }
  function keyDown(e){if(e.altKey||e.ctrlKey||e.metaKey||e.target?.matches('input,textarea,select,[contenteditable=true]'))return;
    if(!/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code))return;
    if(paused)return;e.preventDefault();demo=false;keys.add(e.code);waypoints.length=0;}
  function keyUp(e){keys.delete(e.code);}
  function clear(){keys.clear();velocity.set(0,0);input.set(0,0);}
  canvas.addEventListener('pointerdown',pointer);window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp);window.addEventListener('blur',clear);
  function resetRegion(n) {
    region=clamp(Math.floor(n)||0,0,2);atlas=createAtlas(seeded[region]);
    for(const s of active.values()){s.mesh.geometry.dispose();scene.remove(s.mesh);}active.clear();
    origin.set(0,0);player.set(-2.26,1.99);clear();waypoints.length=0;distance=0;page=1;clock=0;stepDistance=0;seen=new Set(['0,0']);
    direction.set(1,0);moving=false;heading=0;folds=overshoots=pagesGenerated=0;stage.theme(region);posePending=true;
    loadCurrent();pose(1);emitStatus();
  }
  resetRegion(0);
  renderer.setAnimationLoop((ts)=>{
    const dt=(ts-lastTime)*.001;lastTime=ts;if(manual||disposed)return;
    if(dt>0&&dt<1){frames.push(dt);if(frames.length>280)frames.shift();}
    if(!document.hidden){stage.observeFrame(dt);step(dt);}
  });
  return {step,setManual(v){manual=Boolean(v);lastTime=performance.now();},setDemo(v){demo=Boolean(v);clear();waypoints.length=0;},
    setInput(x,z){demo=false;input.set(Number(x)||0,Number(z)||0);waypoints.length=0;},
    setRegion:resetRegion,setPaused(v){paused=Boolean(v);clear();waypoints.length=0;moving=false;emitStatus();},
    setView(v){stage.setView(v);posePending=true;pose(.016);},setZoom(v){stage.setZoom(v);posePending=true;pose(.016);},
    getHinges(){
      const result=[],point=new THREE.Vector3();
      for(const [cell,spread] of active){
        spread.props.forEach((p,i)=>{
          const x=spread.tile.x*WIDTH+p.x-origin.x,z=spread.tile.z*DEPTH+p.z-origin.y;
          if(Math.abs(x)>BX-.06||Math.abs(z)>BZ-.04)return;
          point.set(x,pageY(x,z)+p.base,z).project(camera);
          const screenX=point.x*.5+.5,screenY=.5-point.y*.5;
          if(screenX<0||screenX>1||screenY<0||screenY>1)return;
          result.push({id:region+'/'+cell+'/'+i,name:p.name,angle:p.angle,target:p.target,screenX,screenY});
        });
      }
      return result;
    },
    getStats(){const ft=frames.slice().sort((a,b)=>a-b);return {...renderStats,region,distance,page,heading,moving,folds,overshoots,pagesGenerated,activePages:active.size,
      fps:ft.length?1/(frames.reduce((a,b)=>a+b,0)/frames.length):0,p95FrameMs:(ft[Math.floor(ft.length*.95)]||0)*1000, samples:ft.length,resolutionScale:stage.getResolution(),
      player:{x:player.x,z:player.y},origin:{x:origin.x,z:origin.y},renderer:renderer.getContext().getParameter(renderer.getContext().RENDERER)};},
    dispose(){disposed=true;renderer.setAnimationLoop(null);canvas.removeEventListener('pointerdown',pointer);window.removeEventListener('keydown',keyDown);window.removeEventListener('keyup',keyUp);window.removeEventListener('blur',clear);
      const geos=new Set(),mats=new Set(),maps=new Set();scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);if(m.map)maps.add(m.map);}});
      geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());maps.forEach(t=>t.dispose());print?.dispose();stage.dispose();}
  };
}
