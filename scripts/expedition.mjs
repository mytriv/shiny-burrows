import { readFileSync, writeFileSync } from 'node:fs';
const read = name => JSON.parse(readFileSync(new URL('../../tools/bonanza-levels/output/' + name + '.json', import.meta.url)));
const index = read('index');
if (index.source !== '5fe0ed5b13376c94b65f6d320d8a9b270bad8bb75bdd0bfc49be9af763ff6901')
    throw Error('Wrong edition');
const rows = index.levels.map(s => {
    const { layers, params: p, shop, groups, spawners } = read('levels/' + s.key);
    const points = g => g?.entries.map(e => e.y * s.width + e.x) ?? [];
    return {
        id: s.id,
        index: s.index,
        title: s.title,
        zone: s.route?.zone ?? s.group,
        menu: !!s.route,
        w: s.width,
        h: s.height,
        start: s.spawn.y * s.width + s.spawn.x,
        base: layers.base.types.flat(),
        front: layers.foreground.types.flat(),
        goals: s.goals,
        money: s.startingMoney,
        energy: (s.staminaField + 1) * 40,
        cost: [...'jklmnopqrstuvwxyzAB'].map(k => p[k]),
        kits: [p.G, p.H, p.I, p.J, 0, p.K, 0, 0],
        effects: [...'GFBDECIH'].map(k => p['flag' + k]),
        shop,
        spawners,
        zones: groups.collapse?.entries ?? [],
        risk: groups.collapse?.header.slice(2, 8) ?? [],
        rescue: points(groups.rescue),
        sight: groups.visibility?.entries ?? [],
        markers: groups.markers?.entries ?? []
    };
});
const dest = new URL('../src/content/expedition.json', import.meta.url);
if (rows.length !== 42 || rows.filter(m => m.menu).length !== 31)
    throw Error('Missing layout or route');
for (const [i, m] of rows.entries()) {
    if ((m.index !== null && m.index !== i) || m.base.length !== m.w * m.h || m.front.length !== m.w * m.h || m.rescue.length !== m.goals.rescueCount)
        throw Error('Invalid layout ' + m.id);
}
if (process.argv.includes('--check')) {
    if (readFileSync(dest, 'utf8').trim() !== JSON.stringify(rows))
        throw Error('Expedition data is stale');
}
else
    writeFileSync(dest, JSON.stringify(rows));
