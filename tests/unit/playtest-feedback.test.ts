import { expect, it } from 'vitest';
import { firstBurrow } from '../../src/content/levels/first-burrow';
import { createState } from '../../src/core/levels';
import { exitLockMessage } from '../../src/presentation/Hud';

it('tells the player the exact gold deficit when standing in a locked exit', () => {
    const state = createState(firstBurrow);
    const atExit = { ...state, player: { ...state.player, position: { x: 13 * 32 + 16, y: 25 * 32 + 20 } }, levelGoldCollected: 18 };
    expect(exitLockMessage(atExit)).toBe('Exit locked · Find 2 more gold');
    expect(exitLockMessage({ ...atExit, levelGoldCollected: firstBurrow.treasureQuota })).toBeNull();
    expect(exitLockMessage(state)).toBeNull();
});
