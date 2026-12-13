import type {GameState,Vec2} from '../core/model';
import {playerPositionAt} from '../core/traversal';
/** Visual-only interpolation of one committed cell; never feeds back into Core. */
export function playerPose(s:GameState,alpha:number):Vec2 {
 return playerPositionAt(s,s.tick-1+alpha);
}
