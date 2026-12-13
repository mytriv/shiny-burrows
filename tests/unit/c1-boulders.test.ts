import {expect,it} from 'vitest';
import {createState} from '../../src/core/levels';
import {stepGame} from '../../src/core/simulation';
import {IDLE,type GameState} from '../../src/core/model';
import {boulderPositionAt} from '../../src/core/boulders';
import {playerPositionAt} from '../../src/core/traversal';
import {overlaps,playerBox,rockBox} from '../../src/core/world';
import {ROCK_WARNING_TICKS} from '../../src/core/constants';
import {sandbox} from '../fixtures/sandbox';
import {firstBurrow} from '../../src/content/levels/first-burrow';
const fixture=()=>createState({...sandbox,spawn:{x:144,y:160},boulders:[{id:'r',cell:{x:4,y:3}}]});
it('C1 first mine has a deliberately supported optional rock above intact gold',()=>{const s=createState(firstBurrow),b=s.boulders[0];expect(b?.position).toEqual({x:224,y:160});expect(s.tiles[6*16+7]?.lootId).toBe('first-burrow-7-6');});
it('C1 crush requires actual temporal overlap, never a one-cell-away commitment',()=>{
 let s=fixture(),sawFlight=false,sawDeath=false;
 for(let i=0;i<100;i++){
  const before=s,r=stepGame(s,IDLE);s=r.state;
  if(s.boulders[0]?.fallTo&&s.status==='playing')sawFlight=true;
  if(r.events.some(e=>e.type==='PlayerCrushed')){const b=s.boulders[0];if(!b)throw Error('rock');expect(overlaps(rockBox(boulderPositionAt(b,before.tick)),playerBox(playerPositionAt(s,before.tick)))).toBe(true);expect(sawFlight).toBe(true);sawDeath=true;break;}
  expect(s.status).toBe('playing');
 }
 expect(sawDeath).toBe(true);
});
it('C1 a timely side escape during the warning survives and keeps rock cells aligned',()=>{
 let s=fixture();for(let i=0;i<100;i++){s=stepGame(s,{...IDLE,moveX:i<12?1:0}).state;expect((s.boulders[0]?.position.y??0)%32).toBe(0);}expect(s.status).toBe('playing');expect(s.player.position.x).toBe(176);
});
it('C1 warning/fall resumes identically after JSON restore at every temporal boundary',()=>{
 let s=fixture();for(let i=0;i<30&&s.status==='playing';i++){const restored=JSON.parse(JSON.stringify(s)) as GameState;expect(stepGame(restored,IDLE)).toEqual(stepGame(s,IDLE));s=stepGame(s,IDLE).state;}
});
it('C1 a late committed escape can only fail at overlapping temporal envelopes',()=>{
 let s=fixture(),hit=false;for(let i=0;i<160;i++){const before=s,rockBefore=s.boulders[0],late=!!rockBefore?.falling&&rockBefore.warningTicks===0,r=stepGame(s,{...IDLE,moveX:late?1:0});s=r.state;if(r.events.some(e=>e.type==='PlayerCrushed')){const rock=s.boulders[0];if(!rock)throw Error('rock');expect(before.tick).toBeGreaterThan(ROCK_WARNING_TICKS);expect(overlaps(rockBox(boulderPositionAt(rock,before.tick)),playerBox(playerPositionAt(s,before.tick)))).toBe(true);hit=true;break;}}expect(hit).toBe(true);
});
