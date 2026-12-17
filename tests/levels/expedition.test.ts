import { decode, encode } from '../../src/platform/expeditionSave';
import { expect, it } from 'vitest';
import { challenge, mines, enter, finish, journal, neighbors, tile, barrier, passage, vein, depot, capacity, stars, tick, buy, use, type Mine, type Run } from '../../src/core/expedition';
// The planner sees the full grid, but each move uses normal inputs and costs.
// Rescue and ice routes use different priorities to avoid wasteful return trips.

function route(m: Mine, s: Run, bank: boolean, relic: boolean) {
    const cost = Array<number>(s.base.length).fill(Infinity), first = cost.slice(), todo = [s.at];
    let best = Infinity, move = 0;
    cost[s.at] = 0;
    while (todo.length) {
        todo.sort((a, b) => Number(cost[b]) - Number(cost[a]));
        const p = Number(todo.pop()), d = Number(cost[p]);
        for (const n of neighbors(m, p)) {
            const t = tile(s, n), up = n === p - m.w, step = p === s.at ? n - s.at : Number(first[p]);
            const reward = m.index === 24 && tile(s, p + m.w) === 54 ? 0 : m.index === 21 && t === 50 ? 60 : s.lost.includes(n) ? ([12, 20, 25].includes(Number(m.index)) ? 2000 : 100) : t === 49 ? 52 : t === 40 ? 3 : t === 39 ? 1 : vein(t) ? Number(s.ore[n]) : 0;
            const goal = n !== s.at && (bank ? depot(t) : relic ? t === 49 : reward > 0);
            const score = (d + 1) / (bank || relic ? 1 : Math.pow(reward, m.index === 12 ? 0.85 : 0.5));
            if (goal && score < best) {
                best = score;
                move = step;
            }
            const bomb = barrier(t) || up && !passage(t) && t !== 44 && t !== 51;
            const canBlast = bomb && (up ? s.kits[3] : n - p === m.w ? s.kits[2] : s.kits[0] || s.kits[1]);
            if (n < 3 * m.w || n === s.at || !canBlast && (up && !passage(t) && t !== 51 || !passage(t) && ![30, 41, 42, 43, 51, 53, 54, 57, 58, 39, 40, 48, 49, 50].includes(t) && !(vein(t) && s.bag < 15)))
                continue;
            if (m.index === 24 && tile(s, p + m.w) === 54 && Math.abs(n - p) > 1)
                continue;
            const v = d + (m.index === 24 && s.gas[n] ? 100 : 0) + (t === 51 ? 16 : canBlast ? 9 : passage(t) ? 1 : t >= 41 && t <= 43 ? 5 : 3);
            if (v < Number(cost[n])) {
                cost[n] = v;
                first[n] = step;
                todo.push(n);
            }
        }
    }
    return move;
}
it('reads every layout without cropping', () => {
    expect(mines.length).toBe(42);
    expect(mines.filter(m => m.menu).length).toBe(31);
    for (const m of mines) {
        const s = enter(m, journal());
        expect(m.w * m.h).toBe(s.front.length);
        expect(m.w * m.h).toBe(s.base.length);
        expect(passage(tile(s, s.at))).toBe(true);
        expect(s.lost).toHaveLength(m.goals.rescueCount);
    }
});
it('plays the menu routes with normal inputs', () => {
    const j = journal(), failed: number[] = [];
    for (const m of mines.filter(m => m.menu)) {
        if (!challenge(Number(m.index)))
            expect(j.open).toContain(m.index);
        const s = enter(m, j);
        let returning = false;
        const trace: string[] = [];
        for (let a = 0; a < 800 && !s.ended; a++) {
            if (s.supply) {
                if (m.index !== 11)
                    for (let i = 0; i < 7; i++)
                        while (buy(m, s, j, i)) { /* take finite stock */ }
                s.supply = false;
            }
            if (!s.lost.length && (!m.goals.reachSurface || s.surface) && (!m.goals.depth || s.depth >= m.goals.depth) && stars(m, s) && (!m.goals.totem || s.totem))
                break;
            if (depot(tile(s, s.at))) {
                returning = false;
                if (m.index !== null && [12, 15, 21, 24, 25, 26, 27].includes(m.index)) {
                    if ((s.kits[3] ?? 0) < 3)
                        buy(m, s, j, 3);
                    if (!s.kits[2])
                        buy(m, s, j, 2);
                    if ((s.kits[0] ?? 0) < 2)
                        buy(m, s, j, 0);
                }
                if (m.index === 24) {
                    while (s.stock[7] && s.money >= 1000 && s.energy < m.energy - 39)
                        buy(m, s, j, 7);
                }
                else if (s.energy < m.energy - 45)
                    buy(m, s, j, 7);
            }
            if (!s.bag)
                returning = false;
            if (m.index === 24 && neighbors(m, s.at).some(p => s.gas[p] && Math.abs(p - s.at) === 1) && s.kits[0] && use(m, s, j, 0)) {
                for (let n = 0; n < 60; n++)
                    tick(m, s, j);
                continue;
            }
            if (s.bag >= (m.index === 11 ? 9 : capacity(j)) || m.index !== 16 && m.index !== 8 && m.index !== 25 && s.bag && s.money + s.bag * 1000 >= Number(m.goals.milestones[0]))
                returning = true;
            if (s.warnings.some(w => w.at === s.at))
                use(m, s, j, 5);
            const relic = m.goals.totem && !s.totem && !returning && (m.index === 15 ? s.money >= 32000 : m.index === 27 ? s.money >= 30000 : true);
            const dir = route(m, s, m.index === 21 && !s.lost.length && stars(m, s) > 0 || returning, relic) || route(m, s, false, false) || route(m, s, true, false);
            if (!dir) {
                console.log('no dir', m.index, s.kits.join(','));
                break;
            }
            const t = tile(s, s.at + dir);
            trace.push([s.at, dir, t, s.bag, s.energy, s.slide].join(':'));
            if (barrier(t) || dir === -m.w && !passage(t) && t !== 51 && !vein(t) && ![39, 40, 48, 49, 50].includes(t)) {
                const k = dir === -m.w ? 3 : dir === m.w ? 2 : s.kits[0] ? 0 : 1;
                if (!use(m, s, j, k)) {
                    console.log('no kit', m.index, k, s.kits.join(','));
                    break;
                }
                for (let f = 0; f < 60; f++)
                    tick(m, s, j);
                continue;
            }
            tick(m, s, j, dir);
            if (!s.left) {
                console.log('blocked', m.index, dir, t, s.at, s.kits.join(','));
                break;
            }
            while (s.left && !s.ended)
                tick(m, s, j);
        }
        expect(s.lost, m.title).toHaveLength(0);
        if (m.goals.reachSurface)
            expect(s.surface).toBe(true);
        if (m.goals.depth)
            expect(s.depth).toBeGreaterThanOrEqual(m.goals.depth);
        finish(m, s, j);
        expect(decode(encode({ version: 1, j, s }))?.s?.money, m.title).toBe(s.money);
        if (!stars(m, s) || m.goals.totem && !s.totem) {
            failed.push(Number(m.index));
            console.log(m.index, s.at % m.w, Math.floor(s.at / m.w), s.energy, s.money, s.bag, s.turn, s.totem, s.message, trace.slice(-6));
        }
    }
    expect(failed).toEqual([]);
    expect(j.totems).toEqual([5, 10, 15, 19, 23, 27]);
    expect(j.open.slice().sort((a, b) => a - b)).toEqual(mines.filter(m => m.menu && !challenge(Number(m.index))).map(m => m.index));
}, 60000);
it('places a charge with supplied inventory', () => {
    const m = mines[1] as Mine, j = journal(), s = enter(m, j);
    expect(use(m, s, j, 1)).toBe(true);
    expect(s.fuses.length).toBe(1);
});
