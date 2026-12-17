import { integrity } from '../../core/config';
import type { LevelDefinition, Tile, TileKind, Overlay } from '../../core/model';
function authored(id: string, name: string, depth: number, rows: readonly string[], ores: readonly [
    number,
    number,
    number
][], exit: readonly [
    number,
    number
], quota: number, hints: readonly [number,number,number,number][]=[]): LevelDefinition {
    const width = 16, height = rows.length;
    const kinds: Record<string, TileKind> = { '#': 'bedrock', '.': 'empty', s: 'soil', c: 'compacted', g: 'gravel', h: 'hard', f: 'fragile' };
    const tiles: Tile[] = rows.flatMap(row => { if (row.length !== width)
        throw new Error('Authored row width'); return [...row].map(k => ({ kind: kinds[k] ?? 'soil' })); });
    for (const [x, y, value] of ores) {
        const i = y * width + x, t = tiles[i];
        if (!t)
            throw new Error('Ore bounds');
        tiles[i] = { kind: 'ore_soil', hardness: integrity(t), oreStratum: t.kind === 'hard' ? 'hard' : t.kind === 'gravel' ? 'gravel' : t.kind === 'compacted' ? 'compacted' : 'soil', lootId: id + '-' + x + '-' + y, lootValue: value };
    }
    // Side caches reward detours without changing the three main route budgets.
    const treasure: [number, number, NonNullable<Overlay['appearance']>, number][] = [
        [1, 8, 'coin', 1], [13, 3, 'blue', 3], [14, 3, 'bag', 4],
        [2, 8, 'violet', 3], [13, 8, 'coin', 1], [14, 8, 'coin', 1],
        [1, 14, 'chest', 6], [14, 14, 'blue', 3],
        [2, 20, 'bag', 4], [13, 20, 'chest', 6],
    ];
    if (depth === 0) treasure.push(
        [1, 5, 'violet', 3], [3, 5, 'coin', 1],
        [9, 5, 'chest', 6], [10, 5, 'coin', 1], [14, 5, 'violet', 3], [13, 5, 'coin', 1],
        [3, 8, 'coin', 1], [6, 25, 'coin', 1], [7, 25, 'coin', 1], [8, 25, 'coin', 1],
    );
    else if (depth === 30) treasure.push([6, 3, 'coin', 1], [7, 3, 'coin', 1], [9, 3, 'chest', 6]);
    else treasure.push([4, 8, 'coin', 1], [5, 8, 'coin', 1], [8, 8, 'chest', 6]);
    const pickups = treasure.map(([x, y, appearance, value]): Overlay => ({
        // Keep the original coin ID for saves made before it moved out of the spawn room.
        id: id + '-cache-' + x + '-' + (x === 1 && y === 8 ? 3 : y), kind: 'gem', cell: { x, y }, appearance, value,
    }));
    return { id, name, depth, surfaceArt: true, width, height, tiles, goldHints:hints.map(([x,y,gx,gy])=>({cell:{x,y},depositId:id+'-'+gx+'-'+gy})), spawn: { x: 80, y: 128 }, killY: height * 32, startWallet: 0, treasureQuota: quota, overlays: [{ id: id + '-exit', kind: 'exit', value: 0, cell: { x: exit[0], y: exit[1] } }, ...pickups], boulders: [] };
}
const firstBurrowBase = authored('first-burrow', 'First Burrow', 0, [
    '################',
    '################',
    '################',
    '#..s....s......#',
    '#ssss.sssss.sss#',
    '#...s...s......#',
    '#ssss.sssss.sss#',
    '#ssss.sssss.sss#',
    '#..............#',
    '#ssssssssssssss#',
    '#ssssssssssssss#',
    '#ssssssssssssss#',
    '#ssssssssssssss#',
    '#..............#',
    '#..............#',
    '#cccccccccccccc#',
    '#cccccccccccccc#',
    '#cccccccccccccc#',
    '#cccccccccccccc#',
    '#..............#',
    '#..............#',
    '#cccccccccccccc#',
    '#cccccccccccccc#',
    '#cccccccccccccc#',
    '#cccccccccccccc#',
    '#..............#',
    '################',
], [[3, 3, 10], [8, 3, 6], [12, 10, 5], [3, 16, 7], [11, 23, 8], [6, 18, 9], [3, 6, 14], [7, 6, 22]], [13, 25], 20, [[4,5,3,6],[6,5,7,6]]);
const amberHollowBase = authored('amber-hollow', 'Amber Hollow', 30, [
    '################',
    '################',
    '################',
    '#..c...........#',
    '#cccccccccccccc#',
    '#cccccccccccccc#',
    '#cc...ccccccccc#',
    '#cc...ccccccccc#',
    '#..............#',
    '#ggggggggghgggg#',
    '#ggggggggghgggg#',
    '#ggggggggghgggg#',
    '#gggggggggggggg#',
    '#..............#',
    '#..............#',
    '#gggggggggggggg#',
    '#gggggggggggggg#',
    '#gggggggggggggg#',
    '#gggggggggggggg#',
    '#..............#',
    '#..............#',
    '#gggggggggggggg#',
    '#gggggggggggggg#',
    '#gggggggggggggg#',
    '#gggggggggggggg#',
    '#..............#',
    '################',
], [[3, 3, 14], [5, 5, 12], [4, 10, 12], [12, 16, 15], [4, 23, 18], [9, 18, 24], [10, 10, 36]], [2, 25], 45, [[8,10,10,10],[9,16,9,18]]);
const goldenDepthsBase = authored('golden-depths', 'Golden Depths', 60, [
    '################',
    '################',
    '################',
    '#..g...........#',
    '#gggggggggggggg#',
    '#gggggggggggggg#',
    '#gggggggggggggg#',
    '#gggggggggggggg#',
    '#..............#',
    '#hhhhhhhhhhhhhh#',
    '#hhhhhhhhhhhhhh#',
    '#hhhhhhhhhhhhhh#',
    '#hhhhhhhhhhhhhh#',
    '#..............#',
    '#..............#',
    '#hhhhhhhhhhhhhh#',
    '#hhhhhhhhhhhhhh#',
    '#hhhhhhhhhhhhhh#',
    '#hhhhhhhhhhhhhh#',
    '#..............#',
    '#..............#',
    '#hhhhhhhhhhhhhh#',
    '#hhhhhhhhhhhhhh#',
    '#hhhhhhhhhhhhhh#',
    '#hhhhhhhhhhhhhh#',
    '#..............#',
    '################',
], [[3, 3, 20], [11, 6, 18], [10, 10, 20], [5, 16, 24], [12, 23, 40], [2, 18, 32], [7, 12, 28]], [13, 25], 70, [[8,11,7,12],[4,18,2,18]]);
export const firstBurrow:LevelDefinition={...firstBurrowBase,goldHints:[{cell:{x:4,y:5},depositId:'first-burrow-3-6'},{cell:{x:6,y:4},depositId:'first-burrow-7-6'}],initialLadders:[{x:11,y:4},{x:5,y:4},{x:6,y:5}],boulders:[{id:'first-pocket-rock',cell:{x:7,y:5}}]};
function environment(base:LevelDefinition,holes:readonly[number,number][],fragile:readonly[number,number][],rocks:readonly[number,number][],rungs:readonly[number,number][]=[]):LevelDefinition {
 const tiles=base.tiles.slice();for(const [kind,cells] of [['empty',holes],['fragile',fragile]] as const)for(const [x,y] of cells){if(tiles[y*16+x]?.kind==='ore_soil')throw new Error('Hazard overwrites gold');tiles[y*16+x]={kind};}
 return {...base,tiles,boulders:rocks.map(([x,y],i)=>({id:base.id+'-pocket-rock-'+i,cell:{x,y}})),initialLadders:rungs.map(([x,y])=>({x,y}))};
}
export const amberHollow=environment(amberHollowBase,[[10,9],[9,9],[12,9],[11,10],[11,11],[11,12],[11,13]],[[12,10],[12,11]],[[10,9],[12,9],[12,8]],[[9,9],[11,10],[11,11],[11,12],[11,13]]);
export const goldenDepths=environment(goldenDepthsBase,[[6,9],[6,10],[7,11],[5,11]],[[6,11],[6,12]],[[6,9],[6,10],[7,11]]);
export const adventureLevels = [firstBurrow, amberHollow, goldenDepths] as const;
