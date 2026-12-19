import { language, t as translate } from '../../i18n';
import { Feedback } from './Feedback';
import { WebGLRenderer } from 'three';
import { drawFractures } from './Fractures';
import type { LanternGallery } from './LanternGallery';
import { tile, depot, barrier, passage, type Mine, type Run } from '../../core/expedition';

export class ExpeditionView {
    readonly gpu: WebGLRenderer;
    private lastRun?: Run;
    private sheet = document.createElement('canvas');
    private ctx = this.sheet.getContext('2d');
    frames = 0;
    readonly feedback = new Feedback();
    private trail: number[] | undefined;
    setTrail(cells: number[] | undefined) {
        if (cells === this.trail) return;
        this.trail = cells;
        this.key = '';
    }
    private key = '';
    private ox = 0;
    private oy = 0;
    private size = 64;
    constructor(private host: HTMLElement, private gallery: LanternGallery) {
        this.gpu = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
        // Let the browser composite effects without a full-resolution texture upload per frame.
        this.sheet.className = 'effects';
        this.sheet.setAttribute('aria-hidden', 'true');
        this.gpu.domElement.dataset.view = '3d';
        host.append(this.gpu.domElement, this.sheet);
    }
    cell(m: Mine, x: number, y: number) {
        const r = this.gpu.domElement.getBoundingClientRect();
        const u = Math.floor((x - r.left) * this.sheet.width / r.width / this.size + this.ox), v = Math.floor((y - r.top) * this.sheet.height / r.height / this.size + this.oy);
        return u < 0 || u >= m.w || v < 0 || v >= m.h ? -1 : v * m.w + u;
    }
    draw(m: Mine, s: Run, overview = false, fraction = 0) {
        const c = this.ctx;
        if (!c)
            return;
        const w = this.host.clientWidth, h = this.host.clientHeight;
        if (!w || !h)
            return;
        const scale = Math.min(devicePixelRatio, 2, Math.sqrt(1600000 / (w * h))), W = Math.floor(w * scale), H = Math.floor(h * scale);
        // Round only the cache key so RAF jitter near a tick boundary won't skip a draw.
        const time = s.tick + fraction;
        const key = [language, W, H, s.id, Math.round(time), s.action, overview, s.supply, s.brace[s.at], s.kits.join()].join('/');
        if (this.lastRun === s && this.key === key)
            return;
        this.lastRun = s;
        this.key = key;
        if (this.sheet.width !== W || this.sheet.height !== H || this.gpu.domElement.width !== W || this.gpu.domElement.height !== H) {
            this.sheet.width = W;
            this.sheet.height = H;
            this.gpu.setSize(W, H, false);
        }
        const z = this.size = overview ? Math.min(W / m.w, H / m.h) : Math.min(W / Math.min(11, Math.max(6, 7 * w / h)), H / 5);
        const moving = ['walk', 'climb'].includes(s.action), f = moving ? 1 - (s.left - fraction) / s.duration : 0;
        const px = s.at % m.w + (s.target % m.w - s.at % m.w) * f, py = Math.floor(s.at / m.w) + (Math.floor(s.target / m.w) - Math.floor(s.at / m.w)) * f;
        const bound = (v: number, span: number, world: number) => span >= world ? (world - span) / 2 : Math.min(world - span, Math.max(0, v + .5 - span / 2));
        const ox = this.ox = bound(px, W / z, m.w), oy = this.oy = bound(py, H / z, m.h);
        c.setTransform(1, 0, 0, 1, 0, 0);
        const gallery = this.gallery;
        c.clearRect(0, 0, W, H);
        const letterbox = ox < 0 || oy < 0;
        if (letterbox) {
            this.gpu.setClearColor(0x201425);
            this.gpu.clear();
            this.gpu.setScissor(Math.round(-ox*z), Math.round(H-(m.h-oy)*z), Math.round(m.w*z), Math.round(m.h*z));
            this.gpu.setScissorTest(true);
        }
        gallery.render(this.gpu,m,s,ox,oy,W/z,H/z,px,py,overview,fraction);
        if (letterbox) this.gpu.setScissorTest(false);
        c.setTransform(z / 64, 0, 0, z / 64, -ox * z, -oy * z);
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
            c.strokeText(text, x, y, 84);
            c.fillStyle = color;
            c.fillText(text, x, y, 84);
        };
        const pulse = Math.sin(time * .13);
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
        for (let y = Math.max(0, Math.floor(oy)); y < Math.min(m.h, oy + H / z); y++)
            for (let x = Math.max(0, Math.floor(ox)); x < Math.min(m.w, ox + W / z); x++) {
                const p = y * m.w + x, t = tile(s, p), X = x * 64, Y = y * 64;
                if (y < 3)
                    continue;
                c.save();
                c.translate(X, Y);
                if (y > 3 && s.fog[p] !== 2) {
                    if (s.glint[p]) label('✦',32,40,s.glint[p]===1?'#ffd776':'#89e9ef',17+4*pulse);
                    c.restore();
                    continue;
                }
                if (depot(t) && !depot(tile(s,p-1))) label(translate('BANK'),44,-18,'#ffde72',18);
                if (s.ore[p]) {
                    glow(32,32,41,'#ffb90044');
                    const flare=Math.sin(time *.064+p);
                    if(flare>.6)label('✦',20,29,'#fff8b6',18*flare);
                }
                if (t===39 || t===40) glow(32,34,41,t===39?'#00ecff99':'#d965ff99');
                if (t===51) glow(32,32,58+5*pulse,'#ff520077');
                if (s.brace[p]) glow(32,15,37,'#ffaf4288');
                if (passage(t) && y>3 && p%7===1 && !s.rung[p]) glow(22,16,34,'#ff933eaa');
                if (barrier(t)) label('✸',32,41,'#ff9473',23);
                if (t===54) label('❄',32,41,'#e1fdff',28);
                if (t>=48 && t<=50) label(t===49?'★':t===48?'?':'+',32,42);
                if (s.lost.includes(p)) label('SOS',32,17,'#ffacac',16);
                if (s.warnings.some(a => a.at === p))
                    label('!', 32, 39, '#ff613a', 32 + 6 * pulse);
                if (s.fuses.some(a => a.area.includes(p)))
                    rect('#ff70277a', 0, 0, 64, 64);
                if (s.fuses.some(a => a.area.includes(p) && a.due - s.tick < 10))
                    circle('#ffda79af', 32, 32, 28 + pulse * 5);
                if (s.target === p && s.action === 'dig') drawFractures(c, s, fraction);
                c.restore();
            }
        // Small mint chevrons leave the centre of each rung and hazard visible.
        if (this.trail) {
            c.save();
            c.lineJoin = c.lineCap = 'round';
            for (let i=1;i<this.trail.length;i++) {
                const a = Number(this.trail[i-1]), b = Number(this.trail[i]);
                const x = (a%m.w + b%m.w + 1)*32;
                const y = (Math.floor(a/m.w)+Math.floor(b/m.w)+1)*32;
                c.save();
                c.translate(x,y);
                c.rotate(b-a === m.w ? Math.PI/2 : a-b === m.w ? -Math.PI/2 : b<a ? Math.PI : 0);
                c.beginPath();
                c.moveTo(-4,-6); c.lineTo(3,0); c.lineTo(-4,6);
                c.strokeStyle = '#173539'; c.lineWidth = 7; c.stroke();
                c.strokeStyle = '#97ffda'; c.lineWidth = 4; c.stroke();
                c.restore();
            }
            c.restore();
        }
        if (py>3) {
            // Motes stay within revealed air so they cannot signal hidden ore.
            for(let i=0;i<18;i++){
                const u=px+.5+1.9*Math.sin(i*7.2+time *.003);
                const v=py+.5+1.6*Math.cos(i*13.9+time *.009);
                const p=Math.floor(u)+Math.floor(v)*m.w;
                if(u>=0&&u<m.w&&v>=4&&s.fog[p]===2&&passage(tile(s,p)))
                    circle('#ffe686a8',u*64,v*64,1+.65*Math.sin(i+time *.05));
            }
        }
        if (s.fuses.length || s.warnings.length) {
            for (const w of [...s.fuses, ...s.warnings]) {
                const x = w.at % m.w * 64, y = Math.floor(w.at / m.w) * 64;
                if (s.fog[w.at] === 2)
                    rect('#ffd967', x + 3, y + 3, 58 * (w.due ? Math.min(1, (w.due - s.tick) / 60) : 1), 4);
            }
        }
        if (!overview) this.feedback.draw(c,s,m.w,time);
        this.frames++;
    }
}
