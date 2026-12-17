import type { GameState, Overlay } from '../../core/model';
import { isDiscovered } from '../../core/discovery';

export function visible(s: GameState, x: number, y: number) {
    return x >= 0 && x < s.level.width && isDiscovered(s, y * s.level.width + x);
}

export function visibleOverlay(s: GameState, o: Overlay) {
    const {x,y} = o.cell;
    return visible(s,x,y) && s.tiles[y*s.level.width+x]?.kind === 'empty' && !s.collectedLootIds.includes(o.id);
}
