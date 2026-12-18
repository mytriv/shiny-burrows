import alternate from './upgraded-routes.json';
import paths from './star-routes.json';
import { buy, challenge, depot, enter, stars, tick, tile, use, type Mine, type Journal } from '../../src/core/expedition';
import { onSurface, trapReason } from '../../src/core/expeditionGuide';
import { decode, encode } from '../../src/platform/expeditionSave';

// Directions are single inputs. Digging and movement settle before the next
// input. A-H buy slots 0-7, "." closes a supply box, digits use a kit.
export function replayStars(m: Mine, j: Journal, upgraded = false) {
    const index = m.index;
    if (index === null || !m.menu || !(challenge(index) || j.open.includes(index))) throw Error('Locked ' + m.title);
    const path = ((upgraded ? alternate : paths) as Record<number,string>)[index];
    if (!path) throw Error('No route for ' + m.title);
    let s = enter(m,j);
    let spent = 0, rest = 0, visits = 0, lowest = s.energy;
    const tools = Array<number>(8).fill(0);
    for (const [i,cmd] of [...path].entries()) {
        const fail = (why: string) => new Error(m.title + ' input ' + i + ' (' + cmd + ') ' + why);
        if (s.ended || s.left || trapReason(m,s,j)) throw fail('unavailable');
        const dir = [-1,1,-m.w,m.w]['lrud'.indexOf(cmd)];
        const atBank = depot(tile(s,s.at));
        if (dir !== undefined) {
            tick(m,s,j,dir);
            if (!s.left) throw fail('blocked');
            while (s.left && !s.ended) tick(m,s,j);
        } else if (cmd === '.') {
            if (!s.supply) throw fail('no supply cache');
            s.supply = false;
        } else if (/[A-H]/.test(cmd)) {
            const before = s.money, energy = s.energy;
            if (!buy(m,s,j,cmd.charCodeAt(0)-65)) throw fail('cannot buy');
            spent += before - s.money;
            rest += s.energy - energy;
        } else {
            const k = Number(cmd);
            if (!use(m,s,j,k)) throw fail('cannot equip');
            tools[k] = Number(tools[k])+1;
            if (k < 4) for (let t=0;t<60;t++) tick(m,s,j);
        }
        if (!atBank && depot(tile(s,s.at))) visits++;
        lowest = Math.min(lowest,s.energy);
        if (i===Math.floor(path.length/2)) {
            const save = decode(encode({version:1,j,s}));
            if (!save?.s) throw fail('cannot restore');
            s = save.s;
        }
    }
    if (s.ended || s.supply || !onSurface(m,s) || s.energy<=0 || stars(m,s)!==3 || s.lost.length ||
        (m.goals.totem && !s.totem) || (m.goals.reachSurface && !s.surface) || s.depth < (m.goals.depth ?? 0))
        throw Error(m.title+' incomplete at '+s.money+' gold, '+s.energy+' stamina');
    return {s,spent,rest,visits,lowest,tools};
}
