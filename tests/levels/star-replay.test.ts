import {it,expect} from 'vitest';
import {journal,finish,mines,enter} from '../../src/core/expedition';
import {replayStars} from './starReplay';
import {decode,encode} from '../../src/platform/expeditionSave';

it('earns 93 stars in order from a new journal without permanent upgrades',()=>{
    let j = journal();
    for (const m of mines.filter(v=>v.menu)) {
        const {s} = replayStars(m,j);
        finish(m,s,j);
        const saved = decode(encode({version:1,j,s}));
        if (!saved) throw Error('Invalid result for '+m.title);
        j = saved.j;
        expect(j.stars[Number(m.index)],m.title).toBe(3);
    }
    expect(j.totems).toHaveLength(6);
    expect(j.upgrades).toEqual([0,0,0]);
    expect(j.stars.reduce((sum,n)=>sum+n,0)).toBe(93);
},60000);

it('restores an older rescue run without replacing its terrain or moving the crew',()=>{
    const m=mines.find(m=>m.rescue.length>0);
    if(!m) throw Error('Missing rescue mine');
    const j=journal();
    j.open.push(Number(m.index));
    const s=enter(m,j);
    s.lost=[m.w*6+3];
    s.base[m.w*6+3]=9;
    s.front[m.w*6+3]=-1;
    const legacy={...s,layout:undefined};
    const old=decode(JSON.stringify({version:1,j,s:legacy}));
    expect(old?.s?.lost).toEqual(s.lost);
    expect(old?.s?.base).toEqual(s.base);
    expect(old?.s?.front).toEqual(s.front);
    expect(decode(encode({version:1,j,s}))).toBeNull();
});

it('keeps every deposit and special object connected to the mine',()=>{
    for(const m of mines){
        const seen=new Set([m.start]);
        for(const p of seen)for(const d of [1,-1,m.w,-m.w]){
            const n=p+d;
            if(n<3*m.w||n>=m.base.length||Math.abs(n%m.w-p%m.w)>1) continue;
            const t=m.front[n]??-1;
            if(t!==44&&t!==51)seen.add(n);
        }
        m.front.forEach((v,p)=>{
            if(v>=31&&v<=40||v>=48&&v<=50||m.rescue.includes(p))
                expect(seen.has(p),m.title+' cell '+p).toBe(true);
        });
    }
});
