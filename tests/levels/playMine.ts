import { decode, encode } from '../../src/platform/expeditionSave';
import { onSurface, trapReason } from '../../src/core/expeditionGuide';
import { enter, neighbors, tile, barrier, passage, vein, depot, capacity, stars, tick, buy, use, type Mine, type Run, type Journal } from '../../src/core/expedition';
// The planner sees the full grid, but each move uses normal inputs and costs.
// Rescue and ice routes use different priorities to avoid wasteful return trips.

function route(m: Mine, s: Run, bank: boolean, relic: boolean, weight: number) {
    const cost = Array<number>(s.base.length).fill(Infinity), first = cost.slice(), todo = [s.at];
    let best = Infinity, move = 0;
    cost[s.at] = 0;
    while (todo.length) {
        todo.sort((a, b) => Number(cost[b]) - Number(cost[a]));
        const p = Number(todo.pop()), d = Number(cost[p]);
        for (const n of neighbors(m, p)) {
            const t = tile(s, n), up = n === p - m.w, step = p === s.at ? n - s.at : Number(first[p]);
            const reward = m.index === 39 && (t===39 || t===40) ? (t===39 ? 6 : 20) : m.index === 24 && tile(s, p + m.w) === 54 ? 0 : m.index === 21 && t === 50 ? 60 : s.lost.includes(n) ? ([12, 20, 25].includes(Number(m.index)) ? 2000 : 100) : t === 49 ? 52 : t === 40 ? 3 : t === 39 ? 1 : vein(t) ? Number(s.ore[n]) : 0;
            // A full pack cannot excavate a vein. Check access before
            // ranking rewards, including the cell beyond an ice slide.
            if (vein(t) && s.bag >= 15) continue;
            const goal = n !== s.at && (bank ? depot(t) : relic ? t === 49 : reward > 0);
            const score = (d + 1) / (bank || relic ? 1 : Math.pow(reward, weight));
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
            // The unlisted lava layout has a safer approach from the west.
            const v = d + (m.index === 35 && n % m.w > 8 ? 50 : 0) + (m.index === 24 && s.gas[n] ? 100 : 0) + (t === 51 ? 16 : canBlast ? 9 : passage(t) ? 1 : t >= 41 && t <= 43 ? 5 : 3);
            if (v < Number(cost[n])) {
                cost[n] = v;
                first[n] = step;
                todo.push(n);
            }
        }
    }
    return move;
}
export function playMine(m: Mine, j: Journal, tier = 1, weight = m.index === 12 ? .85 : m.index === 9 ? .95 : m.index === 27 ? .35 : .5) {
    let s = enter(m, j);
    let returning = false;

    for (let a = 0; a < (tier === 1 ? 800 : 1400) && !s.ended; a++) {
        if (s.supply) {
            if (m.index !== 11)
                for (let i = 0; i < 7; i++)
                    while (buy(m, s, j, i)) { /* take finite stock */ }
            s.supply = false;
        }
        const reason = trapReason(m,s,j);
        if (reason) throw Error(m.title + ' unexpected ' + reason + ' on turn ' + s.turn);
        if (a === 12 && m.menu) {
            const restored = decode(encode({version:1,j,s}));
            if (!restored?.s) throw Error('Cannot restore ' + m.title);
            s = restored.s;
        }
        const cleared = !s.lost.length && (!m.goals.reachSurface || s.surface) && (!m.goals.depth || s.depth >= m.goals.depth) && stars(m, s) >= tier && (!m.goals.totem || s.totem);
        if (cleared && onSurface(m,s))
            break;
        if (depot(tile(s, s.at))) {
            returning = false;
            if (m.index !== null && [12, 15, 21, 24, 25, 26, 27, 32].includes(m.index)) {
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
        if (s.bag >= (m.index === 11 ? 9 : capacity(j)) || m.index !== 16 && m.index !== 8 && m.index !== 25 && s.bag && s.money + s.bag * 1000 >= Number(m.goals.milestones[tier-1]))
            returning = true;
        if (s.warnings.some(w => w.at === s.at))
            use(m, s, j, 5);
        const relic = m.goals.totem && !s.totem && !returning && (m.index === 15 ? s.money >= 32000 : m.index === 27 ? s.money >= 30000 : true);
        const dir = route(m, s, cleared || m.index === 21 && !s.lost.length && stars(m, s) >= tier || returning, relic, weight) || route(m, s, false, false, weight) || route(m, s, true, false, weight);
        if (!dir) {
            throw Error(m.title + ' no dir at ' + s.at+' '+s.money+' '+s.bag+' '+s.turn);
        }
        const t = tile(s, s.at + dir);
        if (barrier(t) || dir === -m.w && !passage(t) && t !== 51 && !vein(t) && ![39, 40, 48, 49, 50].includes(t)) {
            const k = dir === -m.w ? 3 : dir === m.w ? 2 : s.kits[0] ? 0 : 1;
            if (!use(m, s, j, k)) {
                throw Error(m.title + ' no kit at ' + s.at);
            }
            for (let f = 0; f < 60; f++)
                tick(m, s, j);
            continue;
        }
        tick(m, s, j, dir);
        if (!s.left) {
            throw Error(m.title + ' blocked at ' + s.at+' '+dir+' t='+t+' bag='+s.bag);
        }
        while (s.left && !s.ended)
            tick(m, s, j);
    }
    return s;
}
