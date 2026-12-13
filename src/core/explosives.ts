import {BALANCE} from './config';
import type {GameEvent,GameState,Rejection,StepResult,Vec2} from './model';
import {toolTarget,validateToolCell} from './supports';
import {sameCell} from './ladders';
import {excavate} from './mining';
/** Bounded Manhattan cross, row-major. No propagation and no targets beyond this list. */
export function blastArea(s:Pick<GameState,'level'>,cell:Vec2):readonly Vec2[] {
 const cells:Vec2[]=[];for(let y=cell.y-BALANCE.blastRadius;y<=cell.y+BALANCE.blastRadius;y++)for(let x=cell.x-BALANCE.blastRadius;x<=cell.x+BALANCE.blastRadius;x++)if(x>=0&&y>=0&&x<s.level.width&&y<s.level.height&&Math.abs(x-cell.x)+Math.abs(y-cell.y)<=BALANCE.blastRadius)cells.push({x,y});return cells;
}
export function validateCharge(s:GameState):Rejection|null {return validateToolCell(s)??((s.inventory.explosives??0)>0?null:'noKit');}
export function placeCharge(s:GameState):StepResult {
 const reason=validateCharge(s);if(reason)return {state:s,events:[{type:'ActionRejected',reason}]};
 const cell=toolTarget(s),serial=s.nextChargeId??0,id=s.level.id+'-charge-'+serial;
 return {state:{...s,nextChargeId:serial+1,explosives:[...s.explosives??[],{id,cell,detonateTick:s.tick+BALANCE.fuseTicks}],inventory:{...s.inventory,explosives:(s.inventory.explosives??0)-1}},events:[{type:'ChargePlaced',id,cell,cells:blastArea(s,cell)}]};
}
export function stepCharges(s:GameState):StepResult {
 let next=s;const events:GameEvent[]=[];
 for(const charge of s.explosives??[]){
  if(s.tick<charge.detonateTick)continue;
  const cells=blastArea(s,charge.cell);events.push({type:'Explosion',id:charge.id,cell:charge.cell,cells});
  const hit=(cell:Vec2)=>cells.some(c=>sameCell(c,cell));
  const supports=(next.supports??[]).filter(cell=>{if(!hit(cell))return true;events.push({type:'SupportDestroyed',cell});return false;});
  next={...next,supports,explosives:(next.explosives??[]).filter(c=>c.id!==charge.id)};
  for(const cell of cells){const tile=next.tiles[cell.y*next.level.width+cell.x];if(tile?.kind==='ore_soil')continue;const r=excavate(next,cell);next=r.state;events.push(...r.events);}
 }
 return {state:next,events};
}
