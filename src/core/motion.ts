import { addLadders, ladderAt, ladderTops, sameCell } from './ladders';
import type { GameState, InputIntent, StepResult, GameEvent, Vec2 } from './model';
import { cellBox, overlaps, rockBox } from './world';
import { playerCell, feetAt, traversing, WALK_TICKS, CLIMB_TICKS } from './traversal';

/** One committed adjacent cell at a time. Fractional movement exists only in presentation. */
export function movePlayer(s: GameState, input: InputIntent): StepResult {
    const p = s.player, c = playerCell(s), events: GameEvent[] = [];
    const at = (cell: Vec2) => s.tiles[cell.y * s.level.width + cell.x];
    if (p.position.x !== c.x * 32 + 16 || p.position.y !== (c.y + 1) * 32)
        throw new Error('Player must occupy one grid cell');
    if (traversing(s))
        // Preserve one fresh Down press through the current committed step.
        return { state: input.downPressed && s.traversal ? { ...s, traversal: { ...s.traversal, dropRequested: true } } : s, events, motionPath: [p.position] };

    const ignored = s.ignoredPlatforms.filter(b => b.y > c.y), below = { x: c.x, y: c.y + 1 };
    const platform = s.platforms.some(b => sameCell(b, below) && !ignored.some(i => sameCell(i, b)));
    const top = ladderTops(s).some(b => sameCell(b, below));
    const solid = (cell: Vec2) => (!!at(cell) && at(cell)?.kind !== 'empty') || s.boulders.some(b =>
        overlaps(rockBox(b.position), cellBox(cell)) || (!!b.fallTo && overlaps(rockBox(b.fallTo), cellBox(cell))));
    const ground = solid(below) || platform || top;
    // A ladder top is a grip point. Only a fresh, intentional Down action on a
    // one-way platform performs a drop-through step.
    const downRequested = !!(input.downPressed || s.traversal?.dropRequested);
    const drop = downRequested && platform;
    const grip = !drop && (p.climbing || !!input.climbY) && !!ladderAt(s) && !ignored.length;

    let target: Vec2 | undefined, kind: 'walk' | 'climb' = 'walk';
    if (drop) {
        target = below;
        // A platform is crossed only on an explicit Down press. Treat that
        // one-cell transition as ladder movement so it never looks or behaves
        // like an uncontrolled fall.
        kind = 'climb';
    } else if (input.moveX) {
        target = { x: c.x + input.moveX, y: c.y };
    } else if (input.climbY > 0 && top && !platform) {
        // A held Down direction is explicit player intent. It can start a
        // controlled one-cell ladder traversal as soon as downward mining
        // opens the shaft; there is still no passive gravity or free fall.
        target = below;
        kind = 'climb';
    } else if (input.climbY && grip && !(input.climbY > 0 && platform)) {
        const next = { x: c.x, y: c.y + input.climbY };
        const highest = ladderTops(s).find(t => t.x === c.x)?.y ?? c.y;
        const rung = s.ladders.some(l => sameCell(l, next));
        const connector = s.platforms.some(b => sameCell(b, next)) && !!ladderAt({ ...s, player: { ...p, position: feetAt(next) } });
        // Descending from an existing rung may extend the ladder one cell at a time.
        if (input.climbY > 0 || rung || connector || next.y === highest - 1) {
            target = next;
            kind = 'climb';
        }
    }

    const dropping = drop ? [...ignored, ...s.platforms.filter(b => sameCell(b, below))] : ignored;
    const stationary: GameState = {
        ...s,
        traversal: null,
        ignoredPlatforms: dropping,
        player: { ...p, velocity: { x: 0, y: 0 }, grounded: ground && !drop, climbing: grip, facing: input.moveX || p.facing },
    };
    if (!target)
        return { state: stationary, events, motionPath: [p.position] };
    if (target.x < 0 || target.x >= s.level.width || target.y < 0 || target.y >= s.level.height)
        return { state: stationary, events, motionPath: [p.position] };
    if (solid(target))
        return { state: stationary, events, motionPath: [p.position] };

    if (kind === 'walk') {
        const supportCell = { x: target.x, y: target.y + 1 };
        const candidate = { ...stationary, player: { ...p, position: feetAt(target), climbing: true } };
        const supported = solid(supportCell) ||
            s.platforms.some(b => sameCell(b, supportCell) && !dropping.some(i => sameCell(i, b))) ||
            ladderTops(s).some(b => sameCell(b, supportCell)) || !!ladderAt(candidate);
        // Never step into unsupported air. A real hole must have a ladder so the
        // player can choose when to descend instead of being pulled by gravity.
        if (!supported)
            return { state: stationary, events, motionPath: [p.position] };
    }

    const position = feetAt(target), ticks = kind === 'climb' ? CLIMB_TICKS : WALK_TICKS;
    // Entering an existing ladder cell sideways must attach immediately. It is
    // still a deliberate horizontal step, and the next vertical move remains
    // player-controlled; without this grip the mole could be left suspended
    // off-ladder in an open shaft.
    const nextGrip = !!ladderAt({ ...stationary, player: { ...p, position, climbing: true } });
    const nextBelow = { x: target.x, y: target.y + 1 };
    const nextGround = solid(nextBelow) ||
        s.platforms.some(b => sameCell(b, nextBelow) && !dropping.some(i => sameCell(i, b))) ||
        (!drop && ladderTops(s).some(b => sameCell(b, nextBelow)));
    let next: GameState = {
        ...stationary,
        traversal: { from: p.position, startedTick: s.tick, ticks, kind },
        player: {
            ...stationary.player,
            position,
            climbing: nextGrip,
            grounded: nextGround,
            velocity: { x: (position.x - p.position.x) * 60 / ticks, y: (position.y - p.position.y) * 60 / ticks },
        },
    };
    if (drop) {
        // The platform cell itself cannot hold a rung. Connect the cell above
        // and below it so the deliberate one-cell descent is reversible.
        const r = addLadders(next, [{ x: c.x, y: c.y }, { x: c.x, y: c.y + 2 }]);
        next = { ...r.state, player: { ...r.state.player, climbing: true } };
        events.push(...r.events);
    }
    return { state: next, events, motionPath: [p.position, position] };
}
