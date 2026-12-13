// Lemon-kun faces +Z with the origin between his feet on the deck.
function createLemonKun(THREE,mergeGeometries,paintedTexture){
  const root=new THREE.Group();
  root.name='Lemon-kun';
  const lemon=0xffdc48,light=0xffed8c,gold=0xf3a52c,cream=0xfff7cf;
  const green=0x69983d,navy=0x35496c;
  // One small atlas for the curved face, the apron and the cut lemon purse.
  const atlas=paintedTexture(512,512,ctx=>{
    ctx.fillStyle='white';ctx.fillRect(0,0,512,512);
    const ink='#462b22';
    function oval(x,y,rx,ry,color){
      ctx.fillStyle=color;
      ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();
    }
    function stroke(path,width,color=ink){
      ctx.lineWidth=width;ctx.strokeStyle=color;
      ctx.stroke(new Path2D(path));
    }
    ctx.lineCap='round';ctx.lineJoin='round';
    ctx.save();
    ctx.scale(1.2,1);
    ctx.translate(213,159);
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);
      const blush=ctx.createRadialGradient(129,34,4,129,34,52);
      blush.addColorStop(0,'#ff8a84d9');blush.addColorStop(1,'#ff8a8400');
      oval(129,34,54,41,blush);
      for(const x of [108,124,140,156]){
        ctx.strokeStyle='#ec7868';ctx.lineWidth=4;
        ctx.beginPath();ctx.moveTo(x-side*4,42);ctx.lineTo(x+side*4,26);ctx.stroke();
      }
      oval(78,-10,24,26,ink);
      oval(78,2,13,8,'#965938');
      oval(78-side*4,-19,10,10,'#ffffff');
      oval(79+side*5,3,5,4,'#ffe6b7');
      stroke('M71 -85 Q81 -88 94 -77',5);
      ctx.restore();
    }
    oval(0,18,7,5,ink);
    ctx.fillStyle='#fa8d86';
    ctx.fill(new Path2D('M-19 39 Q0 32 19 39 C17 72 -17 72 -19 39'));
    stroke('M-19 39 C-17 72 17 72 19 39 M-34 33 Q-26 48 -9 38 Q0 34 0 18 Q0 34 9 38 Q26 48 34 33',6);
    stroke('M-6 77 Q0 81 7 77',3,'#bd854c');
    ctx.restore();

    ctx.fillStyle='#415b83';ctx.fillRect(0,332,372,176);
    ctx.setLineDash([4,4]);
    stroke('M6 342 H366 V496 H6 Z',2,'#9db5d6');
    ctx.setLineDash([]);
    ctx.fillStyle='#fff9e2';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold 56px "Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP",sans-serif';
    ctx.fillText('れもねーど',179,418,230);
    stroke('M294 468 L324 436 C342 462 317 485 294 468 Z M302 460 L316 466 M309 452 L326 455',3,'#fff9e2');

    ctx.save();
    ctx.translate(443,369);
    oval(0,0,64,64,'#ffc72c');
    oval(0,0,56,56,'#fff2bd');
    for(let i=0;i<6;i++){
      ctx.fillStyle=i%2?'#ffb923':'#ffda38';
      ctx.beginPath();ctx.moveTo(5,1);ctx.arc(0,0,49,.04,Math.PI/6-.04);
      ctx.closePath();ctx.fill();ctx.rotate(Math.PI/6);
    }
    ctx.restore();
  });
  const fabric=new THREE.MeshBasicMaterial({map:atlas,vertexColors:true,toneMapped:false});
  const body=[],head=[],upperArm=[],paw=[];
  // Bake a soft key and warm bounce into the vertices once. Each moving part
  // is a single draw, including the trim and small details.
  const normal=new THREE.Vector3(),key=new THREE.Vector3(-.45,.75,.58).normalize();
  function add(parts,geometry,color,textureRect){
    const {position,normal:n,uv}=geometry.attributes;
    const tint=new THREE.Color(color),colors=new Float32Array(position.count*3);
    for(let i=0;i<position.count;i++){
      const diffuse=normal.fromBufferAttribute(n,i).dot(key);
      const shade=.70+.42*diffuse;
      colors[3*i]=tint.r*(shade+.13*(1-diffuse));
      colors[3*i+1]=tint.g*shade;
      colors[3*i+2]=tint.b*(shade-.07*(1-diffuse));
      if(textureRect){
        const [x,y,w,h]=textureRect;
        uv.setXY(i,(x+w*uv.getX(i))/512,1-(y+h*(1-uv.getY(i)))/512);
      }else uv.setXY(i,.95,.07);
    }
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
    parts.push(geometry);
  }
  function oval(parts,color,x,y,z,rx,ry,rz,angle=0){
    const g=new THREE.SphereGeometry(1,16,10);
    add(parts,g.scale(rx,ry,rz).rotateZ(angle).translate(x,y,z),color);
  }
  function curve(parts,color,radius,points,steps=12){
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    add(parts,new THREE.TubeGeometry(path,steps,radius,6),color);
  }
  function round(parts,color,profile,depth){
    const points=profile.map(([r,y])=>new THREE.Vector2(r,y));
    add(parts,new THREE.LatheGeometry(points,32).scale(1,1,depth),color);
  }
  function mesh(parts,name){
    const result=new THREE.Mesh(mergeGeometries(parts),fabric);
    result.name=name;
    for(const g of parts)g.dispose();
    return result;
  }

  // Soft body, little feet and an apron wrapped around the belly.
  round(body,lemon,[[0,.33],[1.1,.42],[1.65,.76],[2.03,1.34],[2.13,1.92],
    [2.08,2.55],[1.86,3.18],[1.26,3.64],[0,3.78]],.76);
  for(const side of [-1,1])oval(body,lemon,side*.85,.43,.14,.39,.44,.52,-side*.18);
  const apron=new THREE.CylinderGeometry(2.17,2.22,1.35,24,1,true,-1.07,2.14);
  apron.scale(1,1,.8).translate(0,1.43,0);
  add(body,apron,0xffffff,[2,335,367,170]);
  round(body,navy,[[2.13,1.98],[2.23,2.01],[2.24,2.15],[2.14,2.2]],.81);
  // Satchel strap follows the front of the body from shoulder to hip.
  const strap=[[-1.85,3.32,.92],[-1.24,2.94,1.41],[0,2.47,1.68],[1,2.04,1.72],[1.68,1.62,1.38]];
  curve(body,0x75401c,.085,strap);
  curve(body,0xffcd80,.045,strap.map(([x,y,z])=>[x,y+.015,z+.05]));
  const rind=new THREE.CylinderGeometry(.68,.68,.44,24,1,true,-Math.PI/2,Math.PI);
  add(body,rind.rotateX(Math.PI/2).rotateZ(.3).translate(2.25,1.79,1.15),gold);
  const bag=new THREE.CircleGeometry(.68,24,Math.PI,Math.PI);
  add(body,bag.rotateZ(.3).translate(2.25,1.79,1.37),0xffffff,[379,305,128,128]);
  add(body,new THREE.BoxGeometry(1.36,.085,.45).rotateZ(.3).translate(2.25,1.79,1.15),light);
  oval(body,0xa35b23,1.67,1.59,1.39,.085,.085,.04);
  oval(body,lemon,-1.72,2.52,1.02,.47,.88,.47,-.35);
  oval(body,light,-1.46,2.03,1.36,.44,.41,.39);

  // A tapered lemon hood with a small crown and a raised, convex face.
  round(head,lemon,[[0,2.59],[1.36,2.74],[1.97,3.06],[2.37,3.49],[2.58,3.99],
    [2.67,4.6],[2.63,5.18],[2.48,5.7],[2.25,6.16],[1.9,6.59],[1.46,6.94],
    [.96,7.16],[.62,7.28],[.44,7.49],[.29,7.57],[0,7.59]],.75);
  for(const side of [-1,1])oval(head,lemon,side*1.82,6.73,.03,.36,.37,.35);
  const rim=new THREE.SphereGeometry(1,40,24);
  add(head,rim.scale(2.13,1.67,.92).translate(0,4.68,1.17),0xad6928);
  const face=new THREE.SphereGeometry(1,40,24);
  const {position,uv}=face.attributes;
  for(let i=0;i<position.count;i++)uv.setXY(i,(position.getX(i)+1)/2,(position.getY(i)+1)/2);
  face.scale(2.065,1.60,1.10).translate(0,4.68,1.23);
  add(head,face,cream,[0,0,512,320]);
  oval(head,0xfff7cc,-.94,6.74,1.04,.195,.065,.07,.48);
  oval(head,0xfff7cc,-.67,6.91,.98,.064,.058,.055);
  oval(head,light,-2.34,5.32,.89,.08,.15,.08,-.34);

  // Two intertwined strands, with the tied ends at the temple.
  for(let strand=0;strand<2;strand++){
    const path=[];
    for(let i=0;i<=144;i++){
      const a=i*Math.PI/72+Math.PI,twist=16*a+strand*Math.PI;
      const r=2.345+.086*Math.cos(twist);
      path.push([r*Math.sin(a),6.13+.085*Math.sin(twist)+.14*Math.cos(a),r*.81*Math.cos(a)]);
    }
    curve(head,strand?0xfff8e6:0xffb933,.105,path,180);
  }
  oval(head,cream,2.27,6.14,.58,.24,.23,.24);
  for(const side of [-1,1]){
    const y=6.22+side*.34;
    curve(head,cream,.095,[[2.26,6.15,.58],[2.53,6.23+side*.15,.57],[2.81,y,.5]],6);
    oval(head,lemon,2.85,y,.5,.18,.13,.13,side*.54);
  }
  curve(head,0x70582c,.085,[[0,7.53,0],[.01,7.93,.02],[-.16,8.31,0]]);
  curve(head,green,.067,[[0,7.76,0],[.24,7.98,.02],[.53,8.09,0]]);
  // Fold the two halves of the pointed leaf along its central vein.
  const leaf=new THREE.PlaneGeometry(1,1,12,4);
  const vertices=leaf.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const t=vertices.getX(i)+.5,v=vertices.getY(i)*2;
    const bow=Math.sin(t*Math.PI);
    vertices.setXYZ(i,.15+1.68*t,7.88+.44*t+v*.41*bow,.02+bow*(.21-.16*Math.abs(v)));
  }
  leaf.computeVertexNormals();
  add(head,leaf,0x8fc448);
  curve(head,green,.031,[[.12,7.87,.04],[.56,8,.20],[.98,8.1,.25],[1.74,8.31,.06]]);
  curve(head,green,.017,[[.58,8.02,.2],[.68,8.15,.19],[.82,8.29,.14]],5);
  curve(head,green,.017,[[.9,8.08,.23],[1.02,8,.18],[1.24,7.96,.11]],5);

  // A two-joint wave keeps the paw clear of the hood as it changes direction.
  oval(upperArm,lemon,.5,0,0,.81,.39,.4);
  oval(paw,lemon,0,.53,0,.37,.81,.38);
  oval(paw,light,0,1.15,.025,.44,.5,.41);
  oval(paw,lemon,-.31,1.02,.19,.19,.25,.21,.56);
  const torso=mesh(body,'Apron and satchel'),hood=mesh(head,'Lemon hood');
  const shoulder=mesh(upperArm,'Waving arm'),hand=mesh(paw,'Paw');
  hood.geometry.translate(0,-2.95,0);hood.position.y=2.95;
  shoulder.position.set(1.77,2.56,.88);
  hand.position.set(1.03,0,0);
  root.add(torso,hood,shoulder);shoulder.add(hand);
  function wave(seconds){
    const ease=THREE.MathUtils.smoothstep;
    const raised=ease(seconds,0,.32)*(1-ease(seconds,1.92,2.32));
    const beat=Math.sin((seconds-.32)*Math.PI*3.8);
    shoulder.rotation.z=-1.18+raised*(1.61+.07*beat);
    hand.rotation.z=-1.06+raised*(.19+.45*beat);
    hood.rotation.z=raised*(.06+.048*Math.sin(seconds*7));
    hood.rotation.x=.055*raised*Math.sin(seconds*7-1);
  }
  wave(0);
  return {root,wave};
}
