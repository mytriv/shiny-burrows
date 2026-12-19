import {expect, it} from 'vitest';
import {lockCandidate} from '../../src/presentation/phaser/DirectionLock';

it('requires a deliberate swipe along one axis and tolerates a small retreat before release',()=>{
    for(const sign of [-1,1]){
        expect(lockCandidate(95*sign,0,false)).toBe(false);
        expect(lockCandidate(0,96*sign,false)).toBe(true);
        expect(lockCandidate(96*sign,30,false)).toBe(true);
        expect(lockCandidate(80*sign,0,true)).toBe(true);
        expect(lockCandidate(0,77*sign,true)).toBe(false);
        expect(lockCandidate(110*sign,100,false)).toBe(false);
        expect(lockCandidate(100,110*sign,true)).toBe(false);
    }
});
