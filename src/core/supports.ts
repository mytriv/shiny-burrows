import {BALANCE} from './config';
import type {GameState,Rejection,StepResult,ToolKind,Vec2} from './model';
import {playerCell,traversing} from './traversal';
import {sameCell} from './ladders';
import {overlaps,cellBox,rockBox} from './world';
import {buyPlatform} from './platforms';

export const toolTarget=(s:GameState):Vec2=>{const c=playerCell(s);return {x:c.x+s.player.facing,y:c.y};};
export const toolPrice=(tool:ToolKind):number=>tool==='platform'?BALANCE.platformPrice:tool==='support'?BALANCE.supportPrice:BALANCE.explosivePrice;
export const kitCount=(s:GameState,tool:ToolKind):number=>tool==='platform'?s.inventory.platforms:tool==='support'?s.inventory.supports??0:s.inventory.explosives??0;
export function validateToolCell(s:GameState,p=toolTarget(s)):Rejection|null {
 if(traversing(s))return 'busy';
 if(!s.player.grounded&&!s.player.climbing)return 'notGrounded';
 if(!sameCell(p,toolTarget(s)))return 'outOfRange';
 if(p.x<0||p.y<0||p.x>=s.level.width||p.y>=s.level.height)return 'outOfBounds';
 if(s.tiles[p.y*s.level.width+p.x]?.kind!=='empty'||s.boulders.some(b=>overlaps(rockBox(b.position),cellBox(p))||!!b.fallTo&&overlaps(rockBox(b.fallTo),cellBox(p)))||s.ladders.some(c=>sameCell(c,p))||s.platforms.some(c=>sameCell(c,p))||(s.supports??[]).some(c=>sameCell(c,p))||(s.explosives??[]).some(c=>sameCell(c.cell,p))||s.level.overlays.some(o=>sameCell(o.cell,p)))return 'occupied';
 return null;
}
export function validateSupport(s:GameState):Rejection|null {
 const p=toolTarget(s),reason=validateToolCell(s,p);if(reason)return reason;
 const below={x:p.x,y:p.y+1},floor=s.tiles[below.y*s.level.width+below.x];if(!floor||floor.kind==='empty'&&!s.platforms.some(c=>sameCell(c,below)))return 'noAnchor';
 return (s.inventory.supports??0)>0?null:'noKit';
}
export function buyTool(s:GameState,tool:ToolKind):StepResult {
 if(tool==='platform')return buyPlatform(s);
 const cost=toolPrice(tool);if(s.wallet<cost)return {state:s,events:[{type:'ActionRejected',reason:'insufficientFunds'}]};
 const key=tool==='support'?'supports':'explosives';return {state:{...s,wallet:s.wallet-cost,spentCoins:s.spentCoins+cost,inventory:{...s.inventory,[key]:(s.inventory[key]??0)+1}},events:[{type:'ToolBought',tool,cost}]};
}
export function placeSupport(s:GameState):StepResult {
 const reason=validateSupport(s);if(reason)return {state:s,events:[{type:'ActionRejected',reason}]};
 const cell=toolTarget(s);return {state:{...s,supports:[...s.supports??[],cell],inventory:{...s.inventory,supports:(s.inventory.supports??0)-1}},events:[{type:'SupportPlaced',cell}]};
}
