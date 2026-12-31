import * as THREE from 'three';

export function createStage(canvas) {
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.02;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false; renderer.shadowMap.needsUpdate=true;
  const scene=new THREE.Scene();scene.background=new THREE.Color('#252b28');
  const camera=new THREE.PerspectiveCamera(35,1,.30,115);
  const key=new THREE.DirectionalLight(0xffdfad,2.06);
  key.position.set(-9.8,10.5,3.6);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-10,right:10,top:9,bottom:-9,near:.5,far:38});
  key.shadow.mapSize.set(1536,1536);key.shadow.normalBias=.021;key.shadow.bias=-.00016;key.shadow.radius=3.6;
  scene.add(key,key.target);
  const fill=new THREE.HemisphereLight(0xe8f2ef,0xbda780,1.70);
  const rim=new THREE.DirectionalLight(0xc2e0e2,.82);rim.position.set(3,5,-7);
  scene.add(fill,rim);
  const tableMat=new THREE.MeshStandardMaterial({color:'#596153',roughness:1});
  tableMat.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 tableUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n tableUV = position.xy;');
    s.fragmentShader='varying vec2 tableUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float fall=exp(-dot(tableUV*vec2(.071,.106),tableUV*vec2(.071,.106)));
      float fibres=fract(sin(dot(floor(tableUV*210.),vec2(12.9898,78.233)))*43758.5453);
      diffuseColor.rgb*=.225+.54*fall+.018*fibres;
      diffuseColor.rgb*=mix(vec3(.83,.96,.98),vec3(1.19,.99,.80),fall);
      vec2 lightSpot=(tableUV-vec2(-4.,3.8))*vec2(.077,.113);
      float warm=exp(-dot(lightSpot,lightSpot));
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.38,1.06,.72),warm);`);
  };
  const table=new THREE.Mesh(new THREE.PlaneGeometry(160,160),tableMat);table.rotation.x=-Math.PI/2;table.position.y=-.52;table.receiveShadow=true;scene.add(table);
  // Soft, wide contact underneath the paper block complements the cast shadow.
  const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d');
  const grad=c.createRadialGradient(64,64,12,64,64,64);
  grad.addColorStop(0,'rgba(15,19,17,.83)');grad.addColorStop(.67,'rgba(15,19,17,.60)');grad.addColorStop(1,'rgba(15,19,17,0)');
  c.fillStyle=grad;c.fillRect(0,0,128,128);
  const shadowTex=new THREE.CanvasTexture(cv);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(23,13.5),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(.3,-.515,.35);scene.add(shadow);
  const target=new THREE.WebGLRenderTarget(8,8,{type:renderer.extensions.has('EXT_color_buffer_float')?THREE.HalfFloatType:THREE.UnsignedByteType,samples:Math.min(4,renderer.capabilities.maxSamples),depthBuffer:true});
  target.texture.minFilter=target.texture.magFilter=THREE.LinearFilter;
  target.depthTexture=new THREE.DepthTexture(8,8,THREE.UnsignedIntType);
  const post=new THREE.ShaderMaterial({
    uniforms:{tColor:{value:target.texture},tDepth:{value:target.depthTexture},texel:{value:new THREE.Vector2()},focus:{value:21},projectionInv:{value:new THREE.Matrix4()},pixelsPerUnit:{value:1},blurGain:{value:1}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D tColor,tDepth;uniform vec2 texel;uniform float focus,blurGain,pixelsPerUnit;uniform mat4 projectionInv;varying vec2 vUv;
      vec3 viewPoint(vec2 uv){
        vec4 h=projectionInv*vec4(uv*2.-1.,texture2D(tDepth,uv).x*2.-1.,1.);
        return h.xyz/h.w;
      }
      float contact(vec3 p,vec3 n,vec2 offset){
        vec3 v=viewPoint(vUv+offset)-p; float len=length(v);
        return max(dot(n,v)/(len+.001)-.095,0.)*(1.-smoothstep(.04,.68,len));
      }
      void main(){vec3 p=viewPoint(vUv);float depth=-p.z;
        vec3 normal=normalize(cross(dFdx(p),dFdy(p)));vec2 rad=texel*clamp(.37*pixelsPerUnit/max(depth,.1),2.,21.);
        float ao=contact(p,normal,rad*vec2(.93,.36))+contact(p,normal,rad*vec2(-.83,.52))
          +contact(p,normal,rad*vec2(.09,-.91))+contact(p,normal,rad*vec2(-.36,-.24))
          +contact(p,normal,rad*vec2(.42,-.20))+contact(p,normal,rad*vec2(.04,.51));
        float coc=smoothstep(.70,6.25,abs(depth-focus))*4.1*blurGain;
        coc*=mix(.77,1.0,smoothstep(-.8,.1,depth-focus));
        vec2 d=texel*coc; vec3 col=texture2D(tColor,vUv).rgb*.24;
        col+=(texture2D(tColor,vUv+vec2(.87,.35)*d).rgb+texture2D(tColor,vUv+vec2(-.87,-.35)*d).rgb
          +texture2D(tColor,vUv+vec2(-.22,.98)*d).rgb+texture2D(tColor,vUv+vec2(.22,-.98)*d).rgb)*.13;
        col+=(texture2D(tColor,vUv+vec2(.67,-.63)*d).rgb+texture2D(tColor,vUv+vec2(-.67,.63)*d).rgb)*.12;
        col*=vec3(1.)-clamp(ao*.155,0.,.38)*vec3(1.,.93,.76);
        col*=1.-.078*smoothstep(.19,.73,distance(vUv,vec2(.52,.48)));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const screen=new THREE.Scene();screen.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),post));
  const screenCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  let width=1,height=1,view='atlas',zoom=1,cx=0,cz=0,ratio=1,resolution=1,slowFor=0,fastFor=0,averaged=1/60;
  const eye=new THREE.Vector3(.345,.492,.799).normalize(),right=new THREE.Vector3(eye.z,0,-eye.x).normalize();
  const up=new THREE.Vector3().crossVectors(eye,right),look=new THREE.Vector3(),framingCenter=new THREE.Vector3(0,.72,.26);
  const extents=[[-7.93,-.46,-4.84],[-7.93,-.46,4.84],[7.93,-.46,-4.84],[7.93,-.46,4.84],[-.8,4.56,-3.56],[-4.65,3.7,-2.99],[4.22,3.4,-3.5],[3.97,-.47,5.28]].map(p=>{
    const v=new THREE.Vector3(...p).sub(framingCenter);return [v.dot(right),v.dot(up),v.dot(eye)];
  });
  let atlasDistance=20,lensOffsetX=0,lensOffsetY=0,blend=0;
  function calibrate(a){
    const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov)*.5);
    function bounds(d){
      let l=10,r=-10,b=10,t=-10;
      for(const [x,y,z] of extents){const k=1/(tan*(d-z));l=Math.min(l,x*k/a);r=Math.max(r,x*k/a);b=Math.min(b,y*k);t=Math.max(t,y*k);}
      return {l,r,b,t};
    }
    let lo=9,hi=180;
    for(let i=0;i<18;i++){const mid=(lo+hi)/2,f=bounds(mid);if(f.r-f.l>1.84||f.t-f.b>1.81)lo=mid;else hi=mid;}
    atlasDistance=hi;const f=bounds(hi);lensOffsetX=(f.l+f.r)/2;lensOffsetY=(f.t+f.b)/2-.018;
  }
  function size(){const rect=canvas.getBoundingClientRect();width=Math.max(1,Math.round(rect.width));height=Math.max(1,Math.round(rect.height));ratio=Math.min(window.devicePixelRatio||1,1.35,Math.sqrt(1800000/(width*height)))*resolution;
    calibrate(width/height);renderer.setPixelRatio(ratio);renderer.setSize(width,height,false);target.setSize(Math.round(width*ratio),Math.round(height*ratio));post.uniforms.texel.value.set(1/target.width,1/target.height);}
  function observeFrame(dt) {
    if(dt<.002||dt>.09||document.hidden)return;
    averaged+=(dt-averaged)*(1-Math.exp(-dt*2.1));
    slowFor=averaged>.0194?slowFor+dt:Math.max(0,slowFor-2*dt);
    fastFor=averaged<.01725?fastFor+dt:0;
    if(slowFor>2.4&&resolution>.721){resolution=Math.max(.72,resolution-.10);slowFor=fastFor=0;size();}
    else if(fastFor>8.0&&resolution<.999){resolution=Math.min(1,resolution+.07);slowFor=fastFor=0;size();}
  }
  function pose(x,z,dt) {
    const a=width/height,goal=view==='trail'?1:0,k=1-Math.exp(-dt*5.2);
    blend+=(goal-blend)*(1-Math.exp(-dt*5.7));
    const t=blend*blend*(3-2*blend), tracking=THREE.MathUtils.lerp(.095,.94,t);
    cx+=(x*tracking-cx)*k;cz+=(z*tracking-cz)*k;
    look.set(cx,THREE.MathUtils.lerp(framingCenter.y,.93,t),cz+framingCenter.z*(1-t));
    const tan=Math.tan(THREE.MathUtils.degToRad(camera.fov)*.5);
    const closeDistance=Math.max(4.45,(a<.9?6.32:8.6)/a)/(2*tan);
    const distance=THREE.MathUtils.lerp(atlasDistance,closeDistance,t)/zoom;
    camera.aspect=a;camera.position.copy(look).addScaledVector(eye,distance);camera.lookAt(look);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]+=lensOffsetX*(1-t);camera.projectionMatrix.elements[9]+=lensOffsetY*(1-t);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld();
    post.uniforms.projectionInv.value.copy(camera.projectionMatrixInverse);
    post.uniforms.pixelsPerUnit.value=target.height/(2*tan);
    post.uniforms.focus.value=distance-THREE.MathUtils.lerp(.48,0.,t);
    post.uniforms.blurGain.value=(1.+t*.31)*Math.min(1.4,ratio);
  }
  function render(){renderer.setRenderTarget(target);renderer.render(scene,camera);
    const stats={drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
    renderer.setRenderTarget(null);renderer.render(screen,screenCamera);return stats;}
  function theme(n) {
    key.color.setHex([0xffd597,0xffdfa7,0xffba7a][n]);key.intensity=[2.62,2.30,1.58][n];
    fill.color.setHex([0xc9dcef,0xd1e4e9,0x9fbbef][n]);fill.intensity=[1.37,1.31,.95][n];
    rim.color.setHex([0xc2e0e2,0xd2e5ce,0x9adaff][n]);rim.intensity=[1.01,.88,1.24][n];
    tableMat.color.set(['#475449','#435548','#374951'][n]);renderer.shadowMap.needsUpdate=true;
  }
  const observer=new ResizeObserver(size);observer.observe(canvas);size();
  return {scene,renderer,camera,pose,render,theme,observeFrame,getResolution:()=>resolution,
    setView(v){view=v==='trail'?'trail':'atlas';},
    setZoom(v){zoom=THREE.MathUtils.clamp(Number(v)||1,.7,1.5);},
    dispose(){observer.disconnect();target.depthTexture.dispose();target.dispose();post.dispose();shadowTex.dispose();renderer.dispose();}};
}
