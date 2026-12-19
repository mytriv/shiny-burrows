import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createMole } from './LanternMole';
import { barrier, depot, passage, tile, type Mine, type Run } from '../../core/expedition';
// One diagonal pair stays planted while the other crosses it. Sampling by
// world height reverses the gait on descent and keeps it continuous across cells.
export function ladderStep(row: number, side: number) {
    const height = -row * 3 - .5;
    const rung = Math.floor(height);
    const t = height - rung;
    if ((rung & 1) === side) return { y: rung / 3, lift: 0 };
    return {
        y: (rung - 1 + 2 * t * t * (3 - 2 * t)) / 3,
        lift: Math.sin(Math.PI * t) ** 2
    };
}

function climbingThrough(s: Run, p: number) {
    return s.action === 'climb' && (s.at === p || s.target === p);
}

// Reuse instance buffers as the camera moves. One draw call per shape and finish.
class Batch {
    private mesh: T.InstancedMesh;
    private pose = new T.Object3D();
    private ink = new T.Color();

    constructor(private scene: T.Scene, geometry: T.BufferGeometry, mat: T.Material) {
        this.mesh = new T.InstancedMesh(geometry, mat, 128);
        this.mesh.count = 0;
        this.mesh.frustumCulled = false;
        this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        scene.add(this.mesh);
    }

    reset() { this.mesh.count = 0; }

    add(color: number, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0, tilt = 0) {
        const i = this.mesh.count;
        if (i === this.mesh.instanceMatrix.count) {
            const old = this.mesh;
            this.mesh = new T.InstancedMesh(old.geometry, old.material, i * 2);
            this.mesh.frustumCulled = false;
            this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
            this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
            this.mesh.setColorAt(0, this.ink);
            if (old.instanceColor)
                this.mesh.instanceColor?.array.set(old.instanceColor.array);
            this.scene.remove(old);
            old.dispose();
            this.scene.add(this.mesh);
        }
        this.pose.position.set(x, y, z);
        this.pose.rotation.set(tilt, 0, angle);
        this.pose.scale.set(w, h, d);
        this.pose.updateMatrix();
        this.mesh.setMatrixAt(i, this.pose.matrix);
        this.mesh.setColorAt(i, this.ink.setHex(color));
        this.mesh.count = i + 1;
    }

    commit() {
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.mesh.instanceColor)
            this.mesh.instanceColor.needsUpdate = true;
    }
}
// Coordinate system: (x, -row, 0) is the centre of a gameplay cell.
// All decoration is deterministic and independent of the simulation's RNG.
export class LanternGallery {
    private scene = new T.Scene();
    private camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 80);
    private matte = new T.MeshStandardMaterial({ roughness: .83 });
    private polished = new T.MeshStandardMaterial({ roughness: .28 });
    private luminous = new T.MeshBasicMaterial();
    private blocks = new Batch(this.scene, new RoundedBoxGeometry(1, 1, 1, 1, .095), this.matte);
    private stones = new Batch(this.scene, new T.DodecahedronGeometry(.56), this.matte);
    private rounds = new Batch(this.scene, new T.SphereGeometry(.5, 12, 8), this.matte);
    private gold = new Batch(this.scene, new T.DodecahedronGeometry(.57), this.polished);
    private gems = new Batch(this.scene, new T.OctahedronGeometry(.5), this.polished);
    private lights = new Batch(this.scene, new T.SphereGeometry(.5, 10, 7), this.luminous);
    private peaks = new Batch(this.scene,new T.ConeGeometry(.5,1,8),this.matte);
    private mist = new Batch(this.scene,new T.IcosahedronGeometry(.5,1),
        new T.MeshStandardMaterial({transparent:true,opacity:.48,depthWrite:false}));
    private batches = [this.blocks, this.stones, this.rounds, this.gold, this.gems, this.lights,this.peaks,this.mist];
    private hero = createMole(this.scene, true);
    private lamp = new T.PointLight(0xffaf50, 2.1, 3.8, 1.8);
    private sky = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({vertexColors:true}));
    private marker = new T.Mesh(new T.TorusGeometry(.61,.095,6,24),new T.MeshBasicMaterial({color:0xffe353}));
    private climbWeight = 0;
    private poseTime = 0;
    private shadow: T.Mesh;
    private stamp = '';
    private run?: Run;
    private readonly tilt = .21;

    private chips = new Batch(this.scene, new T.IcosahedronGeometry(.5), new T.MeshStandardMaterial());
    setMotion(enabled: boolean) { this.motion = enabled; }
    constructor(private motion = true) {
        const blue=new T.Color(0x32b5ec),haze=new T.Color(0xffedb5);
        this.sky.geometry.setAttribute('color',new T.Float32BufferAttribute(
            [blue,blue,haze,haze].flatMap(c=>c.toArray()),3));
        this.scene.add(this.marker);
        this.scene.background = new T.Color(0x201425);
        const sun = new T.DirectionalLight(0xffdeb4, 2.25);
        sun.position.set(-4, 8, 6);
        const rim = new T.DirectionalLight(0x9deaff, 2.4);
        rim.position.set(1, 4, -5);
        this.scene.add(this.sky, sun, rim, new T.HemisphereLight(0xffe6ee, 0xcd8296, 1.28));
        this.hero.mole.scale.setScalar(.374);
        // Keep the light just ahead of the lens as the mole turns, climbs and swings.
        this.hero.helmet.add(this.lamp);
        this.lamp.position.set(0, .253, 1.65);
        const disc = this.shadow = new T.Mesh(new T.CircleGeometry(.42, 24), new T.MeshBasicMaterial({ color: 0x1d0d20, transparent: true, opacity: .45, depthWrite: false }));
        disc.scale.set(2.42, .55, 1);
        disc.position.set(0, .01, -.16);
        this.hero.mole.add(disc);
    }

    private poseLadder(row: number, direction: number) {
        const { mole, body, paws, feet, arms, hips, head } = this.hero;
        const weight = T.MathUtils.smoothstep(this.climbWeight, 0, 1);
        const blend = (from: number, to: number) => T.MathUtils.lerp(from, to, weight);
        this.shadow.visible = weight < .5;
        body.scale.x = 1 - .1 * weight;
        const sway = this.motion ? Math.sin(row * Math.PI * 3) : 0;
        mole.rotation.y = blend(mole.rotation.y, Math.sign(mole.rotation.y) * Math.PI);
        mole.position.z = blend(mole.position.z, .15);
        body.position.y *= 1 - weight;
        body.rotation.z *= 1 - weight;
        body.rotation.x *= 1 - weight;
        head.rotation.x = blend(head.rotation.x, this.motion ? direction * .19 : 0);
        head.position.x = weight * sway * .065;
        const left = ladderStep(row, 0), right = ladderStep(row, 1);
        if (!direction) left.lift = right.lift = 0;
        for (let i = 0; i < 2; i++) {
            const paw = paws[i], foot = feet[i], arm = arms[i], hip = hips[i], side = i ? 1 : -1;
            if (!paw || !foot || !arm || !hip) continue;
            const grip = i ? right : left, step = i ? left : right;
            // Convert rung heights to local coordinates. Fingers hook one rung
            // above the opposite foot, whose sole rests on the top of the wood.
            const localY = (y: number) => (y - mole.position.y) / mole.scale.y;
            paw.position.x = weight * side * (.42 + .08 * grip.lift);
            paw.position.y = blend(paw.position.y, localY(grip.y + 1/3) - .65);
            paw.position.z = blend(paw.position.z, .19 - .25 * grip.lift);
            paw.rotation.x *= 1 - weight;
            foot.position.x = weight * side * (.36 + .05 * step.lift);
            foot.position.y = blend(foot.position.y, localY(step.y + .041));
            foot.position.z = blend(foot.position.z, .29 - .42 * step.lift);
            foot.rotation.x *= 1 - weight;
            // Keep shoulders and haunches attached throughout each reach.
            arm.position.x = side * (.64 - .18 * weight);
            arm.position.y = .91 - .55 * weight * paw.position.y;
            arm.rotation.x = .64 + weight * paw.position.y;
            hip.scale.set(.39 - .06 * weight, .39 - .05 * weight, .48 - .1 * weight);
            hip.position.y = .41 + weight * (.08 + .58 * foot.position.y);
            hip.position.z = -.24 + .16 * weight;
        }
    }

    private ladder(x: number, y: number, surface = false) {
        for (const sign of [-1, 1])
            this.blocks.add(0xb46a32, x + sign * .29, surface ? y - 1/6 : y, -.28, .102, surface ? 1.05 - 1/3 : 1.05, .14);
        for (let i = -1; i <= (surface ? 0 : 1); i++) {
            this.blocks.add(0xf2a456, x, y + i / 3, -.17, .76, .081, .099);
            for (const sign of [-1, 1])
                this.rounds.add(0x623029, x + sign * .29, y + i / 3, -.117, .05, .05, .032);
        }
    }

    private bank(x: number, y: number) {
        const b = this.blocks;
        b.add(0x713625, x, y + .31, -.57, 1.02, 1.59, .48);
        for (let i = 0; i < 6; i++)
            b.add(0x99512e, x, y - .34 + i * .235, -.31, 1, .218, .12);
        b.add(0x402037, x, y + .12, -.2, .72, .74, .15);
        for (const side of [-1, 1]) {
            b.add(0xffbb4e, x + side * .145, y + .14, -.11, .24, .55, .06);
            b.add(0x713625, x + side * .448, y + .23, -.16, .11, 1.26, .17);
        }
        b.add(0x68351d, x, y + .12, -.06, .69, .068, .075);
        b.add(0xda8742, x, y - .21, 0, .86, .094, .28);
        b.add(0x552330, x, y + .77, -.15, 1.02, .52, .45);
        b.add(0xb33e28, x, y + 1.12, -.17, 1.03, .22, .85);
        b.add(0xffb93c, x, y + 1.02, .22, 1.01, .066, .09);
    }

    private arch(x: number, y: number) {
        for (const side of [-1, 1]) {
            this.blocks.add(0x9c532c, x + side * .41, y, -.18, .14, 1, .29);
            this.blocks.add(0x4e3b46, x + side * .41, y - .35, -.18, .16, .12, .32);
        }
        this.blocks.add(0xde8b40, x, y + .4, -.14, 1, .17, .33);
        this.lantern(x, y + .205, .02);
    }

    private lantern(x: number, y: number, z: number) {
        this.lights.add(0xffef91, x, y, z, .14, .215, .14);
        for (const d of [-1, 1]) {
            this.blocks.add(0x48303b, x, y + d * .098, z, .194, .044, .18);
            this.blocks.add(0x523946, x + d * .073, y, z + .04, .019, .19, .021);
        }
    }

    private cavern(x: number, y: number, p: number) {
        this.blocks.add(0x2a192b, x, y, -1.23, 1.04, 1.1, .65);
        for (let i = 0; i < 4; i++) {
            this.stones.add(i % 2 ? 0x503347 : 0x412b40, x + (i % 2 - .5) * .49, y + (i < 2 ? .13 : -.39), -.85, .77, .71, .47, p + i);
        }
        if (p % 7 === 1) {
            this.blocks.add(0x773e2c, x - .31, y, -.46, .12, 1.05, .19);
            this.blocks.add(0x9f542d, x, y + .33, -.46, 1, .12, .16);
            this.lantern(x - .15, y + .17, -.37);
        }
    }

    private earth(x: number, y: number, p: number, t: number, open: boolean) {
        const b = this.blocks, r = this.stones;
        const bed = t === 44, red = barrier(t), hot = t === 53 || t === 58;
        const soil = [0xa05739, 0x964731, 0x9c5035, 0xab593c][p % 4] ?? 0x924530;
        b.add(bed ? 0x373042 : red ? 0x772d2a : hot ? 0x612635 : soil, x, y, -.34, 1.003, 1.006, .97);
        if (open)
            b.add(y === -4 ? 0x86b93b : 0xc0794e, x, y + .45, -.32, 1, .105, 1.02);
        if (bed || red || hot) {
            for (let i = 0; i < 4; i++) {
                const hue = bed ? ((i + p) % 3 ? 0x564762 : 0x645776) : red ? 0xad4231 : 0x834445;
                r.add(hue, x + (i % 2 - .5) * .43, y + (i < 2 ? .23 : -.2), .12, .54, .49, .33, p * .73 + i, .4 + p % 5 * .26);
            }
            if (red)
                for (const d of [-1, 1])
                    b.add(0xff7c4c, x, y, .33, .13, .78, .08, d * .79);
            if (hot)
                b.add(0xf46932, x, y, .32, .095, .73, .08, .56);
            return;
        }
        for (let i = 0; i < 6; i++) {
            const n = p * 17 + i * 31;
            r.add(i % 2 ? 0x763529 : 0xc17448, x + ((n % 73) - 36) / 102, y + ((n * 13 % 79) - 39) / 105, .15, .082 + (n % 9) * .01, .07, .042, n * .15);
        }
        if (t === 51) {
            b.add(0xe63c19, x, y, .15, 1, 1, .13);
            for (let i = 0; i < 4; i++)
                this.lights.add(0xffb92d, x - .36 + i * .24, y + .19 * Math.sin(i + p), .24, .26, .23, .09);
        }
        else if (t === 54) {
            b.add(0x38bfe9, x, y, .16, .99, .99, .23);
            for (const side of [-1, 1])
                this.gems.add(0x99fcff, x + .25 * side, y, .29, .26, .92, .19, -.37);
        }
        else if (t >= 41 && t <= 43 || t === 57) {
            const d = t === 57 ? .39 : .44 + .19 * (t - 41);
            r.add(0x786877, x, y, .23, d, d, .41, p, .7);
            r.add(0x998592, x - .17, y - .16, .32, .29, .28, .23, p);
        }
    }

    private loot(x: number, y: number, t: number, amount: number) {
        if (amount) {
            const count = Math.min(9, amount + 3);
            this.stones.add(0x675068, x, y, .2, .85, .77, .38, .28);
            for (let i = 0; i < count; i++) {
                const a = i * 2.39, b = Math.sqrt(i / count) * .36;
                this.gold.add(i % 2 ? 0xffba12 : 0xffda37, x + b * Math.sin(a), y + b * Math.cos(a), .44 - b * .23, .26, .29, .19, a, .47);
            }
        }
        if (t === 39 || t === 40) {
            for (const side of [0, -1, 1]) {
                const d = side === 0 ? .97 : .66;
                this.gems.add(t === 39 ? 0x34e6ff : 0xd986ff, x + side * .19, y - .05 * Math.abs(side), .31, .41, d, .48, -side * .41);
            }
        }
        if (t >= 48 && t <= 50) {
            this.blocks.add(t === 48 ? 0x9f3972 : t === 49 ? 0xe98e17 : 0x408775, x, y, .34, .77, .59, .42);
            for (const side of [-1, 1])
                this.blocks.add(0xffbc41, x + .29 * side, y, .36, .076, .63, .46);
            this.blocks.add(0xffd865, x, y + .04, .56, .78, .055, .05);
        }
    }

    private surface(m:Mine,s:Run,left:number,right:number) {
        const b=this.blocks, balls=this.rounds;
        for(let x=Math.max(0,left-2);x<Math.min(m.w,right+2);x++) {
            if(x%3===0){
                const h=2.2+.65*Math.cos(x*2);
                this.peaks.add(0x649caf,x,-4.24,-5.7,5,h*2,1.3);
                this.peaks.add(0xfff5dc,x,-4.24+h*.8,-5.7,1.06,h*.42,.29);
                balls.add(0x408978,x+1,-4,-4.8,5.5,2.1,1.45);
            }
            if(x%5===1) {
                for(const i of [-1,0,1])balls.add(0xfff9ea,x+i*.39,-1.62+.23*Math.sin(x),-5.3,.99,i===0?.55:.31,.6);
            }
            if(x%3!==1){
                const size=.68+.33*Math.sin(x*5);
                b.add(0x774327,x,-3.84,-3.4,.15,.93,.16);
                for(const [i,tint] of [0x146558,0x218454,0x55ad50].entries())this.peaks.add(tint,x,
                    -3.51+size*i*.44,-3.4,size*(1.46-i*.28),size*1.14,size);
            }
            if(![23,61,62].includes(tile(s,3*m.w+x)))
                b.add(0x81b73b,x,-4.02,-1.84,1.02,.37,3.54);
            b.add(0x99512f,x,-3.4,-1.4,1.02,.09,.11);
            b.add(0xd38c46,x,-3.18,-1.4,1.02,.1,.11);
            b.add(0x794728,x-.45,-3.41,-1.35,.105,.87,.13);
            for(let i=0;i<3;i++){
                const u=x-.32+i*.32;
                balls.add(i%2?0x518a28:0x79a930,u,-3.51,-.85,.56,.35+.13*Math.cos(x+i),.5);
                if((x+i)%3===0)balls.add(0xffcd39,u,-3.28,-.73,.11,.11,.09);
            }
        }
        // A timber pithead beyond the walkable row. All its parts sit behind the player.
        const x=m.start%m.w;
        if(x<left-2||x>right+2)return;
        b.add(0x794126,x,-3.08,-2.36,2.33,1.94,.99);
        b.add(0x341e2b,x,-3.15,-1.78,1.44,1.49,.18);
        for(const side of [-1,1]){
            b.add(0xb66b33,x+side*.88,-3.1,-1.61,.26,1.74,.34);
            b.add(0x53303b,x+side*.88,-2.69,-1.61,.29,.15,.38);
            b.add(0x873f25,x+side*.64,-1.94,-2.15,1.57,.23,1.92,-side*.39);
            b.add(0xe38a3b,x+side*.64,-1.94,-1.18,1.57,.16,.13,-side*.39);
        }
        b.add(0x995633,x,-2.32,-1.6,2.52,.23,.39);
        b.add(0x613326,x+.71,-1.86,-2.58,.29,.92,.4);
        for(let i=0;i<3;i++)balls.add(0xc3deeb,x+.71+i*.18,-1.24+i*.2,-2.62,.26+i*.13,.26+i*.1,.34);
        this.lantern(x-.61,-2.57,-1.46);
    }

    private rebuild(m: Mine, s: Run, left: number, top: number, right: number, bottom: number, overview:boolean) {
        for (const batch of this.batches)
            batch.reset();
        this.sky.position.set((m.w - 1) / 2, -3.04, -7);
        this.sky.scale.set(m.w, 4.17, 1);
        if(top<=3)this.surface(m,s,left,right);
        for (let row = Math.max(3, top); row < Math.min(m.h, bottom); row++) {
            for (let x = Math.max(0, left); x < Math.min(m.w, right); x++) {
                const y = -row, p = row * m.w + x, t = tile(s, p);
                if (row === 3) {
                    if (depot(t))
                        this.bank(x, y);
                    if ([23, 61, 62].includes(t) || climbingThrough(s, p))
                        this.ladder(x, y, true);
                    else {
                        this.blocks.add(0x7cac3a, x, y - .45, -.22, 1, .118, .91);
                        if (!depot(t) && p % 3 === 0) {
                            this.rounds.add(0xffecc4, x - .22, y - .3, -.17, .085, .23, .09);
                            this.rounds.add(0xed5537, x - .22, y - .2, -.17, .29, .19, .28);
                        }
                    }
                }
                else if (s.fog[p] !== 2) {
                    const edge = s.fog[p] === 1;
                    this.blocks.add(edge ? 0x58313a : 0x25182b, x, y, -.4, 1.015, 1.015, .96);
                    if(!overview)this.stones.add(edge ? 0x6a4243 : 0x302035, x + (p % 5 - 2) * .08, y, .067, .5, .38, .08, p);
                    continue;
                }
                else if (passage(t)) {
                    if(overview)this.blocks.add(0x402438,x,y,-.6,1,1,.6);
                    else this.cavern(x, y, p);
                }
                else {
                    if(overview && (t===30||t===44))this.blocks.add(t===44?0x564762:0x9c5035,x,y,-.34,1,1,.97);
                    else this.earth(x, y, p, t, passage(tile(s, p - m.w)) && s.fog[p - m.w] === 2);
                    this.loot(x, y, t, s.ore[p] ?? 0);
                }
                if(s.gas[p])for(let i=-1;i<=1;i++)
                    this.mist.add(0x87ed47,x+i*.25,y+.11*Math.sin(p+i),.43,.57,.53,.49,i+p);
                if (row > 3 && (s.rung[p] || climbingThrough(s, p)))
                    this.ladder(x, y);
                if (s.brace[p])
                    this.arch(x, y);
                const actor = s.actors.find(a => a.at === p);
                if (actor || s.lost.includes(p)) {
                    const miner = !actor;
                    this.rounds.add(miner ? 0x793f3c : actor?.kind ? 0xac3c28 : 0x301c32, x, y - .06, .46, .66, .61, .53);
                    for (const side of [-1, 1]) {
                        this.rounds.add(0x854044, x + side * .24, y + .105, .56, .18, .2, .17);
                        this.lights.add(miner ? 0xffefcb : actor?.kind ? 0xffe353 : 0xff6047, x + side * .115, y - .04, .726, .082, .107, .041);
                    }
                    if (miner) {
                        this.rounds.add(0xffac20, x, y + .15, .52, .7, .23, .54);
                        this.rounds.add(0xf88878, x, y - .163, .77, .21, .115, .076);
                    }
                }
            }
        }
        for (const batch of this.batches)
            batch.commit();
    }

    render(gpu: Pick<T.WebGLRenderer, 'render'>, m: Mine, s: Run, ox: number, oy: number, w: number, h: number, px: number, py: number,overview=false, fraction=0) {
        const left = Math.floor(ox) - 1, top = Math.floor(oy) - 1, right = Math.ceil(ox + w) + 1, bottom = Math.ceil(oy + h) + 1;
        const key = [s.action === 'climb' ? s.target : -1, overview,left, top, right, bottom, s.turn, s.fuses.length, s.warnings.length, s.kits.join()].join('/');
        const previousWeight = this.climbWeight;
        const time = s.tick + fraction;
        const hanging = s.action === 'idle' && s.at >= 4 * m.w && s.rung[s.at] && s.rung[s.at + m.w];
        const climb = s.action === 'climb' || hanging;
        if (this.run !== s || !this.motion || time < this.poseTime) {
            this.climbWeight = climb ? 1 : 0;
        } else {
            const delta = (time - this.poseTime) / 7;
            this.climbWeight = T.MathUtils.clamp(this.climbWeight + (climb ? delta : -delta), 0, 1);
        }
        this.poseTime = time;
        if (this.run !== s || this.stamp !== key) {
            this.run = s;
            this.stamp = key;
            this.rebuild(m, s, left, top, right, bottom,overview);
        }
        const cam = this.camera, cos = Math.cos(this.tilt);
        cam.left = -w / 2;
        cam.right = w / 2;
        cam.top = h * cos / 2;
        cam.bottom = -cam.top;
        cam.position.set(ox + w / 2 - .5, .5 - oy - h / 2 + 20 * Math.sin(this.tilt), 20 * cos);
        cam.rotation.x = -this.tilt;
        cam.updateProjectionMatrix();
        const { mole, head, body, paws, feet } = this.hero;
        this.marker.visible=overview;
        this.marker.position.set(px,-py+.2,1.1);
        const moving = s.action === 'walk';
        const digging = s.action === 'dig' || s.action === 'strike';
        const phase = s.duration ? 1 - (s.left - fraction) / s.duration : 0;
        const stride = moving ? Math.sin(phase * Math.PI * 2) : 0;
        const lift = Math.abs(stride);
        const strokes = Math.max(1, Math.round(s.duration / 19));
        const stroke = phase * strokes % 1;
        const reach = digging ? Math.sin(Math.PI * stroke) ** 4 : 0;
        const windup = digging ? Math.max(0, Math.sin(stroke * Math.PI * 4)) * (stroke < .25 ? 1 : 0) : 0;
        const push = reach - windup * .2;
        const vertical = Math.abs(s.target - s.at) === m.w;
        const pitch = vertical ? Math.sign(s.target - s.at) : 0;
        const breath = this.motion ? Math.sin((s.tick + fraction) * .066) : 0;
        if (this.motion) this.hero.expression((s.tick + fraction)/60);
        mole.position.set(px + s.face * (vertical ? 0 : push * .073), -py - .436, .18);
        mole.rotation.y = s.face * .81 + (this.motion ? .085 * stride : 0);
        head.position.y = 1.66 + .034 * breath - .045 * lift;
        head.rotation.x = this.motion ? pitch * (digging ? .28 * reach : climb ? .14 : 0) : 0;
        head.rotation.z = this.motion ? -.07 * stride + .028 * breath : 0;
        this.hero.helmet.rotation.x = -.075 + (this.motion ? .06 * reach - .045 * lift : 0);
        body.position.y = lift * .075;
        body.rotation.x = push * (pitch < 0 ? -.14 : .16);
        body.rotation.z = this.motion ? stride * .045 : 0;
        paws.forEach((paw, i) => {
            const step = (i ? 1 : -1) * stride;
            const lead = (Math.floor(phase * strokes) + i) % 2 === 0;
            const swing = push * (lead ? 1 : .45);
            paw.position.x = 0;
            paw.position.z = swing * .52 + step * .2;
            paw.position.y = digging ? .18 - swing * pitch * .49 : .04 * step;
            paw.rotation.x = this.motion ? .12 * step - .18 * swing : 0;
        });
        feet.forEach((foot, i) => {
            const step = (i ? 1 : -1) * stride;
            foot.position.set(0, Math.max(0, step) * .16, -step * .22);
            foot.rotation.x = this.motion ? -.17 * step : 0;
        });
        if (previousWeight || this.climbWeight) this.poseLadder(py, climb && !hanging ? pitch : 0);
        // Debris follows short ballistic arcs from the struck face. No simulation RNG.
        this.chips.reset();
        if (this.motion && !overview && s.action === 'dig' && stroke > .41 && s.fog[s.target] === 2) {
            const age = (stroke - .41) / .59;
            const dx = vertical ? 0 : s.face;
            const gold = s.ore[s.target];
            for (let i=0; i<6; i++) {
                const spread = Math.sin(i*3.7 + s.target) * .34;
                const x = px + dx * (.54 - age * .28) + spread * (vertical ? age : .25);
                const y = -py - pitch * .49 + age * (.64 + spread) - .95 * age * age;
                const size = (.085 + .013 * i) * (1-age);
                this.chips.add(gold ? 0xffc333 : i%2 ? 0xe8995c : 0x83452c, x,y,1.05,size,size*.8,size*.65,age*8+i);
            }
        }
        this.chips.commit();
        this.lamp.intensity = py < 4 ? .55 : 2.4 + reach * .65;
        gpu.render(this.scene, cam);
    }
}
