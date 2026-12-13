import {expect,it} from 'vitest';
import {createState} from '../../src/core/levels';
import {stepGame} from '../../src/core/simulation';
import {IDLE} from '../../src/core/model';
import {buyTool,placeSupport,validateSupport} from '../../src/core/supports';
import {sandbox} from '../fixtures/sandbox';
const fixture=()=>stepGame(createState(sandbox,30),IDLE).state;
it('C3 support purchase/placement is finite, separate from platforms and costs six',()=>{const s=fixture(),b=buyTool(s,'support').state,p=placeSupport(b).state;expect(p.wallet).toBe(24);expect(p.inventory.platforms).toBe(0);expect(p.inventory.supports).toBe(0);expect(p.supports).toEqual([{x:3,y:4}]);expect(placeSupport(p).state).toBe(p);});
it('C3 invalid terrain, ladder, rock and existing arch placements never consume inventory',()=>{const s=buyTool(fixture(),'support').state;for(const blocked of [{...s,ladders:[{x:3,y:4}]},{...s,supports:[{x:3,y:4}]},{...s,boulders:[{id:'r',position:{x:96,y:128},velocityY:0,warningTicks:0,falling:false}]}]){const r=placeSupport(blocked);expect(r.state).toBe(blocked);expect(r.events).toContainEqual({type:'ActionRejected',reason:'occupied'});}});
it('C3 anchors are required and insufficient funds cannot change any resource',()=>{const s=buyTool(fixture(),'support').state,tiles=s.tiles.slice();tiles[5*22+3]={kind:'empty'};expect(validateSupport({...s,tiles})).toBe('noAnchor');const poor={...s,wallet:5};expect(buyTool(poor,'support').state).toBe(poor);});
it('C3 support stops a rock, and removing it starts future warning without altering ladders',()=>{
 const base=fixture(),s={...base,boulders:[{id:'r',position:{x:96,y:96},velocityY:0,falling:false,warningTicks:0}],supports:[{x:3,y:4}]};let held=s;
 for(let i=0;i<60;i++)held=stepGame(held,IDLE).state as typeof s;expect(held.boulders[0]?.position.y).toBe(96);const r=stepGame({...held,supports:[]},IDLE);expect(r.events).toContainEqual({type:'BoulderReleased',id:'r'});expect(r.state.ladders).toEqual(s.ladders);
});
it('C3 a valid arch remains passable to the mole, never creating a ladder',()=>{const s=placeSupport(buyTool(fixture(),'support').state).state,r=stepGame(s,{...IDLE,moveX:1});expect(r.state.player.position.x).toBe(112);expect(r.state.ladders).toEqual(s.ladders);});
