import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {createMole} from './LanternMole';

// Map coordinates are in the same design space as the selectable labels.
// The camera looks down at 53 degrees, so one unit of depth projects to .8.
export const stops = [[90,688],[287,625],[152,437],[279,359],[138,302],[333,233]];
const trail = [[-30,789],stops[0],[190,673],stops[1],[216,591],[210,563],[210,486],[203,466],stops[2],[223,399],stops[3],[208,324],stops[4],[138,212]];
const branch = [stops[3],[321,310],stops[5]];
const palettes = [
// ground, path edge, sand, water, deep water, foam
[0x87c947,0xaba642,0xf6bf65,0x29c8dc,0x168ac2,0x92fff3],
[0xbab338,0xb07132,0xffcf79,0x27aaa7,0x137c88,0xb5f9dc],
[0x5eb98b,0x8d995d,0xf1d17f,0x40d8ee,0x267dda,0xd4fcff],
[0xcd7241,0x96422b,0xffbb60,0xea4719,0xa52b26,0xffbf22],
[0xe0f3ff,0x849bbc,0xc0d2df,0x87daff,0x559acb,0xf4ffff],
[0x644383,0x45264b,0xc78c58,0xb65aea,0x532296,0xf49bff]
];
const curve = points => new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0)));
export function regionWorld(r,region,open,totems,motion){
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-210,210,433,-433,1,3000);
 cam.position.set(0,1200,900);cam.lookAt(0,0,0);
 const legend=region===5, snow=region===4, canyon=region===3, lake=region===2, autumn=region===1;
 const [ground,edge,sand,water,deep,foam]=palettes[region];
 const positions=legend?[[210,420]]:stops;
 const mirror=region===1||region===3;
 const world=new T.Group();
 scene.add(world);
 if(mirror)world.scale.x=-1;
 r.shadowMap.enabled=true;r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;
 const sun=new T.DirectionalLight(snow?0xfff5ef:0xffe6c1,snow?1.8:2.35);
 sun.position.set(-320,760,310);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
 Object.assign(sun.shadow.camera,{left:-563,right:563,bottom:-615,top:615,near:1,far:1900});
 sun.shadow.normalBias=.65;sun.shadow.bias=-.0002;
 scene.add(sun,new T.HemisphereLight(legend?0xe8c5ff:0xfffaf6,0xc0aacb,1.66));
 const rim=new T.DirectionalLight(0xbdeaff,1.14);rim.position.set(1,2,-4);scene.add(rim);
 let seed=897+region;const R=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[Math.floor(R()*a.length)];
 const solid=new T.MeshStandardMaterial({roughness:.88});
 const shapes=new Map(),groups=new Map();
 const shape=(key,make)=>{if(!shapes.has(key))shapes.set(key,make());return shapes.get(key)};
 let layer='land';
 function obj(g,c,x,y,h) {
    const o=new T.Object3D();
    o.position.set(x-210,h,(y-433)/.8);
    const key=layer+g.id;
    if(!groups.has(key))groups.set(key,{g,layer,items:[]});
    groups.get(key).items.push({o,c});
    return o;
 }
 function box(x,y,h,w,d,a,c,b=1){
    const g=shape(b>1?'round':'box',()=>b>1?new RoundedBoxGeometry(1,1,1,1,.1):new T.BoxGeometry());
    const o=obj(g,c,x,y,h);o.scale.set(w,a,d);return o;
 }
 function rock(x,y,h,size,c){
    const o=obj(shape('rock',()=>new T.DodecahedronGeometry(1)),c,x,y,h);
    o.rotation.y=R()*6;o.scale.set(size,size*(.7+R()*.38),size*(.7+R()*.28));return o
 }
 function cyl(x,y,h,rad,a,c,n=32){
    const o=obj(shape('c'+n,()=>new T.CylinderGeometry(1,1.03,1,n)),c,x,y,h);
    o.scale.set(rad,a,rad);return o;
 }
 function cone(x,y,h,rad,a,c,n=8){
    const o=obj(shape('p'+n,()=>new T.ConeGeometry(1,1,n)),c,x,y,h);
    o.scale.set(rad,a,rad);return o;
 }
function ribbon(points,width,h,c){let v=[],id=[];for(let i=0;i<points.length;i++){const p=points[i],b=points[Math.max(0,i-1)],f=points[Math.min(points.length-1,i+1)],a=Math.atan2(f.y-b.y,f.x-b.x);for(let z of [-1,1])v.push(p.x-z*Math.sin(a)*width/2-210,h,(p.y+z*Math.cos(a)*width/2-433)/.8);
if(i){let j=2*i;id.push(j-2,j-1,j,j,j-1,j+1)}}
let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(id);g.computeVertexNormals();let o=new T.Mesh(g,new T.MeshStandardMaterial({color:c}));o.receiveShadow=true;world.add(o);return o}

 const river=x=>526+(canyon?-14:autumn?9:18)*(1-Math.cos((x-210)/62));
 const main=curve(legend?[[210,880],[210,420],[210,273]]:trail);
 const path=main.getPoints(260);
 box(210,433,-20,5000,6000,40,ground);
 function road(points){
    ribbon(points,43,.2,edge);ribbon(points,36,.4,0xe29b49);ribbon(points,31,.6,sand);
    for(let i=0;i<points.length*.55;i++){
        let p=pick(points);
        if(Math.abs(p.y-river(p.x))<48)continue;
        rock(p.x+R()*28-14,p.y+R()*24-12,1,1+R()*2,pick([sand,edge])).scale.y=.6
    }
 }
 road(path);
 if(!legend)road(curve(branch).getPoints(48));
 const stream=Array.from({length:361},(_,i)=>new T.Vector3(i*9-1410,river(i*9-1410),0));
 const span=lake?105:79;
 for(const [w,h,c] of [[span+17,1,edge],[span+11,1.5,0xa05e38],[span+5,2,0x6a462d],[span,2.5,foam],[span-5,3,water],[span-25,3.3,deep]])ribbon(stream,w,h,c);
 layer='ripples';
 for(let i=0;i<120;i++){let x=R()*900-240;box(x,river(x)+(R()-.5)*(span-16),4,5+R()*17,1+R()*2,.4,pick([foam,water])).rotation.y=-Math.sin((x-210)/62)*.32}
 layer='land';
 const stones=canyon?[0xa04935,0x833233,0x793f3c]:legend?[0x493151,0x462450,0x7d5081]:[0x817281,0x635567,0x9b8691,0x584961];
 for(let i=0;i<115;i++){
    const x=R()*690-130,y=river(x)+(R()>.5?1:-1)*(span/2-5+R()*10);
    if(Math.abs(x-210)>45)rock(x,y,4,3+R()*9,pick(stones))
 }
 // Both abutments lie on dry land. Rails finish inside the abutments.
 const length=lake?8:7;
 for(let i=-length;i<=length;i++){
   const h=7+6*Math.cos(i/length*Math.PI/2),y=526+i*9;
   box(210,y,h,66,11.1,7,pick(canyon?[0x847683,0xa18d88,0x94838a]:[0xc87938,0xe59a50,0xda8b40]),1.5);
   for(const sign of [-1,1])cyl(210+sign*22,y,h+4,1.5,1.2,0x643a2a,8);
 }
 for(const end of [-1,1])box(210,526+end*length*9,2,70,19,6,0x775042,2);
 for(const sign of [-1,1]){
    const x=210+sign*30;
    box(x,526,7,6,length*22,10,0x63302c);
    box(x,526,28,5,length*22.5,5,canyon?0x898192:0xbd6b2e,2);
    for(const z of [-1,0,1]){
        const y=526+z*length*9;
        cyl(x,y,18,5,35,canyon?0x443446:0x864126,9);cyl(x,y,36,5,2,0xffbc66,9);cyl(x,y,29,5.6,4,0x563444,9)
    }
 }
 function crystal(x,y,s){
    for(let k=-1;k<=1;k++){
        const h=(k===0?42:26)*s,c=pick([0xffab22,0xffd752,0x4af0dd,0xea6aff]);
        const o=obj(shape('crystal',()=>new T.OctahedronGeometry(1)),c,x+k*9*s,y,8+h*.35);
        o.scale.set(9*s,h*.72,9*s);o.rotation.z=-k*.3
    }
 }
 function tree(x,y,s){
    if(legend){crystal(x,y,s*1.35);return}
    if(canyon){
        if(R()<.51){
            for(let k=0;k<3;k++)cyl(x,y,(9+16*k)*s,(24-k*3)*s,17*s,k===1?0x9f4432:0xb85935,7);
        }else{
            cyl(x,y,21*s,7*s,43*s,0x4c973e,8);
            for(const sign of [-1,1]){
                const h=(sign===1?15:23)*s;
                box(x+sign*8*s,y,h,20*s,9*s,9*s,0x4c973e,2);
                cyl(x+sign*16*s,y,h+6*s,5*s,18*s,0x64aa40,8)
            }
        }
        return
    }
    cyl(x,y,11*s,6*s,24*s,0x833e28,8);
    if(autumn){
       const color=pick([0xffa118,0xf46d20,0xffc937,0xd94725]);
       for(let i=-1;i<2;i++)rock(x+i*12*s,y,(i===0?52:34)*s,21*s,color);
       return
    }
    const hue=snow?[0x418191,0xb3deef,0xf2fbff]:lake?[0x145964,0x14746a,0x32a574]:pick([[0x197555,0x27924d,0x60b943],[0x126e58,0x138a62,0x36b263],[0x287a3e,0x50a62f,0x97c932]]);
    for(let i=0;i<3;i++){
        if(i===2 && !snow)layer='tips';
        cone(x,y,(34+i*17)*s,(25-i*4)*s,45*s,hue[i],9).rotation.y=i*.4;
        layer='land'
    }
 }
 const ridge=legend?258:174;
 for(let i=-10;i<24;i++){
    const x=i*33;
    for(let j=0;j<3;j++){
       const y=ridge+R()*21-j*37,h=16+j*26;
       rock(x,y,h,41+R()*13,pick(stones));
       if(snow)rock(x,y,h+30,30,0xf2faff);
    }
    tree(x,ridge-15,1+R())
 }
 const entryX=legend?210:138, entryY=legend?290:189;
 // Two nested timber frames and a continuous track into the cliff.
 function mine(x,y){
    for(let i=0;i<=12;i++){
        const a=i*Math.PI/12;
        rock(x+62*Math.cos(a),y-23*Math.sin(a),11+51*Math.sin(a),24,pick(stones))
    }
    // The stone lintel covers the top face, leaving only a dark recess.
    box(x,y+21,28,79,16,56,0x21172a);
    box(x,y+33,23,63,19,49,0x100b19);
    for(let i=-2;i<=2;i++)
        rock(x+i*21,y+13,60-Math.abs(i)*2,20,pick(stones));
    for(const side of [-1,1]){
        rock(x+side*54,y+33,14,20,pick(stones));
        rock(x+side*52,y+27,36,19,pick(stones));
        const xx=x+side*37;
        box(xx,y+39,28,11,12,56,0x9f4f29,2);
        box(xx,y+39,6,14,15,12,0x51354a,2);
        box(xx,y+47,30,9,7,15,0xffbc28,2);
        box(xx,y+51,30,5,2,10,0xffec94);
        box(xx,y+47,38,12,9,4,0x442639,2);
        box(xx,y+47,22,11,9,4,0x442639,2);
    }
    box(x,y+39,56,97,15,12,0xe79946,2);
    for(const side of [-1,1])cyl(x+side*37,y+39,63,2.4,2,0x542a22,8);
    for(let k=0;k<7;k++)box(x,y+40+k*9,1.5,39,7,3,0x905330);
    for(const side of [-1,1])box(x+side*12,y+68,4,4,77,4,0x9a91a1)
 }
 mine(entryX,entryY);
 const sideRoad=legend?[]:curve(branch).getPoints(28);
 function free(x,y,d){
    return Math.abs(y-river(x))>span/2+9 &&
      !(legend && Math.abs(x-210)>76 && y<490) &&
      !positions.some(([px,py])=>Math.abs(x-px)<d+61 && Math.abs(y-py)<d+22) &&
      !path.some(p=>Math.hypot(p.x-x,p.y-y)<d+19) &&
      !sideRoad.some(p=>Math.hypot(p.x-x,p.y-y)<d+19)
 }
 for(let x=-520;x<980;x+=38)for(let y=190;y<970;y+=52){
    if(x>0 && x<413 && y<835)continue;
    if(Math.abs(y-river(x))<65)continue;
    tree(x+R()*18,y+R()*20,1+R()*.8)
 }
 const grove=legend?[[50,374,2],[402,394,1.55],[25,466,1.3],[404,483,1.2],[88,649,1.9],[310,670,1.5],[58,738,1.6],[400,755,2]] :
 [[21,221,1.45],[42,300,1.2],[11,332,1.6],[97,380,1.15],[18,415,1.32],[43,477,1.45],[217,256,.88],[389,327,1.44],[366,382,1.3],[400,452,1.65],[315,467,1.1],[48,655,1.22],[356,710,1.45],[396,671,1.32],[208,804,1.25],[49,818,1.1],[302,768,1.5]];
 for(const [x,y,a] of grove)tree(x,y,a);
 for(let i=0;i<240;i++){
    const x=R()*445,y=R()*600+185;
    if(!free(x,y,5))continue;
    if(i%7===0){
        const c=pick(snow?[0xefffff,0xc0e1fc]:canyon?[0xfb9d43,0x985938]:legend?[0xa14abf,0x9056f1]:[0x629f25,0x4ea436,0x95c435]);
        for(let k=0;k<4;k++)rock(x+R()*20-10,y+R()*8,6,6+R()*8,c)
    }else if(i%5===0){
        const c=pick([0xfffeda,0xff9634,0xffe929]);
        for(let k=0;k<3;k++){
            const xx=x+R()*14-7,yy=y+R()*12;
            for(let a=0;a<5;a++)rock(xx+2*Math.cos(a*1.257),yy+1.6*Math.sin(a*1.257),4,1.7,c);
            cyl(xx,yy,5,1.4,2,0xffae0a,8)
        }
    }else for(let j=0;j<3;j++)cone(x+j*2,y,3,1.7,5+R()*5,snow?0x87bfdd:legend?0xc478fa:canyon?0xffad39:pick([0x73ad28,0xbfe44b,0x61ac36]),4).rotation.z=(1-j)*.55
 }
 if(legend){
    for(let i=0;i<6;i++){
       const x=i<3?97:323,y=310+i%3*70;
       cyl(x,y,7,23,14,0x463252,8);
       const gold=i<totems;
       box(x,y,32,28,21,41,gold?0xffb31b:0x93829f,3);
       box(x,y,54,38,28,10,gold?0xffdb44:0xbda6c6,3);
       for(const d of [-1,1])box(x+d*7,y+9,38,6,7,7,gold?0x00ffd3:0x422038);
       box(x,y+9,25,15,7,5,0x472442)
    }
 }else{
    for(const [x,y] of [[61,371],[380,445],[137,617],[270,458],[23,712],[310,689]]){
        rock(x,y,7,16,pick(stones));for(let i=0;i<4;i++)rock(x+R()*16-7,y+R()*10,20,5+R()*3,0xffab0a)
    }
    for(const [x,y,n] of [[56,331,3],[325,415,4],[12,680,2],[337,590,4]]){
        for(let i=0;i<n;i++){
            const xx=x+i*23,yy=y+i*5;
            box(xx,yy,10,6,6,22,0x964826);box(xx,yy,21,6,6,2,0xe89c49);
            if(i<n-1)for(const h of [6,14])box(xx+11.5,yy+2.5,h,24,3,5,0xc97937).rotation.y=-.269
        }
    }
    const [x,y]=stops[5];
    box(x,y,18,58,38,34,0xbc5923,3);box(x,y,37,58,40,17,0xe57d29,4);
    box(x,y,29,60,41,5,0x63302c);
    for(const d of [-21,21])box(x+d,y,25,7,42,45,0xffb915,2);
    box(x,y+17,28,14,9,16,0xffba24,2);box(x,y+22,29,4,3,8,0x552831)
 }
 const pieces=[];
 for(const [i,[x,y]] of positions.entries()){
    if(i===5)continue;
    const g=new T.Group();
    g.position.set(x-210,0,(y-433)/.8);
    world.add(g);
    for(const [h,sz,c]of [[6,1.04,0x612c21],[11,1,open[i]?0xd68120:0x857186],[16,.96,open[i]?0xffdd50:0xb7afac],[19,.8,open[i]?0x549737:0x655764]]){
        const mesh=new T.Mesh(shape('disc',()=>new T.CylinderGeometry(1,1,6,36)),new T.MeshStandardMaterial({color:c}));
        mesh.scale.set(30*sz,1,30*sz);mesh.position.y=h;g.add(mesh)
    }
    pieces.push(g);
 }
 const animated=[];
 // Bake transforms once and issue one instanced draw per primitive and layer.
 for(const {g,items,layer:name} of groups.values()){
    const batch=new T.InstancedMesh(g,solid,items.length);
    items.forEach(({o,c},i)=>{o.updateMatrix();batch.setMatrixAt(i,o.matrix);batch.setColorAt(i,new T.Color(c))});
    batch.castShadow=name==='land';batch.receiveShadow=true;
    if(name!=='land')animated.push([batch,name]);
    world.add(batch)
 }
 groups.clear();
 const hero=createMole(world,true);
 hero.mole.scale.setScalar(33);hero.head.rotation.x=-.38;
 hero.mole.traverse(o=>{o.castShadow=false});
 const shadow=new T.Mesh(new T.CircleGeometry(27,20),new T.MeshBasicMaterial({color:0x321427,transparent:true,opacity:.27,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.scale.y=.7;world.add(shadow);
 const sparkles=[];
 for(let i=0;i<9;i++){
    const gem=new T.Mesh(shape('spark',()=>new T.OctahedronGeometry(1)),new T.MeshBasicMaterial({color:0xfff799}));
    world.add(gem);sparkles.push(gem)
 }
 const timeAt=[1,3,8,10,12];
 const stand=i=>{
    const [x,y]=positions[i];
    return new T.Vector3(x+(legend?-58:[67,68,-65,-63,-65,-66][i]),y+(i===5?23:4),0)
 };
 let current=-1,travel,elapsed=0,duration=0,clock=0,dirty=true;
 const anchor=new T.Vector3();
 function select(i){
    if(current===i)return;
    const target=stand(i);
    if(current>=0&&motion){
        const via=[anchor.clone()];
        let a=current,b=i;
        if(a===5){via.push(new T.Vector3(...branch[1],0));a=3}
        if(b===5)b=3;
        const sign=a>b?-1:1;
        for(let n=timeAt[a];n!==timeAt[b]+sign;n+=sign)via.push(new T.Vector3(...trail[n],0));
        if(i===5)via.push(new T.Vector3(...branch[1],0));
        travel=new T.CatmullRomCurve3([...via,target]);
        elapsed=0;duration=Math.min(1.45,travel.getLength()/360);
    }else anchor.copy(target);
    current=i;dirty=true;
    pieces.forEach((g,k)=>{
        const active=k===i&&open[k];
        g.scale.setScalar(active?1.13:1);
        g.children[3].material.color.set(active?0xeb761b:open[k]?0x549737:0x655764)
    })
 }
 function resize(width,height,area){
    const scale=Math.min(devicePixelRatio,2,Math.sqrt(1500000/(width*height)));
    r.setSize(Math.floor(width*scale),Math.floor(height*scale),false);
    const sy=Math.min(area.height/610,area.width/340), sx=Math.min(area.width/401,sy*1.42);
    hero.mole.scale.x=33*sy/sx;
    const cx=area.left+area.width/2,cy=area.top+area.height/2;
    cam.left=-cx/sx;cam.right=(width-cx)/sx;
    cam.top=cy/sy;cam.bottom=(cy-height)/sy;cam.updateProjectionMatrix();dirty=true;
    return positions.map(([x,y])=>[cx+(x-210)*sx*(mirror?-1:1),cy+(y-433-13)*sy,Math.min(sx,sy)]);
 }
 function render(dt){
    if(!dirty&&!motion)return;
    dirty=false;
    clock+=motion?Math.min(dt,.06):0;
    let face=legend?1:[-1,-1,1,1,1,1][current];
    let step=0;
    if(travel){
        elapsed+=Math.min(dt,.06);
        const t=Math.min(1,elapsed/duration);
        travel.getPointAt(t,anchor);
        const tangent=travel.getTangentAt(t);
        face=tangent.x;
        step=Math.sin(elapsed*23);
        if(t===1)travel=null;
    }
    const {x,y}=anchor;
    const onBridge=Math.abs(x-210)<33&&Math.abs(y-526)<length*9+4;

    const elevation = positions.reduce((height,[u,v],k)=> {
        if(k===5)return height;
        const d=Math.hypot(x-u,y-v);
        return Math.max(height,21*(1-T.MathUtils.smoothstep(d,26,47)));
    },0);
    const h=onBridge?15:2+elevation;
    shadow.position.set(x-210,h+1,(y-433)/.8);
    hero.mole.position.set(x-210,h+Math.abs(step)*4+Math.sin(clock*3),(y-433)/.8);
    hero.mole.rotation.y=face*.65;
    hero.mole.rotation.x=-.13;
    hero.expression(clock);
    hero.feet.forEach((foot,k)=>foot.position.z=(k?1:-1)*step*.31);
    hero.paws.forEach((paw,k)=>paw.position.y=.08*Math.sin(clock*3)+(k?1:-1)*step*.21);
    for(const [batch,name] of animated)batch.position.x=Math.sin(clock*(name==='tips'?1.5:.85))*(name==='tips'?1.3:9);
    const [u,v]=positions[current];
    sparkles.forEach((gem,i)=>{
        const a=i*2.4+clock*.45,k=Math.max(0,Math.sin(clock*3+i*8))**5;
        gem.visible=open[current]&&k>.02;
        gem.position.set(u-210+39*Math.cos(a),25+5*Math.sin(clock+i),(v-433+31*Math.sin(a))/.8);
        gem.scale.set(k*3,k*7,k*3)
    });
    r.render(scene,cam)
 }
 function dispose(){
    const resources=new Set(shapes.values());
    scene.traverse(o=>{
        if(o.geometry)resources.add(o.geometry);
        if(o.material)resources.add(o.material);
        if(o.isInstancedMesh)resources.add(o)
    });
    for(const item of resources)item.dispose();
    sun.shadow.dispose();
    r.shadowMap.enabled=false;r.shadowMap.autoUpdate=true;
 }
 return {resize,select,render,dispose}
}
