import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {InstancedMesh,Matrix4} from 'three';
import {Resources} from '../../src/presentation/three/geometry';
import {ToolsView} from '../../src/presentation/three/ToolsView';
import {createState} from '../../src/core/levels';
import {firstBurrow} from '../../src/content/levels/first-burrow';
import {revealAll} from '../fixtures/discovery';
import {GameController} from '../../src/app/GameController';
import {sandbox} from '../fixtures/sandbox';
import {IDLE} from '../../src/core/model';
import {DT} from '../../src/core/constants';
it('C preserves every undeclared Core module against the actual B.6 source baseline',()=>{
 const changed=new Set(['model.ts','boulders.ts','traversal.ts','motion.ts','config.ts','constants.ts','levels.ts','platforms.ts','simulation.ts','mining.ts','ladders.ts']);
 const files=JSON.parse(readFileSync('docs/c-core-baseline.json','utf8')) as {path:string;sha256:string}[];
 for(const file of files)if(!changed.has(file.path.split('/').at(-1)??''))expect(createHash('sha256').update(readFileSync(file.path)).digest('hex').toUpperCase(),file.path).toBe(file.sha256);
});
it('C support and charge components remain inside exact one-cell XY envelopes',()=>{
 const r=new Resources(),v=new ToolsView(r),base=revealAll(createState(firstBurrow));
 for(const kind of ['support','explosive'] as const){const cell={x:4,y:4},s={...base,supports:kind==='support'?[cell]:[],explosives:kind==='explosive'?[{id:'one',cell,detonateTick:120}]:[]};v.sync(s);
 for(const mesh of v.root.children as InstancedMesh[]){if(mesh.name==='bounded-blast-preview')continue;for(let i=0;i<mesh.count;i++){const m=new Matrix4();mesh.getMatrixAt(i,m);mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox?.clone().applyMatrix4(m);if(!b)throw Error('bounds');expect(b.min.x).toBeGreaterThanOrEqual(128);expect(b.max.x).toBeLessThanOrEqual(160);expect(b.min.y).toBeGreaterThanOrEqual(-160);expect(b.max.y).toBeLessThanOrEqual(-128);}}
 }
 v.dispose();r.dispose();
});
it('C undiscovered supports, charges, previews and blast marks submit no geometry',()=>{
 const r=new Resources(),v=new ToolsView(r),base=createState(firstBurrow),cell={x:13,y:23};v.sync({...base,supports:[cell],explosives:[{id:'hidden',cell,detonateTick:120}]});expect(v.root.children.reduce((n,m)=>n+(m as InstancedMesh).count,0)).toBe(0);v.dispose();r.dispose();
});
it('C tool actions/fuses/outcomes are identical at one, two and four fixed ticks per display callback',()=>{
 const run=(factor:number)=>{const c=new GameController({...sandbox,startWallet:30});c.advance(DT);for(let i=0;i<240/factor;i++){c.queue({...IDLE,selectTool:'explosive',buyToolPressed:i===0,placeToolPressed:i===0});c.advance(DT*factor);}return c.state;};expect(run(1)).toEqual(run(2));expect(run(1)).toEqual(run(4));
});
it('C tool views reuse batches across repeated reset-like states without mutating them',()=>{
 const r=new Resources(),v=new ToolsView(r),s=revealAll(createState(firstBurrow)),before=JSON.stringify(s),ids=v.root.children.map(m=>m.uuid);for(let i=0;i<30;i++)v.sync({...s,supports:[{x:4,y:4}],explosives:[{id:'one',cell:{x:5,y:4},detonateTick:120}],tick:i});expect(v.root.children.map(m=>m.uuid)).toEqual(ids);expect(JSON.stringify(s)).toBe(before);v.dispose();r.dispose();
});
