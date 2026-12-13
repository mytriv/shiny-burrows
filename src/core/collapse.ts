import type {Boulder,GameState,StepResult,Vec2} from './model';
/** One arch braces its own cell and the fragile ceiling immediately above it. */
export function braced(cell:Vec2,supports:readonly Vec2[]):boolean {
 return supports.some(p=>p.x===cell.x&&(p.y===cell.y||p.y===cell.y+1));
}
/** Only a rock with previous descent momentum breaks fragile ground. No lateral flood. */
export function collapseUnderRock(s:GameState,cell:Vec2,rock:Boulder,supports:readonly Vec2[]=[]):StepResult {
 const index=cell.y*s.level.width+cell.x,tile=s.tiles[index];
 if(tile?.kind!=='fragile'||!(rock.fallDistance??0)||braced(cell,supports))return {state:s,events:[]};
 const tiles=s.tiles.slice();tiles[index]={kind:'empty'};
 return {state:{...s,tiles},events:[{type:'BoulderImpact',id:rock.id,at:{x:cell.x*32,y:cell.y*32}},{type:'TileBroken',cell,rockId:rock.id}]};
}
