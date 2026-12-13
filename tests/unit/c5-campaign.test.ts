import {expect,it} from 'vitest';
import {adventureLevels} from '../../src/content/levels/first-burrow';
import {createState} from '../../src/core/levels';
import {stepGame} from '../../src/core/simulation';
import {IDLE,type GameState,type InputIntent} from '../../src/core/model';
import {solve} from '../levels/v3-routes';
import {buyTool,placeSupport} from '../../src/core/supports';
import {placeCharge} from '../../src/core/explosives';
import {isDiscovered} from '../../src/core/discovery';
function run(s:GameState,n:number,input:Partial<InputIntent>={}){for(let i=0;i<n;i++)s=stepGame(s,{...IDLE,...input}).state;return s;}
it('C5 all nine no-purchase main routes retain quotas, timing and unique gold IDs',()=>{for(const [i,level] of adventureLevels.entries())for(const power of [1,2,3]){const s=solve(createState(level,0,power),i);expect(s.status).toBe('won');expect(s.wallet).toBeGreaterThanOrEqual(level.treasureQuota);expect(new Set(s.collectedLootIds).size).toBe(s.collectedLootIds.length);}});
it('C5 authored rocks begin supported, and introductory free/paid routes both solve',()=>{for(const level of adventureLevels){const s=run(createState(level),30);expect(s.boulders.every(b=>!b.falling&&!b.fallTo)).toBe(true);}expect(solve(createState(adventureLevels[0]),0,true).status).toBe('won');});
it('C5 the introductory rock is visible before the hidden gold supporting it is excavated',()=>{
 let s=createState(adventureLevels[0]);for(let i=0;i<500&&s.player.position.x<176;i++)s=run(s,1,{moveX:1});s=stepGame(s,{...IDLE,climbY:1,downPressed:true}).state;for(let i=0;i<500&&s.player.position.y<288;i++)s=run(s,1,{climbY:1});for(let i=0;i<100&&s.player.position.y>192;i++)s=run(s,1,{climbY:-1});s=run(s,14);
 expect(isDiscovered(s,5*16+7)).toBe(true);expect(isDiscovered(s,6*16+7)).toBe(false);expect(s.tiles[6*16+7]?.lootId).toBe('first-burrow-7-6');expect(s.boulders[0]?.falling).toBe(false);
});
it('C5 Amber right ladder is a connected free alternative; a brace protects the optional gold opening',()=>{
 const base=createState(adventureLevels[1],20);expect(base.ladders).toEqual([{x:9,y:9},{x:11,y:10},{x:11,y:11},{x:11,y:12},{x:11,y:13},{x:11,y:14}]);
 const tiles=base.tiles.slice();tiles[10*16+9]={kind:'empty'};tiles[10*16+10]={kind:'empty'};
 const s={...base,tiles,player:{...base.player,position:{x:304,y:352},grounded:true,facing:1 as const}},placed=placeSupport(buyTool(s,'support').state).state;
 expect(placed.supports).toEqual([{x:10,y:10}]);const held=run(placed,60);expect(held.boulders.find(b=>b.id.endsWith('-0'))?.position.y).toBe(288);expect(held.status).toBe('playing');expect(held.ladders).toEqual(base.ladders);
});
it('C5 Golden optional charge removes hard floor and releases a finite two-rock fragile cascade',()=>{
 const base=createState(adventureLevels[2],20),tiles=base.tiles.slice();tiles[11*16+4]={kind:'empty'};
 const s={...base,tiles,player:{...base.player,position:{x:144,y:384},grounded:true,facing:1 as const}},planted=placeCharge(buyTool(s,'explosive').state).state;
 expect(planted.explosives).toHaveLength(1);let state=planted;const broken=[];
 for(let i=0;i<220;i++){const r=stepGame(state,IDLE);state=r.state;broken.push(...r.events.filter(e=>e.type==='TileBroken'));}
 expect(state.tiles[12*16+5]?.kind).toBe('empty');expect(state.tiles[11*16+6]?.kind).toBe('empty');expect(state.tiles[12*16+6]?.kind).toBe('empty');expect(broken).toHaveLength(1);expect(state.tiles[12*16+7]?.lootId).toBe('golden-depths-7-12');expect(state.status).toBe('playing');
});
