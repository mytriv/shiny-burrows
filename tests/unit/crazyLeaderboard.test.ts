import {describe,expect,it,vi} from 'vitest';
import {submitMineScore} from '../../src/platform/crazyLeaderboard';

describe('CrazyGames weekly mine score',()=>{
    const key=btoa('x'.repeat(32));
    it('skips missing configuration and unavailable SDK methods',async()=>{
        const submitScore=vi.fn();
        expect(await submitMineScore({submitScore},undefined,5000)).toBe(false);
        expect(await submitMineScore(undefined,key,5000)).toBe(false);
        expect(await submitMineScore({},key,5000)).toBe(false);
        await expect(submitMineScore({submitScore},btoa('short'),5000)).rejects.toThrow();
        expect(submitScore).not.toHaveBeenCalled();
    });
    it('rejects invalid scores and submits each eligible replay with a fresh IV',async()=>{
        const submitScore=vi.fn();
        for(const score of [0,-5,1.5,NaN,Infinity,1000000001]){
            expect(await submitMineScore({submitScore},key,score)).toBe(false);
        }
        for(let i=0;i<2;i++) expect(await submitMineScore({submitScore},key,20000)).toBe(true);
        expect(submitScore).toHaveBeenCalledTimes(2);
        const entries=submitScore.mock.calls.map(([entry])=>entry);
        expect(entries[0].score).toBe(20000);
        expect(entries[0].encryptedScore).not.toBe(entries[1].encryptedScore);
    });
});
