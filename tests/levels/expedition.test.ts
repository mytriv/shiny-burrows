import archive from './archive-fixtures.json';
import { decode, encode } from '../../src/platform/expeditionSave';
import { expect, it } from 'vitest';
import { challenge, mines, enter, finish, journal, tile, passage, stars, tick, use, type Mine } from '../../src/core/expedition';
import { playMine } from './playMine';
import { onSurface } from '../../src/core/expeditionGuide';
it('reads every layout without cropping', () => {
    expect(mines.length).toBe(31);
    expect(archive.length).toBe(11);
    expect(mines.filter(m => m.menu).length).toBe(31);
    for (const m of [...mines,...archive] as Mine[]) {
        const s = enter(m, journal());
        expect(m.w * m.h).toBe(s.front.length);
        expect(m.w * m.h).toBe(s.base.length);
        expect(passage(tile(s, s.at))).toBe(true);
        expect(s.lost).toHaveLength(m.goals.rescueCount);
    }
});
it('plays the menu routes with normal inputs', () => {
    const j = journal();
    for (const m of mines.filter(m => m.menu)) {
        if (!challenge(Number(m.index)))
            expect(j.open).toContain(m.index);
        const s = playMine(m,j);
        expect(onSurface(m,s), m.title).toBe(true);
        expect(s.energy, m.title).toBeGreaterThan(0);
        expect(s.ended, m.title).toBe(false);
        expect(stars(m,s), m.title).toBeGreaterThan(0);
        if (m.goals.totem) expect(s.totem).toBe(true);
        expect(s.lost, m.title).toHaveLength(0);
        if (m.goals.reachSurface)
            expect(s.surface).toBe(true);
        if (m.goals.depth)
            expect(s.depth).toBeGreaterThanOrEqual(m.goals.depth);
        finish(m, s, j);
        expect(decode(encode({ version: 1, j, s }))?.s?.money, m.title).toBe(s.money);
    }
    expect(j.totems).toEqual([5, 10, 15, 19, 23, 27]);
    expect(j.open.slice().sort((a, b) => a - b)).toEqual(mines.filter(m => m.menu && !challenge(Number(m.index))).map(m => m.index));
}, 60000);
it('places a charge with supplied inventory', () => {
    const m = mines[1] as Mine, j = journal(), s = enter(m, j);
    expect(use(m, s, j, 1)).toBe(true);
    expect(s.fuses.length).toBe(1);
});

it('checks unlisted layouts separately without adding campaign unlocks', () => {
    const j = journal();
    for (const m of archive as Mine[]) {
        if (!m.goals.milestones.some(v=>v>0)) {
            const s = enter(m,j);
            tick(m,s,j,-1);
            while (s.left) tick(m,s,j);
            expect(s.at).not.toBe(m.start);
            continue;
        }
        const s = playMine(m,j);
        expect(onSurface(m,s),m.title).toBe(true);
        expect(stars(m,s),m.title).toBeGreaterThan(0);
        expect(s.energy,m.title).toBeGreaterThan(0);
    }
    expect(j.open).toEqual([0,1,2]);
},60000);
