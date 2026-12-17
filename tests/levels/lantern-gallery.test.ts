import { expect, it, vi } from 'vitest';
import type { Object3D, InstancedMesh } from 'three';
import { enter, journal, mines } from '../../src/core/expedition';
import { LanternGallery } from '../../src/presentation/three/LanternGallery';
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
    for (const mine of mines) {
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
