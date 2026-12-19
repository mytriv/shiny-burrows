import { canExcavate, barrier, blast, capacity, challenge, depot, finish, mineByIndex, neighbors, passage, price, sense, stars, tile, vein, type Journal, type Mine, type Run } from './expedition';

// IDs are stable across save versions. Only the IDs, never the copy, go into saves.
export const lessons = {
    move: ['Meet your mole!', 'Tap beside me for one step. Drag and hold to keep going. On a keyboard, use WASD or the arrow keys.'],
    dig: ['Let’s dig!', 'Hold down or sideways against brown soil. First I break the block, then I step inside. Tap Stop dig or press Space before the block breaks.'],
    ladder: ['A way back up', 'Ladders appear as I climb. Follow them up to bank your gold. Turn on Way back in Pause to mark a known path.'],
    stamina: ['Save a little energy', 'The lightning bolt shows stamina. Moving and digging use it up. Leave enough to get your gold back to the bank.'],
    scout: ['Follow the sparkles', 'Each step uncovers nearby blocks. More ! marks mean more gold nearby. Tap Map to see where you’ve explored.'],
    ore: ['You found gold!', 'Stand beside a golden block and hold toward it. Each dig adds one chunk to your pack. Keep going while gold remains.'],
    bank: ['Bring it home', 'Climb back up and walk into BANK. Each chunk in your pack turns into 1,000 gold there.'],
    haul: ['You have enough!', 'Your pack holds enough for a star. Climb up your ladder, then walk into BANK to turn those chunks into gold.'],
    full: ['Your pack is full', 'You can’t dig more gold until you unload. Follow the ladders up and walk into BANK.'],
    shop: ['A stop at the bank', 'Open Shop here for supplies or a rest. Purchases come out of your score, so check your star goal first.'],
    energy: ['Watch the lightning bolt', 'Moving and digging use stamina. At zero, the run ends. Bank your haul early and buy Rest & Chat to recover up to 40.'],
    layers: ['Tough digging', 'Some blocks crack in layers. Keep digging the same spot until you can move through.'],
    gem: ['A sparkling find', 'Dig a crystal for instant gold. It takes no pack space. Purple crystals can be mined twice.'],
    blast: ['Rock ahead', 'Red barriers need a blast. Stand next to one, open Kits and choose a charge. Stay outside the orange blast area. Dark bedrock cannot break.'],
    charges: ['Pick your direction', 'Tunnel and Mole blasts work sideways. Burrow fires down and Tower fires up. Blasting a gold vein can scatter or destroy gold.'],
    support: ['Protect the tunnel', 'Use Support in Kits while underground to brace your spot against cave-ins, lava and creatures. Blasts remove supports.'],
    collapse: ['Shaky ceiling!', 'Move out from under the warning mark or use a Support before the roof falls. A cave-in can block your path.'],
    maps: ['Look through the dark', 'A Prospector Map uncovers scattered patches. For a Depth Map, tap the part of the mine you want to reveal.'],
    cache: ['Free supplies', 'Choose what you need before going back. Anything left in this box will disappear.'],
    surprise: ['A mystery box', 'Dig the ? box for a surprise. You might get a reward, or shake up the mine. You can leave it alone.'],
    lava: ['Hot lava!', 'Lava spreads into open tunnels and can cost you gold. Back away or brace a tunnel. Ice can cool it into rock.'],
    gas: ['Watch the green mist', 'Gas spreads, slows you down and costs stamina. Go around it or use a blast to clear connected pockets.'],
    ice: ['Slippery ice', 'Walking sideways on ice makes me slide. Check the path ahead or dig the ice first.'],
    thief: ['Guard your pack', 'A thief can take a chunk. Step toward it to strike first, or place a Support to block its path.'],
    biter: ['Mind the burrower', 'A bite costs 10 stamina. Step toward the creature to strike it before it reaches you.'],
    rescue: ['Someone needs help!', 'Tunnel to the SOS sign and stand on the miner’s square. Each rescue adds 20,000 gold.'],
    totem: ['A hidden totem', 'Dig the star box and finish the run to keep the totem. Collect all six to open the Legendary Mine.'],
    depth: ['Go deeper', 'The down arrow shows your depth. Reach the depth goal for 2,000 extra gold.'],
    surface: ['Find daylight', 'This time you start underground. Climb up through open tunnels to reach the surface for a bonus.'],
    upgrades: ['Permanent upgrades', 'At the bank, choose one upgrade per eligible mine. Improve pack space, walking efficiency or the reach of supports.']
} as const;
export type Lesson = keyof typeof lessons;
export type Guide = { seen: Lesson[]; decision?: 'pending' | 'continue'; offered?: number; returnPrompt?: boolean; retryDismissed?: boolean };
export function validGuide(g: Guide) {
    return !!g && Array.isArray(g.seen) && g.seen.length <= Object.keys(lessons).length &&
        g.seen.every(id => typeof id === 'string' && Object.hasOwn(lessons, id)) &&
        (g.decision === undefined || g.decision === 'pending' || g.decision === 'continue') &&
        (g.offered === undefined || [0,1,2,3].includes(g.offered)) &&
        (g.returnPrompt === undefined || typeof g.returnPrompt === 'boolean') &&
        (g.retryDismissed === undefined || typeof g.retryDismissed === 'boolean');
}

export function onSurface(m: Mine, s: Run) {
    return Math.floor(s.at / m.w) === 3;
}

export function needsDecision(m: Mine, s: Run, guide: Guide) {
    const rating = stars(m,s);
    // Previous saves only recorded the first choice.
    const shown = guide.offered ?? (guide.decision === 'continue' ? 1 : 0);
    return rating > shown || (rating > 0 && !!guide.returnPrompt && onSurface(m,s));
}

export function gearLessons(s: Run): Lesson[] {
    const ids: Lesson[] = [];
    if (s.kits.slice(0,4).some(Boolean)) ids.push('charges');
    if (s.kits[5]) ids.push('support');
    if (s.kits[4] || s.kits[6]) ids.push('maps');
    return ids;
}

// Only teach discoveries the player can already see. Never inspect hidden ore for hints.
export function discoveries(m: Mine, s: Run, j: Journal): Lesson[] {
    const ids = new Set<Lesson>();
    if (s.warnings.some(w => s.fog[w.at] === 2)) ids.add('collapse');
    if (s.bag >= capacity(j)) ids.add('full');
    if (s.energy <= m.energy * .25) ids.add('energy');
    for (const actor of s.actors)
        if (s.fog[actor.at] === 2) ids.add(actor.kind === 1 ? 'biter' : 'thief');
    for (let p = 0; p < s.fog.length; p++) {
        if (s.fog[p] !== 2) continue;
        const t = tile(s,p);
        if (s.gas[p]) ids.add('gas');
        if (t === 51) ids.add('lava');
        if (t === 54) ids.add('ice');
        if (t === 48) ids.add('surprise');
        if (t === 49) ids.add('totem');
        if (t === 50) ids.add('cache');
        if (t === 39 || t === 40) ids.add('gem');
        if (vein(t)) ids.add('ore');
        if (barrier(t)) ids.add('blast');
        if ([41,42,43,53,58].includes(t)) ids.add('layers');
    }
    if (s.lost.some(p => s.fog[p] === 2)) ids.add('rescue');
    if (s.bag && !stars(m,s) && s.bag * 1000 + s.money >= (m.goals.milestones[0] ?? Infinity)) ids.add('haul');
    else if (s.bag) ids.add('bank');
    if (s.depth) ids.add('ladder');
    if (s.energy < m.energy) ids.add('stamina');
    if (sense(m,s)) ids.add('scout');
    if (depot(tile(s,s.at))) ids.add('shop');
    return [...ids];
}

// Preview the same unlock rules used by Finish without committing a continued run.
export function followingMine(m: Mine, s: Run, j: Journal) {
    const i = m.index;
    if (i === null || challenge(i) || i === 39 || !stars(m,s)) return;
    const projected = {...j, open:j.open.slice(), stars:j.stars.slice(), best:j.best.slice(), totems:j.totems.slice()};
    if (!s.ended) finish(m, {...s}, projected);
    const available = projected.open.filter(k => k !== i && mineByIndex(k)?.menu && !challenge(k));
    const ordered = available.sort((a,b) => Number(a <= i) - Number(b <= i) || a - b);
    // When the second mine of a pair was cleared first, guide the player
    // back to its partner before suggesting optional early mines.
    const partner = i >= 4 && i % 2 === 0 ? i - 1 : i + 1;
    const next = available.includes(partner) && !projected.stars[partner] ? partner :
        ordered.find(k => k > i && !projected.stars[k]) ?? ordered.find(k => k > i);
    return next === undefined ? undefined : mineByIndex(next);
}

// A closed pocket may have room to walk. Search all connected tiles for a
// productive action before suggesting a retry. A timed change may reopen it.
export function trapReason(m: Mine, s: Run, j: Journal) {
    if (s.ended || s.supply || s.left || s.slide || s.fuses.length || s.warnings.some(w=>w.due)) return;
    const area = new Set([s.at]);
    let bank = false, surface = false;
    const tools = s.kits.slice(0,4);
    for (const at of area) {
        if (s.lost.includes(at)) return;
        if (at < 4*m.w) {
            surface = true;
            if (stars(m,s) || (m.goals.reachSurface && !s.surface)) return;
        }
        if (m.goals.depth && s.depth < m.goals.depth && Math.floor(at/m.w)-3 >= m.goals.depth) return;
        if (depot(tile(s,at))) {
            if (s.bag) return;
            bank = true;
        }
        for (const p of neighbors(m,at)) {
            if (p < 3*m.w || area.has(p)) continue;
            const t = tile(s,p);
            if (passage(t) || t === 51) area.add(p);
            else if (canExcavate(m,s,j,at,p)) return;
        }
    }
    // A bank can sell a way out. Count a purchase only if it can change a wall.
    if (bank) {
        for (let k=0;k<4;k++)
            if (s.stock[k] && price(m,s,k) <= s.money) tools[k] = 1;
    }
    for (const at of area) {
        for (let k=0;k<4;k++) {
            if (tools[k] && blast(m,s,k,at).some(p => !area.has(p) && tile(s,p)!==51)) return;
        }
    }
    // A moving hazard can still change a pocket or free space in a full pack.
    // Offer a retry in uncertain cases, never force a loss.
    if (surface || s.warnings.length || s.actors.length || s.flows.some(f=>f.active && f.cells.length)
        || (s.bag && (m.spawners.some(a=>a.limit) || [...area].some(p=>tile(s,p)===51)))) return 'retry';
    return 'sealed';
}

export function trapped(m: Mine, s: Run, j: Journal) {
    return !!trapReason(m,s,j);
}
