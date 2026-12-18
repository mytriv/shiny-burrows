import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createMole } from './LanternMole';
export function mineBackdrop(parent, motion) {
    const scene = new T.Scene(), camera = new T.OrthographicCamera(-6, 6, 4, -4, .1, 80);
    const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    parent.appendChild(renderer.domElement);
    scene.background = new T.Color(0x28182f);
    scene.fog = new T.Fog(0x392239, 22, 32);
    let seed = 17;
    const R = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296), pick = a => a[Math.floor(R() * a.length)];
    function group(parent, x, y, z) { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; }
    const materials = new Map();
    function material(color) {
        if (typeof color !== 'string')
            return color;
        if (!materials.has(color))
            materials.set(color, new T.MeshStandardMaterial({ color, roughness: .72 }));
        return materials.get(color);
    }
    const glossy = (color, r = .3) => new T.MeshStandardMaterial({ color, roughness: r });
    const bright = color => new T.MeshBasicMaterial({ color });
    function put(g, geo, c, x, y, z) { const mesh = new T.Mesh(geo, material(c)); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh; }
    const sphere = new T.SphereGeometry(1, 24, 16), stone = new T.DodecahedronGeometry(1), peb = new T.IcosahedronGeometry(1, 0);
    function shape(g, geo, c, x, y, z, a, b, d) { const o = put(g, geo, c, x, y, z); o.scale.set(a, b, d); return o; }
    const ball = (g, ...args) => shape(g, sphere, ...args);
    const rock = (g, ...args) => shape(g, stone, ...args);
    const boxes = new Map();
    function box(g, c, x, y, z, w, h, d, r = .055) {
        const key = [w, h, d, r].join('/');
        if (!boxes.has(key))
            boxes.set(key, new RoundedBoxGeometry(w, h, d, 1, r));
        return put(g, boxes.get(key), c, x, y, z);
    }
    function rod(g, c, a, b, r, r2 = r, n = 12) { const A = new T.Vector3(...a), B = new T.Vector3(...b), v = B.clone().sub(A); const m = put(g, new T.CylinderGeometry(r2, r, v.length(), n), c, ...A.lerp(B, .5).toArray()); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()); return m; }
    function light(g, x, y, z, color, power, range) { let l = new T.PointLight(color, power, range, 1.7); l.position.set(x, y, z); g.add(l); return l; }
    function halo(g, x, y, z, c, size, opacity = .55) { const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128; let ctx = canvas.getContext('2d'), grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64); grad.addColorStop(0, 'white'); grad.addColorStop(.24, '#ffffff70'); grad.addColorStop(1, '#ffffff00'); ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128); let o = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(canvas), color: c, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending })); o.position.set(x, y, z); o.scale.setScalar(size); g.add(o); return o; }
    scene.add(new T.HemisphereLight(0xffe6ee, 0xcd8296, 1.34));
    const sun = new T.DirectionalLight(0xffdb9c, 2.25);
    sun.position.set(-4, 8, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, far: 32 });
    sun.shadow.normalBias = .018;
    sun.shadow.bias = -.0003;
    scene.add(sun);
    const rim = new T.DirectionalLight(0x9ddfff, 2.8);
    rim.position.set(1, 4, -5);
    scene.add(rim);
    // Recessed gallery with multiple depths of stone.
    const wall = ['#463248', '#513449', '#50364e', '#463046', '#614257'];
    box(scene, '#301e33', 0, 1, -5.7, 32, 20, 1);
    for (let y = -1; y < 9; y++)
        for (let i = -9; i <= 9; i++) {
            let x = i * 1.25 + (y % 2) * .61;
            let o = rock(scene, pick(wall), x, y * .94, -4.75 + R() * .33, .99 + R() * .4, .86 + R() * .38, .7 + R() * .5);
            o.rotation.set(R(), R(), R());
        }
    for (let i = 0; i < 60; i++) {
        const x = R() * 20 - 10, z = -3.3 + R() * 3;
        rock(scene, pick(wall), x, .04, z, .2 + R() * .7, .15 + R() * .48, .4).rotation.z = R();
    }
    const earth = ['#9c5035', '#a05739', '#8a4432', '#914832', '#ab593c'];
    function soil(x, y, z, w, h, d, top = false) {
        const g = group(scene, x, y, z);
        const col = pick(earth);
        box(g, col, 0, 0, 0, w, h, d, .16);
        if (top)
            box(g, '#c07848', 0, h * .5 - .058, 0, w + .02, .16, d + .018, .075);
        for (let k = 0; k < 11; k++) {
            let a = (R() - .5) * (w - .26), b = (R() - .5) * (h - .28), s = .025 + R() * .105;
            const p = rock(g, pick(['#66312a', '#783824', '#cf7950', '#b66642']), a, b, d / 2 - .012, s * 1.45, s * .74, s * .52);
            p.rotation.z = R() - .5;
        }
        return g;
    }
    for (let j = 0; j < 4; j++)
        for (let i = -7; i <= 7; i++)
            soil(i * 1.57 + (j % 2) * .73, -.69 - j * 1.35, -1, 1.56, 1.35, 5.1, j === 0);
    for (let i = -7; i <= 7; i++) {
        soil(i * 1.58, 5.36, -1, 1.59, 1.55, 4.6);
        for (let k = 0; k < 3; k++)
            rock(scene, pick(earth), i * 1.57 + R(), 4.62, -.3 + R(), .46, .18 + R() * .38, .58);
    }
    for (const side of [-1, 1])
        for (let i = 0; i < 4; i++)
            for (let j = 0; j < 4; j++)
                soil(side * (5.64 + i * 1.52), .68 + j * 1.34, -.88, 1.54, 1.35, 4.75);
    const wood = '#9a522a', bark = '#673322', band = '#484052', brass = '#ffc259';
    function timber(x, y, z, w, h, d) {
        const g = group(scene, x, y, z);
        box(g, wood, 0, 0, 0, w, h, d, .07);
        for (let i = 0; i < 5; i++) {
            let len = .16 + .62 * R(), u = R() - .5, v = R() - .5;
            box(g, i % 2 ? bark : '#cd7941', u * w * (w > h ? .32 : .7), v * h * (h > w ? .32 : .7), d / 2, w > h ? w * len : .017, h > w ? h * len : .018, .014, .006);
        }
        return g;
    }
    for (let x of [-4.26, 4.32]) {
        timber(x, 2.06, -.6, .48, 4.15, .62);
        for (let y of [.29, 3.54]) {
            box(scene, band, x, y, -.6, .54, .25, .68);
            ball(scene, brass, x, y, -.24, .056, .056, .03);
        }
        const side = Math.sign(x);
        timber(x - .53 * side, 3.42, -.62, .31, 1.55, .46).rotation.z = side * .79;
    }
    timber(0, 4.04, -.61, 10.1, .48, .68);
    for (let x of [-4.26, 4.32]) {
        box(scene, band, x, 4.04, -.61, .37, .53, .74);
        for (let y of [3.91, 4.18])
            ball(scene, brass, x, y, -.22, .058, .058, .032);
    }
    const ladder = group(scene, -1.98, 0, -1.34);
    ladder.rotation.z = -.055;
    for (let x of [-.49, .49])
        timberRail(x);
    function timberRail(x) { box(ladder, '#b66a36', x, 2.48, 0, .17, 5.1, .22); }
    for (let i = 0; i < 10; i++) {
        let y = .33 + i * .51;
        box(ladder, '#df9952', 0, y, .12, 1.24, .145, .16);
        for (let x of [-.49, .49])
            ball(ladder, bark, x, y, .204, .039, .039, .023);
    }
    function lamp(x, y, z) {
        rod(scene, bark, [x, y + .36, z], [x, 3.84, z], .024);
        put(scene, new T.TorusGeometry(.117, .025, 8, 20), band, x, y + .35, z);
        rod(scene, bright('#fff0a0'), [x, y - .21, z], [x, y + .2, z], .17, .17);
        for (let d of [-1, 1]) {
            rod(scene, band, [x, y + .22 * d - .047, z], [x, y + .22 * d + .047, z], .255, .227);
            rod(scene, band, [x + d * .16, y - .2, z + .095], [x + d * .16, y + .2, z + .095], .025);
        }
        light(scene, x, y, z + .38, 0xff8828, 5.8, 4.5);
        halo(scene, x, y, z + .29, '#ff9428', 2.45);
    }
    lamp(-1.72, 2.65, .08);
    lamp(1.76, 2.92, -.1);
    // Mole
    function shade(x, z, w, d) {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 128;
        const ctx = cv.getContext('2d'), grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        grad.addColorStop(0, '#1b0814e0');
        grad.addColorStop(.52, '#1b08148f');
        grad.addColorStop(1, '#1b081400');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
        const m = put(scene, new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }), x, .036, z);
        m.rotation.x = -Math.PI / 2;
        m.castShadow = false;
    }
    shade(-.16, .3, 2.1, 1.52);
    shade(-3.52, .62, 1.7, .98);
    shade(3.43, .5, 3.8, 1.98);
    light(scene, -.7, 1.6, 3.2, 0xffd0ae, 2.2, 5);
    const { mole, head, helmet, gold, paws, expression } = createMole(scene);
    const cream = '#ffca94';
    halo(helmet, 0, .253, 1.16, '#ffe182', 1.45, .65);
    light(helmet, .1, .25, 1.42, 0xffcf6a, 1.1, 3);
    const vein = group(scene, 2.73, 0, .38);
    const ore = glossy('#ffb40b', .26);
    for (const [x, y, z, r] of [[0, .66, 0, 1.05], [.91, 1.34, -.6, 1.04], [.84, .49, .21, .78], [-.81, .35, .1, .65], [.5, 1.61, -.3, .58]]) {
        const o = rock(vein, '#635065', x, y, z, r, r * .9, r * .83);
        o.rotation.set(R(), R(), R());
        for (let i = 0; i < 6; i++) {
            const a = i * 2.39, b = Math.sqrt(i / 6) * .74;
            let p = rock(vein, i % 3 ? ore : gold, x + r * b * Math.sin(a), y + r * b * Math.cos(a), z + r * (.79 - b * b * .6), .14 + R() * .22, .16 + R() * .15, .15 + R() * .125);
            p.rotation.set(R(), R(), R());
        }
    }
    light(scene, 2.52, 1.32, 1.71, 0xffb019, 3.4, 3);
    function crystal(x, y, z, h, tilt) {
        let g = group(scene, x, y, z);
        g.rotation.z = tilt;
        rod(g, '#20baca', [0, 0, 0], [0, h * .8, 0], h * .137, h * .178, 6);
        rod(g, '#7cfff6', [0, h * .8, 0], [0, h, 0], h * .178, 0, 6);
    }
    for (let [x, z, h] of [[1.14, -1.89, 1.8], [-4.42, .22, .79], [-1.52, -2.36, 1.24]]) {
        crystal(x, 0, z, h, .18);
        crystal(x + .14, 0, z + .19, h * .79, -.4);
        crystal(x - .2, 0, z + .23, h * .57, .61);
        light(scene, x, h * .62, z + .55, 0x21f7ff, 3.7, 3.9);
        halo(scene, x, h * .58, z + .44, '#33fbff', h * 1.73, .24);
    }
    for (let [x, z, h] of [[-1.52, .62, .75], [-1.16, .87, .49], [-3.88, .8, .39], [1.76, .48, .37]]) {
        const g = group(scene, x, 0, z);
        g.scale.setScalar(h);
        g.rotation.z = R() * .5 - .25;
        ball(g, cream, 0, .34, 0, .166, .39, .166);
        ball(g, '#ee4830', 0, .722, 0, .49, .35, .49);
        ball(g, cream, 0, .59, 0, .47, .108, .47);
        for (let i = 0; i < 7; i++)
            ball(g, '#ffeabb', .376 * Math.sin(i * 1.8), .926, .376 * Math.cos(i * 1.8), .079, .054, .072);
    }
    for (let i = 0; i < 66; i++) {
        const x = R() * 10 - 5, z = R() * 1.7 - .41;
        if (Math.abs(x + .4) < 1.17)
            continue;
        const r = R() * .121 + .027;
        rock(scene, i % 9 === 1 ? gold : pick(['#7a3d32', '#714336', '#9b6447', '#653434']), x, .049, z, r * 1.34, r * .66, r).rotation.y = R() * 4;
    }
    const dust = [];
    for (let i = 0; i < 65; i++) {
        const o = shape(scene, peb, bright('#ffdc80'), R() * 10 - 5, R() * 4, -3 + R() * 3.2, .015, .015, .015);
        dust.push(o);
    }
    for (let i = -5; i <= 5; i++) {
        soil(i * 1.58 + .76, 6.9, -1, 1.59, 1.55, 4.6);
        soil(i * 1.58, 8.44, -1, 1.59, 1.55, 4.6);
        soil(i * 1.57, -6.09, -1, 1.56, 1.35, 5.1);
    }
    // Batch static terrain by geometry. Keep the mole, lights and dust independent.
    scene.updateMatrixWorld(true);
    const batches = new Map();
    for (const root of scene.children) {
        if (root === mole)
            continue;
        root.traverse(o => {
            if (!o.isMesh || o.material.roughness !== .72)
                return;
            if (!batches.has(o.geometry))
                batches.set(o.geometry, []);
            batches.get(o.geometry).push(o);
        });
    }
    for (const [geo, list] of batches) {
        if (list.length < 3)
            continue;
        const batch = new T.InstancedMesh(geo, material('#ffffff'), list.length);
        list.forEach((o, i) => {
            batch.setColorAt(i, o.material.color);
            batch.setMatrixAt(i, o.matrixWorld);
            o.removeFromParent();
        });
        batch.castShadow = batch.receiveShadow = true;
        scene.add(batch);
    }
    mole.position.x = -.15;
    mole.rotation.y = .35;
    camera.position.set(0, 5.6, 20);
    camera.lookAt(0, 1.22, 0);
    let request = 0, last = -1, paused = false;
    function resize() {
        const w = parent.clientWidth, h = parent.clientHeight;
        if (!w || !h || paused)
            return;
        const wide = w / h > 1.12;
        const height = wide ? Math.max(4.95, w / h * 3.1) : Math.max(8.48, 3.8 * h / w);
        const width = height * w / h;
        const offset = wide ? Math.min(width * .23, 4) : 0;
        Object.assign(camera, { left: -width / 2 - offset, right: width / 2 - offset, top: height / 2, bottom: -height / 2 });
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(1500000 / (w * h))));
        renderer.setSize(w, h, false);
        renderer.render(scene, camera);
    }
    const motes = dust.map(dot => dot.position.y);
    function animate(time) {
        if (paused)
            return;
        request = requestAnimationFrame(animate);
        if (!motion() || Math.round(time * 60 / 1000) === last)
            return;
        last = Math.round(time * 60 / 1000);
        const seconds = time / 1000;
        expression(seconds);
        const wave = Math.max(0, Math.sin(seconds * .95)) ** 6;
        head.rotation.y = .12 * Math.sin(seconds * 1.15) - .18 * wave;
        helmet.rotation.z = .028 * Math.sin(seconds * 2.4);
        paws[1].position.set(wave * (.29 + .09 * Math.sin(seconds * 13)), wave * .63, wave * .24);
        paws[0].position.y = .035 * Math.sin(seconds * 3);
        head.rotation.z = -.1 + .045 * Math.sin(time * .0017);
        head.position.y = 1.66 + .025 * Math.sin(time * .003);
        dust.forEach((dot, i) => dot.position.y = (motes[i] + time * .00015) % 4);
        renderer.render(scene, camera);
    }
    new ResizeObserver(resize).observe(parent);
    return (stop) => {
        paused = stop;
        cancelAnimationFrame(request);
        if (!paused) {
            resize();
            request = requestAnimationFrame(animate);
        }
    };
}
