import * as T from './vendor/three.js';
import {OrbitControls} from './vendor/orbit.js';
import {createPrinter} from './printer.js';
import {softwareRenderer} from './software.js';
import {loadPath} from './path.js';

const $=id=>document.getElementById(id);
const parts={
 spool:'Катушка и нить',
 head:'Печатающая головка',
 drive:'Механизм движения'
};
function createTrace(path){
 const {x,y,z,print}=path,n=x.length;
 const offsets=new Uint32Array(n+1);
 let segments=0;
 for(let i=1;i<n;i++){
   if(print[i] && Math.hypot(x[i]-x[i-1],y[i]-y[i-1])>0.0001)segments++;
   offsets[i]=segments;
 }
 const position=new Float32Array(segments*24),indices=new Uint32Array(segments*36);
 const corners=[[-1,0],[1,0],[1,1],[-1,1]],faces=[0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7,0,3,2,0,2,1,4,5,6,4,6,7];
 for(let i=1;i<n;i++){
   if(offsets[i]===offsets[i-1])continue;
   const s=offsets[i-1],dx=x[i]-x[i-1],dy=y[i]-y[i-1],len=Math.hypot(dx,dy);
   for(let j=0;j<8;j++){const k=i-1+Math.floor(j/4),[side,up]=corners[j%4],p=s*24+j*3;
     position[p]=x[k]-dy/len*.225*side;position[p+1]=Math.max(.005,z[k]-.2+up*.2);position[p+2]=-y[k]-dx/len*.225*side;}
   for(let j=0;j<36;j++)indices[s*36+j]=s*8+faces[j];
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(position,3));geo.setIndex(new T.BufferAttribute(indices,1));geo.computeVertexNormals();geo.setDrawRange(0,0);
 const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x5aaedd,roughness:.56,side:T.DoubleSide}));
 const strand=new T.Mesh(new T.BoxGeometry(1,.2,.45),mesh.material);const detachedStrand=strand.clone();
 return {mesh,strand,detachedStrand,offsets,partial(j,k,f){const dx=(x[k]-x[j])*f,dy=(y[k]-y[j])*f,len=Math.hypot(dx,dy);for(const m of [strand,detachedStrand]){m.visible=!!print[k]&&len>.001&&f<1;m.position.set(x[j]+dx/2,z[j]-.1,-y[j]-dy/2);m.scale.x=len;m.rotation.y=Math.atan2(dy,dx);}},show(i){geo.setDrawRange(0,offsets[i]*36)}};
}
async function init(){
 const canvas=$('canvas'),stage=canvas.parentElement;
 let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})}catch{renderer=softwareRenderer(T,canvas)}renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.4,6000),orbit=new OrbitControls(camera,canvas);
 orbit.enableDamping=true;orbit.enablePan=true;orbit.minDistance=6;orbit.maxDistance=2200;
 scene.add(new T.HemisphereLight(0xf5fbff,0xb7bdc3,2));
 const light=new T.DirectionalLight(0xffffff,2.3);light.position.set(-360,650,470);scene.add(light);
 const fill=new T.DirectionalLight(0xd2eaff,1.1);fill.position.set(420,280,-400);scene.add(fill);
 const machine=createPrinter(T);scene.add(machine.root);
 const floorY=new T.Box3().setFromObject(machine.root).min.y-1;
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;const ctx=shadowCanvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,5,64,64,64);gradient.addColorStop(0,'rgba(38,56,67,.32)');gradient.addColorStop(1,'rgba(38,56,67,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
 const floor=new T.Mesh(new T.PlaneGeometry(680,580),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));floor.rotation.x=-Math.PI/2;floor.position.y=floorY;scene.add(floor);
 let low,inspectionLow;let view='all',state='idle',elapsed=0,idx=1,path,trace,inspect,rate=1,prev=0,ready=false;
 const focus=new T.Vector3(),desired=new T.Vector3(),baseDir=new T.Vector3(.62,.34,1).normalize();let slide=false;
 const allBox=new T.Box3().setFromObject(machine.root),center=allBox.getCenter(new T.Vector3()),size=allBox.getSize(new T.Vector3());
 const world=(obj)=>obj.getWorldPosition(new T.Vector3());
 function frame(smooth=true){
   const obj=machine[view];let extent=1;
   if(view==='all'){focus.copy(center);extent=Math.max(size.y*1.34,(size.x*.87+size.z*.52)/camera.aspect);}
   else if(view==='boat'){const h=path?.z[Math.max(0,idx-1)]||1;focus.set(0,h*.5,0);extent=Math.max(55,80/camera.aspect);}
   else{const box=new T.Box3().setFromObject(obj);box.getCenter(focus);if(view==='head'){focus.copy(world(machine.head));focus.y+=40;}extent={spool:240,head:98,drive:340}[view]/Math.min(1,camera.aspect);}
   const distance=extent/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)));desired.copy(baseDir).multiplyScalar(distance).add(focus);
   slide=smooth;if(!smooth){camera.position.copy(desired);orbit.target.copy(focus);orbit.update();}
 }
 function resize(){const w=stage.clientWidth,h=stage.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();frame(false)}
 function thumbnail(key){
   const old=view;view=key;machine.setCutaway(key==='head');frame(false);renderer.render(scene,camera,true);
   const out=document.createElement('canvas');out.width=150;out.height=110;const c=out.getContext('2d'),s=Math.min(canvas.width,canvas.height)*.75;
   c.drawImage(canvas,(canvas.width-s)/2,(canvas.height-s)/2,s,s,0,0,150,110);view=old;return out.toDataURL();
 }
 resize();
 for(const [key,label] of Object.entries(parts)){
   const btn=document.createElement('button'),img=new Image();img.src=thumbnail(key);img.alt='';btn.append(img,document.createTextNode(label));btn.onclick=()=>setView(key);$('parts').append(btn);
 }
 machine.setCutaway(false);frame(false);
 function setView(next){view=next;machine.root.visible=next!=='boat';floor.visible=next!=='boat';if(inspect)inspect.visible=next==='boat';if(inspectionLow)inspectionLow.visible=next==='boat';machine.setCutaway(next==='head');
   $('back').hidden=next==='all';$('viewName').textContent=parts[next]||(next==='boat'?'Осмотр кораблика':'Общий вид');frame();ui();
 }
 function time(sec){sec=Math.max(0,Math.ceil(sec));return (sec>=3600?Math.floor(sec/3600)+' ч ':'')+(sec>=60?Math.floor(sec%3600/60)+' мин ':'')+(sec<3600?sec%60+' с':'');}
 function ui(){
   const p=path?Math.min(1,elapsed/path.duration):0,finished=['done','stopped'].includes(state);
   $('pct').textContent=Math.floor(p*100)+' %';$('bar').value=p;$('eta').textContent=path&&state!=='stopped'?time((path.duration-elapsed)/rate):'—';
   $('rate').textContent=Number(rate.toFixed(1))+'×';$('status').textContent={idle:'Готов к работе',running:'Идёт печать',paused:'Пауза',stopped:'Остановлено',done:'Готово'}[state];
   $('play').hidden=finished;$('play').disabled=!ready;$('play').textContent={idle:'▷  Печать',running:'Ⅱ  Пауза',paused:'▷  Продолжить печать'}[state]||'Печать';
   $('clear').hidden=!finished;$('stop').hidden=!(state==='running'||state==='paused')||!!parts[view];
 }
 function position(){
   while(idx<path.t.length-1 && path.t[idx]<elapsed)idx++;
   const k=idx,j=k-1,f=T.MathUtils.clamp((elapsed-path.t[j])/(path.t[k]-path.t[j]||1),0,1),mix=a=>T.MathUtils.lerp(a[j],a[k],f);
   trace.show(f>=1?k:j);trace.partial(j,k,f);if(low){const h=path.z[j];let from=j;while(from>0&&path.z[from]>=h-.05&&j-from<4500)from--;const win=[trace.offsets[from],trace.offsets[f>=1?k:j]];trace.mesh.userData.window=inspect.userData.window=win;low.userData.maxLayer=h-.201;inspectionLow.userData.maxLayer=low.userData.maxLayer;}machine.setMotion(mix(path.x),mix(path.y),mix(path.z),mix(path.filament));
 }
 $('play').onclick=()=>{if(!ready)return;if(state==='running'){state='paused';if(view==='all')setView('boat');}
   else{state='running';if(view==='boat')setView('all');position();}ui();};
 $('stop').onclick=()=>{state='stopped';setView('boat');};
 $('clear').onclick=()=>{state='idle';elapsed=0;idx=1;trace.show(0);trace.strand.visible=trace.detachedStrand.visible=false;if(low)low.userData.maxLayer=-10;machine.setMotion(0,0,60,0);setView('all');};
 $('back').onclick=()=>setView('all');$('help').onclick=()=>$('guide').showModal();
 $('speed').oninput=()=>{rate=Math.pow((path?.duration||3600)/60,+$('speed').value/100);ui();};
 $('zoomIn').onclick=()=>zoom(.8);$('zoomOut').onclick=()=>zoom(1.25);$('reset').onclick=()=>frame();
 const shiftDirections = {left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1]};
 for (const button of document.querySelectorAll('[data-shift]')) {
   button.onclick = () => {
     slide = false;
     const [x, y] = shiftDirections[button.dataset.shift];
     const visibleHeight = 2 * camera.position.distanceTo(orbit.target) * Math.tan(T.MathUtils.degToRad(camera.fov / 2));
     const step = visibleHeight * Math.min(camera.aspect, 1) * 0.12;
     const offset = new T.Vector3(-x * step, -y * step, 0).applyQuaternion(camera.quaternion);
     camera.position.add(offset);
     orbit.target.add(offset);
     orbit.update();
   };
 }
 function zoom(f){slide=false;const v=camera.position.clone().sub(orbit.target);camera.position.copy(orbit.target).add(v.setLength(T.MathUtils.clamp(v.length()*f,6,2200)));orbit.update();}
 orbit.addEventListener('start',()=>{slide=false});
 const ray=new T.Raycaster();let start;
 canvas.onpointerdown=e=>{start=e.isPrimary && e.button===0 ? [e.clientX,e.clientY,e.pointerId] : null;};
 canvas.onpointercancel=()=>{start=null};
 canvas.onpointerup=e=>{const tap=start;start=null;if(view!=='all'||!tap||e.pointerId!==tap[2]||Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>5)return;const b=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),camera);
   const hit=ray.intersectObject(machine.root,true)[0];for(let n=hit?.object;n;n=n.parent){if(parts[n.userData.part]){setView(n.userData.part);break}}};
 new ResizeObserver(resize).observe(stage);
 const headBefore=new T.Vector3(),headAfter=new T.Vector3();let lastUi=0;function tick(now){requestAnimationFrame(tick);const dt=prev?(now-prev)/1000:0;prev=now;
   if(state==='running'){machine.head.getWorldPosition(headBefore);elapsed=Math.min(path.duration,elapsed+dt*rate);position();if(view==='head'){machine.head.getWorldPosition(headAfter).sub(headBefore);orbit.target.add(headAfter);camera.position.add(headAfter);focus.add(headAfter);desired.add(headAfter);}if(elapsed>=path.duration){state='done';setView('boat');}if(now-lastUi>120){ui();lastUi=now}}
   if(slide){camera.position.lerp(desired,.17);orbit.target.lerp(focus,.17);if(camera.position.distanceTo(desired)<.05)slide=false;}
   orbit.update();renderer.render(scene,camera);
 }
 document.addEventListener('visibilitychange',()=>{prev=0});
 requestAnimationFrame(tick);path=await loadPath();trace=createTrace(path);machine.bed.add(trace.mesh,trace.strand);inspect=new T.Mesh(trace.mesh.geometry,trace.mesh.material);inspect.add(trace.detachedStrand);trace.strand.visible=trace.detachedStrand.visible=false;inspect.visible=false;scene.add(inspect);if(renderer.software){const {createBoatLow}=await import('./boat-low.js');const g=await createBoatLow(T);low=new T.Mesh(g,trace.mesh.material);low.userData.maxLayer=-10;machine.bed.add(low);inspectionLow=low.clone();inspectionLow.visible=false;scene.add(inspectionLow);trace.mesh.userData.window=inspect.userData.window=[0,0];}ready=true;$('load').hidden=true;$('speed').oninput();ui();
}
init().catch(e=>{console.error(e);$('load').textContent='Не удалось загрузить 3D-сцену. Обнови страницу в браузере с поддержкой WebGL.'});
