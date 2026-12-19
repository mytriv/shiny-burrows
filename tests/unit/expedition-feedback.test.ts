import {afterEach,expect,it,vi} from 'vitest';
import {Preferences} from '../../src/platform/preferences';
import {Feedback} from '../../src/presentation/three/Feedback';
import {enter,journal,mines} from '../../src/core/expedition';
import balance from '../../scripts/campaign-balance.json';

afterEach(()=>{ vi.unstubAllGlobals(); });

it('restores hosted mix settings safely, including legacy saves',()=>{
    vi.stubGlobal('location',{search:''});
    vi.stubGlobal('matchMedia',()=>({matches:true}));
    const prefs = new Preferences(true);
    prefs.restore({sound:false});
    expect(prefs.get('motion')).toBe(false);
    expect(prefs.volume('musicVolume')).toBe(45);
    prefs.restore({musicVolume:125,effectsVolume:-3,particles:false,music:false});
    expect(prefs.snapshot()).toMatchObject({musicVolume:100,effectsVolume:0,sound:false,music:false,particles:false});
    prefs.restore({musicVolume:NaN,effectsVolume:'100'});
    expect(prefs.volume('musicVolume')).toBe(100);
    expect(prefs.volume('effectsVolume')).toBe(0);
});

it('limits particles and discards hidden, expired and previous-run bursts',()=>{
    const mine=mines.find(m=>m.menu);
    if (!mine) throw Error('Missing campaign');
    const s=enter(mine,journal()), fx=new Feedback();
    const ctx = {save:vi.fn(),restore:vi.fn(),beginPath:vi.fn(),arc:vi.fn(),fill:vi.fn()} as unknown as CanvasRenderingContext2D;
    for (let i=0;i<30;i++) fx.add(s,s.at,'step');
    fx.add(s,s.at+mine.w*6,'step');
    fx.draw(ctx,s,mine.w,1);
    expect(ctx.fill).toHaveBeenCalledTimes(17*4);
    fx.draw(ctx,s,mine.w,30);
    fx.add(s,s.at,'step');
    fx.draw(ctx,enter(mine,journal()),mine.w,1);
    fx.draw(ctx,s,mine.w,1);
    expect(ctx.fill).toHaveBeenCalledTimes(17*4);
});

it('preserves the economy, ore, objectives and hazards of each difficulty slot',()=>{
    expect(mines.length).toBe(balance.length);
    for(const rule of balance){
        const m=mines.find(m=>m.index===rule.index);
        if(!m) throw Error('Missing mine '+rule.index);
        const {counts,hints,shadows,...economy}=rule;
        expect(m).toMatchObject(economy);
        expect(m.sight.filter(v=>v.tag).length).toBeLessThanOrEqual(hints);
        expect(m.sight.filter(v=>!v.tag).length).toBeLessThanOrEqual(shadows);
        const s=enter(m,journal());
        for(const t of [31,32,33,34,35,36,37,38,39,40,48,49,50,51,54]){
            expect(s.front.filter(v=>v===t).length,m.title).toBe(Reflect.get(counts,String(t))??0);
        }
        expect(s.gas.filter(Boolean).length).toBe(Reflect.get(counts,'24')??0);
        expect(new Set(s.lost).size).toBe(m.goals.rescueCount);
    }
});
