import {readFileSync,writeFileSync} from 'node:fs';
import {balance,design} from './design-mines.mjs';
const seeds=JSON.parse(readFileSync(new URL('./campaign-seeds.json',import.meta.url)));
const rows=balance.map(rule=>{
    if(!Number.isInteger(seeds[rule.index]))throw Error('Missing seed for '+rule.index);
    const m=design(rule,seeds[rule.index]);
    if(m.base.length!==m.w*m.h || !Number.isInteger(m.start) || m.rescue.length!==m.goals.rescueCount)
        throw Error('Invalid layout '+m.title);
    for(const t of [31,32,33,34,35,36,37,38,39,40,48,49,50,51,54]){
        if(m.front.filter(v=>v===t).length!==(rule.counts[t]??0))throw Error(m.title+' material '+t);
    }
    return m;
});
if(rows.length!==31||new Set(rows.map(m=>m.id)).size!==31)throw Error('Invalid campaign');
const dest=new URL('../src/content/expedition.json',import.meta.url);
const result=JSON.stringify(rows);
if(process.argv.includes('--check')){
    if(readFileSync(dest,'utf8').trim()!==result)throw Error('Expedition data is stale');
}else writeFileSync(dest,result);
