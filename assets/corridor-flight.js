// The portal and hall move past the aircraft in the game's flight coordinates.
// Both portals use the same open tunnel, rotated 180 degrees at the far end.
function createCorridorFlight(THREE, scene, renderer, camera, loadModel, rockDetail, mergeGeometries, flightBounds, lemonModel) {
  const scale = 32, halfWidth = 1.4 * scale, height = 2.62 * scale;
  const tunnel = 312, floorY = 3, sight = 1460;
  const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
  const mix = THREE.MathUtils.lerp;
  const group = new THREE.Group();
  group.name = 'Mountain passage';
  group.visible = false;
  scene.add(group);
  const shells = [];
  let entrance, exit, horizon, span = 0, loading = null;
  let active = false, distance = 0, exitAt = Infinity;
  let bands, lastFighterAt=Infinity, dodgeFrom=Infinity, firstBand=Infinity, bandSpeedScale=1;
  const students=[],doorsBySide=new Map([[-1,[]],[1,[]]]),crossings=[];
  const openDoor={value:new THREE.Vector3()};
  let visit=0,flightSpeed=0,nextCrossing=0,walker=null,lemonWalker,shadow=null;
  let walkingPace=1,doorLeadSeconds=2.22;

  // Door leaf vertices (including the handle and porthole) carry the hinge
  // exported by the model. Animate only the student's classroom door.
  function animateDoors(mesh){
    if(!mesh.geometry.getAttribute('_doorhinge'))return;
    mesh.material.onBeforeCompile=shader=>{
      shader.uniforms.openDoor=openDoor;
      shader.vertexShader='attribute float _doorhinge; uniform vec3 openDoor;\n'+shader.vertexShader
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          float side=sign(position.x);
          float hingeWorld=modelMatrix[3].z+modelMatrix[2].z*_doorhinge;
          float angle=openDoor.z;
          if(_doorhinge<0.0 && side==openDoor.x && abs(hingeWorld-openDoor.y)<0.1){
            vec2 hinge=vec2(side*1.503,_doorhinge);
            vec2 v=position.xz-hinge;
            float c=cos(angle),s=sin(angle);
            transformed.xz=hinge+vec2(c*v.x+s*v.y,-s*v.x+c*v.y);
          }`);
    };
  }
  function planCrossings(){
    let after=tunnel+flightSpeed*doorLeadSeconds;
    let studentIndex=Math.floor(Math.random()*students.length);
    const minGapSeconds=Math.max(3.8,12/Math.sqrt(visit));
    for(let i=0;i<visit+1;i++){
      const side=Math.random()<.5?-1:1;
      const options=doorsBySide.get(side);
      const tileStart=tunnel+Math.floor((after-tunnel)/span)*span;
      const first=options.findIndex(door=>tileStart+door.depth>=after);
      // Pick among upcoming doors across the tile seam. On later visits use
      // nearby doors so the extra students increase traffic through the hall.
      const choices=i===0?options.length:Math.max(2,Math.ceil(options.length/visit));
      const index=(first<0?options.length:first)+Math.floor(Math.random()*choices);
      const door=options[index%options.length];
      const depth=tileStart+door.depth+(index>=options.length?span:0);
      // Swap one scheduled walker, keeping a student between mascot appearances.
      const useLemon=crossings.at(-1)?.walker!==lemonWalker&&Math.random()<1/6;
      const actor=useLemon?lemonWalker:students[studentIndex];
      if(!useLemon)studentIndex=(studentIndex+1)%students.length;
      crossings.push({door,depth,walker:actor,hit:false});
      after=depth+flightSpeed*(minGapSeconds+Math.random()*1.2);
    }
  }
  function hideWalker(){
    if(walker)walker.mesh.visible=false;
    walker=null;
    if(shadow)shadow.visible=false;
    openDoor.value.set(0,0,0);
  }
  function updateWalker(player){
    if(!entrance||!visit)return false;
    if(!crossings.length)planCrossings();
    const event=crossings[nextCrossing];
    if(!event||(nextCrossing===crossings.length-1&&!Number.isFinite(exitAt)))return false;
    const doorZ=distance-event.depth,age=(doorZ/flightSpeed+doorLeadSeconds)*walkingPace;
    if(age<0)return false;
    const {door}=event,{side}=door;
    // Step out through the opening, round a corner, then walk towards +Z
    // beside the benches. The plane can fly in either side lane or the center.
    const isLemon=event.walker===lemonWalker;
    const startX=halfWidth+(isLemon?22:12),laneX=isLemon?22:20,turnRadius=8;
    const entrySpeed=38,walkSpeed=13,settleTime=1.8;
    const walkTime=Math.max(0,age-.12),moving=smooth(0,.18,walkTime);
    // Integrate the brisk first step slowing to a walk as the student turns.
    const settle=Math.min(walkTime/settleTime,1);
    const walked=walkSpeed*walkTime+(entrySpeed-walkSpeed)*settleTime*settle*(1-.5*settle);
    const straight=startX-laneX-turnRadius;
    const turn=Math.min(Math.PI/2,Math.max(0,walked-straight)/turnRadius);
    const alongWall=Math.max(0,walked-straight-turnRadius*Math.PI/2);
    const x=side*(startX-Math.min(walked,straight)-turnRadius*Math.sin(turn));
    // The mascot sidesteps through the doorway, just behind the swinging leaf.
    const z=doorZ+turnRadius*(1-Math.cos(turn))+alongWall-(isLemon?2:0);
    if(z>75){hideWalker();nextCrossing++;return false;}
    walker=event.walker;
    const mesh=walker.mesh;
    mesh.visible=true;mesh.position.set(x,floorY,z);
    mesh.rotation.y=isLemon?0:-side*(Math.PI/2-turn);
    walker.pose(walked,moving,side*.6*smooth(3,14,walked)*(1-smooth(23,38,walked)));
    shadow.visible=true;shadow.position.set(x,floorY+.10,z);
    const opening=smooth(0,.4,age)*(1-smooth(23,38,walked));
    openDoor.value.set(side,doorZ+scale*(door.hinge-door.z),-side*1.41*opening);
    if(!player||event.hit||Math.abs(z)>22)return false;
    event.hit=walker.touchesPlane(player);
    return event.hit;
  }

  // Each station moves from an asymmetric natural arch to the exact rectangular
  // cross-section of the GLB. The center of the floor stays clear for diving.
  const arch = [[-1,0],[-1,.22],[-.97,.49],[-.86,.72],[-.66,.90],[-.34,.98],
    [0,1],[.33,.97],[.64,.89],[.85,.73],[.97,.49],[1,.22],[1,0],[.5,0],[0,0],[-.5,0]];
  const hall = [[-1,0],[-1,.22],[-1,.49],[-1,.75],[-1,1],[-.5,1],
    [0,1],[.5,1],[1,1],[1,.75],[1,.49],[1,.22],[1,0],[.5,0],[0,0],[-.5,0]];
  const floorAt = depth => mix(-1, floorY, smooth(0, tunnel * .78, depth));

  function makePortal() {
    const positions = [], colors = [], uvs = [], stone = [];
    const color = new THREE.Color();
    function triangle(a,b,c,tints,grain) {
      for (const [i,p] of [a,b,c].entries()) {
        positions.push(...p);
        colors.push(...tints[i].toArray());
        uvs.push((p[0]+.67*p[2])/47, (p[1]-.57*p[2])/47);
        stone.push(grain);
      }
    }
    function band(a,b,edgeCount,tintAt,grain) {
      for(let i=0;i<edgeCount;i++){
        const n=(i+1)%a.length;
        const tints=[tintAt(i,a[i],0),tintAt(i,a[n],0),tintAt(i,b[n],1),tintAt(i,b[i],1)];
        triangle(a[i],a[n],b[n],[tints[0],tints[1],tints[2]],grain);
        triangle(a[i],b[n],b[i],[tints[0],tints[2],tints[3]],grain);
      }
    }
    function station(d) {
      const fit=smooth(90,tunnel,d), rough=1-fit;
      const center=6*Math.sin(Math.PI*d/tunnel)*rough;
      return arch.map(([x,y],i)=>{
        const variation=2.4*Math.sin(i*2.46+d*.07)+1.5*Math.cos(i*.77-d*.098);
        return [center+mix(x*61,hall[i][0]*halfWidth,fit)+rough*variation*Math.abs(x),
          floorAt(d)+mix(y*(96+variation),hall[i][1]*height,fit),
          -d+rough*4.4*Math.cos(i*1.92+d*.057)];
      });
    }
    const rock=new THREE.Color(0x534639), wall=new THREE.Color(0xd9d6d6);
    const ceiling=new THREE.Color(0xa5a2a4), paving=new THREE.Color(0x48454a);
    const stations=12;
    let ring=station(0);
    const lip=ring;
    for(let k=1;k<=stations;k++){
      const next=station(tunnel*k/stations);
      band(ring,next,arch.length,(i,p,row)=>{
        const d=tunnel*(k-1+row)/stations, fit=smooth(76,tunnel,d);
        const floor=i>=12, top=i>=4&&i<8;
        const rough=(1-fit)*(.82+.23*Math.sin(i*5.4+k*3.1));
        const lamp=.12*Math.cos((tunnel-d)*Math.PI*2/(2.17*scale));
        const lit=rock.clone().multiplyScalar(.79+rough*.45+lamp);
        return lit.lerp(floor?paving:top?ceiling:wall,fit);
      },1-smooth(100,tunnel,tunnel*k/stations));
      ring=next;
    }
    // The GLB reflects its architecture below the translucent floor. Continue
    // that space into the tunnel so the outdoor sky cannot shine up through it.
    const mirrored=p=>[p[0],2*floorY-p[1],p[2]];
    const back=station(tunnel-66).map(mirrored);
    band(back,ring.map(mirrored),12,()=>new THREE.Color(0x514b4e),0);
    for(let i=1;i<12;i++)
      triangle(back[0],back[i],back[i+1],Array(3).fill(new THREE.Color(0x4a4548)),0);

    // Build the mountain around the actual opening. Its low flanks run into
    // the existing banks; the craggy ridgeline extends well above the tunnel.
    const mountain=[lip.slice(0,13)],shoulder=new THREE.Color(0x536444);
    for (const [r,width,peak,depth] of [[1,95,136,-10],[2,155,176,24],[3,242,153,81],[4,340,132,155]]) {
      mountain.push(arch.slice(0,13).map(([x,y],i)=>{
        const ridge=13*Math.sin(1.63*i+r*.7)+9*Math.cos(i*2.81-r);
        return [x*width+6*Math.sin(i+r*1.72),-16+y*(peak+ridge),
          -depth+18*Math.sin(i*1.1+r*.81)+8*Math.cos(i*2.68)];
      }));
    }
    for(let k=1;k<mountain.length;k++){
      band(mountain[k-1],mountain[k],12,(i,p,row)=>{
        const rockiness=Math.sin(i*2.7+k*1.83)*.5+.5;
        const grassy=smooth(75,210,Math.abs(p[0]))*(1-smooth(65,152,p[1]));
        color.set(0x867c6c).lerp(shoulder,grassy);
        return color.clone().multiplyScalar(.53+.48*rockiness+.14*row+.12*Math.max(0,-p[0]/180));
      },1);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geometry.setAttribute('stone',new THREE.Float32BufferAttribute(stone,1));
    const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false,map:rockDetail});
    material.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float stone; varying float vStone;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvStone=stone;');
      shader.fragmentShader='varying float vStone;\n'+shader.fragmentShader.replace('#include <map_fragment>',
        'float grit=texture2D(map,vMapUv).r; diffuseColor.rgb*=mix(1.0,.69+.57*grit,vStone);');
    };
    const portal=new THREE.Group();
    portal.add(new THREE.Mesh(geometry,material));

    // Recessed work lamps settle into the hall's existing downlight cadence.
    const mounts=[], bulbs=[];
    for(let i=0;i<4;i++){
      const d=tunnel-(i+.5)*2.17*scale;
      const top=station(d)[6];
      mounts.push(new THREE.Matrix4().makeScale(5,.95,3.2).setPosition(top[0],top[1]-1.6,-d));
      bulbs.push(new THREE.Matrix4().makeScale(3.5,.38,2.35).setPosition(top[0],top[1]-2.25,-d));
    }
    for(const [list,base] of [[mounts,0x414246],[bulbs,0xffffff]]){
      const lamps=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial({color:base,toneMapped:false}),list.length);
      list.forEach((matrix,i)=>{
        lamps.setMatrixAt(i,matrix);
        if(list===bulbs)lamps.setColorAt(i,new THREE.Color().setRGB(1,1-.09*i,1-.18*i));
      });
      portal.add(lamps);
    }
    return portal;
  }

  function closePassage() {
    hideWalker();
    active=false;distance=0;exitAt=Infinity;group.visible=false;
    lastFighterAt=dodgeFrom=firstBand=Infinity;
    bandSpeedScale=1;
    if(bands)bands.mesh.visible=false;
  }
  function reset() {
    closePassage();
    crossings.length=0;nextCrossing=visit=0;
  }
  function prepare() {
    if(loading)return loading;
    loading=(async()=>{
      const gltf=await loadModel();
      const model=gltf.scene;
      span=-model.userData.repeatTranslation[2]*scale;
      for(const [side] of doorsBySide){
        const options=model.userData.doorways.filter(door=>door.side===side)
          .map(door=>({...door,depth:-scale*door.z})).sort((a,b)=>a.depth-b.depth);
        doorsBySide.set(side,options);
      }
      model.traverse(node=>{
        if(!node.isMesh)return;
        animateDoors(node);
        node.material.toneMapped=false;
        if(node.material.map)node.material.map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
        if(node.material.name==='Polished floor')node.renderOrder=1;
      });
      model.scale.setScalar(scale);
      // Build the reusable rigs during the balloon course, one look per frame.
      const cloth=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91,envMapIntensity:.28,toneMapped:false});
      for(const [style,outfit] of campusStudentStyles.entries()){
        await new Promise(resolve=>requestAnimationFrame(resolve));
        const person=makeCampusStudent(THREE,mergeGeometries,style,cloth);
        person.mesh.scale.setScalar(outfit.size);
        students.push(person);group.add(person.mesh);
      }
      lemonWalker=makeWalkingLemonKun(THREE,lemonModel);
      group.add(lemonWalker.mesh);
      entrance=makePortal();exit=entrance.clone();exit.rotation.y=Math.PI;
      // Close the distant vanishing point in fog while the exit is out of view.
      horizon=new THREE.Mesh(new THREE.PlaneGeometry(2*halfWidth,2*height),
        new THREE.MeshBasicMaterial({color:0x928e90,toneMapped:false}));
      group.add(entrance,exit,horizon);
      for(let i=0;i<Math.ceil(sight/span)+1;i++){
        const shell=i===0?model:model.clone();
        shells.push(shell);group.add(shell);
      }
      const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
      const ctx=canvas.getContext('2d'),soft=ctx.createRadialGradient(16,16,0,16,16,16);
      soft.addColorStop(0,'rgba(29,22,31,.48)');soft.addColorStop(1,'rgba(29,22,31,0)');
      ctx.fillStyle=soft;ctx.fillRect(0,0,32,32);
      shadow=new THREE.Mesh(new THREE.PlaneGeometry(28,17),new THREE.MeshBasicMaterial({
        map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false,toneMapped:false}));
      shadow.rotation.x=-Math.PI/2;shadow.renderOrder=2;shadow.visible=false;group.add(shadow);
      bands=makeCorridorBands(THREE,halfWidth,flightBounds);
      group.add(bands.mesh);
      renderer.initTexture(bands.mesh.material.map);
      await renderer.compileAsync(group,camera,scene);
      return true;
    })().catch(error=>{
      console.warn('Mountain passage could not be loaded.',error);
      loading=null;reset();return false;
    });
    return loading;
  }
  function planBands(firstDepth){
    firstBand=firstDepth;
    const course=planBandSection(visit,firstBand,tunnel,span,flightSpeed);
    exitAt=course.exitAt;bandSpeedScale=course.speedScale;
    bands.layout(visit,course.length);
  }
  function place(){
    if(!entrance)return;
    group.visible=active&&distance>=-sight;
    if(!group.visible)return;
    // Draw the bands from the hall's sight distance. Fog reveals each row as it approaches.
    const bandZ=distance-firstBand;
    bands.mesh.visible=bandZ>=-sight;
    if(bands.mesh.visible)bands.mesh.position.z=bandZ;
    entrance.position.z=distance;
    entrance.visible=distance<tunnel+120;
    exit.visible=Number.isFinite(exitAt)&&exitAt-distance<sight;
    if(exit.visible)exit.position.z=distance-exitAt-tunnel;
    horizon.visible=!exit.visible;
    horizon.position.set(0,floorY,Math.min(-sight,distance-tunnel-5));
    const first=Math.max(0,Math.floor((distance-tunnel-75)/span));
    shells.forEach((shell,i)=>{
      const start=tunnel+(first+i)*span;
      shell.visible=start<exitAt-.001&&start-distance<sight;
      shell.position.set(0,floorY,distance-start);
    });
  }
  return {
    prepare,reset,
    begin(mouthZ,visitNumber,speed){
      reset();active=true;visit=visitNumber;flightSpeed=speed;
      // Speed up the door, step and walk together. Limit the approach so even
      // late visits leave about 1.2 seconds from the threshold to contact.
      const difficulty=1-Math.pow(.7,visit-1);
      walkingPace=mix(1,1.55,difficulty);
      doorLeadSeconds=mix(2.22,1.84,difficulty);
      distance=mouthZ;prepare();place();
    },
    advance(travel,player){
      if(!active)return;
      const previous=distance;
      if(bandSpeedScale>1&&distance>=dodgeFrom){
        const approach=smooth(dodgeFrom,firstBand,distance);
        const departure=1-smooth(exitAt-flightSpeed*.9,exitAt,distance);
        travel*=mix(1,bandSpeedScale,approach*departure);
      }
      // A slow connection leaves the entrance beyond outdoor fog until it is ready.
      distance=entrance?distance+travel:Math.min(-sight,distance+travel);
      if(distance>exitAt+tunnel+100){closePassage();return;}
      place();
      if(distance>=dodgeFrom)return player&&bands.touch(previous-firstBand,distance-firstBand,player);
      return updateWalker(player);
    },
    planExit(){
      // Replace only complete, still-unseen hall sections with the exit tunnel.
      const last=crossings.at(-1);
      // An early doorway in the final section still needs its full approach.
      const exitClearance=Math.max(1100,span-last.door.depth+flightSpeed*4.8);
      const needed=Math.max(distance+exitClearance,last.depth+1);
      const lastStudentTileEnd=tunnel+span*Math.ceil((needed-tunnel)/span);
      last.depth=lastStudentTileEnd-span+last.door.depth;
      // Give the last wave time to fly past before switching to dodge-only play.
      lastFighterAt=last.depth-flightSpeed*4.6;
      dodgeFrom=last.depth+flightSpeed*3.7;
      planBands(dodgeFrom+flightSpeed*4.5);
      place();
    },
    get active(){return active;},
    get canSpawnFighters(){return !active||(distance>=tunnel&&distance<lastFighterAt);},
    get bandChallenge(){return active&&distance>=dodgeFrom;},
    get canPlanExit(){return active&&span>0&&distance>=tunnel+span*.72&&exitAt===Infinity;},
    get exiting(){return Number.isFinite(exitAt);},
    get cover(){return active?smooth(-25,105,distance)*(1-smooth(-115,30,distance-exitAt-tunnel)):0;},
    get enclosed(){return active&&distance>tunnel+80&&exitAt-distance>sight;},
    get clouds(){return active?1-smooth(-400,-5,distance)*(1-smooth(-20,90,distance-exitAt-tunnel)):1;},
    get mouthZ(){return distance;},
    get exitZ(){return Number.isFinite(exitAt)?distance-exitAt-tunnel:-1e7;},
    descent(travel){return active?4*(smooth(-345,-65,distance+travel)-smooth(-345,-65,distance)):0;},
    ground(x,z){
      const d=distance-z;
      if(!active||!entrance||Math.abs(x)>halfWidth+6||d<0||d>exitAt+tunnel)return null;
      return Math.max(0,floorAt(Math.min(d,exitAt+tunnel-d)));
    }
  };
}

const corridorBandTitles=[
  'CREATING A WINNING BUSINESS PLAN',
  'BUILDING AN INTERNET BUSINESS/TRAVEL COMPANY',
  'BUSINESS STRATEGY',
  'MARKETING',
  'PRESENTING YOUR DATA',
  'THE AI DRIVEN BUSINESS',
  'INTRODUCTION TO FINANCIAL SECTION',
  'GENERATIVE AI & AI AGENTS',
  'BOOSTING YOUR BUSINESS WITH DIGITAL',
  'MARKET RESEARCH',
  'CONTENT MARKETING',
  'FINANCIAL PLANNING FOR JMEC',
  'BRANDING & DESIGNING THE CUSTOMER JOURNEY',
  'BUSINESS MODEL CANVAS WORKSHOP',
  'AGING POPULATION AS A BUSINESS OPPORTUNITY',
  'SUPPLY CHAIN & LOGISTICS MANAGEMENT',
  'TEAM DYNAMICS',
  'PRODUCT FIT & POSITIONING',
  'CUSTOMER SERVICE MANAGEMENT',
  'E5 LEADERSHIP',
  'EXECUTIVE SUMMARY'
];

const maxBandStations=21;
const bandStationCount=visit=>Math.min(11+2*visit,maxBandStations);
// Counts between mandatory turns are even so a dive separates every reversal.
const bandVisitSettings=[
  {gateSeconds:null, turnGaps:[2,4], lipRise:0},
  {gateSeconds:1.64, turnGaps:[2,2,4], lipRise:.2},
  {gateSeconds:1.53, turnGaps:[2,2,2,4], lipRise:.4},
  {gateSeconds:1.42, turnGaps:[2,2,2,2,2,4], lipRise:.6},
  {gateSeconds:1.31, turnGaps:[2], lipRise:.8}
];
const bandSettings=visit=>bandVisitSettings[Math.min(visit,bandVisitSettings.length)-1];

function planBandSection(visit,firstBand,tunnel,span,speed){
  const {gateSeconds}=bandSettings(visit);
  const seconds=gateSeconds===null?20.5:(bandStationCount(visit)-1)*gateSeconds;
  const clearance=speed*1.25;
  const needed=firstBand+speed*seconds+clearance;
  const exitAt=tunnel+span*Math.ceil((needed-tunnel)/span);
  const length=exitAt-clearance-firstBand;
  // The exit meets a full scenery tile. On later visits, absorb the spare
  // tile distance into forward speed so it cannot stretch the gate timing.
  return {exitAt,length,speedScale:gateSeconds===null?1:length/(speed*seconds)};
}

// [height above mid-flight, slope, vertical half-height] in a 44 by 34 flight area.
// Each pattern blocks the upper half, including the centerline. Reflecting the
// next one vertically closes every stationary route, even beside the walls.
const bandPatterns=[
  [[3.5,.13,5],[7,-.34,3],[14,.12,4.75]],             // A diagonal through a rising fan
  [[4,.34,3.75],[4,-.12,5.25],[13.5,.02,3.25]],      // Low crossing, high rail
  [[3.5,.035,4.25],[12.5,.23,2.75],[12.5,-.17,5]],   // High crossing, low rail
  [[3,.025,3.75],[12,-.005,4.5],[-1.5,.47,2.75]],    // Steep slash across two rails
  [[2.5,.22,5.5],[7.5,-.30,4],[12.5,.12,5.75]],      // Staggered crossings
  [[3,.025,3.75],[12,-.005,4.5],[-14,.17,2.5]],     // Interior passage above a low slant
  [[3,.045,3.75],[12.5,.04,5],[-3,.38,2.75]],        // Later visits split the open side
  [[3.5,0,3.75],[12.5,0,3.75],[-4,-.35,3]]
];

// A pair of diagonals crosses eleven units left of center. The outside rails
// close off the floor and ceiling; the only flyable gap opens to the right.
// Heights use the same mid-flight origin as the other patterns.
const turnBandPattern=lipRise=>[
  [-10.55,0,6.1],
  // Raise only the top edge of the lower diagonal as the course gets harder.
  [2.8-.24*11+lipRise/2,-.24,6.5+lipRise/2],
  [2.8+.65*11,.65,6.5],
  [15.05+.22*11,.22,5.4]
];

function shuffleBandOrder(values){
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [values[i],values[j]]=[values[j],values[i]];
  }
  return values;
}

function makeBandStations(visit,{maxX,minY,maxY},bodyRadius){
  const count=bandStationCount(visit);
  const {turnGaps,lipRise}=bandSettings(visit);
  const turnPattern=turnBandPattern(lipRise);
  const midY=(minY+maxY)/2,scaleY=(maxY-minY)/34,scaleX=22/maxX;
  const stations=[];
  let nextTurn=1+Math.floor(Math.random()*2),gapIndex=Math.floor(Math.random()*turnGaps.length);
  const highParity=nextTurn%2;
  let turnDirection=Math.random()<.5?-1:1;
  let deck=[],previous;
  for(let i=0;i<count;i++){
    const isTurn=i===nextTurn;
    let pattern,mirror;
    if(isTurn){
      pattern=turnPattern;mirror=turnDirection;
      turnDirection=-turnDirection;
      nextTurn+=turnGaps[gapIndex];gapIndex=(gapIndex+1)%turnGaps.length;
    }else{
      if(!deck.length){
        deck=shuffleBandOrder(bandPatterns.slice(0,visit===1?6:bandPatterns.length));
        if(deck.at(-1)===previous)deck.unshift(deck.pop());
      }
      pattern=deck.pop();previous=pattern;
      mirror=Math.random()<.5?-1:1;
    }
    const vertical=!isTurn&&i%2===highParity?-1:1;
    const bands=pattern.map(([height,tilt,halfHeight])=>({
      center:midY+vertical*height*scaleY,
      slope:vertical*mirror*tilt*scaleY*scaleX,
      halfHeight:(halfHeight+bodyRadius)*scaleY-bodyRadius
    }));
    // Keep a turn's ribbons at the same crossing, with just enough depth
    // separation to draw the overlaps. A climb between ribbons cannot bypass it.
    stations.push({bands,depthStep:isTurn ? .2 : 8});
  }
  return stations;
}

function makeCorridorBands(THREE,halfWidth,flightBounds){
  const bodyRadius=.9,wingHalfSpan=5.65;
  // Print the 21 titles on a shared mipmapped texture, with a gutter between rows.
  const canvas=document.createElement('canvas'),rowHeight=48;
  canvas.width=canvas.height=1024;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#e5e2db';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.font='bold 34px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  corridorBandTitles.forEach((title,i)=>{
    const y=i*rowHeight;
    ctx.fillStyle='#fffefa';ctx.fillRect(0,y+2,1024,44);
    ctx.fillStyle='#696661';ctx.fillRect(0,y+2,1024,2);ctx.fillRect(0,y+44,1024,2);
    ctx.fillStyle='#c4c1b9';ctx.fillRect(0,y+6,1024,1);ctx.fillRect(0,y+41,1024,1);
    for(const x of [12,1012]){
      ctx.fillStyle='#81827e';ctx.beginPath();ctx.arc(x,y+24,5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#373c40';ctx.beginPath();ctx.arc(x,y+24,2,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle='#19232d';ctx.fillText(title,512,y+25,950);
  });
  const atlas=new THREE.CanvasTexture(canvas);atlas.colorSpace=THREE.SRGBColorSpace;
  const maxBands=maxBandStations*4;
  const geometry=new THREE.BufferGeometry();
  const position=new THREE.Float32BufferAttribute(new Float32Array(maxBands*12),3);
  const uv=new THREE.Float32BufferAttribute(new Float32Array(maxBands*8),2);
  const edge=new THREE.Float32BufferAttribute(new Float32Array(maxBands*8),2);
  geometry.setAttribute('position',position);geometry.setAttribute('uv',uv);
  geometry.setAttribute('bandEdge',edge);
  const indices=[];
  for(let i=maxBands-1;i>=0;i--){const v=4*i;indices.push(v,v+1,v+2,v,v+2,v+3);}
  geometry.setIndex(indices);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    map:atlas,toneMapped:false
  }));
  mesh.name='Workshop bands';mesh.visible=false;
  mesh.material.onBeforeCompile=shader=>{
    shader.uniforms.edgeInk={value:new THREE.Color(0xd62839)};
    shader.vertexShader='attribute vec2 bandEdge; varying vec2 vBandEdge;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvBandEdge=bandEdge;');
    shader.fragmentShader='varying vec2 vBandEdge; uniform vec3 edgeInk;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        float mark=step(0.0,vBandEdge.x)*smoothstep(.835,.86,vBandEdge.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,edgeInk,mark);`);
  };

  const strips=[];
  let hits=0;
  function layout(visit,sectionLength){
    strips.length=0;hits=0;
    const titles=corridorBandTitles.map((_,i)=>i);
    const stations=makeBandStations(visit,flightBounds,bodyRadius);
    const spacing=sectionLength/(stations.length-1);
    stations.forEach(({bands,depthStep},station)=>{
      shuffleBandOrder(bands).forEach(({center,slope,halfHeight},j)=>{
        const depth=station*spacing+j*depthStep;
        const i=strips.length,v=4*i;
        if(i%titles.length===0)shuffleBandOrder(titles);
        const row=titles[i%titles.length]*rowHeight;
        strips.push({center,slope,halfHeight,depth,hit:false});
        const left=center-slope*halfWidth,right=center+slope*halfWidth;
        // With wings level, the uphill wingtip can touch before the fuselage does.
        // Interpolate the required altitude above the flight limit across the strip.
        const clearance=halfHeight+Math.max(bodyRadius,wingHalfSpan*Math.abs(slope));
        const leftLimit=left+clearance-flightBounds.maxY,rightLimit=right+clearance-flightBounds.maxY;
        edge.setXY(v,leftLimit,0);edge.setXY(v+1,rightLimit,0);
        edge.setXY(v+2,rightLimit,1);edge.setXY(v+3,leftLimit,1);
        position.setXYZ(v,-halfWidth,left-halfHeight,-depth);
        position.setXYZ(v+1,halfWidth,right-halfHeight,-depth);
        position.setXYZ(v+2,halfWidth,right+halfHeight,-depth);
        position.setXYZ(v+3,-halfWidth,left+halfHeight,-depth);
        const bottom=1-(row+46)/canvas.height,top=1-(row+2)/canvas.height;
        uv.setXY(v,0,bottom);uv.setXY(v+1,1,bottom);uv.setXY(v+2,1,top);uv.setXY(v+3,0,top);
      });
    });
    // The index runs far to near, so the active strips occupy its final entries.
    geometry.setDrawRange((maxBands-strips.length)*6,strips.length*6);
    position.needsUpdate=uv.needsUpdate=edge.needsUpdate=true;geometry.computeBoundingSphere();
  }
  function touch(previous,current,player){
    let contact=false;
    for(const strip of strips){
      if(strip.hit||current<strip.depth-4.4||previous>strip.depth+4.6)continue;
      const dy=player.y-(strip.center+strip.slope*player.x);
      const pitch=Math.tan(player.pitch);
      const nose=dy-Math.max(-4.4,previous-strip.depth)*pitch;
      const tail=dy-Math.min(4.6,current-strip.depth)*pitch;
      const body=Math.min(nose,tail)<=strip.halfHeight+bodyRadius&&Math.max(nose,tail)>=-strip.halfHeight-bodyRadius;
      const bank=Math.sin(player.roll);
      const wingReach=wingHalfSpan*Math.abs(bank*Math.cos(player.pitch)-strip.slope*Math.cos(player.roll));
      const wingDepth=wingHalfSpan*Math.abs(bank*Math.sin(player.pitch));
      const wings=current>=strip.depth-1.6-wingDepth&&previous<=strip.depth+2+wingDepth&&
        Math.abs(dy+.35)<=strip.halfHeight+wingReach+.35;
      if(body||wings){strip.hit=true;hits++;contact=true;}
    }
    return contact;
  }
  return {mesh,layout,touch,get count(){return strips.length;},get hits(){return hits;}};
}

const campusStudentStyles=[
  {size:32,shirt:0x247c7b,trim:0xf5d9a2,pants:0x303e58,bag:0xd59641,book:0x923b55,skin:0xba7d5d,hair:0x302626},
  {size:30,shirt:0xb74446,trim:0xf2dbba,pants:0x394758,bag:0x303f68,book:0x54a4a1,skin:0xe1af8f,hair:0x462e29},
  {size:33,shirt:0xdeaa44,trim:0x28435a,pants:0x394751,bag:0x347779,book:0x9d5060,skin:0x8e604c,hair:0x261f25},
  {size:31,name:'Mika',longHair:true,shirt:0x9b86c4,trim:0xf6e5c8,pants:0x36435b,bag:0x536c73,book:0xc37446,skin:0xd7a784,hair:0x292530,
    face:[[-.039,.054,.070,.025],[-.006,.078,.088,.025],[.051,.103,.107,.014],[.096,.118,.119,.008],[.165,.118,.120],[.224,.102,.100],[.25,.065,.075]]}
];

// One skinned draw per student. Clothes, hair, books and the backpack move
// with the same skeleton, including on low-detail phone renderers.
function makeCampusStudent(THREE, mergeGeometries, style, material) {
  const c=campusStudentStyles[style],bones=[],parts=[];
  const sphere=new THREE.SphereGeometry(1,12,9),box=new THREE.BoxGeometry();
  function joint(parent,x,y,z){
    const b=new THREE.Bone();
    b.position.set(x,y,z);
    if(parent)parent.add(b);
    bones.push(b);
    return b;
  }
  function shape(b,source,color,x,y,z,w=1,h=1,d=1,tilt=0){
    const g=source.clone();
    g.deleteAttribute('uv');
    g.scale(w,h,d);g.rotateZ(tilt);g.translate(x,y,z);
    b.updateWorldMatrix(true,false);g.applyMatrix4(b.matrixWorld);
    const n=g.attributes.position.count,tint=new THREE.Color(color);
    const rgb=new Float32Array(n*3),joints=new Uint16Array(n*4),weights=new Float32Array(n*4);
    const id=bones.indexOf(b);
    for(let i=0;i<n;i++){
      tint.toArray(rgb,i*3);joints[i*4]=id;weights[i*4]=1;
    }
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    g.setAttribute('skinIndex',new THREE.BufferAttribute(joints,4));
    g.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));
    parts.push(g);
    return g;
  }
  const oval=(bone,...args)=>shape(bone,sphere,...args);
  const block=(bone,...args)=>shape(bone,box,...args);
  // Elliptical rings describe hems, shoulders, the jaw and the hairline.
  function tailored(b,color,rings,x=0,y=0,z=0){
    const pos=[],indices=[],n=14;
    for(const [level,rx,rz,cz=0,cx=0] of rings){
      for(let i=0;i<n;i++){
        const a=2*Math.PI*i/n;pos.push(cx+rx*Math.sin(a),level,cz+rz*Math.cos(a));
      }
    }
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,other=k*n+(i+1)%n;
      indices.push(a,other,other+n,a,other+n,a+n);
    }
    const top=(rings.length-1)*n;
    for(let i=1;i<n-1;i++)indices.push(0,i+1,i,top,top+i,top+i+1);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(indices);g.computeVertexNormals();
    const part=shape(b,g,color,x,y,z);g.dispose();
    return part;
  }

  const pelvis=joint(null,0,.875,0),chest=joint(pelvis,0,.015,0);
  const head=joint(chest,0,.567,.008);
  oval(pelvis,c.pants,0,.012,0,.192,.115,.124);
  tailored(chest,c.shirt,[[-.025,.177,.126],[.045,.193,.145],[.22,.180,.137],[.39,.207,.147],[.46,.218,.126],[.50,.158,.102],[.515,.094,.09]]);
  tailored(chest,c.trim,[[-.022,.180,.128],[.006,.183,.130]]);
  if(style===1){
    // The second student wears an open varsity jacket over a light shirt.
    oval(chest,0xe7dac5,0,.239,.122,.070,.235,.029);
    block(chest,c.trim,.13,.323,.132,.048,.048,.013,-.14);
  }
  oval(chest,c.skin,0,.51,.008,.073,.093,.076);
  oval(chest,c.shirt,0,.48,-.065,.146,.091,.121);
  // A two-tone rucksack, dark shoulder straps and a clipped campus ID.
  oval(chest,c.bag,0,.25,-.169,.168,.23,.112);
  oval(chest,c.bag,0,.15,-.236,.13,.105,.070);
  block(chest,c.trim,0,.194,-.293,.17,.012,.012);
  for(const side of [-1,1]){
    oval(chest,c.bag,side*.157,.41,.009,.042,.070,.137);
    oval(chest,0x34383d,side*.147,.29,.113,.029,.17,.028,side*-.09);
    block(chest,c.trim,side*.144,.221,.137,.044,.020,.012);
  }
  block(chest,c.trim,-.035,.365,.147,.014,.175,.008,.32);
  block(chest,c.trim,.025,.365,.147,.014,.175,.008,-.32);
  block(chest,0xf4e9d5,-.004,.243,.151,.067,.084,.010);
  block(chest,c.bag,-.004,.261,.158,.047,.021,.007);
  tailored(head,c.skin,c.face??[[-.035,.072,.080,.025],[.008,.094,.111,.020],[.077,.115,.121,.012],[.16,.118,.121],[.224,.102,.100],[.25,.065,.075]]);
  for(const side of [-1,1]){
    oval(head,c.skin,side*.113,.105,-.004,.027,.043,.026);
    oval(head,0x31272a,side*.049,.122,.120,.012,.009,.007);
    block(head,c.hair,side*.047,.147,.118,.043,.009,.008,side*.08);
  }
  oval(head,c.skin,0,.091,.129,.024,.034,.033);
  block(head,0x995e50,0,.039,.127,.044,.006,.006);
  oval(head,c.hair,0,.198,-.014,.125,.095,.128);
  oval(head,c.hair,0,.132,-.079,.113,.096,.055);
  for(const side of [-1,1])oval(head,c.hair,side*.100,.159,-.018,.023,.053,.052);
  oval(head,c.hair,-.034,.187,.084,.084,.036,.043,.20);
  if(c.longHair){
    // Anchor the ends to her shoulders and the roots to her head so she can
    // glance around a door without swinging her hair through the backpack.
    const shoulderBone=bones.indexOf(chest),headY=head.matrixWorld.elements[13];
    function lock(rings,x=0,y=0){
      const {position,skinIndex,skinWeight}=tailored(head,c.hair,rings,x,y).attributes;
      for(let i=0;i<position.count;i++){
        const rootWeight=THREE.MathUtils.smoothstep(position.getY(i)-headY,-.18,.055);
        skinIndex.setY(i,shoulderBone);
        skinWeight.setXY(i,rootWeight,1-rootWeight);
      }
    }
    lock([[-.38,.050,.024,-.294],[-.34,.120,.042,-.288],[-.22,.149,.053,-.245],
      [-.09,.150,.065,-.172],[.042,.131,.070,-.101],[.15,.119,.067,-.075],[.23,.090,.055,-.043]]);
    for(const side of [-1,1]){
      // A side part leaves one lock longer, with both visible from the cockpit.
      const tip=side<0?-.29:-.21;
      lock([[tip,.009,.010,.160,-side*.014],[tip+.045,.033,.024,.153],
        [-.094,.044,.041,.115,side*.022],[-.018,.043,.053,.081,side*.016],
        [.083,.039,.057,.042,side*.007],[.165,.036,.064,.018],[.202,.021,.047,.005]],side*.103);
    }
    oval(head,c.hair,.049,.197,.082,.074,.034,.046,.29);
  }else if(style===1){
    oval(head,c.trim,0,.15,-.132,.047,.038,.03);
    oval(head,c.hair,0,.081,-.157,.061,.10,.065);
  }else if(style===2){
    for(let i=0;i<7;i++){
      const a=i*2*Math.PI/7;
      oval(head,c.hair,.085*Math.cos(a),.220+.014*(i%2),-.012+.085*Math.sin(a),.060,.051,.056);
    }
  }
  const legs=[],arms=[];
  for(const side of [-1,1]){
    const hip=joint(pelvis,side*.102,-.008,0),knee=joint(hip,0,-.407,0),foot=joint(knee,0,-.385,0);
    tailored(hip,c.pants,[[-.418,.071,.068],[-.30,.077,.078],[-.12,.093,.099],[.04,.092,.098]]);
    tailored(knee,c.pants,[[-.369,.058,.058],[-.18,.067,.08,-.012],[-.044,.074,.071],[.04,.069,.065]]);
    oval(foot,c.trim,0,-.029,.041,.073,.042,.133);
    oval(foot,0xf3eeea,0,-.050,.045,.075,.026,.137);
    block(foot,c.bag,0,.002,.077,.067,.010,.032);
    legs.push({hip,knee,foot});
    const shoulder=joint(chest,side*.203,.412,.003),elbow=joint(shoulder,side*.028,-.25,0);
    const sleeve=style===1?0xcfc3ad:c.shirt;
    oval(shoulder,sleeve,side*.014,-.099,0,.079,.162,.078,side*.09);
    oval(elbow,sleeve,0,-.10,0,.059,.141,.062);
    oval(elbow,c.trim,0,-.198,0,.052,.038,.055);
    oval(elbow,c.skin,0,-.244,.009,.046,.077,.044);
    arms.push({shoulder,elbow});
    if(side<0){
      block(elbow,c.book,-.022,-.185,.082,.046,.245,.18,-.055);
      block(elbow,0xf0dec4,-.022,-.185,.085,.036,.233,.171,-.055);
      block(elbow,c.book,-.048,-.185,.082,.009,.245,.18,-.055);
      block(elbow,0xf2dfa7,-.053,-.147,.086,.007,.045,.108,-.055);
      block(elbow,c.trim,-.020,-.064,.055,.015,.018,.034);
    }
  }
  const geometry=mergeGeometries(parts);
  for(const g of parts)g.dispose();
  sphere.dispose();box.dispose();
  const mesh=new THREE.SkinnedMesh(geometry,material);
  mesh.name=c.name??'Campus student';mesh.add(pelvis);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled=false;mesh.visible=false;
  function pose(walked,walk,glance){
    const phase=walked/mesh.scale.x*6.5;
    const swing=Math.sin(phase)*walk;
    pelvis.rotation.y=.075*swing;
    chest.rotation.set(.035,-.15*swing,.026*Math.cos(phase)*walk);
    head.rotation.set(.035,glance+.08*swing,-chest.rotation.z*.55);
    let soleDrop=0;
    for(let i=0;i<2;i++){
      const s=i===0?1:-1,leg=legs[i],arm=arms[i];
      leg.hip.rotation.x=-s*.38*swing;
      leg.knee.rotation.x=.06+walk*.61*Math.max(0,s*Math.cos(phase));
      leg.foot.rotation.x=-(leg.hip.rotation.x+leg.knee.rotation.x)*.74;
      // Keep the support shoe planted as the other knee lifts.
      const shin=leg.hip.rotation.x+leg.knee.rotation.x,sole=shin+leg.foot.rotation.x;
      soleDrop=Math.max(soleDrop,.008+.407*Math.cos(leg.hip.rotation.x)+.385*Math.cos(shin)
        +.050*Math.cos(sole)+.045*Math.sin(sole)+Math.hypot(.026*Math.cos(sole),.137*Math.sin(sole)));
      arm.shoulder.rotation.x=i===0?-.20+.19*swing:-.05+s*.48*swing;
      arm.elbow.rotation.x=i===0?-.93:-.25-.19*walk*Math.max(0,-s*swing);
    }
    pelvis.position.y=soleDrop;
  }
  // Capsules follow the posed limbs. Leave the gaps between limbs flyable.
  const {capsule,touchesPlane}=makeWalkerCollider(THREE,mesh);
  capsule(chest,[0,.03,0],[0,.40,0],.165);
  capsule(chest,[0,.11,-.18],[0,.35,-.18],.125);
  capsule(head,[0,.015,0],[0,.21,0],.106);
  for(const {hip,knee,foot} of legs){
    capsule(hip,[0,.005,0],[0,-.40,0],.08);
    capsule(knee,[0,0,0],[0,-.37,0],.063);
    capsule(foot,[0,-.034,-.045],[0,-.034,.13],.054);
  }
  for(const {shoulder,elbow} of arms){
    capsule(shoulder,[0,0,0],[0,-.245,0],.068);
    capsule(elbow,[0,0,0],[0,-.26,.01],.048);
  }
  return {mesh,pose,touchesPlane};
}

function makeWalkingLemonKun(THREE,model){
  // Animate the clone independently while sharing the carrier's geometry and atlas.
  const mesh=model.clone();
  mesh.visible=false;
  mesh.scale.setScalar(6); // About 52 units from feet to leaf, like the students.
  const hood=mesh.getObjectByName('Lemon hood');
  const arm=mesh.getObjectByName('Waving arm'),paw=mesh.getObjectByName('Paw');
  arm.scale.x=.8;
  function pose(walked,walk,glance){
    // Rock onto alternate feet and counterbalance the short steps with the paw.
    const phase=walked*.46,swing=Math.sin(phase)*walk;
    mesh.rotation.z=.06*swing;
    mesh.position.y+=.85*Math.abs(Math.sin(mesh.rotation.z))*mesh.scale.y;
    hood.rotation.set(.04*Math.cos(phase*2)*walk,-.25*glance,-.1*swing);
    // Fold the waving arm back towards the satchel strap as he walks.
    arm.rotation.set(-.68+.13*swing,0,-1.12+.07*swing);
    paw.rotation.set(2.43+.09*swing,0,.22);
  }
  // The hood and belly are much wider than the students' bodies.
  const {capsule,touchesPlane}=makeWalkerCollider(THREE,mesh);
  capsule(mesh,[-.62,1.95,0],[.62,1.95,0],1.54);
  capsule(hood,[-.56,1.78,.11],[.56,1.78,.11],2.05);
  capsule(hood,[-.55,3.03,0],[.55,3.03,0],1.34);
  capsule(arm,[0,0,0],[1,0,0],.38);
  capsule(paw,[0,0,0],[0,1.17,0],.4);
  return {mesh,pose,touchesPlane};
}

function makeWalkerCollider(THREE,mesh){
  const capsules=[];
  function capsule(b,from,to,radius){
    capsules.push({b,from:new THREE.Vector3(...from),to:new THREE.Vector3(...to),radius});
  }
  const start=new THREE.Vector3(),axis=new THREE.Vector3(),delta=new THREE.Vector3();
  function touchesPlane(player){
    mesh.updateWorldMatrix(true,true);
    const dx=3.6*Math.cos(player.roll),dy=3.6*Math.sin(player.roll);
    for(const {b,from,to,radius} of capsules){
      start.copy(from).applyMatrix4(b.matrixWorld);
      axis.copy(to).applyMatrix4(b.matrixWorld).sub(start);
      const lengthSq=axis.lengthSq();
      for(let wing=-1;wing<=1;wing++){
        delta.set(player.x+wing*dx,player.y+wing*dy,0).sub(start);
        const u=THREE.MathUtils.clamp(delta.dot(axis)/lengthSq,0,1);
        delta.addScaledVector(axis,-u);
        if(delta.lengthSq()<(radius*mesh.scale.x+(wing===0?1.9:.95))**2)return true;
      }
    }
    return false;
  }
  return {capsule,touchesPlane};
}
