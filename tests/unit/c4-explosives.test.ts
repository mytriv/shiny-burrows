import {expect,it} from 'vitest';
import {createState} from '../../src/core/levels';
import {stepGame} from '../../src/core/simulation';
import {IDLE,type GameState} from '../../src/core/model';
import {buyTool} from '../../src/core/supports';
import {blastArea,placeCharge,stepCharges} from '../../src/core/explosives';
import {GameController} from '../../src/app/GameController';
import {sandbox} from '../fixtures/sandbox';
const fixture=()=>buyTool(stepGame(createState(sandbox,30),IDLE).state,'explosive').state;
it('C4 cross is exact, row-major and clipped to bounds',()=>{expect(blastArea(fixture(),{x:3,y:4})).toEqual([{x:3,y:3},{x:2,y:4},{x:3,y:4},{x:4,y:4},{x:3,y:5}]);expect(blastArea(fixture(),{x:0,y:0})).toHaveLength(3);});
it('C4 finite charge has a120-tick fuse; rejection spends nothing and IDs are stable',()=>{const s=fixture(),r=placeCharge(s);expect(r.state.inventory.explosives).toBe(0);expect(r.state.explosives?.[0]?.detonateTick).toBe(s.tick+120);expect(placeCharge(r.state).state).toBe(r.state);expect(stepCharges({...r.state,tick:s.tick+119}).events).toEqual([]);});
it('C4 blast preserves gold/bedrock/ladders/platforms, destroys only radius terrain/supports and never duplicates loot',()=>{
 const initial=placeCharge(fixture()).state,tiles=initial.tiles.slice();tiles[3*22+3]={kind:'ore_soil',maxIntegrity:3,currentIntegrity:3,lootId:'keep',lootValue:10};tiles[4*22+4]={kind:'bedrock'};tiles[5*22+3]={kind:'soil',maxIntegrity:2,currentIntegrity:2};
 const s={...initial,tiles,tick:500,supports:[{x:2,y:4},{x:6,y:4}],ladders:[{x:3,y:4}],platforms:[{x:3,y:5}]},r=stepCharges(s);expect(r.state.tiles[3*22+3]).toBe(tiles[3*22+3]);expect(r.state.tiles[4*22+4]?.kind).toBe('bedrock');expect(r.state.tiles[5*22+3]?.kind).toBe('empty');expect(r.state.tiles[5*22+4]).toBe(tiles[5*22+4]);expect(r.state.supports).toEqual([{x:6,y:4}]);expect(r.state.ladders).toBe(s.ladders);expect(r.state.platforms).toBe(s.platforms);expect(r.state.wallet).toBe(s.wallet);expect(stepCharges(r.state).events).toEqual([]);
});
it('C4 opens a vertical shaft with connected ladders before the next player action',()=>{
 const base=fixture(),tiles=base.tiles.slice(),soil={kind:'soil' as const,maxIntegrity:2,currentIntegrity:2};tiles[4*base.level.width+3]=soil;tiles[5*base.level.width+3]=soil;
 const armed={...base,tiles,explosives:[{id:'shaft-charge',cell:{x:3,y:4},detonateTick:base.tick}]};
 const opened=stepGame(armed,IDLE).state;
 expect(opened.tiles[4*base.level.width+3]?.kind).toBe('empty');expect(opened.tiles[5*base.level.width+3]?.kind).toBe('empty');
 expect(opened.ladders).toEqual(expect.arrayContaining([4,5,6,7,8].map(y=>({x:3,y}))));
 expect(opened.player.position).toEqual(base.player.position);expect(opened.player.velocity.y).toBe(0);
});
it('C4 pause freezes the fuse; restart restores kits/terrain/charges and entry money',()=>{const c=new GameController({...sandbox,startWallet:30}),initial=c.state;c.advance(1/60);c.queue({...IDLE,selectTool:'explosive',buyToolPressed:true,placeToolPressed:true});c.advance(1/60);const planted=c.state;c.pause(true);c.advance(10);expect(c.state.explosives).toEqual(planted.explosives);expect(c.state.tick).toBe(planted.tick);c.restart();expect(c.state).toEqual(initial);});
it('C4 serialization and frame grouping preserve fuse/event order without unintended ladders',()=>{
 const s=placeCharge(fixture()).state,run=(initial:GameState)=>{let s=initial;const events=[];for(let i=0;i<150;i++){const r=stepGame(s,IDLE);s=r.state;events.push(...r.events);}return {s,events};};const r=run(s);expect(run(JSON.parse(JSON.stringify(s)) as GameState)).toEqual(r);expect(r.events.filter(e=>e.type==='Explosion')).toHaveLength(1);expect(r.events.filter(e=>e.type==='LadderAdded')).toEqual([]);
});
