import { describe, expect, it } from 'vitest';
import { newCampaign } from '../../src/core/campaign';
import { adventureLevels } from '../../src/content/levels/first-burrow';
import { freshSession, readSession, serializeSession } from '../../src/platform/save';
import { YouTubePlayables, type PlayablesSdk } from '../../src/platform/youtube-playables';

describe('Playables session persistence', () => {
    it('round-trips an in-progress deterministic campaign and rejects corrupt data', () => {
        const session = freshSession(adventureLevels);
        const encoded = serializeSession(session.campaign, session.state);
        const read = readSession(encoded, adventureLevels);
        expect(read.kind).toBe('restored');
        expect(read.session?.campaign).toEqual(session.campaign);
        expect(read.session?.state.player).toEqual(session.state.player);
        expect(read.session?.state.discovered).toEqual(session.state.discovered);
        expect(readSession(encoded.replace('first-burrow', 'unknown-mine'), adventureLevels).kind).toBe('invalid');
        expect(readSession('{broken', adventureLevels).kind).toBe('invalid');
        expect(readSession('', adventureLevels).kind).toBe('empty');
    });

    it('migrates the previous campaign-only save format', () => {
        expect(readSession(JSON.stringify(newCampaign()), adventureLevels).kind).toBe('migrated');
    });
});

describe('YouTube SDK boundary', () => {
    it('keeps standalone web play local and never calls cloud APIs', async () => {
        let writes = 0;
        const sdk = fakeSdk(false, async () => '', async () => { writes++; });
        const host = new YouTubePlayables(sdk);
        expect(host.active).toBe(false);
        expect(await host.loadData()).toEqual({ kind: 'local' });
        expect(await host.saveData('x')).toBe(false);
        expect(writes).toBe(0);
    });

    it('blocks saves until a successful cloud load and passes saves through afterward', async () => {
        const order: string[] = [];
        const host = new YouTubePlayables(fakeSdk(true, async () => { order.push('load'); return ''; }, async value => { order.push('save:' + value); }));
        expect(await host.saveData('early')).toBe(false);
        expect(await host.loadData()).toEqual({ kind: 'loaded', data: '' });
        expect(await host.saveData('valid-snapshot')).toBe(true);
        expect(order).toEqual(['load', 'save:valid-snapshot']);
    });

    it('does not authorize cloud writes when loading fails', async () => {
        let writes = 0;
        const host = new YouTubePlayables(fakeSdk(true, async () => { throw new Error('offline'); }, async () => { writes++; }));
        expect(await host.loadData()).toEqual({ kind: 'error' });
        expect(await host.saveData('must-not-overwrite')).toBe(false);
        expect(writes).toBe(0);
    });
});

function fakeSdk(active: boolean, load: () => Promise<string>, save: (data: string) => Promise<void>): PlayablesSdk {
    return {
        IN_PLAYABLES_ENV: active,
        game: { firstFrameReady() {}, gameReady() {}, loadData: load, saveData: save },
        system: { isAudioEnabled: () => true, onAudioEnabledChange: () => () => undefined, onPause: () => () => undefined, onResume: () => () => undefined },
    };
}
