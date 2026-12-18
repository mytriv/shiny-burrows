import { neighbors, passage, tile, type Mine, type Run, type Journal } from './expedition';

export type ReturnRoute = { cells: number[]; cost: number; steps: number };

// Use walking steps as the unit. Gas costs a whole stamina point and
// short-circuits the regular step counter, just as in resolve().
export function returnRoute(m: Mine, s: Run, j: Journal): ReturnRoute | undefined {
    if (s.at < 4*m.w || s.fog[s.at] !== 2) return;
    const stride = 5 + (j.upgrades[1] ?? 0);
    const avoid = new Set([...s.actors, ...s.warnings].map(v=>v.at));
    for (const fuse of s.fuses) for (const p of fuse.area) avoid.add(p);
    const dist = new Int32Array(s.base.length).fill(0x7fffffff);
    const prev = new Int32Array(s.base.length).fill(-1);
    const open = new Set([s.at]);
    dist[s.at] = 0;
    while (open.size) {
        let p = -1, best = Infinity;
        for (const n of open) {
            const d = Number(dist[n]);
            if (d < best) { best = d; p = n; }
        }
        open.delete(p);
        if (p < 4*m.w) {
            const cells = [];
            for (let at=p; at>=0; at=Number(prev[at])) cells.push(at);
            return {cells:cells.reverse(), steps:cells.length-1, cost:Math.floor((best+s.steps)/stride)};
        }
        for (const n of neighbors(m,p)) {
            if (s.fog[n] !== 2 || avoid.has(n) || !passage(tile(s,n))) continue;
            // Do not suggest a forced slide. Never inspect a hidden floor.
            if (Math.abs(n-p)===1 && s.fog[n+m.w]===2 && tile(s,n+m.w)===54) continue;
            const d = best + (s.gas[n] ? stride : 1);
            if (d >= Number(dist[n])) continue;
            dist[n] = d;
            prev[n] = p;
            open.add(n);
        }
    }
}

export function staminaWarning(m: Mine, s: Run, route?: ReturnRoute) {
    if (s.at < 4*m.w || s.ended) return '';
    if (!route) return s.energy <= Math.ceil(m.energy*.15) ? 'Low stamina · No known way up' : '';
    // A last step at exactly zero ends the run before the player can trade.
    if (s.energy <= route.cost) return 'May run out · Way up ~' + route.cost + ' energy';
    if (s.energy <= route.cost + Math.max(3, Math.ceil(route.cost*.25))) return 'Head up soon · ~' + route.cost + ' energy';
    return '';
}
