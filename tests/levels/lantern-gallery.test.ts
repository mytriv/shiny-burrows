import archive from './archive-fixtures.json';
import { expect, it, vi } from 'vitest';
import type { Object3D, InstancedMesh } from 'three';
import { enter, journal, mines, type Mine } from '../../src/core/expedition';
import { ladderStep, LanternGallery } from '../../src/presentation/three/LanternGallery';
vi.mock('../../src/presentation/three/Art', () => ({ images: { surface: {} } }));
it('builds geometry across all 42 mines without writing simulation state', () => {
    const gallery = new LanternGallery();
    const seen = new Set<number>();
    let frames = 0;
    const gpu = { render(scene: Object3D) {
            frames++;
            for (const mesh of scene.children) {
                if (!('instanceMatrix' in mesh))
                    continue;
                const instances = mesh as InstancedMesh;
                if (instances.count > instances.instanceMatrix.count)
                    throw Error('Instance overflow');
                for (let i = 0; i < instances.count * 16; i++)
                    if (!Number.isFinite(instances.instanceMatrix.array[i]))
                        throw Error('Non-finite mesh transform');
            }
        } };
    for (const mine of [...mines,...archive] as Mine[]) {
        const s = enter(mine, journal());
        // Exercise the full set of visuals, including resources beneath fog.
        s.fog.fill(2);
        const before = JSON.stringify(s);
        for (let top = 0; top < mine.h; top += 7)
            for (let left = 0; left < mine.w; left += 10) {
                gallery.render(gpu, mine, s, left, top, 10, 7, s.at % mine.w, Math.floor(s.at / mine.w));
            }
        seen.add(mine.id);
        expect(JSON.stringify(s)).toEqual(before);
    }
    expect(seen.size).toBe(42);
    expect(frames).toBeGreaterThan(42);
});

it('keeps one diagonal pair on the same rung during each transfer in both directions', () => {
    for (const direction of [-1, 1]) {
        for (let n = 0; n < 9; n++) {
            const rung = -18 + direction * n;
            const planted = rung & 1;
            for (let frame = 0; frame <= 20; frame++) {
                const t = direction > 0 ? frame / 20 : 1 - frame / 20;
                const row = -(rung + t + .5) / 3;
                const fixed = ladderStep(row, planted);
                expect(fixed.y).toBeCloseTo(rung / 3);
                expect(fixed.lift).toBeCloseTo(0);
                const moving = ladderStep(row, 1 - planted);
                if (frame === 10) expect(moving.lift).toBeCloseTo(1);
                if (frame === 0 || frame === 20)
                    expect(moving.y).toBeCloseTo((rung + 2*t - 1) / 3);
            }
        }
    }
});

it('faces the shaft while hanging and turns back on dismount without changing the run', () => {
    const gallery = new LanternGallery();
    const m = mines[0];
    if (!m) throw Error('Missing first mine');
    const s = enter(m, journal());
    s.at = m.w * 5 + 2;
    s.rung[s.at] = s.rung[s.at + m.w] = 1;
    s.action = 'idle';
    const gpu = {render: vi.fn()};
    const draw = () => {
        const before = JSON.stringify(s);
        gallery.render(gpu,m,s,0,2,6,7,2,5);
        expect(JSON.stringify(s)).toEqual(before);
    }
    draw();
    const {mole, feet, paws} = gallery['hero'];
    expect(Math.abs(mole.rotation.y)).toBeCloseTo(Math.PI);
    for (const foot of feet) expect(mole.position.y + foot.position.y * mole.scale.y).toBeCloseTo(-5 - 1/3 + .041);
    for (const paw of paws) expect(mole.position.y + (paw.position.y + .65) * mole.scale.y).toBeCloseTo(-5);
    s.rung[s.at + m.w] = 0;
    s.tick += 10;
    draw();
    expect(Math.abs(mole.rotation.y)).toBeCloseTo(.81);
    expect(feet.every(foot => foot.position.length() === 0)).toBe(true);
});
