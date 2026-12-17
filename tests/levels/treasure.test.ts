import { expect, it } from 'vitest';
import { adventureLevels, firstBurrow } from '../../src/content/levels/first-burrow';
import { newCampaign } from '../../src/core/campaign';
import { createState } from '../../src/core/levels';
import { IDLE } from '../../src/core/model';
import { stepGame } from '../../src/core/simulation';
import { visible, visibleOverlay } from '../../src/presentation/three/visibility';
import { isDiscovered } from '../../src/core/discovery';
import { feetAt } from '../../src/core/traversal';
import { readSession, serializeSession } from '../../src/platform/save';
import { cameraConfig, followCamera } from '../../src/app/camera';

it('each cache pays once, stays collected on restore and leaves the shaft intact', () => {
    const initial = createState(firstBurrow);
    const caches = firstBurrow.overlays.filter(o => o.kind === 'gem');
    expect(new Set(caches.map(o=>o.appearance))).toEqual(new Set(['coin','blue','violet','bag','chest']));
    for (const o of caches) {
        const player = {...initial.player, position:feetAt(o.cell)};
        const result = stepGame({...initial,player}, IDLE);
        expect(result.events).toContainEqual({type:'TreasureCollected', id:o.id, value:o.value});
        expect(result.state.wallet).toBe(o.value);
        expect(result.state.ladders).toEqual(initial.ladders);
        const saved = readSession(serializeSession(newCampaign(),result.state),adventureLevels);
        if (!saved.session) throw new Error('Failed to restore '+o.id);
        const again = stepGame(saved.session.state,IDLE);
        expect(again.state.levelGoldCollected).toBe(o.value);
        expect(again.events).toEqual([]);
    }
});

it('the second shaft reaches the treasure chamber without automatic falling',()=>{
    let s=createState(firstBurrow);
    s={...s,player:{...s.player,position:feetAt({x:11,y:3})}};
    for(let i=0;i<24;i++)s=stepGame(s,{...IDLE,climbY:1}).state;
    for(let i=0;i<60;i++)s=stepGame(s,IDLE).state;
    expect(s.player.position).toEqual(feetAt({x:11,y:5}));
    for(let i=0;i<24;i++)s=stepGame(s,{...IDLE,moveX:-1}).state;
    expect(s.player.position).toEqual(feetAt({x:9,y:5}));
    expect(s.wallet).toBe(7);
});

it.each([[390,844],[844,390],[1280,720]])('leaves room for touch controls below the exit at %ix%i',(width,height)=>{
    const c=cameraConfig(width,height,512,864,true);
    const feet=feetAt({x:2,y:25});
    const camera=followCamera({x:0,y:0},feet,-1,false,c,0,true);
    expect(height-(feet.y-camera.y)*c.zoom).toBeGreaterThan(Math.max(70,height*.13));
});

it.each(adventureLevels)('keeps undiscovered cells and all bonuses hidden at spawn in $name',level=>{
    const s=createState(level);
    for(let i=0;i<s.tiles.length;i++){
        expect(visible(s,i%level.width,Math.floor(i/level.width))).toBe(isDiscovered(s,i));
    }
    expect(level.overlays.filter(o=>visibleOverlay(s,o))).toEqual([]);
    expect(s.ladders.some(c=>visible(s,c.x,c.y))).toBe(false);
    expect(s.boulders.some(b=>visible(s,b.position.x/32,b.position.y/32))).toBe(false);
});

it('reveals only nearby pickups through an open tunnel and hides them after collection',()=>{
    let s=createState(firstBurrow);
    const seen=()=>s.level.overlays.filter(o=>visibleOverlay(s,o)).map(o=>o.appearance);
    for(let i=0;i<25;i++)s=stepGame(s,{...IDLE,climbY:1}).state;
    expect(seen()).toEqual([]);
    for(let i=0;i<24;i++)s=stepGame(s,{...IDLE,climbY:1}).state;
    expect(seen()).toEqual(['violet','coin']);
    for(let i=0;i<12;i++)s=stepGame(s,{...IDLE,moveX:-1}).state;
    expect(seen()).toEqual(['coin']);
    expect(s.wallet).toBe(3);
    expect(visible(s,8,3)).toBe(false);
    expect(visible(s,9,5)).toBe(false);
});
