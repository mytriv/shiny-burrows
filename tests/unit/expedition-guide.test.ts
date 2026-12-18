import { describe, expect, it } from 'vitest';
import { enter, journal, mines, neighbors, type Mine } from '../../src/core/expedition';
import { discoveries, followingMine, trapReason, trapped } from '../../src/core/expeditionGuide';
import { decode, encode, type Book } from '../../src/platform/expeditionSave';

function setup(i = 0) {
    const m = mines[i] as Mine, j = journal();
    return {m, j, s: enter(m,j)};
}

describe('mine guide', () => {
    it('never suggests restarting from a playable starting position', () => {
        for (const m of mines.filter(v => v.menu)) {
            const j = journal();
            expect(trapped(m,enter(m,j),j),m.title).toBe(false);
        }
    });
    it('checks a whole sealed tunnel and recognizes a way out at the far end', () => {
        const {m,j,s} = setup();
        s.at = m.w*6 + 4;
        s.front.fill(-1);
        s.base.fill(44);
        s.base.fill(9,s.at,s.at+3);
        expect(trapped(m,s,j)).toBe(true);
        s.base[s.at+3] = 30;
        expect(trapped(m,s,j)).toBe(false);
        s.base[s.at+3] = 56;
        expect(trapped(m,s,j)).toBe(true);
        s.kits[1] = 1;
        expect(trapped(m,s,j)).toBe(false);
        s.kits.fill(0);
        s.fuses.push({at:s.at,due:50,area:[s.at+3]});
        expect(trapped(m,s,j)).toBe(false);
    });
    it('distinguishes an unreachable upward dig from a ladder or a mineable vein', () => {
        const {m,j,s} = setup();
        s.at = 6*m.w+4;
        for (const n of neighbors(m,s.at)) s.front[n] = 44;
        s.front[s.at-m.w] = 30;
        expect(trapped(m,s,j)).toBe(true);
        s.front[s.at-m.w] = 31;
        expect(trapped(m,s,j)).toBe(false);
        s.bag = 15;
        expect(trapped(m,s,j)).toBe(true);
        s.front[s.at-m.w] = 4;
        expect(trapped(m,s,j)).toBe(false);
    });
    it('only ends an underground dead end when there is no recovery action', () => {
        const {m,j,s} = setup();
        s.at = 6*m.w+4;
        s.money = 4000;
        s.front.fill(-1);
        s.base.fill(44);
        s.base[s.at] = 9;
        s.kits.fill(0);
        expect(trapReason(m,s,j)).toBe('sealed');
        s.warnings.push({at:s.at,due:50});
        expect(trapReason(m,s,j)).toBeUndefined();
        s.warnings = [];
        s.base[s.at-1] = 56;
        s.kits[0] = 1;
        expect(trapReason(m,s,j)).toBeUndefined();
        s.kits[0] = 0;
        for (let i=1;i<=3;i++) s.base[s.at-m.w*i] = 4;
        expect(trapReason(m,s,j)).toBeUndefined();
        s.money = 0;
        expect(trapReason(m,s,j)).toBe('retry');
        s.base[s.at-3*m.w] = 12;
        s.bag = 1;
        expect(trapReason(m,s,j)).toBeUndefined();
        s.bag = 0;
        s.stock[0] = 1;
        s.money = 1500;
        expect(trapReason(m,s,j)).toBeUndefined();
        s.stock.fill(0);
        expect(trapReason(m,s,j)).toBe('retry');
    });
    it('only introduces discovered mechanics', () => {
        const {m,j,s} = setup();
        const p = s.at + m.w;
        s.fog.fill(0);
        s.front[p] = 51;
        expect(discoveries(m,s,j)).not.toContain('lava');
        s.fog[p] = 2;
        for (const [t,name] of [[51,'lava'],[54,'ice'],[56,'blast'],[49,'totem'],[48,'surprise'],[50,'cache'],[40,'gem'],[31,'ore']] as const) {
            s.front[p] = t;
            expect(discoveries(m,s,j)).toContain(name);
        }
    });
    it('previews unlocks without recording the run or inventing a challenge route', () => {
        const {m,j,s} = setup(2);
        expect(followingMine(m,s,j)).toBeUndefined();
        s.money = 12000;
        const before = JSON.stringify([j,s]);
        expect(followingMine(m,s,j)?.index).toBe(3);
        expect(JSON.stringify([j,s])).toBe(before);
        j.open.push(3,4);
        j.stars[2] = 1;
        const fourth = setup(4);
        fourth.s.money = 28000;
        expect(followingMine(fourth.m,fourth.s,j)?.index).toBe(3);
        j.stars[3] = 1;
        expect(followingMine(fourth.m,fourth.s,j)?.index).toBe(5);
        const bonus = setup(28);
        bonus.s.money = 30000;
        expect(followingMine(bonus.m,bonus.s,j)).toBeUndefined();
    });
    it('loads previous saves and preserves guide progress and decisions', () => {
        const {s,j} = setup();
        const book: Book = {s,j,version:1};
        expect(decode(encode(book))).toEqual(book);
        book.guide = {seen:['dig','ore'],decision:'continue'};
        expect(decode(encode(book))).toEqual(book);
        const invalid = decode(encode(book).replace('"dig","ore"','"dig","unknown"'));
        expect(invalid?.guide).toBeUndefined();
        expect(invalid?.s).toEqual(s);
    });
});

