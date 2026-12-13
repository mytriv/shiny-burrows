import { BALANCE } from './config';
import { PLAYER_HEIGHT } from './constants';
import type { GameState, LevelDefinition, StepResult, Vec2, GameEvent } from './model';
import { cellBox, overlaps, rockBox } from './world';
import { playerCell } from './traversal';
export const sameCell = (a: Vec2, b: Vec2): boolean => a.x === b.x && a.y === b.y;
/** Fill a deliberately authored vertical shaft before play begins. A seed marks
 * an active shaft; contiguous empty cells in that column are all ladder cells. */
export function completeAuthoredShafts(level: LevelDefinition): Vec2[] {
    const rungs = new Map<string, Vec2>();
    for (const seed of level.initialLadders ?? []) {
        // A seed marks the top of an active descending shaft. Continue only
        // through its open column; adjacent rooms remain ordinary walk space.
        for (let y = seed.y; y < level.height; y++) {
            const cell = { x: seed.x, y }, key = cell.x + ',' + cell.y;
            const blocked = level.tiles[y * level.width + cell.x]?.kind !== 'empty' ||
                level.overlays.some(o => sameCell(o.cell, cell)) ||
                level.boulders.some(b => sameCell(b.cell, cell));
            if (blocked) break;
            rungs.set(key, cell);
        }
    }
    return [...rungs.values()].sort((a, b) => a.x - b.x || a.y - b.y);
}

/** Return the open vertical run starting at a newly excavated shaft cell. */
export function openShaftBelow(state: GameState, start: Vec2): Vec2[] {
    const cells: Vec2[] = [];
    for (let y = start.y; y < state.level.height; y++) {
        const cell = { x: start.x, y };
        if (state.tiles[y * state.level.width + start.x]?.kind !== 'empty' ||
            state.platforms.some(p => sameCell(p, cell)) ||
            state.level.overlays.some(o => sameCell(o.cell, cell) && !state.collectedLootIds.includes(o.id)) ||
            state.boulders.some(b => overlaps(rockBox(b.position), cellBox(cell)))) break;
        cells.push(cell);
    }
    return cells;
}

/** Ensure newly opened vertical gaps have usable rungs before the next input step. */
export function connectOpenShafts(state: GameState, candidates: readonly Vec2[]): StepResult {
    let next = state;
    const events: GameEvent[] = [];
    const player = playerCell(state);
    for (const cell of candidates) {
        const below = { x: cell.x, y: cell.y + 1 };
        const belowTile = next.tiles[below.y * next.level.width + below.x];
        const opensShaft = cell.x === player.x && cell.y === player.y + 1 ||
            below.y < next.level.height && belowTile?.kind === 'empty' && !next.platforms.some(p => sameCell(p, below));
        if (!opensShaft) continue;
        const added = addLadders(next, openShaftBelow(next, cell));
        next = added.state;
        events.push(...added.events);
    }
    return { state: next, events };
}
/** The top of an existing shaft is a one-way foothold for stepping onto its bank. */
export function ladderTops(state: GameState): readonly Vec2[] {
    const rungs=new Set(state.ladders.map(c=>c.x+','+c.y)),platforms=new Set(state.platforms.map(c=>c.x+','+c.y));
    // A column may contain several separate active shafts. Each contiguous
    // rung run has its own manually-entered top; choosing only the uppermost
    // rung left lower open holes unreachable and stranded the mole beside
    // them without support.
    return state.ladders
        .filter(cell=>!rungs.has(cell.x+','+(cell.y-1)))
        .map(cell=>{let y=cell.y;while(platforms.has(cell.x+','+(y-1)))y--;return {x:cell.x,y};})
        .sort((a,b)=>a.x-b.x||a.y-b.y);
}
export function ladderAt(state: GameState): Vec2 | undefined {
    const p = state.player.position;
    // Merely standing on the top edge of the first rung is not ladder grip.
    // Treating that shared boundary as overlap made a held Down used to mine
    // the floor also count as an attached climb, causing an unrequested entry.
    const near = (c: Vec2) => Math.abs(p.x - (c.x * 32 + 16)) <= BALANCE.ladderTolerance && p.y > c.y * 32 + 1e-7 && p.y - PLAYER_HEIGHT < (c.y + 1) * 32 - 1e-7;
    const actual = state.ladders.find(near);
    if (actual) return actual;
    // A one-way platform is a traversable connector, never overwritten by a rung.
    const tops=ladderTops(state);
    return state.platforms.find(c => near(c) && (
        state.ladders.some(l => l.x === c.x && l.y === c.y - 1) && state.ladders.some(l => l.x === c.x && l.y === c.y + 1) ||
        tops.some(t=>t.x===c.x && t.y<=c.y) && state.ladders.some(l=>l.x===c.x && l.y>c.y) && !state.ladders.some(l=>l.x===c.x && l.y<c.y)
    ));
}
export function addLadders(state: GameState, cells: readonly Vec2[]): StepResult {
    const ladders = [...state.ladders], events: GameEvent[] = [];
    for (const cell of cells) {
        if (cell.x < 0 || cell.y < 0 || cell.x >= state.level.width || cell.y >= state.level.height || state.tiles[cell.y * state.level.width + cell.x]?.kind !== 'empty' || state.platforms.some(p => sameCell(p, cell)) || state.level.overlays.some(o => sameCell(o.cell,cell) && !state.collectedLootIds.includes(o.id)) || state.boulders.some(b => overlaps(rockBox(b.position), cellBox(cell))) || ladders.some(l => sameCell(l, cell))) continue;
        ladders.push(cell); events.push({ type: 'LadderAdded', cell });
    }
    return { state: events.length ? { ...state, ladders } : state, events };
}
/** Only actual downward row crossings authorize newly entered cells; no body backfill. */
export function traceLadders(state: GameState, path: readonly Vec2[]): StepResult {
    let next = state; const events: GameEvent[] = [], processed = [...state.ladderProcessedCells];
    for(let i=1;i<path.length;i++) {
        const from=path[i-1], to=path[i]; if(!from || !to) continue;
        if(to.y <= from.y + 1e-7) continue;
        const first=Math.floor((from.y-1e-7)/32)+1,last=Math.floor((to.y-1e-7)/32);
        for(let y=first;y<=last;y++) {
            const t=Math.max(0,Math.min(1,(y*32-from.y)/(to.y-from.y)));
            const cell={x:Math.floor((from.x+(to.x-from.x)*t)/32),y};
            if(cell.x<0 || cell.x>=state.level.width || y<0 || y>=state.level.height || processed.some(c=>sameCell(c,cell)))continue;
            processed.push(cell);
            const r=addLadders(next,[cell]);next=r.state;events.push(...r.events);
        }
    }
    if(processed.length!==state.ladderProcessedCells.length) next={...next,ladderProcessedCells:processed};
    return {state:next,events};
}
