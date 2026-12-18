// Deterministic off-route inputs. No state edits except closing supply menus.
import {createServer} from 'vite';
import assert from 'node:assert/strict';
const loader = await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null}});
try {
    const {enter,journal,mines,tick,use,challenge} = await loader.ssrLoadModule('/src/core/expedition.ts');
    const {trapReason} = await loader.ssrLoadModule('/src/core/expeditionGuide.ts');
    const {encode,decode} = await loader.ssrLoadModule('/src/platform/expeditionSave.ts');
    const totals = {attempts:0,turns:0,restores:0,exhausted:0,sealed:0,retry:0,limit:0};
    for (const m of mines.filter(v=>v.menu)) {
        const outcomes = [];
        for (let trial=1;trial<=5;trial++) {
            let seed = m.id + trial;
            const rand = n => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
            const j = journal();
            // Isolate each mine. Only this fixture skips progression.
            if (!j.open.includes(m.index) && !challenge(m.index)) j.open.push(m.index);
            if (m.index===39) j.totems = mines.filter(v=>v.menu && v.goals.totem).map(v=>v.index);
            let s = enter(m,j);
            let outcome = 'limit';
            for (let n=0;n<3000;n++) {
                if (s.supply) s.supply = false;
                const reason = trapReason(m,s,j);
                if (reason) {outcome=reason;break;}
                if (n%25===0) {
                    const state = decode(encode({version:1,j,s}));
                    assert.deepEqual(state?.s,s,m.title+' trial '+trial+' decision '+n);
                    totals.restores++;
                    s = state.s;
                }
                if (rand(7)===0 && use(m,s,j,rand(6))) {
                    for (let t=0;t<60 && !s.ended;t++) tick(m,s,j);
                } else {
                    const inputs = [-1,1,m.w,-m.w,m.w];
                    for (let i=0;i<5;i++) {
                        tick(m,s,j,inputs.splice(rand(inputs.length),1)[0]);
                        if (s.left || s.ended || s.supply) break;
                    }
                    for (let t=0;t<120 && !s.ended && s.left;t++) tick(m,s,j);
                    assert.ok(s.ended || !s.left,m.title+' action failed to settle');
                }
                if(s.ended) {assert.ok(s.energy<=0);outcome='exhausted';break;}
            }
            totals.attempts++;
            totals.turns+=s.turn;
            totals[outcome]++;
            outcomes.push(outcome);
        }
        if (outcomes.some(v=>v!=='exhausted')) console.log(m.title,outcomes);
    }
    console.log(totals);
} finally {
    await loader.close();
}
