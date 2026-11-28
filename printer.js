// Educational reconstruction of the open-frame MK3S+. All lengths are millimetres.
export function createPrinter(T) {
  const root = new T.Group();
  root.name = 'Original Prusa i3 MK3S+';
  const paints = {};
  function paint(name, color, metallic = 0, roughness = 0.48) {
    return paints[name] = new T.MeshStandardMaterial({ color, metalness: metallic, roughness });
  }
  const frame = paint('frame',0x384756,.28), edge=paint('edge',0x293441,.35);
  const black=paint('black',0x252d36), rubber=paint('rubber',0x171f2a,0,.82);
  const white=paint('white',0xe3eaf0), ice=paint('ice',0xa9cbe5), blue=paint('blue',0x4c9add,.08);
  const steel=paint('steel',0xb7c4d1,.62,.25), darkSteel=paint('darkSteel',0x687785,.56,.36);
  const alloy=paint('alloy',0xa5b0bb,.52,.36), brass=paint('brass',0xdca853,.5,.32);
  const hot=paint('hot',0xef9850,.26,.37), wire=paint('wire',0x303b49), red=paint('red',0xba634b);
  const sheet=paint('sheet',0x697782,.26,.58);
  const cached = new Map(), V=(x,y,z)=>new T.Vector3(x,y,z);
  function geometry(key,make){if(!cached.has(key))cached.set(key,make());return cached.get(key)}
  function group(parent, name, x=0,y=0,z=0){
    const g=new T.Group(); parent.add(g);g.name=name;g.position.set(x,y,z);return g;
  }
  function mesh(parent,g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
  }
  function box(p,x,y,z,w,h,d,m) {
    const o=mesh(p,geometry('box',()=>new T.BoxGeometry(1,1,1)),m,x,y,z);
    o.scale.set(w,h,d);return o;
  }
  function cyl(p,x,y,z,r,h,m,axis='y',n=24,rBottom=r){
    const ratio=rBottom/r;
    const o=mesh(p,geometry('c'+n+'_'+ratio,()=>new T.CylinderGeometry(1,ratio,1,n)),m,x,y,z);
    o.scale.set(r,h,r); if(axis==='x')o.rotation.z=-Math.PI/2;
    if(axis==='z')o.rotation.x=Math.PI/2;return o;
  }
  function tor(p,x,y,z,r,t,m,axis='z',n=48){
    const o=mesh(p,geometry('t'+r+'_'+t+'_'+n,()=>new T.TorusGeometry(r,t,6,n)),m,x,y,z);
    if(axis==='x')o.rotation.y=Math.PI/2;if(axis==='y')o.rotation.x=Math.PI/2;return o;
  }
  function beam(p,a,b,r,m,n=12){
    let d=b.clone().sub(a),c=a.clone().lerp(b,.5);
    const o=cyl(p,c.x,c.y,c.z,r,d.length(),m,'y',n);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o;
  }
  function bolt(p,x,y,z,axis='z',size=2.4){
    cyl(p,x,y,z,size,1.8,darkSteel,axis,12);const offset=axis==='x'?[1,0,0]:axis==='y'?[0,1,0]:[0,0,1];
    cyl(p,x+offset[0],y+offset[1],z+offset[2],size*.46,.18,rubber,axis,6);
  }
  function tag(p,part){p.userData.part=part;return p}
  // Single-piece frame with the rectangular window cut through it.
  const shape=new T.Shape();
  [[-163,-55],[163,-55],[163,-24],[151,-19],[151,243],[146,251],[117,251],[109,264],[-109,264],[-117,251],[-146,251],[-151,244],[-151,-19],[-163,-25]].forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));
  shape.closePath();const hole=new T.Path();
  hole.moveTo(-126,-24);hole.lineTo(-126,227);hole.lineTo(126,227);hole.lineTo(126,-24);hole.closePath();shape.holes.push(hole);
  mesh(root,new T.ExtrudeGeometry(shape,{depth:6,bevelEnabled:true,bevelSize:1.2,bevelThickness:1.2,bevelSegments:1,curveSegments:7}),frame,0,0,-34);
  // Base extrusions, end plates, vibration feet and Y-axis linear guides.
  const chassis=tag(group(root,'Основание и направляющие'),'drive');
  for(const x of [-92,92]){
    box(chassis,x,-44,0,29,29,285,edge);
    for(const sx of [-1,1]) box(chassis,x+sx*14.7,-44,0,1,5,276,rubber);
    box(chassis,x,-29.5,0,5,1,275,rubber);
    for(const z of [-120,115])box(chassis,x,-64,z,26,11,34,rubber);
  }
  for(const z of [-140,140]){
    box(chassis,0,-42,z,220,32,6,frame);
    for(const x of [-102,-82,82,102])bolt(chassis,x,-42,z+3.5);
    for(const x of [-82,82]){
      box(chassis,x,-27,z,16,18,14,white);bolt(chassis,x,-26,z+7.5);
    }
  }
  for(const x of [-82,82])cyl(chassis,x,-22,0,4,282,steel,'z');
  box(chassis,1,-29,0,6,2,270,rubber);box(chassis,1,-42,0,6,2,270,rubber);
  // Vertical motors and screws on both sides; electronics enclosure and PSU at rear.
  function stepper(p,x,y,z,axis='y'){
    const q=group(p,'Шаговый двигатель',x,y,z);
    if(axis==='x')q.rotation.z=-Math.PI/2;if(axis==='z')q.rotation.x=Math.PI/2;
    box(q,0,0,0,39,28,39,darkSteel);
    for(const side of [-1,1]){
      box(q,0,side*16,0,40,5,40,black);
      for(const dx of [-15,15])for(const dz of [-15,15])bolt(q,dx,side*19,dz,'y',1.7);
    }
    return q;
  }
  for(const sign of [-1,1]){
    const x=sign*147;
    stepper(chassis,x,-19,-12);
    box(chassis,x,3,-12,39,6,34,white);
    cyl(chassis,sign*151,124,-20,4,244,steel);
    cyl(chassis,sign*136,124,-7,3.7,244,darkSteel);
    for(let h=10;h<241;h+=4)tor(chassis,sign*136,h,-7,3.8,.55,steel,'y',12);
    box(chassis,sign*144,243,-17,30,11,33,white);
    bolt(chassis,sign*144,243,0);
  }
  box(root,-135,55,-61,36,120,47,black);
  for(let y=11;y<103;y+=8)box(root,-154,y,-60,1,2,30,edge);
  box(root,142,57,-76,42,149,67,alloy);box(root,142,-8,-76,44,34,70,black);
  for(let y=22;y<120;y+=8)for(let z=-92;z<-53;z+=9)box(root,163.3,y,z,.6,3,5,darkSteel);
  stepper(chassis,4,-32,-146,'x');
  const bed=tag(group(root,'Подвижный стол'),'drive');
  box(bed,0,-9,0,210,4,183,black);
  for(const x of [-82,82])for(const z of [-59,59]){
    cyl(bed,x,-18,z,8,31,alloy,'z');box(bed,x,-12,z,14,9,26,edge);
  }
  box(bed,0,-4.9,0,252,5.8,212,edge);
  box(bed,0,-1.4,0,251,2.8,212,sheet);
  box(bed,-86,-2,108,25,2.2,5,sheet);
  const grid=paint('grid',0x84919b,.13);
  for(let x=-100;x<=100;x+=25)box(bed,x,.025,0,.36,.05,200,grid);
  for(let z=-100;z<=100;z+=25)box(bed,0,.025,z,240,.05,.36,grid);
  box(bed,-105,-6,-112,36,13,25,black);
  const lift=tag(group(root,'Подъём по оси Z'),'drive');
  for(const x of [-143,143]){
    box(lift,x,38,-14,31,38,32,white);box(lift,x,29,1,27,19,8,ice);
    cyl(lift,x,39,-8,11,15,ice);
    bolt(lift,x-7,30,6);bolt(lift,x+7,30,6);
  }
  for(const h of [24,69])cyl(lift,0,h,-14,4,286,steel,'x');
  for(const h of [45,57])box(lift,0,h,-6,287,2.5,6,rubber);
  const drive=tag(group(lift,'Привод каретки',-145,51,-8),'drive');
  stepper(drive,0,0,-21,'z');
  const pulley=group(drive,'Ведущий шкив');
  cyl(pulley,0,0,0,7,10,alloy,'z');bolt(pulley,0,0,6,'z',3);
  for(let i=0;i<8;i++){let a=i*Math.PI/4;box(pulley,5*Math.cos(a),5*Math.sin(a),5.2,1,2,1,edge).rotation.z=a}
  cyl(lift,143,51,-6,7,9,darkSteel,'z');
  // Extruder's local origin is the tip of the nozzle.
  const head=tag(group(lift,'Печатающая головка'),'head');
  const covers=group(head,'Корпус экструдера');
  box(covers,0,51,-10,43,54,18,black);
  box(covers,0,64,5,41,25,22,white);box(covers,0,66,16.4,36,18,1,ice);
  box(covers,0,33,11,41,37,14,black);
  function fan(p,x,y,z,r){
    const q=group(p,'Вентилятор',x,y,z);
    cyl(q,0,0,0,r,4,rubber,'z');
    for(let i=0;i<7;i++){const a=i*2*Math.PI/7;box(q,Math.sin(a)*r*.53,Math.cos(a)*r*.53,2,r*.42,r*.52,2.1,darkSteel).rotation.z=-a-.47}
    cyl(q,0,0,3.6,r*.34,3,edge,'z');tor(q,0,0,3,r,1.1,black);
    return q;
  }
  const blower=fan(covers,0,33,19,15.5);
  for(const x of [-16.5,16.5])for(const y of [19,47])bolt(covers,x,y,19.8,'z',1.8);
  stepper(covers,0,61,-21,'z');box(covers,12,12,10,14,10,19,black);
  box(head,-23,38,-2,6,19,8,ice);cyl(head,-23,19,-2,3.8,22,steel);cyl(head,-23,7,-2,3.8,3,black);
  const internal=group(head,'Механизм подачи и нагрева');
  cyl(internal,0,4,0,3.6,8,brass,'y',6,.105);
  cyl(internal,0,9.4,0,4.6,4.8,brass,'y',6);box(internal,0,14,0,16,8,13,alloy);
  cyl(internal,0,21,0,2.6,10,steel);cyl(internal,0,31,0,4.2,15,steel);
  for(let y=24;y<=38;y+=2.8)cyl(internal,0,y,0,8.5,1.3,alloy);
  const insides=group(head,'Учебный разрез');insides.visible=false;
  box(insides,0,52,-7,34,40,3,ice);
  const gears=[];
  for(const x of [-6,6]){
    const g=group(insides,'Шестерня подачи',x,53,0);gears.push(g);
    cyl(g,0,0,0,5.5,7,brass,'z',24);
    for(let i=0;i<12;i++){let a=i*Math.PI/6;box(g,Math.cos(a)*5.7,Math.sin(a)*5.7,0,1.65,1.65,7,brass).rotation.z=a}
    cyl(g,0,0,4,1.9,1.8,steel,'z');
  }
  cyl(insides,0,46,2.5,1.02,65,blue);
  box(insides,0,14,7.1,13.4,7.8,1.6,hot);cyl(insides,0,9.5,6.5,.92,13,blue);
  // Filament reel on top bar. Spokes and the marker make rotation visible.
  const spool=tag(group(root,'Катушка',0,349,-24),'spool');
  const holder=tag(group(root,'Держатель катушки'),'spool');
  for(const x of [-37,37]){
    beam(holder,V(x,260,-28),V(x,348,-24),4.5,white);
    box(holder,x,263,-27,13,9,25,white);
  }
  cyl(holder,0,349,-24,5.5,92,darkSteel,'x');
  cyl(spool,0,0,0,64,61,blue,'x',64);
  for(let x=-29;x<=29;x+=2)tor(spool,x,0,0,64,.56,ice,'x',64);
  for(const sign of [-1,1]){
    const x=sign*34;tor(spool,x,0,0,77,3.7,edge,'x',72);tor(spool,x,0,0,28,3.8,edge,'x',48);
    cyl(spool,x,0,0,18,5,black,'x');
    for(let i=0;i<8;i++){
      let a=i*Math.PI/4;let o=box(spool,x,Math.cos(a)*47,Math.sin(a)*47,4.5,59,8,edge);o.rotation.x=a;
    }
    cyl(spool,x+sign*2,0,0,6.4,4,darkSteel,'x');
  }
  // Angled front display, with graphics mapped to its local face.
  function printLabel(p,txt,w,h,x,y,z,fg,bg,font,rotX=0){
    const c=document.createElement('canvas');c.width=768;c.height=128;
    const ctx=c.getContext('2d'); if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height)}
    ctx.fillStyle=fg;ctx.textBaseline='middle';ctx.textAlign='center';ctx.font=font||'bold 72px sans-serif';
    ctx.fillText(txt,c.width/2,c.height*.52);
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
    const m=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
    const o=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);o.userData.screenColor=bg;o.rotation.x=rotX;return o;
  }
  printLabel(root,'ORIGINAL PRUSA',86,11,0,246,-26.1,'#edf3f7',null);
  const lcd=group(chassis,'Экран',0,-42,160);lcd.rotation.x=-.46;
  box(lcd,0,0,0,110,36,21,white);box(lcd,-11,0,11,69,24,1.8,edge);
  printLabel(lcd,'PRUSA   i3 MK3S+',64,18,-11,0,12.1,'#c7f3fd','#306c99','bold 74px monospace');
  cyl(lcd,39,0,14,8,9,frame,'z',30);box(lcd,39,3,19,1,4,.7,steel);
  for(const x of [-47,47])for(const yy of [-12,12])bolt(lcd,x,yy,11,'z',1.5);
  // Batch stationary mesh children while leaving moving groups independently animatable.
  function batch(p){
    p.children.filter(o=>o.isGroup).forEach(batch);
    const by=new Map();
    p.children.filter(o=>o.isMesh&&!o.material.map).forEach(o=>{
      const list=by.get(o.material)||[];list.push(o);by.set(o.material,list);
    });
    for(const [m,items] of by){
      if(items.length<2)continue;
      let pos=[],norm=[],idx=[],offset=0;
      for(const o of items){
        o.updateMatrix();const geo=o.geometry, a=geo.attributes.position,b=geo.attributes.normal;
        const nm=new T.Matrix3().getNormalMatrix(o.matrix),v=new T.Vector3(),n=new T.Vector3();
        for(let i=0;i<a.count;i++){
          v.fromBufferAttribute(a,i).applyMatrix4(o.matrix);pos.push(v.x,v.y,v.z);
          n.fromBufferAttribute(b,i).applyMatrix3(nm).normalize();norm.push(n.x,n.y,n.z);
        }
        if(geo.index){for(let i=0;i<geo.index.count;i++)idx.push(offset+geo.index.getX(i))}
        else {for(let i=0;i<a.count;i++)idx.push(offset+i)}
        offset+=a.count;p.remove(o);
      }
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));geo.setIndex(idx);mesh(p,geo,m);
    }
  }
  batch(root);
  // Lightweight tubular curves for flexible leads. Reuse typed arrays during motion.
  function lead(part,r,mat){
    const n=24,k=6,g=new T.BufferGeometry(),verts=new Float32Array((n+1)*k*3),idx=[];
    for(let i=0;i<n;i++)for(let j=0;j<k;j++){let a=i*k+j,b=i*k+(j+1)%k;idx.push(a,b,a+k,b,b+k,a+k)}
    g.setAttribute('position',new T.BufferAttribute(verts,3));g.setIndex(idx);
    const obj=mesh(root,g,mat);tag(obj,part);obj.frustumCulled=false;
    return function(a,b,c,d){
      const curve=new T.CubicBezierCurve3(a,b,c,d);
      for(let i=0;i<=n;i++){
        const t=i/n,v=curve.getPoint(t),dir=curve.getTangent(t),u=dir.clone().cross(V(0,0,1));
        if(u.lengthSq()<.0001)u=dir.clone().cross(V(1,0,0));u.normalize();const w=dir.clone().cross(u).normalize();
        for(let j=0;j<k;j++){let theta=2*Math.PI*j/k,pt=v.clone().addScaledVector(u,Math.cos(theta)*r).addScaledVector(w,Math.sin(theta)*r);
          const ix=(i*k+j)*3;verts[ix]=pt.x;verts[ix+1]=pt.y;verts[ix+2]=pt.z;}
      }
      g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
    }
  }
  const filament=lead('spool',1.15,blue),umbilical=lead('head',3.4,wire),bedLead=lead('drive',2.5,wire);
  let oldX=NaN,oldY=NaN,oldZ=NaN;
  function setMotion(x=0,y=0,z=0,e=0){
    head.position.x=x;bed.position.z=y;lift.position.y=z;spool.rotation.x=-e/64;pulley.rotation.z=-x/7;
    gears.forEach((g,i)=>g.rotation.z=(i?1:-1)*e/6);blower.rotation.z=e*.55;
    if(!Number.isFinite(oldX)||Math.abs(x-oldX)+Math.abs(z-oldZ)>1.5){
      filament(V(0,347,40),V(0,303,44),V(x,143+z,4),V(x,75+z,4));
      umbilical(V(-141,91,-69),V(-146,130,-107),V(x,124+z,-81),V(x,64+z,-40));
      oldX=x;oldZ=z;
    }
    if(!Number.isFinite(oldY)||Math.abs(y-oldY)>1.5){
      bedLead(V(-106,-7,-111+y),V(-136,-5,-167+y),V(-162,13,-109),V(-139,25,-75));oldY=y;
    }
  }
  function setCutaway(visible){covers.visible=!visible;insides.visible=!!visible}
  setMotion(-65,0,36,0);root.updateMatrixWorld(true);
  return {root,bed,head,spool,drive,setMotion,setCutaway};
}
