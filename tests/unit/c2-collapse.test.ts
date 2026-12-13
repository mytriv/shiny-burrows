import {expect,it} from 'vitest';
import {collapseUnderRock,braced} from '../../src/core/collapse';
import {createState} from '../../src/core/levels';
import {stepGame} from '../../src/core/simulation';
import {IDLE} from '../../src/core/model';
import {sandbox} from '../fixtures/sandbox';
const cell={x:4,y:4},rock={id:'r',position:{x:128,y:96},falling:true,warningTicks:0,velocityY:320,fallDistance:32};
const fixture=()=>{const s=createState(sandbox);return {...s,tiles:s.tiles.map((t,i)=>i===92||i===93?{kind:'fragile' as const}:t)};};
it('C2 local collapse destroys its single cell once, not adjacent fragile terrain',()=>{const s=fixture(),r=collapseUnderRock(s,cell,rock);expect(r.state.tiles[92]?.kind).toBe('empty');expect(r.state.tiles[93]?.kind).toBe('fragile');expect(collapseUnderRock(r.state,cell,rock).events).toEqual([]);});
it('C2 rock momentum is required and protected fragile ceilings do not collapse',()=>{const s=fixture();expect(collapseUnderRock(s,cell,{...rock,fallDistance:0}).state).toBe(s);expect(collapseUnderRock(s,cell,rock,[{x:4,y:5}]).state).toBe(s);expect(braced(cell,[{x:5,y:5}])).toBe(false);});
it('C2 gold and bedrock remain intact and never generate rewards',()=>{for(const kind of ['ore_soil','bedrock'] as const){const s=fixture(),tiles=s.tiles.slice();tiles[92]={kind,...(kind==='ore_soil'?{lootId:'protected',lootValue:25}:{})};expect(collapseUnderRock({...s,tiles},cell,rock).events).toEqual([]);}});
it('C2 a rock-broken open shaft gains connected manual-descent rungs immediately',()=>{
 const base=fixture(),x=8,tiles=base.tiles.slice();tiles[4*base.level.width+x]={kind:'fragile'};
 const s={...base,tiles,boulders:[{id:'shaft-rock',position:{x:x*32,y:3*32},velocityY:320,falling:true,warningTicks:0,fallDistance:32}]};
 const opened=stepGame(s,IDLE).state;
 expect(opened.tiles[4*base.level.width+x]?.kind).toBe('empty');expect(opened.ladders).toEqual(expect.arrayContaining([4,5,6,7,8].map(y=>({x,y}))));
 expect(opened.player.position).toEqual(base.player.position);expect(opened.player.velocity.y).toBe(0);
});
