import * as T from 'three';
type Paint = T.Material | string;
export function createMole(scene: T.Object3D, compact = false) {
    const paints = new Map<string, T.Material>();
    const sphere = new T.SphereGeometry(1, compact ? 14 : 24, compact ? 10 : 16);
    const glossy = (color: string, roughness = .3) => new T.MeshStandardMaterial({ color, roughness });
    const bright = (color: string) => new T.MeshBasicMaterial({ color });
    function group(parent: T.Object3D, x: number, y: number, z: number) {
        const g = new T.Group();
        g.position.set(x, y, z);
        parent.add(g);
        return g;
    }
    function put(parent: T.Object3D, geo: T.BufferGeometry, c: Paint, x: number, y: number, z: number) {
        if (typeof c === 'string' && !paints.has(c))
            paints.set(c, glossy(c, .72));
        const obj = new T.Mesh(geo, typeof c === 'string' ? paints.get(c) : c);
        obj.position.set(x, y, z);
        obj.castShadow = obj.receiveShadow = true;
        parent.add(obj);
        return obj;
    }
    function ball(parent: T.Object3D, c: Paint, x: number, y: number, z: number, a: number, b: number, d: number) {
        const obj = put(parent, sphere, c, x, y, z);
        obj.scale.set(a, b, d);
        return obj;
    }
    function rod(parent: T.Object3D, c: Paint, a: T.Vector3Tuple, b: T.Vector3Tuple, r: number, r2: number, n: number) {
        const obj = put(parent, new T.CylinderGeometry(r2, r, b[2] - a[2], compact ? 18 : n), c, a[0], a[1], (a[2] + b[2]) / 2);
        obj.rotation.x = Math.PI / 2;
    }
    const eyes: T.Group[] = [], paws: T.Group[] = [], feet: T.Group[] = [];
    const arms: T.Mesh[] = [], hips: T.Mesh[] = [];
    const mole = group(scene, -.48, .02, .28);
    mole.rotation.y = .72;
    const fur = '#63393c', dark = '#442634', cream = '#ffca94', pink = '#f37c73', hat = glossy('#ffa610'), gold = glossy('#ffbf14'), eye = glossy('#200f1a', .12);
    const body = group(mole, 0, 0, 0);
    ball(body, fur, 0, .81, -.15, .73, .81, .81);
    ball(body, cream, 0, .86, .27, .54, .67, .5);
    ball(body, dark, 0, .64, -.91, .24, .25, .32);
    for (const s of [-1, 1]) {
        hips.push(ball(body, fur, s * .5, .41, -.24, .39, .39, .48));
        const foot = group(body, 0, 0, 0);
        feet.push(foot);
        ball(foot, pink, s * .5, .164, .045, .36, .17, .45);
        for (let i = -1; i <= 1; i++)
            ball(foot, pink, s * .5 + i * .17, .136, .395 - Math.abs(i) * .047, .118, .112, .175);
        const paw = group(body, 0, 0, 0);
        paws.push(paw);
        const arm = ball(paw, fur, s * .64, .91, .23, .27, .46, .29);
        arm.rotation.x = .64;
        arms.push(arm);
        ball(paw, pink, s * .63, .711, .516, .241, .205, .215);
        for (let i = -1; i <= 1; i++)
            ball(paw, '#ff9b84', s * .63 + i * .125, .68, .654, .078, .132, .105);
    }
    const head = group(body, 0, 1.66, .15);
    ball(head, fur, 0, 0, 0, .875, .75, .799);
    ball(head, cream, 0, -.265, .48, .626, .434, .485);
    ball(head, dark, 0, -.334, .907, .215, .146, .069);
    ball(head, '#ff786b', 0, -.401, .948, .131, .062, .032);
    ball(head, '#ffad94', 0, -.144, .829, .444, .22, .314);
    const nose = ball(head, glossy('#e75f56'), 0, -.087, 1.113, .204, .155, .132);
    for (const s of [-1, 1]) {
        ball(head, '#872d32', s * .079, -.078, 1.228, .043, .052, .022);
        ball(head, fur, s * .819, .079, 0, .168, .213, .143);
        ball(head, '#f77c64', s * .864, .069, .083, .103, .119, .078);
        const lid = group(head, 0, .07, 0);
        eyes.push(lid);
        ball(lid, '#fff6dc', s * .359, 0, .698, .164, .222, .101);
        ball(lid, eye, s * .35, -.007, .76, .129, .19, .087);
        ball(lid, bright('#ffffff'), s * .35 - .043, .064, .837, .045, .048, .025);
        ball(head, '#ed7966', s * .589, -.145, .575, .122, .052, .042).rotation.y = s * .68;
    }
    const helmet = group(head, 0, .308, 0);
    helmet.rotation.x = -.075;
    put(helmet, new T.SphereGeometry(.925, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), hat, 0, 0, 0).scale.y = .778;
    ball(helmet, hat, 0, .014, .089, 1.005, .087, 1.06);
    ball(helmet, gold, 0, .3, 0, .147, .471, .884);
    rod(helmet, dark, [0, .253, .816], [0, .253, 1.015], .305, .309, 36);
    rod(helmet, hat, [0, .253, 1.015], [0, .253, 1.075], .254, .258, 36);
    ball(helmet, bright('#fff9ca'), 0, .253, 1.08, .208, .208, .054);
    function expression(seconds: number) {
        const blink = Math.max(0, 1 - Math.abs(seconds % 3.8 - 3.2) / .105);
        for (const lid of eyes) lid.scale.y = 1 - .95 * blink;
        const sniff = Math.max(0, Math.sin(seconds*2)) * Math.sin(seconds*19);
        nose.scale.y = .155 + .012 * sniff;
        nose.position.z = 1.113 + .015 * sniff;
    }
    return { mole, head, body, helmet, gold, paws, feet, arms, hips, expression };
}
