import { challenge, mines, mineByIndex, capacity, type Journal, type Run } from '../core/expedition';
import { validGuide, type Guide } from '../core/expeditionGuide';
export type Book = {
    guide?: Guide;
    version: 1;
    j: Journal;
    s: Run | null;
};

export function encode(book: Book) {
    const text = JSON.stringify(book);
    if (new TextEncoder().encode(text).length > 500 * 1024)
        throw Error('Expedition save too large');
    return text;
}

export function decode(text: string): Book | null {
    try {
        const b = JSON.parse(text) as Book;
        const { j, s } = b;
        if (b.guide !== undefined && !validGuide(b.guide)) delete b.guide;
        const ints = (a: number[], max: number, min = 0) => Array.isArray(a) && a.every(n => Number.isSafeInteger(n) && n >= min && n <= max);
        const ids = (a: number[]) => ints(a, 39) && new Set(a).size === a.length && a.every(i => mineByIndex(i)?.menu);
        if (b.version !== 1 || !ids(j.open) || !ids(j.totems) || !ids(j.upgraded) || !j.totems.every(i => mineByIndex(i)?.goals.totem) || j.open.includes(39) !== (j.totems.length === 6) || !ints(j.upgrades, 3) || j.upgrades.length !== 3 || !ints(j.best, 1e9) || j.best.length !== 40 || !ints(j.stars, 3) || j.stars.length !== 40)
            return null;
        if (![0, 1, 2].every(i => j.open.includes(i)) || j.open.some(challenge))
            return null;
        if (s === null)
            return b;
        if (!['idle', 'dig', 'climb', 'walk', 'strike'].includes(s.action) || typeof s.message !== 'string' || ![s.supply, s.ended, s.surface, s.totem].every(v => typeof v === 'boolean'))
            return null;
        if (!ints([s.duration, s.steps, s.damage, s.depth, s.notice, s.price, s.priceUntil, s.quake], 4294967295) || s.left > s.duration || s.duration > 108 || ![-1, 1].includes(s.face))
            return null;
        const m = mines.find(m => m.id === s.id && m.menu && (j.open.includes(m.index ?? -1) || challenge(m.index ?? -1)));
        if (!m)
            return null;
        const n = m.w * m.h;
        if (![-1, 0, 1].includes(s.slide) || !Array.isArray(s.lost))
            return null;
        if (![s.base, s.front, s.ore, s.gas, s.glint, s.fog, s.rung, s.brace].every(a => a.length === n && ints(a, 10000, -1)))
            return null;
        if (!ints([s.at, s.from, s.target, ...s.lost], n - 1) || s.lost.length>m.goals.rescueCount || new Set(s.lost).size!==s.lost.length || (s.layout!==undefined && (s.layout!==2 || !s.lost.every(p=>m.rescue.includes(p)))) || !ints([s.bag], capacity(j)) || !ints([s.tick, s.turn, s.left, s.money, s.seed], 4294967295) || !Number.isInteger(s.energy))
            return null;
        if (![s.stock, s.free, s.kits].every(a => a.length === 8 && ints(a, 999, -1)) || !Array.isArray(s.actors) || !Array.isArray(s.warnings) || !Array.isArray(s.fuses) || !Array.isArray(s.flows))
            return null;
        if (![...s.actors, ...s.warnings, ...s.fuses].every(v => ints([v.at], n - 1)) || !s.flows.every(f => ints(f.cells, n - 1)) || !s.fuses.every(f => ints(f.area, n - 1)))
            return null;
        if (!s.fuses.every(v => ints([v.due], s.tick + 60, s.tick + 1)) || !s.warnings.every(v => v.due ? ints([v.due], s.tick + 60, s.tick + 1) : ints([v.trigger ?? 0], s.turn + 3, s.turn + 1)) || !s.flows.every(v => Number.isSafeInteger(v.limit) && typeof v.active === 'boolean'))
            return null;
        return b;
    }
    catch {
        return null;
    }
}
