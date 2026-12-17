import { Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Texture } from 'three';
import { SIN } from './coordinates';

// Pixel rectangles are independent of grid size. Each sprite has a foot anchor.
export const items = {
    coin: [62, 52, 301, 304], blue: [447, 49, 345, 332], violet: [873, 32, 326, 350],
    chest: [17, 404, 387, 384], bag: [458, 435, 329, 348], ore: [849, 480, 374, 272],
    rock: [39, 856, 344, 361], ladder: [514, 876, 222, 314], exit: [826, 833, 421, 388],
} as const;
export const poses = {
    idle: [76, 63, 303, 302], step: [470, 62, 302, 307], run: [886, 63, 287, 307],
    ready: [74, 478, 288, 287], reach: [440, 462, 362, 302], down: [881, 509, 295, 266],
    climb: [91, 830, 246, 372], pull: [485, 829, 274, 373], cheer: [872, 821, 311, 380],
} as const;

export const images = { earth: new Image(), items: new Image(), mole: new Image(), surface: new Image() };
export async function loadArt() {
    await Promise.all(Object.entries(images).map(([name, image]) => {
        image.src = new URL('art/' + name + '.png', document.baseURI).href;
        return image.decode();
    }));
}
export function texture(image: HTMLImageElement) {
    const t = new Texture(image);
    t.colorSpace = SRGBColorSpace;
    t.needsUpdate = true;
    return t;
}
export function frame(sheet: HTMLImageElement, [x, y, w, h]: readonly [number, number, number, number]) {
    const g = new PlaneGeometry(1, 1), uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (x + uv.getX(i) * w) / sheet.width, 1 - (y + (1 - uv.getY(i)) * h) / sheet.height);
    }
    return g;
}
export function spriteMaterial(map: Texture) {
    return new MeshBasicMaterial({ map, transparent: true, depthWrite: false, alphaTest: .015 });
}
// Counter the elevation's parallax so a prop stays exactly on its contact cell.
export function position(mesh: Mesh, x: number, y: number, z: number, w: number, h: number, angle = 0) {
    mesh.position.set(x, -y + z * SIN, z);
    mesh.scale.set(w, h, 1);
    mesh.rotation.z = angle;
    mesh.renderOrder = z;
}
