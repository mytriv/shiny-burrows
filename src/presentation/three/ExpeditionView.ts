import { CanvasTexture, LinearFilter, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import { drawFractures } from './Fractures';
import { images, items, poses } from './Art';
import type { LanternGallery } from './LanternGallery';
import { tile, depot, barrier, passage, type Mine, type Run } from '../../core/expedition';

export class ExpeditionView {
    private gpu: WebGLRenderer;
    private scene = new Scene();
    private camera = new OrthographicCamera(-1, 1, 1, -1, .1, 10);
    private sheet = document.createElement('canvas');
    private map = new CanvasTexture(this.sheet);
    private ctx = this.sheet.getContext('2d');
    frames = 0;
    private key = '';
    private ox = 0;
    private oy = 0;
    private size = 64;
    constructor(private host: HTMLElement, private gallery?: LanternGallery, private everyTick = false) {
        this.gpu = new WebGLRenderer({ antialias: !!gallery, powerPreference: 'low-power' });
        this.map.colorSpace = SRGBColorSpace;
        this.map.generateMipmaps = false;
        this.map.minFilter = LinearFilter;
        this.camera.position.z = 2;
        this.scene.add(new Mesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ map: this.map, transparent: !!gallery, depthTest: false })));
        this.gpu.domElement.dataset.view = gallery ? '3d' : '2d';
        host.append(this.gpu.domElement);
    }
    cell(m: Mine, x: number, y: number) {
        const r = this.gpu.domElement.getBoundingClientRect();
        const u = Math.floor((x - r.left) * this.sheet.width / r.width / this.size + this.ox), v = Math.floor((y - r.top) * this.sheet.height / r.height / this.size + this.oy);
        return u < 0 || u >= m.w || v < 0 || v >= m.h ? -1 : v * m.w + u;
    }
    draw(m: Mine, s: Run, overview = false) {
        const c = this.ctx;
        if (!c)
            return;
        const w = this.host.clientWidth, h = this.host.clientHeight;
        if (!w || !h)
            return;
        const scale = Math.min(devicePixelRatio, this.gallery ? 2 : 1.6, Math.sqrt((this.gallery ? 1600000 : 1000000) / (w * h))), W = Math.floor(w * scale), H = Math.floor(h * scale);
        const key = [W, H, s.id, this.everyTick ? s.tick : s.tick >> 1, overview, s.supply, s.brace[s.at], s.kits.join()].join('/');
        if (this.key === key)
            return;
        this.key = key;
        if (this.sheet.width !== W || this.sheet.height !== H) {
            this.map.dispose();
            this.sheet.width = W;
            this.sheet.height = H;
            this.gpu.setSize(W, H, false);
        }
        const z = this.size = overview ? Math.min(W / m.w, H / m.h) : Math.min(W / Math.min(11, Math.max(6, 7 * w / h)), H / 5);
        const moving = ['walk', 'climb'].includes(s.action), f = moving ? 1 - s.left / s.duration : 0;
        const px = s.at % m.w + (s.target % m.w - s.at % m.w) * f, py = Math.floor(s.at / m.w) + (Math.floor(s.target / m.w) - Math.floor(s.at / m.w)) * f;
        const bound = (v: number, span: number, world: number) => span >= world ? (world - span) / 2 : Math.min(world - span, Math.max(0, v + .5 - span / 2));
        const ox = this.ox = bound(px, W / z, m.w), oy = this.oy = bound(py, H / z, m.h);
        c.setTransform(1, 0, 0, 1, 0, 0);
        const gallery = this.gallery;
        if (gallery) {
            c.clearRect(0, 0, W, H);
            const letterbox = ox < 0 || oy < 0;
            if (letterbox) {
                this.gpu.setClearColor(0x201425);
                this.gpu.clear();
                this.gpu.setScissor(Math.round(-ox*z), Math.round(H-(m.h-oy)*z), Math.round(m.w*z), Math.round(m.h*z));
                this.gpu.setScissorTest(true);
            }
            gallery.render(this.gpu,m,s,ox,oy,W/z,H/z,px,py,overview);
            if (letterbox) this.gpu.setScissorTest(false);
        } else {
            c.fillStyle = '#1b1019';
            c.fillRect(0, 0, W, H);
        }
        c.setTransform(z / 64, 0, 0, z / 64, -ox * z, -oy * z);
        const stamp = (key: keyof typeof items, x: number, y: number, d = 46) => c.drawImage(images.items, items[key][0], items[key][1], items[key][2], items[key][3], x - d / 2, y - d / 2, d, d);
        const rect = (color: string, x: number, y: number, a: number, b: number) => {
            c.fillStyle = color;
            c.fillRect(x, y, a, b);
        };
        const circle = (color: string, x: number, y: number, r: number) => {
            c.fillStyle = color;
            c.beginPath();
            c.arc(x, y, r, 0, Math.PI * 2);
            c.fill();
        };
        const label = (text: string, x: number, y: number, color = '#fff2b3', size = 22) => {
            c.textAlign = 'center';
            c.font = '900 ' + size + 'px system-ui';
            c.lineWidth = 5;
            c.strokeStyle = '#331826';
            c.strokeText(text, x, y);
            c.fillStyle = color;
            c.fillText(text, x, y);
        };
        const pulse = Math.sin(s.tick * .13);
        const glow = (x:number,y:number,r:number,light:string) => {
            const gradient=c.createRadialGradient(x,y,0,x,y,r);
            gradient.addColorStop(0,light);
            gradient.addColorStop(1,'transparent');
            c.save();
            c.globalCompositeOperation='lighter';
            c.fillStyle=gradient;
            c.fillRect(x-r,y-r,2*r,2*r);
            c.restore();
        };
        if (!gallery) c.drawImage(images.surface, 0, 0, m.w * 64, 256);
        for (let y = Math.max(0, Math.floor(oy)); y < Math.min(m.h, oy + H / z); y++)
            for (let x = Math.max(0, Math.floor(ox)); x < Math.min(m.w, ox + W / z); x++) {
                const p = y * m.w + x, t = tile(s, p), X = x * 64, Y = y * 64;
                if (y < 3)
                    continue;
                c.save();
                c.translate(X, Y);
                if (gallery) {
                    if (y > 3 && s.fog[p] !== 2) {
                        if (s.glint[p]) label('✦',32,40,s.glint[p]===1?'#ffd776':'#89e9ef',17+4*pulse);
                        c.restore();
                        continue;
                    }
                    if (depot(t) && !depot(tile(s,p-1))) label('BANK',44,-18,'#ffde72',18);
                    if (s.ore[p]) {
                        glow(32,32,41,'#ffb90044');
                        const flare=Math.sin(s.tick*.064+p);
                        if(flare>.6)label('✦',20,29,'#fff8b6',18*flare);
                        label(String(s.ore[p]),46,55,'#ffdc62',18);
                    }
                    if (t===39 || t===40) glow(32,34,41,t===39?'#00ecff99':'#d965ff99');
                    if (t===51) glow(32,32,58+5*pulse,'#ff520077');
                    if (s.brace[p]) glow(32,15,37,'#ffaf4288');
                    if (passage(t) && y>3 && p%7===1 && !s.rung[p]) glow(22,16,34,'#ff933eaa');
                    if (barrier(t)) label('✸',32,41,'#ff9473',23);
                    if (t===54) label('❄',32,41,'#e1fdff',28);
                    if (t>=48 && t<=50) label(t===49?'★':t===48?'?':'+',32,42);
                    if (s.lost.includes(p)) label('SOS',32,17,'#ffacac',16);
                }
                else if (y === 3) {
                    if (depot(t)) {
                        rect('#63352c', 0, -8, 65, 72);
                        for (let i = 0; i < 5; i++)
                            rect('#884c33', 1, -5 + i * 14, 63, 12);
                        rect('#462129', 5, 4, 54, 60);
                        rect('#ffcc6a', 10, 11, 44, 28);
                        rect('#8c492c', 30, 11, 4, 28);
                        rect('#8c492c', 10, 23, 44, 4);
                        rect('#b46b40', 3, 39, 58, 6);
                        rect('#582532', 0, -31, 65, 29);
                        rect('#b34a2d', 0, -35, 65, 8);
                        rect('#ffba53', 0, -35, 65, 3);
                        if (tile(s, p - 1) !== 12 && t === 12)
                            label('BANK', 32, -8, '#ffde72', 15);
                        else
                            circle('#ffbf43', 32, -16, 5 + pulse);
                    }
                    if (t === 23 || t === 61 || t === 62)
                        rect('#452536', 0, 52, 65, 13);
                }
                else if (s.fog[p] !== 2) {
                    rect(s.fog[p] === 1 ? '#583438' : '#251724', 0, 0, 65, 65);
                    for (let i = 0; i < 5; i++)
                        circle('#68435633', (p * 13 + i * 19) % 64, (p * 23 + i * 37) % 64, 1 + (i + p) % 4);
                    if (s.glint[p])
                        label('✦', 32, 40, s.glint[p] === 1 ? '#ffd776' : '#89e9ef', 17 + 4 * pulse);
                    c.restore();
                    continue;
                }
                else if (passage(t)) {
                    rect('#472534', 0, 0, 65, 65);
                    rect('#341c28', 0, 0, 65, 5);
                }
                else {
                    const hard = t === 44 || barrier(t) || t === 53 || t === 58;
                    c.drawImage(images.earth, 4 + (hard ? 627 : 0) + (x % 4) * 145, 4 + (y % 4) * 145, 145, 145, 0, 0, 65, 65);
                    rect('#29121755', 0, 61, 64, 3);
                    if (t === 44) {
                        rect('#241d30a0', 0, 0, 65, 65);
                        stamp('rock', 32, 32, 63);
                    }
                    if (barrier(t)) {
                        rect('#93293196', 0, 0, 65, 65);
                        label('✸', 32, 43, '#ff9473', 30);
                    }
                    if (t >= 41 && t <= 43 || [53, 57, 58].includes(t)) {
                        stamp('rock', 32, 32, t >= 41 && t <= 43 ? 26 + 14 * (t - 41) : 43);
                        if (t === 53 || t === 58)
                            rect('#fa542b5c', 0, 0, 64, 64);
                    }
                    if (t === 51) {
                        rect('#d8321e', 0, 0, 65, 65);
                        for (let a = 0; a < 5; a++)
                            circle('#ffad24', 8 + 12 * a, 26 + 17 * Math.sin(a + s.tick * .08), 8);
                    }
                    if (t === 54) {
                        rect('#40c8f3cb', 0, 0, 65, 65);
                        label('❄', 32, 44, '#e1fdff', 34);
                    }
                    if (s.ore[p]) {
                        stamp('ore', 32, 31, 37 + Math.min(23, Number(s.ore[p]) * 2));
                        label(String(s.ore[p]), 47, 57, '#ffdc62', 18);
                    }
                    if (t === 39 || t === 40)
                        stamp(t === 39 ? 'blue' : 'violet', 32, 31, t === 39 ? 36 : 50);
                    if (t >= 48 && t <= 50) {
                        stamp(t === 50 ? 'bag' : 'chest', 32, 32, 54);
                        label(t === 49 ? '★' : t === 48 ? '?' : '+', 33, 40);
                    }
                }
                if (!gallery && s.rung[p])
                    stamp('ladder', 32, 32, 64);
                if (!gallery && s.brace[p]) {
                    rect('#cd8451', 4, 0, 6, 64);
                    rect('#cd8451', 54, 0, 6, 64);
                    rect('#efb36c', 0, 0, 64, 9);
                    circle('#ffe262', 32, 13, 5);
                }
                if (!gallery && s.gas[p])
                    for (let a = 0; a < 3; a++)
                        circle('#97ed7590', 15 + 17 * a, 31 + pulse * 7, 16);
                if (!gallery && s.lost.includes(p)) {
                    c.drawImage(images.mole, ...poses.idle, 11, 18, 42, 42);
                    label('SOS', 32, 19, '#ffacac', 17);
                }
                const actor = s.actors.find(a => a.at === p);
                if (!gallery && actor) {
                    const burrowing = actor.kind === 1;
                    c.save();
                    c.translate(0, pulse * 3);
                    circle(burrowing ? '#9c3829' : '#201324', 32, 34, 21);
                    for (const d of [-1, 1]) {
                        if (burrowing) {
                            rect('#f6cd9e', 26 + d * 10, 44, 7, 12);
                            rect('#e88748', 26 + d * 17, 20, 11, 7);
                        }
                        else
                            circle('#662843', 32 + d * 16, 24, 10);
                        circle(burrowing ? '#ffeb69' : '#ff8564', 32 + d * 8, 31, 5);
                    }
                    c.restore();
                }
                if (s.warnings.some(a => a.at === p))
                    label('!', 32, 39, '#ff613a', 32 + 6 * pulse);
                if (s.fuses.some(a => a.area.includes(p)))
                    rect('#ff70277a', 0, 0, 64, 64);
                if (s.fuses.some(a => a.area.includes(p) && a.due - s.tick < 10))
                    circle('#ffda79af', 32, 32, 28 + pulse * 5);
                if (s.target === p && s.action === 'dig') drawFractures(c, s);
                c.restore();
            }
        if (gallery && py>3) {
            // Motes stay within revealed air so they cannot signal hidden ore.
            for(let i=0;i<18;i++){
                const u=px+.5+1.9*Math.sin(i*7.2+s.tick*.003);
                const v=py+.5+1.6*Math.cos(i*13.9+s.tick*.009);
                const p=Math.floor(u)+Math.floor(v)*m.w;
                if(u>=0&&u<m.w&&v>=4&&s.fog[p]===2&&passage(tile(s,p)))
                    circle('#ffe686a8',u*64,v*64,1+.65*Math.sin(i+s.tick*.05));
            }
        }
        if (s.fuses.length || s.warnings.length) {
            for (const w of [...s.fuses, ...s.warnings]) {
                const x = w.at % m.w * 64, y = Math.floor(w.at / m.w) * 64;
                if (s.fog[w.at] === 2)
                    rect('#ffd967', x + 3, y + 3, 58 * (w.due ? Math.min(1, (w.due - s.tick) / 60) : 1), 4);
            }
        }
        const pose = s.action === 'dig' || s.action === 'strike' ? (s.tick % 16 < 8 ? 'reach' : 'ready') : moving ? (s.action === 'climb' ? 'climb' : s.tick % 12 < 6 ? 'run' : 'step') : 'idle';
        c.save();
        c.translate(px * 64 + 32, py * 64 + 32);
        c.scale(s.face, 1);
        if (gallery) glow(52,-12,28,'#ffbf5390');
        if (!gallery) c.drawImage(images.mole, poses[pose][0], poses[pose][1], poses[pose][2], poses[pose][3], -31, -31, 62, 62);
        c.restore();
        if (overview && !gallery)
            circle('#ffea44', px * 64 + 32, py * 64 + 32, 29);
        this.map.needsUpdate = true;
        this.gpu.autoClear = !gallery;
        this.gpu.render(this.scene, this.camera);
        this.frames++;
        this.gpu.autoClear = true;
    }
}
