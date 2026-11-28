// Small depth-buffer rasterizer for classrooms where WebGL is unavailable.
export function softwareRenderer(T,canvas){
 const ctx=canvas.getContext('2d'),mvp=new T.Matrix4(),vp=new T.Matrix4(),light=new T.Vector3(-.43,.77,.48),local=new T.Vector3(),quat=new T.Quaternion(),color=new T.Color(),cache=new WeakMap();
 let pixels,depth,packed,last=0,force=true;
 function setSize(w,h){const scale=Math.min(1,790/w,680/h);canvas.width=Math.max(1,w*scale);canvas.height=Math.max(1,h*scale);pixels=ctx.createImageData(canvas.width,canvas.height);packed=new Uint32Array(pixels.data.buffer);depth=new Float32Array(packed.length);force=true}
 function render(scene,cam,immediate=false){
   const now=performance.now();if(!force&&!immediate&&now-last<60)return;last=now;force=false;
   scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   packed.fill(0);depth.fill(Infinity);const w=canvas.width,h=canvas.height;
   scene.traverseVisible(o=>{
     if(!o.isMesh||o.material.opacity===0||(o.material.depthWrite===false&&!o.userData.screenColor)||o.userData.gpuOnly)return;
     const g=o.geometry,a=g.attributes.position,ind=g.index?.array; if(!a)return;
     let item=cache.get(g);if(!item){item=new Float32Array(a.count*3);cache.set(g,item);}
     mvp.multiplyMatrices(vp,o.matrixWorld);const e=mvp.elements,v=a.array;
     const win=o.userData.window;for(let j=win?win[0]*24:0,endj=win?win[1]*24:v.length;j<endj;j+=3){const x=v[j],y=v[j+1],z=v[j+2],cw=e[3]*x+e[7]*y+e[11]*z+e[15];item[j]=(1+(e[0]*x+e[4]*y+e[8]*z+e[12])/cw)*w*.5;item[j+1]=(1-(e[1]*x+e[5]*y+e[9]*z+e[13])/cw)*h*.5;item[j+2]=cw;}
     local.copy(light).applyQuaternion(o.getWorldQuaternion(quat).invert());color.copy(o.material.color);if(o.userData.screenColor)color.set(o.userData.screenColor);color.convertLinearToSRGB();const normals=g.attributes.normal?.array;
     const end=Math.min(ind?ind.length:a.count,g.drawRange.start+g.drawRange.count);
     for(let i=win?win[0]*36:g.drawRange.start;i<end;i+=3){const a=(ind?ind[i]:i)*3,b=(ind?ind[i+1]:i+1)*3,c=(ind?ind[i+2]:i+2)*3;
       if(o.userData.maxLayer!==undefined&&Math.min(v[a+1],v[b+1],v[c+1])>o.userData.maxLayer)continue;
       const x1=item[a],y1=item[a+1],x2=item[b],y2=item[b+1],x3=item[c],y3=item[c+1],z1=item[a+2],z2=item[b+2],z3=item[c+2];
       if(Math.min(z1,z2,z3)<.5)continue;
       const area=(x2-x1)*(y3-y1)-(y2-y1)*(x3-x1);if(Math.abs(area)<.03)continue;
       const minx=Math.max(0,Math.ceil(Math.min(x1,x2,x3))),maxx=Math.min(w-1,Math.floor(Math.max(x1,x2,x3))),miny=Math.max(0,Math.ceil(Math.min(y1,y2,y3))),maxy=Math.min(h-1,Math.floor(Math.max(y1,y2,y3)));
       const diffuse=normals?normals[a]*local.x+normals[a+1]*local.y+normals[a+2]*local.z:.5;
       const shading=.74+.27*Math.max(-.65,diffuse),rgb=0xff000000|(Math.min(255,color.b*255*shading)<<16)|(Math.min(255,color.g*255*shading)<<8)|Math.min(255,color.r*255*shading);
       for(let y=miny;y<=maxy;y++){let u=((minx-x1)*(y3-y1)-(y-y1)*(x3-x1))/area,l=((x2-x1)*(y-y1)-(y2-y1)*(minx-x1))/area;
         for(let x=minx;x<=maxx;x++,u+=(y3-y1)/area,l-=(y2-y1)/area){if(u<0||l<0||u+l>1)continue;if(o.userData.maxLayer!==undefined && v[a+1]+u*(v[b+1]-v[a+1])+l*(v[c+1]-v[a+1])>o.userData.maxLayer)continue;const z=z1+u*(z2-z1)+l*(z3-z1),p=y*w+x;if(z<depth[p]){depth[p]=z;packed[p]=rgb;}}
       }
     }
   });ctx.putImageData(pixels,0,0);
 }
 return {setPixelRatio(){},setClearColor(){},setSize,render,software:true};
}
