import { buyPlatform, placePlatform } from './platforms';
import { DT } from './constants';
import {discover} from './discovery';
import type { GameState, InputIntent, StepResult } from './model';
import { movePlayer } from './motion';
import { collectOverlays, contactDig, regenerate } from './mining';
import { connectOpenShafts, traceLadders } from './ladders';
import { stepBoulders } from './boulders';
import {buyTool,placeSupport} from './supports';
import {placeCharge,stepCharges} from './explosives';
export function stepGame(state: GameState, input: InputIntent, dtSeconds = DT): StepResult {
    if (dtSeconds !== DT) throw new Error('Simulation requires fixed 1/60 second ticks');
    if (state.status !== 'playing') return { state, events: [] };
    const events: StepResult['events'][number][] = [];
    const apply = (r: StepResult): GameState => { events.push(...r.events); return r.state; };
    let next = { ...state, player: { ...state.player, facing: input.moveX || state.player.facing } };
    if(input.selectTool)next={...next,selectedTool:input.selectTool};
    if(input.buyToolPressed)next=apply(buyTool(next,next.selectedTool??'platform'));
    if (input.buyPlatformPressed) next = apply(buyPlatform(next));
    next = apply(regenerate(next));
    if (input.placePlatformPressed) next = apply(placePlatform(next));
    if(input.placeToolPressed){if(next.selectedTool==='support')next=apply(placeSupport(next));else if(next.selectedTool==='explosive')next=apply(placeCharge(next));else next=apply(placePlatform(next));}
    const moved=movePlayer(next,input);next=apply(moved);
    if(next.status==='playing') next=apply(contactDig(next,input));
    if(next.status==='playing') next=apply(stepCharges(next));
    if (next.status === 'playing') next = apply(stepBoulders(next));
    if (next.status === 'playing') {
        const opened = events.flatMap(event => event.type === 'TileDug' || event.type === 'TileBroken' ? [event.cell] : []);
        if (opened.length) next = apply(connectOpenShafts(next, opened));
    }
    if (next.status === 'playing') next = apply(collectOverlays(next));
    next=apply(traceLadders(next,moved.motionPath??[]));
    next=discover(next,state);
    if (state.levelGoldCollected < state.level.treasureQuota && next.levelGoldCollected >= state.level.treasureQuota) events.push({ type: 'QuotaReached' });
    return { state: { ...next, tick: state.tick + 1 }, events };
}
