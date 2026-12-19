import {readFileSync} from 'node:fs';
export const balance=JSON.parse(readFileSync(new URL('./campaign-balance.json',import.meta.url)));

// Each digit is a horizontal waypoint (1 west .. 9 east). Each string
// descends from the rim to a different terminal chamber. Shared points
// make junctions. No cell coordinates are read from a previous map.
const designs=[
 ['Acorn Hollow'],
 ['Explosives Workshop','2288','8664'],
 ['Buttercup Bend','57732','3358'],
 ['Foxglove Falls','84338','22469'],
 ['Copper Kite','33864','86624'],
 ['Sunseed Shrine','24477','87742','5562'],
 ['Three Sisters','22313','55456','88797'],
 ['Fern Fossils','17339','77624'],
 ['Bellows Rift','342817','871623'],
 ['Ember Delta','277832','823279','55267'],
 ['The Brass Nest','885228','335773'],
 ['Chimney Choir','2261338','8748972','55366'],
 ['Lantern Patrol','234569','876541','553355'],
 ['Corkscrew Cut','23487652','87632348'],
 ['Moon Pool','4662183','6788527'],
 ['Kiln of Echoes','8346681','1643379'],
 ['Deep Post','2266862','8754338'],
 ['Whistling Wells','338527','772583','54567'],
 ['Glass Glacier','3127648','7892432'],
 ['Meteor Vault','246832','864278','55358'],
 ['Fireweed Ridge','1728536','8436179'],
 ['Root Cellar','366248','766837','53276'],
 ['Cinder Crown','237942','873168','52585'],
 ['Walnut Fortress','283826','827284'],
 ['Frost Carnival','25832','85278','58525'],
 ['Firefly Relay','158249','952861','57364'],
 ['Pepper Mill','328274','782836'],
 ['Aurora Stair','147258','963852'],
 ['Badger Switchbacks','28376194','82734916'],
 ['Thunder Orchard','1659417','8341763','5482635'],
 ['Heart of the Hill','24742','86368','52825']
];
const first=[
 '##|#######|#####',
 '##|.**####|..###',
 '##|##.####.##.##',
 '##|..##....##.##',
 '##|#..#a...##.##',
 '##.####..#.#.###',
 '##x=#..###x##g##',
 '##xcxxb###.xx.##',
 '################'
];
export function design(rule,seed){
 const {counts,hints,shadows,...m}=rule;
 const {index:i,w,h}=m;
 const [name,...lines]=designs[i===39?30:i];
 m.title=i===39?name:i>=25?'Bonus '+(i-24)+' · '+name:(i+1)+'. '+name;
 m.base=Array(w*h).fill(-1);m.front=m.base.slice();m.sight=[];m.rescue=[];m.markers=[];m.zones=[];
 const at=(x,y)=>x+w*y;
 let state=seed+193*(i+1);
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 const pick=a=>a[Math.floor(rand()*a.length)];
 const put=(p,t)=>{m.base[p]=t<30?t:30;m.front[p]=t<=30?-1:t;};
 const rock=Array(w*h).fill(44);
 const bank=i?Math.floor(w/2):7;
 for(let x=0;x<w;x++)put(at(x,3),Math.abs(x-bank)<=1?12:21);
 m.start=at(i?bank+(i%2?3:-3):4,3);
 if(i===0){
    // A teaching shaft and a separate switchback sharing a lower gallery.
    const tiles={'#':44,'|':4,'.':30,'*':42,'=':41,x:43,a:35,b:33,c:36,g:40};
    first.forEach((row,y)=>[...row].forEach((ch,x)=>put(at(x,y+4),tiles[ch])));
    for(const x of [2,10])put(at(x,3),23);
    return m;
 }
 const inner=[];
 for(let y=5;y<h-1;y++)for(let x=1;x<w-1;x++)inner.push(at(x,y));
 const ranked=(cells,score)=>cells.map(p=>[p,score(p)]).sort((a,b)=>a[1]-b[1]).map(a=>a[0]);
 const path=new Set(), forks=[], doors=new Set();
 const lineX=d=>Math.round(1+(w-3)*(d-1)/8);
 for(const line of lines){
    let x=lineX(+line[0]),y=4;
    if(Math.abs(x-bank)<2)x=bank+(x<bank?-2:2);
    doors.add(x);put(at(x,3),23);
    path.add(at(x,y));
    for(let n=1;n<line.length;n++){
        const end=lineX(+line[n]),bottom=Math.round(4+(h-6)*n/(line.length-1));
        const bend=y+1+Math.floor(rand()*(bottom-y));
        while(y<bend)path.add(at(x,++y));
        while(x!==end){x+=Math.sign(end-x);path.add(at(x,y));}
        while(y<bottom)path.add(at(x,++y));
        forks.push(at(x,y));
    }
 }
 const depth=p=>(Math.floor(p/w)-4)/(h-6);
 const adjacent=p=>[p-1,p+1,p-w,p+w];
 const clear=new Set([...path].filter(p=>p>=5*w));
 const fringe=inner.filter(p=>!clear.has(p)&&adjacent(p).some(n=>path.has(n)));
 const remote=inner.filter(p=>!clear.has(p)&&!fringe.includes(p));
 const phase=rand()*6.28;
 // Folded strata, with richer layers on the inside of a bend.
 const wave=p=>Math.sin(p%w*.57+phase+Math.floor(p/w)*.39)+Math.cos(Math.floor(p/w)*.85-phase);
 for(const p of inner){
    const value=rand()+.17*wave(p)+.24*depth(p);
    rock[p]=value<.44?30:value<.92?41:value<1.29?42:43;
 }
 const tough=[4,6,7,9,14,15,16,17,20,21,24,25,27].includes(i);
 for(const p of path){
    const v=rand();
    rock[p]=p<5*w?4:tough?(v<.23?30:v<.68?41:v<.95?42:43):v<.52?30:41;
 }
 if(i===1)for(const x of doors)rock[at(x,4)]=56;
 const taken=new Set();
 function place(p,t){if(p===undefined)throw Error('Insufficient room '+i);rock[p]=t;taken.add(p);}
 // Vaults and rescues occupy different branches at increasing depths.
 if(m.goals.totem)place(pick(forks.filter(p=>depth(p)>.72)),49);
 for(let n=0;n<m.goals.rescueCount;n++){
    const target=.26+.68*(n+1)/m.goals.rescueCount;
    const p=ranked([...clear].filter(p=>!taken.has(p)),p=>Math.abs(depth(p)-target)+rand()*.13)[0];
    m.rescue.push(p);place(p,9);
 }
 if(m.goals.reachSurface){
    m.start=forks.filter(p=>depth(p)===1&&!taken.has(p))[0];
    place(m.start,9);
    // One broken lift reaches the surface. Side galleries hold the crew.
    const x=m.start%w;
    for(let y=4;y<h-2;y++){
        const p=at(x,y);
        if(!taken.has(p))place(p,4);
    }
    if(Math.abs(x-bank)>1)put(at(x,3),23);
 }
 const free=cells=>cells.filter(p=>!taken.has(p));
 const samples=t=>Array(counts[t]||0).fill(t);
 const prizes=[31,32,33,34,35,36,37,38,39,40].flatMap(samples);
 const deposits=ranked(free([...fringe,...clear]),p=>rand()+(clear.has(p)?.24:0)+Math.abs(wave(p))*.11).slice(0,prizes.length);
 const richer=ranked(deposits,p=>depth(p)+rand()*.85);
 const ore=prizes.map(t=>[t,rand()+([36,37,40].includes(t)?.42:0)]).sort((a,b)=>a[1]-b[1]);
 richer.forEach((p,k)=>place(p,ore[k][0]));
 for(const t of [50,48,24]){
    const cells=ranked(free([...fringe,...clear]),p=>rand()+(t===50?depth(p)*.4:0));
    for(const p of cells.slice(0,counts[t]||0))place(p,t);
 }
 // Mineral ribs and hot/cold pockets follow the folds; favor continuous
 // lenses over isolated hazards. Keep the two main descents excavatable.
 for(const t of [51,54,56,53,58,57,69,63,64,65,67,70,71,72,73]){
    const sign=t%2?1:-1;
    const cells=ranked(free([...remote,...fringe,...clear]),p=>
        (clear.has(p)?5:fringe.includes(p)?.6:0)+sign*wave(p)+rand()*.78+(t===51?1-depth(p):0));
    for(const p of cells.slice(0,counts[t]||0))place(p,t);
 }
 const border=2*(h-5)+2*w-doors.size;
 for(const p of ranked(free([...remote,...fringe]),p=>rand()+wave(p)*.42).slice(0,Math.max(0,counts[44]-border)))place(p,44);
 const shafts=ranked(free([...clear]),p=>rand()+(path.has(p+w)&&path.has(p-w)?0:1));
 for(const t of [4,6,7,9,8,1,3]){
    for(let k=0;k<(counts[t]||0);k++){
        const p=shafts.shift();if(!p)break;
        place(p,t);
    }
 }
 // Frost Carnival has three offset ice shelves. Gates alternate
 // sides so the quickest escape depends on the bank chosen above.
 if(i===24){
    for(const p of inner){
        const y=Math.floor(p/w),x=p%w;
        if(!taken.has(p)&&[8,13,18].includes(y)&&Math.abs(x-(y===13?18:5))>1) rock[p]=44;
        else if(rock[p]===41&&y>=7)rock[p]=43;
    }
 }
 for(let p=4*w;p<w*h;p++)put(p,rock[p]);
 if(m.risk.length)for(let tag=0;tag<3;tag++){
    const y=5+Math.floor((h-6)*tag/3);
    m.zones.push({tag,x:1,y,width:w-2,height:5+Math.floor((h-6)*(tag+1)/3)-y});
 }
 for(const p of ranked([...deposits,...m.rescue,...forks],()=>rand()).slice(0,hints)){
    m.sight.push({tag:1,x:p%w,y:Math.floor(p/w),width:1,height:1,role:'glitter'});
 }
 for(const p of ranked(forks,()=>rand()).slice(0,shadows))
    m.sight.push({tag:0,x:Math.max(1,p%w-1),y:Math.floor(p/w),width:3,height:3,role:'shadow'});
 return m;
}
