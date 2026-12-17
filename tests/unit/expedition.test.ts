import { describe, expect, it } from 'vitest';
import { buy, capacity, enter, finish, journal, mines, reserve, sense, stars, tick, tile, use, type Mine } from '../../src/core/expedition';
import { decode, encode } from '../../src/platform/expeditionSave';
// Isolate the material under test from random spawners and collapse zones.

function fixture(index = 0) {
    const m: Mine = { ...mines[index] as Mine, spawners: [], zones: [] };
    const j = journal(), s = enter(m, j), at = m.w * 6 + 5;
    s.at = s.from = at;
    s.flows = [];
    function set(p: number, t: number, base = 30) {
        s.front[p] = t;
        s.base[p] = base;
        s.ore[p] = reserve(t);
    }
    set(at, -1, 9);
    function wait(n: number) {
        for (let i = 0; i < n; i++)
            tick(m, s, j);
    }
    function step(dir = 1) {
        tick(m, s, j, dir);
        wait(s.left);
    }
    return { m, s, j, at, p: at + 1, set, step, wait };
}
describe('excavation and banking', () => {
    it('exposes the substrate only after removing every stage', () => {
        const { s, p, set, step } = fixture();
        set(p, 43);
        for (const t of [42, 41, 30, 9]) {
            step();
            expect(tile(s, p)).toBe(t);
        }
        step();
        expect(s.at).toBe(p);
    });
    it('separates direct gem credit from pack and surface banking', () => {
        const { m, j, s, p, set, step } = fixture();
        set(p, 40);
        step();
        expect(tile(s, p)).toBe(39);
        step();
        expect(s.money).toBe(3000);
        set(p, 37);
        expect(sense(m, s)).toBeGreaterThan(0);
        for (let n = 0; n < 15; n++)
            step();
        expect(s.bag).toBe(capacity(j));
        expect(s.money).toBe(3000);
        set(p, 31);
        step();
        expect(s.ore[p]).toBe(1);
        set(p, -1, 12);
        step();
        expect(s.money).toBe(18000);
        expect(s.bag).toBe(0);
        expect(stars(m, s)).toBe(3);
        finish(m, s, j);
        expect(j.best[0]).toBe(18000);
    });
    it('rest is paid, finite and does not invent bonus unlocks', () => {
        const { m, s, j, set, at } = fixture();
        expect(buy(m, s, j, 7)).toBe(false);
        set(at, -1, 13);
        s.energy -= 80;
        s.money = 1000;
        expect(buy(m, s, j, 7)).toBe(true);
        expect(buy(m, s, j, 7)).toBe(true);
        expect(buy(m, s, j, 7)).toBe(false);
        expect(s.energy).toBe(m.energy);
        expect(s.money).toBe(600);
        expect(j.open).toEqual([0, 1, 2]);
    });
    it('limits permanent upgrades to one per eligible mine', () => {
        const { m, s, j, set, at } = fixture(28);
        set(at, -1, 13);
        s.money = 100000;
        expect(buy(m, s, j, 8)).toBe(true);
        expect(buy(m, s, j, 9)).toBe(false);
        expect(s.money).toBe(75000);
        expect(capacity(j)).toBe(20);
    });
    it('supply caches pause time and have separate stock', () => {
        const { m, j, s, p, set, step, wait } = fixture(24);
        set(p, 50);
        step();
        const time = s.tick;
        wait(90);
        expect(s.tick).toBe(time);
        expect(buy(m, s, j, 0)).toBe(true);
        expect(buy(m, s, j, 0)).toBe(false);
        expect(s.money).toBe(m.money);
        expect(s.stock[0]).toBe(5);
    });
});
describe('environment', () => {
    it('a delayed charge cuts red stone, stops at bedrock and ignites linked gas', () => {
        const { m, s, j, p, set, step, wait } = fixture();
        set(p, 56);
        set(p + 1, 44);
        s.gas[p] = s.gas[p + m.w] = 1;
        step();
        expect(tile(s, p)).toBe(56);
        s.kits[0] = 1;
        expect(use(m, s, j, 0)).toBe(true);
        wait(59);
        expect(tile(s, p)).toBe(56);
        wait(1);
        expect(tile(s, p)).toBe(9);
        expect(tile(s, p + 1)).toBe(44);
        expect(s.gas[p + m.w]).toBe(0);
    });
    it.each([true, false])('collapse respects braces (%s)', braced => {
        const { m, j, s, at, set, wait } = fixture();
        set(at - m.w, 30);
        set(at + m.w, 30);
        s.bag = 4;
        s.warnings.push({ at, due: 2 });
        s.kits[5] = 1;
        if (braced)
            expect(use(m, s, j, 5)).toBe(true);
        wait(2);
        expect(s.bag).toBe(braced ? 4 : 3);
    });
    it('ice cools adjacent active lava into staged material', () => {
        const { s, p, set, step } = fixture();
        set(p, 51);
        set(p + 1, 54);
        set(p - 2, 30);
        s.flows.push({ active: true, cells: [p], limit: 3 });
        step(-1);
        expect(tile(s, p)).toBe(53);
        step();
        expect(tile(s, p)).toBe(58);
        step();
        expect(tile(s, p)).toBe(30);
    });
    it('gas slows travel and charges one stamina on entry', () => {
        const { m, s, j, p, set, wait } = fixture();
        set(p, -1, 9);
        s.gas[p] = 1;
        tick(m, s, j, 1);
        wait(30);
        expect(s.at).toBe(p - 1);
        wait(30);
        expect(s.at).toBe(p);
        expect(s.energy).toBe(m.energy - 1);
    });
    it('cave-in warning waits for actions and deposits the roof material', () => {
        const { m, s, p, set, step, wait } = fixture();
        set(p, -1, 9);
        set(p - m.w, 43);
        set(p + m.w, 30);
        set(p - 2, 43);
        s.warnings.push({ at: p, due: 0, trigger: 3 });
        wait(180);
        expect(tile(s, p)).toBe(9);
        step(-1);
        step(-1);
        step(-1);
        wait(59);
        expect(tile(s, p)).toBe(9);
        wait(1);
        expect(s.base[p]).toBe(57);
        expect(tile(s, p)).toBe(43);
    });
    it('slides until the floor changes and reveals the destination', () => {
        const { m, s, p, set, step, wait } = fixture();
        set(p, -1, 9);
        set(p + 1, -1, 9);
        set(p + m.w, 54);
        set(p + 1 + m.w, 30);
        s.fog[p + 1] = 0;
        step();
        wait(30);
        expect(s.at).toBe(p + 1);
        expect(s.fog[p + 1]).toBe(2);
    });
    it('strikes an underground actor before entering its cell', () => {
        const { s, p, set, step } = fixture();
        set(p, -1, 9);
        s.actors.push({ at: p, kind: 1 });
        step();
        expect(s.actors).toHaveLength(0);
        expect(s.at).toBe(p - 1);
    });
    it('pays rescue and depth awards once', () => {
        const { m, s, p, set, step } = fixture();
        m.goals = { ...m.goals, depth: 3 };
        set(p, -1, 9);
        s.lost = [p];
        step();
        step(-1);
        step();
        expect(s.money).toBe(24000);
        expect(s.lost).toEqual([]);
    });
});
it('resuming a Pandora effect keeps the same price and stamina countdown', () => {
    const { m, s, j, p, set, step } = fixture();
    m.effects = Array(8).fill(0);
    m.effects[4] = 1;
    set(p, 48);
    step();
    expect(s.price).toBe(50);
    const copy = decode(encode({ version: 1, j, s }));
    expect(copy?.s?.priceUntil).toBe(40);
    step();
    expect(s.priceUntil).toBe(39);
});
it('round trips a pending action and fuse, then replays identically', () => {
    const { m, j, s, p, set } = fixture();
    set(p, 30);
    s.kits[0] = 1;
    use(m, s, j, 0);
    tick(m, s, j, 1);
    const copy = decode(encode({ version: 1, j, s }));
    if (!copy?.s)
        throw Error('Missing save');
    for (let i = 0; i < 120; i++) {
        tick(m, s, j);
        tick(m, copy.s, copy.j);
    }
    expect(copy.s).toEqual(s);
    s.base.pop();
    expect(decode(encode({ version: 1, j, s }))).toBeNull();
    expect(decode('{')).toBeNull();
});
