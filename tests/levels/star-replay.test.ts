import {it,expect} from 'vitest';
import {journal,finish,mines} from '../../src/core/expedition';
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
