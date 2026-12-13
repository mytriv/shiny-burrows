import {ROCK_WARNING_TICKS} from './constants';
import type {Boulder,GameEvent,GameState,StepResult,Vec2} from './model';
import {cellBox,overlaps,playerBox,rockBox} from './world';
import {FALL_TICKS,playerPositionAt} from './traversal';
import {collapseUnderRock} from './collapse';
export function boulderPositionAt(b:Boulder,tick:number):Vec2 {
 if(!b.fallTo)return b.position;
 const t=Math.max(0,Math.min(1,(tick-(b.nextFallTick??tick)+FALL_TICKS)/FALL_TICKS));
 return {x:b.position.x,y:b.position.y+(b.fallTo.y-b.position.y)*t};
}
/** Bottom-first, left-to-right, stable ID. In-flight reservations prevent intersecting falls. */
export function stepBoulders(s:GameState):StepResult {
 const rocks=s.boulders.map(b=>({...b})),events:GameEvent[]=[];let tiles=s.tiles;
 const order=rocks.map((_,i)=>i).sort((a,b)=>(rocks[b]?.position.y??0)-(rocks[a]?.position.y??0)||(rocks[a]?.position.x??0)-(rocks[b]?.position.x??0)||(rocks[a]?.id??'').localeCompare(rocks[b]?.id??''));
 for(const i of order){
  let b=rocks[i];if(!b)continue;
  if(b.fallTo){
   if(overlaps(rockBox(boulderPositionAt(b,s.tick)),playerBox(playerPositionAt(s,s.tick)))){
    events.push({type:'PlayerCrushed',id:b.id});return {state:{...s,tiles,boulders:rocks,status:'failed',player:{...s.player,alive:false}},events};
   }
   if(s.tick<(b.nextFallTick??0))continue;
   if(overlaps(rockBox(b.fallTo),playerBox(s.player.position)))continue;
   b={...b,position:b.fallTo};delete b.fallTo;delete b.fallFrom;rocks[i]=b;
  }
  const below={x:b.position.x/32,y:b.position.y/32+1},index=below.y*s.level.width+below.x,tile=tiles[index];
  const collapse=collapseUnderRock({...s,tiles},below,b,s.supports??[]);
  if(collapse.events.length){tiles=collapse.state.tiles;events.push(...collapse.events);continue;}
  const blocked=tile?.kind!=='empty'||(s.supports??[]).some(p=>p.x===below.x&&p.y===below.y)||rocks.some((other,j)=>j!==i&&(overlaps(rockBox(other.position),cellBox(below))||!!other.fallTo&&overlaps(rockBox(other.fallTo),cellBox(below))));
  if(blocked){if(b.falling)events.push({type:'BoulderImpact',id:b.id,at:{x:b.position.x,y:b.position.y+32}});rocks[i]={...b,falling:false,warningTicks:0,velocityY:0,fallDistance:0};continue;}
  if(!b.falling){b={...b,falling:true,warningTicks:ROCK_WARNING_TICKS,fallDistance:0};events.push({type:'BoulderReleased',id:b.id});}
  if(b.warningTicks>0){rocks[i]={...b,warningTicks:b.warningTicks-1};continue;}
  const to={x:b.position.x,y:b.position.y+32};
  rocks[i]={...b,fallTo:to,fallFrom:b.position,velocityY:32*60/FALL_TICKS,nextFallTick:s.tick+FALL_TICKS,fallDistance:(b.fallDistance??0)+32};events.push({type:'BoulderMoved',id:b.id,from:b.position,to});
 }
 return {state:{...s,tiles,boulders:rocks},events};
}
