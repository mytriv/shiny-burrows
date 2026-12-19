import records from '../content/expedition.json';
export const mines = records;
type CampaignMine = typeof records[number];
export type Mine = Omit<CampaignMine,'index'|'markers'> & {index:number|null; markers:unknown[]};
export const mineByIndex = (index:number) => mines.find(m=>m.index===index);
type Actor = {
    kind: number;
    at: number;
};
type Timer = {
    at: number;
    due: number;
};

export function journal() {
    return {
        open: [0, 1, 2],
        stars: Array<number>(40).fill(0),
        best: Array<number>(40).fill(0),
        totems: [] as number[],
        upgrades: [0, 0, 0],
        upgraded: [] as number[]
    };
}
export type Journal = ReturnType<typeof journal>;
// Slots 28 and 29 have menu bindings, but no verified transition from state 4.
export const challenge = (i: number) => i === 28 || i === 29;
export const capacity = (j: Journal) => 15 + 5 * (j.upgrades[0] ?? 0);
export const depot = (t: number) => t >= 11 && t <= 14 || t >= 26 && t <= 28;
export const vein = (t: number) => t >= 31 && t <= 38;
export const barrier = (t: number) => t === 56 || t >= 63;
export const reserve = (t: number) => [1, 2, 3, 5, 6, 8, 15, 6][t - 31] ?? 0;
export const passage = (t: number) => t >= 0 && t < 30 || t >= 59 && t <= 62;

export function enter(m: Mine, j: Journal) {
    const size = m.w * m.h, blank = () => Array<number>(size).fill(0);
    const s = {
        id: m.id,
        layout: 2,
        base: m.base.slice(),
        front: m.front.slice(),
        ore: blank(),
        fog: blank(),
        glint: blank(),
        gas: blank(),
        brace: blank(),
        rung: blank(),
        at: m.start,
        from: m.start,
        face: 1,
        energy: m.energy,
        money: m.money,
        bag: 0,
        depth: 0,
        steps: 0,
        seed: m.id,
        tick: 0,
        turn: 0,
        action: 'idle',
        duration: 0,
        left: 0,
        target: m.start,
        slide: 0,
        damage: 0,
        price: 100,
        priceUntil: 0,
        quake: 0,
        supply: false,
        kits: m.kits.slice(),
        stock: m.shop.map(v => v.shopValue),
        free: m.shop.map(v => v.supplyValue),
        lost: m.rescue.slice(),
        totem: false,
        surface: false,
        actors: [] as Actor[],
        warnings: [] as (Timer & {
            trigger?: number;
        })[],
        fuses: [] as (Timer & {
            area: number[];
        })[],
        flows: [] as {
            cells: number[];
            limit: number;
            active: boolean;
        }[],
        message: '',
        notice: 0,
        ended: false
    };
    for (let i = 0; i < size; i++) {
        const t = tile(s, i);
        s.ore[i] = reserve(t);
        if (t === 49 && j.totems.includes(m.index ?? -1))
            s.front[i] = -1;
        if (t === 24 || t === 7) {
            if (t === 7)
                s.brace[i] = 1;
            else
                s.gas[i] = 1;
            if (s.front[i] === t)
                s.front[i] = -1;
            else
                s.base[i] = 9;
        }
        if (t === 4 || t === 6)
            s.rung[i] = 1;
        if ((t === 61 || t === 62) && passage(tile(s, i + m.w))) {
            s.base[i] = 23;
            s.front[i] = -1;
        }
        if (i < 4 * m.w)
            s.fog[i] = 2;
        else if (i < 5 * m.w)
            s.fog[i] = 1;
    }
    for (const e of m.sight) {
        if (e.tag)
            s.glint[e.y * m.w + e.x] = e.tag;
        else
            for (let y = e.y - 1; y < e.y + e.height - 1; y++)
                for (let x = e.x; x < e.x + e.width; x++) {
                    if (x >= 0 && x < m.w && y >= 5 && y < m.h)
                        s.fog[y * m.w + x] = -1;
                }
    }
    const seen = new Set<number>();
    for (let i = 0; i < size; i++)
        if (tile(s, i) === 51 && !seen.has(i)) {
            const cells = [i];
            seen.add(i);
            for (const p of cells)
                for (const n of neighbors(m, p))
                    if (tile(s, n) === 51 && !seen.has(n)) {
                        seen.add(n);
                        cells.push(n);
                    }
            s.flows.push({ cells, limit: cells.length * 3, active: false });
        }
    reveal(m, s, s.at, 2);
    return s;
}
export type Run = ReturnType<typeof enter>;

export function tile(s: Run, i: number) {
    return (s.front[i] ?? -1) >= 0 ? Number(s.front[i]) : s.base[i] ?? -1;
}

export function neighbors(m: Mine, i: number) {
    return [i - 1, i + 1, i - m.w, i + m.w].filter(n => n >= 0 && n < m.w * m.h && Math.abs(i % m.w - n % m.w) <= 1);
}

function random(s: Run, n: number) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    return s.seed % n;
}

function distance(m: Mine, a: number, b: number) {
    return Math.abs(a % m.w - b % m.w) + Math.abs(Math.floor(a / m.w) - Math.floor(b / m.w));
}

function reveal(m: Mine, s: Run, p: number, r: number) {
    const x = p % m.w, y = Math.floor(p / m.w);
    for (let v = Math.max(0, y - r); v <= Math.min(m.h - 1, y + r); v++)
        for (let u = Math.max(0, x - r); u <= Math.min(m.w - 1, x + r); u++) {
            const i = v * m.w + u;
            if (s.fog[i] !== -1 || distance(m, i, s.at) <= 1 || r > 2)
                s.fog[i] = 2;
        }
}

export function sense(m: Mine, s: Run) {
    let weight = 0;
    for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) {
            const i = s.at + x + y * m.w;
            if (s.at % m.w + x >= 0 && s.at % m.w + x < m.w)
                weight += (s.ore[i] ?? 0) * (6 - Math.abs(x) - Math.abs(y));
        }
    return Math.min(8, Math.floor(weight / 5));
}

export function note(s: Run, text: string) {
    s.message = text;
    s.notice = s.tick + 135;
}

export function stars(m: Mine, s: Run) {
    return m.goals.milestones.filter(v => v > 0 && s.money >= v).length;
}

export function finish(m: Mine, s: Run, j: Journal) {
    const i = m.index;
    if (i === null || !m.menu || s.ended)
        return;
    s.ended = true;
    const rating = stars(m, s);
    if (s.totem && !j.totems.includes(i))
        j.totems.push(i);
    if (j.totems.length === 6 && !j.open.includes(39))
        j.open.push(39);
    j.best[i] = Math.max(j.best[i] ?? 0, s.money);
    if (rating <= (j.stars[i] ?? 0))
        return;
    j.stars[i] = rating;
    if (i < 2 || challenge(i) || i === 39)
        return;
    for (let k = 3; k < 28; k++) {
        if (j.stars[k])
            continue;
        if (j.open.includes(k))
            return;
        for (let n = k; n < Math.min(k + 2, 28); n++)
            if (!j.open.includes(n))
                j.open.push(n);
        return;
    }
}
export const price = (m: Mine, s: Run, i: number) => Math.floor((m.shop[i]?.price ?? 0) * s.price / 100);

export function upgradePrice(j: Journal, k: number) {
    return [25000, 50000, 75000][j.upgrades[k] ?? 3];
}

export function purchasePreview(m: Mine, s: Run, j: Journal, i: number) {
    const cost = i >= 8 ? upgradePrice(j,i-8) : s.supply ? 0 : price(m,s,i);
    if (!cost || cost > s.money || s.supply || (i < 8 && !s.stock[i])) return;
    const balance = s.money - cost;
    const before = stars(m,s);
    const after = stars(m,{...s,money:balance});
    if (before > after) return {cost, balance, before, after};
}

export function buy(m: Mine, s: Run, j: Journal, i: number) {
    if (s.ended || s.left || (!s.supply && !depot(tile(s, s.at))))
        return false;
    if (i >= 8) {
        const k = i - 8, rank = j.upgrades[k] ?? 3, cost = upgradePrice(j,k), id = m.index ?? -1;
        if (s.supply || id < 28 || j.upgraded.includes(id) || !cost || cost > s.money)
            return false;
        s.money -= cost;
        j.upgraded.push(id);
        j.upgrades[k] = rank + 1;
        return true;
    }
    const list = s.supply ? s.free : s.stock, cost = s.supply ? 0 : price(m, s, i);
    if (!list[i] || cost > s.money)
        return false;
    s.money -= cost;
    if (Number(list[i]) > 0)
        list[i] = Number(list[i]) - 1;
    if (i === 7) {
        s.energy = Math.min(m.energy, s.energy + 40);
        note(s, 'Rested · stamina restored');
    }
    else
        s.kits[i] = (s.kits[i] ?? 0) + 1;
    return true;
}

export function blast(m: Mine, s: Run, k: number, origin = s.at) {
    const n = k === 0 ? 3 : 5, dir = k === 2 ? m.w : k === 3 ? -m.w : 1, area: number[] = [];
    let lo = 1, hi = n;
    if (k < 2) {
        const wall = (p: number) => !passage(tile(s, p));
        const l = wall(origin - 1), r = wall(origin + 1);
        lo = l === r ? -Math.floor(n / 2) : l ? -n : 1;
        hi = l === r ? -lo : l ? -1 : n;
    }
    for (const sign of [-1, 1])
        for (let a = 1; a <= n; a++) {
            const d = a * sign;
            if (d < lo || d > hi)
                continue;
            const p = origin + dir * d, t = tile(s, p);
            if (distance(m, p, origin) !== a || p < m.w * 3 || p >= m.w * m.h || t === 44 || t === 29 || depot(t))
                break;
            area.push(p);
        }
    return area;
}

export function use(m: Mine, s: Run, j: Journal, k: number, target = s.at) {
    if (s.left || s.supply || s.ended || !s.kits[k] || target < 0 || target >= m.w * m.h)
        return false;
    if (k < 4) {
        const area = blast(m, s, k);
        if (!area.length)
            return false;
        s.fuses.push({ at: s.at, due: s.tick + 60, area });
        note(s, 'Fuse lit');
    }
    else if (k === 5) {
        if (s.at < m.w * 4 || s.brace[s.at])
            return false;
        s.brace[s.at] = 1;
        for (const sign of [-1, 1])
            for (let a = 1; a <= (j.upgrades[2] ?? 0); a++) {
                const p = s.at + sign * a;
                if (!passage(tile(s, p)) || distance(m, p, s.at) !== a)
                    break;
                s.brace[p] = 1;
            }
    }
    else if (k === 4) {
        for (let i = 0; i < 12; i++)
            reveal(m, s, random(s, s.fog.length), 1);
    }
    else if (k === 6)
        reveal(m, s, target, 4);
    else
        return false;
    s.kits[k] = Number(s.kits[k]) - 1;
    return true;
}

function expose(s: Run, p: number) {
    s.front[p] = -1;
    s.base[p] = 9;
    s.ore[p] = 0;
}

function detonate(m: Mine, s: Run, area: number[]) {
    spend(s, m.cost[18] ?? 1);
    const queue = new Set(area);
    for (const p of queue) {
        if (s.gas[p]) {
            s.gas[p] = 0;
            for (const n of neighbors(m, p))
                if (s.gas[n])
                    queue.add(n);
        }
        s.brace[p] = 0;
        s.actors = s.actors.filter(a => a.at !== p);
        const t = tile(s, p);
        if (vein(t)) {
            let left = Number(s.ore[p]);
            left -= Math.floor(left / 4);
            const next = neighbors(m, p).filter(n => !queue.has(n) && s.base[n] === 30 && (s.front[n] === -1 || vein(tile(s, n)))).slice(0, 2);
            for (const [i, n] of next.entries()) {
                const amount = Math.ceil(left / (next.length - i));
                left -= amount;
                s.ore[n] = Number(s.ore[n]) + amount;
                if (s.ore[n])
                    s.front[n] = 31 + [1, 2, 3, 5, 6, 8, Infinity].findIndex(x => x >= Number(s.ore[n]));
            }
        }
        if (t === 44 || t === 51 || t >= 48 && t <= 50 || depot(t))
            continue;
        if (p < 4 * m.w) {
            if (t >= 19 && t <= 22)
                s.base[p] = 23;
            continue;
        }
        expose(s, p);
        s.fog[p] = 2;
        if (passage(tile(s, p - m.w)) || passage(tile(s, p + m.w)))
            s.rung[p] = 1;
    }
    note(s, 'Blast!');
}

function pandora(m: Mine, s: Run) {
    // k.i samples at most ten times, keeping the final draw even if disabled.
    let k = 0;
    for (let tries = 0; tries < 10; tries++) {
        k = random(s, 8);
        if (m.effects[k])
            break;
    }
    note(s, ['Earthquake!', 'Lost your bearings', 'Gold trail', 'Jewel +5,000', 'Half-price shop', 'Stamina +40', 'Shop prices +25%', 'Unstable tunnels'][k] ?? '');
    if (k === 0 || k === 7)
        s.quake = k === 0 ? -1 : 40;
    if (k === 1)
        s.fog.fill(0, 5 * m.w);
    if (k === 2) {
        const p = s.ore.findIndex((v, i) => v > 0 && s.fog[i] !== 2);
        if (p >= 0)
            reveal(m, s, p, 3);
    }
    if (k === 3)
        s.money += 5000;
    if (k === 4 || k === 6) {
        s.price = k === 4 ? 50 : 125;
        s.priceUntil = 40;
    }
    if (k === 5)
        s.energy += 40;
}

function settle(m: Mine, s: Run, j: Journal) {
    const t = tile(s, s.at), d = Math.floor(s.at / m.w) - 3;
    if (depot(t) && s.bag) {
        note(s, 'Banked ' + s.bag * 1000);
        s.money += s.bag * 1000;
        s.bag = 0;
    }
    if (s.lost.includes(s.at)) {
        s.lost = s.lost.filter(p => p !== s.at);
        s.money += 20000 + (s.lost.length ? 0 : 2000);
        note(s, 'Miner rescued · +20,000');
        reveal(m, s, s.at, 3);
    }
    if (m.goals.depth && d >= m.goals.depth && s.depth < m.goals.depth) {
        s.money += 2000;
        note(s, 'Depth goal +2,000');
    }
    s.depth = Math.max(d, s.depth);
    if (m.goals.reachSurface && d <= 0 && !s.surface) {
        s.surface = true;
        s.money += 2000;
        note(s, 'Surface reached +2,000');
    }
    if (s.bag === capacity(j) && s.tick >= s.notice)
        note(s, 'Pack full · return to bank');
    reveal(m, s, s.at, 2);
}
// k.h counts price and instability effects in stamina spent.

function spend(s: Run, amount: number) {
    s.energy -= amount;
    if (s.quake > 0)
        s.quake = Math.max(0, s.quake - amount);
    s.priceUntil = Math.max(0, s.priceUntil - amount);
    if (!s.priceUntil)
        s.price = 100;
}

function loseChunk(s: Run, reason: string) {
    note(s, reason + (s.bag ? '! Dropped one chunk' : '!'));
    s.bag = Math.max(0, s.bag - 1);
}

function environment(m: Mine, s: Run) {
    s.turn++;
    for (const f of s.flows) {
        if (!f.cells.length)
            continue;
        if (!f.active)
            f.active = f.cells.some(p => neighbors(m, p).includes(s.at));
        if (!f.active)
            continue;
        const edge = [...new Set(f.cells.flatMap(p => neighbors(m, p)))];
        if (edge.some(i => tile(s, i) === 54) || f.cells.length >= f.limit) {
            for (const p of f.cells) {
                s.front[p] = -1;
                s.base[p] = p === s.at ? 9 : 53;
            }
            f.cells = [];
            continue;
        }
        const tunnels = edge.filter(i => i >= 4 * m.w && passage(tile(s, i)) && !s.brace[i]);
        const candidates = tunnels.length ? tunnels : edge.filter(i => tile(s, i) === 30);
        const p = candidates[random(s, candidates.length)];
        if (p === undefined) {
            f.limit = f.cells.length;
            continue;
        }
        if (p === s.at) {
            loseChunk(s, 'Scorched');
        }
        s.front[p] = 51;
        f.cells.push(p);
    }
    if (s.turn % 3 === 0)
        for (let p = s.gas.length - 1; p >= 0; p--)
            if (s.gas[p]) {
                const below = p + m.w;
                if (passage(tile(s, below)))
                    s.gas[below] = 1;
                else
                    for (const n of neighbors(m, p))
                        if (Math.abs(n - p) === 1 && passage(tile(s, n)) && random(s, 3) === 0)
                            s.gas[n] = 1;
            }
    // ac and k.i advance 8 -> 9 -> 10 -> 19 -> 20 with actions.
    // Once triggered the falling debris animation runs in real time.
    s.warnings = s.warnings.filter(({ at }) => !s.brace[at] && passage(tile(s, at)) && !passage(tile(s, at - m.w)) && !passage(tile(s, at + m.w)));
    for (const w of s.warnings)
        if (!w.due && w.trigger === s.turn)
            w.due = s.tick + 60;
    for (const z of m.zones) {
        for (let y = z.y; y < Math.min(z.y + z.height, m.h - 1); y++)
            for (let x = z.x; x < Math.min(z.x + z.width, m.w); x++) {
                const p = y * m.w + x;
                if (s.fog[p] !== 2 || y < 4 || s.brace[p] || !passage(tile(s, p)) || passage(tile(s, p + m.w)) || s.warnings.length >= 20)
                    continue;
                const roof = tile(s, p - m.w);
                if (roof < 30 || roof === 44 || roof === 51 || s.warnings.some(w => w.at === p))
                    continue;
                const chance = (m.risk[z.tag] ?? 0) + (roof >= 41 && roof <= 43 ? m.risk[roof - 38] ?? 0 : 0) + (s.quake === -1 ? 30 : s.quake > 0 && Math.abs(x - s.at % m.w) < 5 && Math.abs(y - Math.floor(s.at / m.w)) < 5 ? 25 : 0);
                if (chance > 0 && random(s, 1000) <= chance)
                    s.warnings.push({ at: p, due: 0, trigger: s.turn + 3 });
            }
    }
    if (s.quake === -1)
        s.quake = 0;
    for (const cfg of m.spawners) {
        if (!cfg.limit)
            continue;
        const group = s.actors.filter(a => a.kind === cfg.kind);
        if (s.turn >= cfg.first && (s.turn - cfg.first) % Math.max(1, cfg.repeat) === 0 && group.length < cfg.limit) {
            for (let tries = 0; tries < 3; tries++) {
                const p = random(s, m.w * (m.h - 4)) + 4 * m.w;
                if (distance(m, p, s.at) > 3 && (passage(tile(s, p)) || cfg.kind === 1 && tile(s, p) === 30 && p >= m.w * m.h / 2)) {
                    s.actors.push({ at: p, kind: cfg.kind });
                    break;
                }
            }
        }
        for (const a of group) {
            const moves = neighbors(m, a.at).filter(n => n >= 4 * m.w && !s.brace[n] && (passage(tile(s, n)) || a.kind === 1 && tile(s, n) === 30));
            moves.sort((p, q) => distance(m, p, s.at) - distance(m, q, s.at));
            if (distance(m, a.at, s.at) > 0)
                a.at = moves[distance(m, a.at, s.at) < 6 ? 0 : random(s, moves.length)] ?? a.at;
            if (a.at === s.at) {
                if (a.kind === 1) {
                    spend(s, 10);
                    note(s, 'Bitten! -10 stamina');
                }
                else
                    loseChunk(s, 'Raided');
                s.actors = s.actors.filter(v => v !== a);
            }
        }
    }
}

function resolve(m: Mine, s: Run, j: Journal) {
    const p = s.target, t = tile(s, p);
    if (s.action === 'walk' || s.action === 'climb') {
        if (!passage(t) && t !== 51)
            return;
        if (t === 51) {
            loseChunk(s, 'Scorched');
        }
        s.at = p;
        if (s.action === 'climb') {
            if (s.at >= m.w * 4)
                s.rung[p] = 1;
            if (s.from >= m.w * 4)
                s.rung[s.from] = 1;
        }
        if (s.gas[p] || ++s.steps >= 5 + (j.upgrades[1] ?? 0)) {
            s.steps = 0;
            spend(s, 1);
        }
        if (tile(s, p + m.w) === 54 && Math.abs(p - s.from) === 1)
            s.slide = p - s.from;
    }
    else if (s.action === 'strike') {
        s.actors = s.actors.filter(a => a.at !== p);
        spend(s, 1);
    }
    else if (s.action === 'dig') {
        const cost = t === 38 ? 8 : vein(t) ? t - 27 : t === 39 || t === 40 ? t - 28 : t >= 41 && t <= 43 ? t - 28 : t === 53 ? 14 : t === 58 ? 13 : 16;
        spend(s, m.cost[cost] ?? 1);
        if (vein(t)) {
            s.bag++;
            s.ore[p] = Number(s.ore[p]) - 1;
            s.front[p] = s.ore[p] ? 31 + [1, 2, 3, 5, 6, 8, Infinity].findIndex(x => x >= Number(s.ore[p])) : -1;
            note(s, 'Gold · ' + s.bag + '/' + capacity(j));
        }
        else if (t === 40 || t === 39) {
            const v = t === 40 ? 2000 : 1000;
            s.money += v;
            s.front[p] = t === 40 ? 39 : -1;
            note(s, 'Gem +' + v);
        }
        else if (t >= 48 && t <= 50) {
            s.front[p] = -1;
            if (t === 49) {
                s.totem = true;
                s.money += 52000;
                note(s, 'Totem recovered +52,000');
            }
            if (t === 48)
                pandora(m, s);
            if (t === 50) {
                s.free = m.shop.map(v => v.supplyValue);
                s.supply = true;
                note(s, 'Supply cache · take free kits');
            }
        }
        else if (t >= 41 && t <= 43)
            s.front[p] = t === 41 ? -1 : t - 1;
        else if (t === 53 || t === 58) {
            s.front[p] = -1;
            s.base[p] = t === 53 ? 58 : 30;
        }
        else if (t === 30 || t === 57 || t === 54) {
            expose(s, p);
            if (tile(s, p - m.w) === 21 || [19, 20, 61, 62].includes(tile(s, p - m.w)))
                s.base[p - m.w] = 23;
            if (p === s.at + m.w || passage(tile(s, p + m.w)) || tile(s, p - m.w) === 23)
                s.rung[p] = 1;
            if (p === s.at + m.w && s.at >= 4 * m.w)
                s.rung[s.at] = 1;
        }
        reveal(m, s, p, 1);
    }
    s.damage = 0;
    settle(m, s, j);
    environment(m, s);
}

// Callers check that the target is an adjacent in-bounds mine cell.
export function canExcavate(m: Mine, s: Run, j: Journal, at: number, p: number) {
    const t = tile(s,p);
    if (vein(t)) {
        const blocked = p === at + m.w && [10,11,12,13,14,15,16,19,20,21,22,59,60,61,62].includes(tile(s,at));
        return !blocked && s.bag < capacity(j);
    }
    return [39,40,48,49,50].includes(t) ||
        (p !== at - m.w && [30,41,42,43,53,54,57,58].includes(t));
}

// Digging commits terrain, drops, stamina and turn effects only in resolve().
export function cancelDig(s: Run) {
    if (s.ended || s.supply || s.action !== 'dig' || !s.left) return false;
    s.action = 'idle';
    s.from = s.target = s.at;
    s.left = s.duration = s.damage = 0;
    return true;
}

export function tick(m: Mine, s: Run, j: Journal, dir = 0) {
    if (s.ended || s.supply)
        return;
    s.tick++;
    for (const f of s.fuses)
        if (f.due === s.tick)
            detonate(m, s, f.area);
    if (s.fuses.length)
        s.fuses = s.fuses.filter(f => f.due > s.tick);
    for (const w of s.warnings)
        if (w.due === s.tick && !s.brace[w.at] && passage(tile(s, w.at)) && !passage(tile(s, w.at - m.w))) {
            const debris = [w.at];
            for (const sign of [-1, 1])
                for (let d = 1; d <= 2; d++) {
                    const p = w.at + sign * d;
                    if (random(s, 1000) > 500 / d || distance(m, p, w.at) !== d || !passage(tile(s, p)) || s.brace[p])
                        break;
                    debris.push(p);
                }
            for (const p of debris) {
                if (!passage(tile(s, p)) || s.brace[p] || p < 4 * m.w || passage(tile(s, p - m.w)) || passage(tile(s, p + m.w)))
                    continue;
                if (p === s.at) {
                    loseChunk(s, 'Cave-in');
                    continue;
                }
                s.base[p] = 57;
                const roof = tile(s, p - m.w);
                s.front[p] = roof >= 41 && roof <= 43 ? roof : -1;
                s.gas[p] = 0;
                s.rung[p] = 0;
            }
        }
    if (s.warnings.length)
        s.warnings = s.warnings.filter(w => !w.due || w.due > s.tick);
    if (s.left) {
        s.left--;
        s.damage = s.action === 'dig' ? Math.floor(4 * (1 - s.left / s.duration)) : 0;
        if (!s.left) {
            resolve(m, s, j);
            s.action = 'idle';
            s.from = s.at;
        }
    }
    if (s.energy <= 0) {
        finish(m, s, j);
        return;
    }
    if (s.left || s.supply)
        return;
    const sliding = s.slide !== 0;
    dir = s.slide || dir;
    s.slide = 0;
    if (!dir || ![1, -1, m.w, -m.w].includes(dir))
        return;
    const p = s.at + dir, t = tile(s, p), vertical = Math.abs(dir) > 1;
    if (!vertical)
        s.face = dir;
    if (p < 3 * m.w || p >= s.base.length || distance(m, s.at, p) !== 1)
        return;
    let duration = 30, action = 'walk';
    if (s.actors.some(a => a.at === p))
        action = 'strike';
    else if (passage(t) || t === 51) {
        if (vertical) {
            // Vertical open pairs acquire rungs as in ao.void_a.
            action = 'climb';
        }
        if (s.gas[p] || s.gas[s.at])
            duration = 60;
        else if (sliding)
            duration = 15;
    }
    else if (sliding)
        return;
    else if (canExcavate(m,s,j,s.at,p)) {
        action = 'dig';
        duration = t === 43 ? 108 : t === 42 ? 90 : [30, 38, 54, 57, 58, 53].includes(t) ? 48 : 60;
    }
    else {
        if (barrier(t))
            note(s, 'Use a blast');
        if (vein(t) && s.bag >= capacity(j))
            note(s, 'Pack full · bank at the surface');
        return;
    }
    s.action = action;
    s.target = p;
    s.from = s.at;
    s.duration = duration;
    s.left = duration;
}
