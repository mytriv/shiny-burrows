import type {GameState,Vec2} from './model';
export const WALK_TICKS=12,CLIMB_TICKS=12,FALL_TICKS=6;
export const playerCell=(s:Pick<GameState,'player'>):Vec2=>({x:Math.floor(s.player.position.x/32),y:Math.round(s.player.position.y/32)-1});
export const feetAt=(c:Vec2):Vec2=>({x:c.x*32+16,y:(c.y+1)*32});
export const traversing=(s:GameState):boolean=>!!s.traversal&&s.tick<s.traversal.startedTick+s.traversal.ticks;
/** Shared deterministic temporal envelope, independent of frame rate and rendering. */
export function playerPositionAt(s:GameState,tick:number):Vec2 {
 const move=s.traversal;if(!move)return s.player.position;
 const t=Math.max(0,Math.min(1,(tick-move.startedTick)/move.ticks)),ease=t*t*(3-2*t);
 return {x:move.from.x+(s.player.position.x-move.from.x)*ease,y:move.from.y+(s.player.position.y-move.from.y)*ease};
}
