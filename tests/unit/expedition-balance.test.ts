import {it,expect} from 'vitest';
import {buy, cancelDig, enter, journal, mines, purchasePreview, tick, tile, type Mine} from '../../src/core/expedition';
import {returnRoute, staminaWarning} from '../../src/core/returnRoute';

function setup() {
    const m = mines[0] as Mine, j = journal(), s = enter(m,j);
    s.at = s.target = s.from = m.w*9+4;
    s.base.fill(44);
    s.front.fill(-1);
    s.fog.fill(0);
    for(let i=0;i<=6;i++){
        const p = s.at-i*m.w;
        s.fog[p] = 2;
        s.base[p] = 4;
    }
    return {m,j,s};
}
it('charges gas on entry, keeps partial strides, and accounts for boots',()=>{
    const {m,j,s}=setup();
    s.steps=4;
    s.gas[s.at-m.w]=1;
    const before = JSON.stringify(s);
    expect(returnRoute(m,s,j)).toMatchObject({steps:6,cost:2});
    j.upgrades[1]=1;
    const route = returnRoute(m,s,j);
    expect(route?.cost).toBe(2);
    expect(JSON.stringify(s)).toBe(before);
    s.gas.fill(0);
    expect(returnRoute(m,s,j)?.cost).toBe(1);
    j.upgrades[1]=0;
    s.energy=2;
    expect(staminaWarning(m,s,returnRoute(m,s,j))).toContain('May run out');
    s.energy=4;
    expect(staminaWarning(m,s,returnRoute(m,s,j))).toContain('Head up');
    s.energy=10;
    expect(staminaWarning(m,s,returnRoute(m,s,j))).toBe('');
    for(let step=0;step<6;step++){
        tick(m,s,j,-m.w);
        while(s.left) tick(m,s,j);
    }
    expect(s.energy).toBe(8);
    expect(returnRoute(m,s,j)).toBeUndefined();
});
it('does not use unrevealed terrain, lava, live blasts, enemies or falling tunnels',()=>{
    const {m,j,s}=setup(), p=s.at-2*m.w;
    for(const fog of [-1,0,1]){
        s.fog[p]=fog;
        expect(returnRoute(m,s,j)).toBeUndefined();
    }
    s.fog[p]=2;
    s.base[p]=51;
    expect(returnRoute(m,s,j)).toBeUndefined();
    s.base[p]=9;
    s.actors.push({at:p,kind:0});
    expect(returnRoute(m,s,j)).toBeUndefined();
    s.actors=[];
    s.fuses.push({at:s.at,due:60,area:[p]});
    expect(returnRoute(m,s,j)).toBeUndefined();
    s.fuses=[];
    s.warnings.push({at:p,due:30});
    expect(returnRoute(m,s,j)).toBeUndefined();
    s.warnings=[];
    expect(returnRoute(m,s,j)?.cells).toContain(p);
});
it('selects a longer dry route and avoids lateral slides on known ice',()=>{
    const {m,j,s}=setup();
    const p=s.at-m.w;
    s.gas[p]=1;
    s.gas[p-m.w]=1;
    for(let i=0;i<=6;i++){
        const q=s.at+1-i*m.w;
        s.base[q]=9; s.fog[q]=2;
    }
    expect(returnRoute(m,s,j)?.cells[1]).toBe(s.at+1);
    s.base[s.at+1+m.w]=54;
    s.fog[s.at+1+m.w]=2;
    expect(returnRoute(m,s,j)?.cells[1]).toBe(p);
});
it('previews real discounted costs without charging, and ignores free or safe purchases',()=>{
    const m=mines[0] as Mine,j=journal(),s=enter(m,j);
    s.money=4100;
    s.price=50;
    expect(purchasePreview(m,s,j,7)).toBeUndefined();
    s.price=100;
    expect(purchasePreview(m,s,j,7)).toEqual({cost:200,balance:3900,before:1,after:0});
    expect(s.money).toBe(4100);
    s.supply=true;
    expect(purchasePreview(m,s,j,7)).toBeUndefined();
});
it('previews permanent upgrades, then enforces the one-upgrade limit',()=>{
    const m=mines[28] as Mine,j=journal(),s=enter(m,j);
    s.at=3*m.w+Math.floor(m.w/2);
    s.money=80000;
    expect(purchasePreview(m,s,j,8)).toMatchObject({cost:25000,balance:55000,before:3,after:2});
    expect(buy(m,s,j,8)).toBe(true);
    expect(s.money).toBe(55000);
    expect(buy(m,s,j,9)).toBe(false);
});
it.each([30,31,40,43,48,49,50,53,54,57])('aborts tile %i on the last tick without a partial reward or turn',t=>{
    const {m,j,s}=setup();
    const p=s.at+1;
    s.front[p]=t;
    s.ore[p]=t===31?1:0;
    const before=structuredClone(s);
    tick(m,s,j,1);
    expect(s.action).toBe('dig');
    while(s.left>1)tick(m,s,j);
    expect(cancelDig(s)).toBe(true);
    expect(s).toEqual({...before,tick:s.tick});
    expect(tile(s,p)).toBe(t);
    expect(cancelDig(s)).toBe(false);
    tick(m,s,j,1);
    while(s.left)tick(m,s,j);
    expect(s.turn).toBe(1);
});
it('leaves climbs and independent fuse countdowns alone',()=>{
    const {m,j,s}=setup();
    tick(m,s,j,-m.w);
    expect(cancelDig(s)).toBe(false);
    while(s.left)tick(m,s,j);
    s.front[s.at+1]=30;
    s.fuses.push({at:s.at,due:s.tick+10,area:[s.at-1]});
    tick(m,s,j,1);
    expect(cancelDig(s)).toBe(true);
    for(let i=0;i<9;i++)tick(m,s,j);
    expect(s.fuses).toHaveLength(0);
});
