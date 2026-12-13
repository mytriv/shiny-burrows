import { expect, it } from 'vitest';
import { createState } from '../../src/core/levels';
import { stepGame } from '../../src/core/simulation';
import { ladderTops } from '../../src/core/ladders';
import { IDLE, type GameState, type InputIntent } from '../../src/core/model';
import { firstBurrow, goldenDepths } from '../../src/content/levels/first-burrow';
import { sandbox } from '../fixtures/sandbox';

function run(state: GameState, count: number, input: Partial<InputIntent> = {}): GameState {
    for (let i = 0; i < count; i++) state = stepGame(state, { ...IDLE, ...input }).state;
    return state;
}

it('walks exactly one supported cell at a time and never walks into unsupported air', () => {
    const start = createState(sandbox), step = stepGame(start, { ...IDLE, moveX: 1 }).state;
    expect(step.player.position).toEqual({ x: 112, y: 160 });
    expect(run(step, 40).player.position).toEqual(step.player.position);

    const edge = run(createState(sandbox), 84, { moveX: 1 });
    expect(edge.player.position).toEqual({ x: 240, y: 160 });
    const blocked = stepGame(edge, { ...IDLE, moveX: 1 }).state;
    expect(blocked.player.position).toEqual(edge.player.position);
    expect(blocked.player.velocity).toEqual({ x: 0, y: 0 });
});

it('does not passively fall; held Down descends cell by cell once a mined shaft opens', () => {
    const tiles = sandbox.tiles.map((tile, i) => i === 5 * sandbox.width + 2 ? { kind: 'soil' as const } : tile);
    const start = createState({ ...sandbox, tiles });
    const opened = run(start, 25, { climbY: 1 });
    expect(opened.player.position).toEqual(start.player.position);
    expect(opened.tiles[5 * sandbox.width + 2]?.kind).toBe('empty');
    expect(opened.ladders).toContainEqual({ x: 2, y: 5 });

    // Releasing Down before the next cell boundary keeps the mole on the bank.
    const waiting = run(opened, 90);
    expect(waiting.player.position).toEqual(start.player.position);
    expect(waiting.player.velocity).toEqual({ x: 0, y: 0 });
    const pressed = stepGame(waiting, { ...IDLE, climbY: 1 }).state;
    expect(pressed.traversal?.kind).toBe('climb');
    expect(pressed.player.position.y).toBe(192);
    const oneCell = run(pressed, 11, { climbY: 1 });
    expect(oneCell.player.position).toEqual({ x: 80, y: 192 });
    const descended = stepGame(oneCell, { ...IDLE, climbY: 1 }).state;
    expect(descended.player.position).toEqual({ x: 80, y: 224 });
    expect(descended.player.climbing).toBe(true);
    expect(descended.traversal?.kind).toBe('climb');
    expect(run(descended, 90).player.position).toEqual(descended.player.position);
});

it('manual descent extends only the active ladder and never creates side rungs', () => {
    const tiles = sandbox.tiles.map((tile, i) => [5, 6, 7].includes(Math.floor(i / sandbox.width)) && i % sandbox.width === 2 ? { kind: 'empty' as const } : tile);
    const lip = createState({ ...sandbox, tiles, initialLadders: [{ x: 2, y: 5 }] });
    const entered = stepGame(lip, { ...IDLE, climbY: 1, downPressed: true }).state;
    const s = run(entered, 35, { climbY: 1 });
    expect(s.ladders).toContainEqual({ x: 2, y: 5 });
    expect(s.player.position).toEqual({ x: 80, y: 256 });
    expect(s.ladders).toContainEqual({ x: 2, y: 6 });
    expect(s.ladders).toContainEqual({ x: 2, y: 7 });
    expect(s.ladders.every(cell => cell.x === 2)).toBe(true);
    const held = run(s, 60);
    expect(held.player.position).toEqual(s.player.position);
});

it('authored open pockets begin laddered and ladder-top Down is a controlled descent', () => {
    const state = createState(firstBurrow);
    expect(state.ladders).toContainEqual({ x: 6, y: 5 });
    const shaft = { ...state, player: { ...state.player, position: { x: 208, y: 160 } } };
    const descended = stepGame(shaft, { ...IDLE, climbY: 1, downPressed: true }).state;
    expect(descended.traversal?.kind).toBe('climb');
    expect(descended.player.position.y).toBe(192);
    expect(descended.status).toBe('playing');
});

it('lets the player manually step onto the first rung from an open shaft lip', () => {
    const shaft = createState({
        ...sandbox,
        spawn: { x: 80, y: 128 },
        initialLadders: [{ x: 2, y: 4 }],
    });
    const atLip = stepGame(shaft, IDLE).state;
    expect(atLip.player.position).toEqual({ x: 80, y: 128 });

    const descent = stepGame(atLip, { ...IDLE, climbY: 1, downPressed: true });
    expect(descent.state.player.position).toEqual({ x: 80, y: 160 });
    expect(descent.state.traversal?.kind).toBe('climb');
    expect(descent.state.player.climbing).toBe(true);

    const settled = run(descent.state, 30);
    expect(settled.player.position).toEqual({ x: 80, y: 160 });
    expect(settled.player.velocity).toEqual({ x: 0, y: 0 });
    expect(settled.status).toBe('playing');
});

it('opens a ladder under the spawn and allows deliberate descent through it', () => {
    const tiles = firstBurrow.tiles.slice();
    tiles[4 * firstBurrow.width + 2] = { kind: 'soil' };
    const state = createState({ ...firstBurrow, tiles });
    const opened = run(state, 25, { climbY: 1 });

    expect(opened.tiles[4 * opened.level.width + 2]?.kind).toBe('empty');
    expect(opened.ladders).toContainEqual({ x: 2, y: 4 });
    expect(opened.player.position).toEqual(state.player.position);

    const released = run(opened, 60);
    expect(released.player.position).toEqual(state.player.position);

    const entered = stepGame(released, { ...IDLE, climbY: 1 }).state;
    expect(entered.player.position).toEqual({ x: 80, y: 160 });
    expect(entered.traversal?.kind).toBe('climb');
    const idle = run(entered, 30);
    expect(idle.player.position).toEqual({ x: 80, y: 160 });
    expect(idle.player.velocity).toEqual({ x: 0, y: 0 });
});

it('every cell in an authored active shaft starts with a connected ladder rung', () => {
    const tiles = sandbox.tiles.map((tile, i) => {
        const x = i % sandbox.width, y = Math.floor(i / sandbox.width);
        if (x === 2 && [2, 7].includes(y)) return { kind: 'soil' as const };
        return x === 2 && y >= 3 && y <= 6 ? { kind: 'empty' as const } : tile;
    });
    const state = createState({ ...sandbox, tiles, initialLadders: [{ x: 2, y: 4 }] });
    expect(state.ladders).toEqual([4, 5, 6].map(y => ({ x: 2, y })));
    expect(state.ladders.every(cell => cell.x === 2)).toBe(true);
});

it('keeps every disconnected active hole enterable in the same column', () => {
    const tiles = sandbox.tiles.map((tile, i) => {
        const x = i % sandbox.width, y = Math.floor(i / sandbox.width);
        if (x === 2 && [3, 4, 8, 9].includes(y)) return { kind: 'empty' as const };
        if (x === 2 && [6, 7].includes(y)) return { kind: 'bedrock' as const };
        return tile;
    });
    const state = createState({ ...sandbox, tiles, initialLadders: [{ x: 2, y: 3 }, { x: 2, y: 8 }] });
    expect(ladderTops(state)).toContainEqual({ x: 2, y: 3 });
    expect(ladderTops(state)).toContainEqual({ x: 2, y: 8 });

    const lowerLip = { ...state, player: { ...state.player, position: { x: 80, y: 256 } } };
    const entered = stepGame(lowerLip, { ...IDLE, climbY: 1, downPressed: true }).state;
    expect(entered.player.position).toEqual({ x: 80, y: 288 });
    expect(entered.player.climbing).toBe(true);
});

it('walking into an occupied ladder cell attaches the mole and never leaves it falling', () => {
    const tiles = sandbox.tiles.map((tile, i) => i === 7 * sandbox.width + 3 ? { kind: 'bedrock' as const } : tile);
    const level = { ...sandbox, tiles, spawn: { x: 112, y: 224 }, initialLadders: [{ x: 4, y: 6 }] };
    const start = createState(level);
    const stepped = run(stepGame(start, { ...IDLE, moveX: 1 }).state, 11, { moveX: 1 });
    expect(stepped.player.position).toEqual({ x: 144, y: 224 });
    expect(stepped.player.climbing).toBe(true);
    const waiting = run(stepped, 90);
    expect(waiting.player.position).toEqual(stepped.player.position);
    expect(waiting.player.velocity).toEqual({ x: 0, y: 0 });
    expect(waiting.player.climbing).toBe(true);
    expect(waiting.status).toBe('playing');
});

it('does not place ladder rungs in authored cells occupied by falling boulders', () => {
    const state = createState(goldenDepths);
    expect(state.ladders).not.toContainEqual({ x: 6, y: 9 });
    expect(state.ladders).not.toContainEqual({ x: 6, y: 10 });
    expect(state.ladders.some(cell => cell.x === 5 && cell.y === 11)).toBe(false);
    expect(state.ladders.some(cell => cell.x === 7 && cell.y === 11)).toBe(false);
});

it('digging into an already-open shaft fills its empty downward run immediately', () => {
    const tiles = sandbox.tiles.map((tile, i) => {
        const x = i % sandbox.width, y = Math.floor(i / sandbox.width);
        return x === 4 && [5, 6, 7].includes(y) ? { kind: 'empty' as const } : tile;
    });
    tiles[4 * sandbox.width + 4] = { kind: 'soil' };
    const start = createState({ ...sandbox, tiles, spawn: { x: 112, y: 160 } });
    const opened = run(start, 25, { moveX: 1 });
    expect(opened.tiles[4 * sandbox.width + 4]?.kind).toBe('empty');
    for (let y = 4; y <= 7; y++) expect(opened.ladders).toContainEqual({ x: 4, y });
});

it('one-way platform drops remain explicit, one-cell and ladder-recoverable', () => {
    const base = createState({ ...sandbox, spawn: { x: 272, y: 160 } });
    const state = { ...base, platforms: [{ x: 8, y: 5 }], player: { ...base.player, grounded: true } };
    const dropped = stepGame(state, { ...IDLE, climbY: 1, downPressed: true }).state;
    expect(dropped.player.position).toEqual({ x: 272, y: 192 });
    expect(dropped.traversal?.kind).toBe('climb');
    expect(dropped.player.climbing).toBe(true);
    expect(dropped.ladders).toContainEqual({ x: 8, y: 4 });
    expect(dropped.ladders).toContainEqual({ x: 8, y: 6 });
    const waiting = run(dropped, 60);
    expect(waiting.player.position).toEqual(dropped.player.position);
    expect(waiting.status).toBe('playing');
});
