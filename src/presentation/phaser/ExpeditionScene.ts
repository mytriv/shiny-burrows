import Phaser from 'phaser';
import { challenge, mines, journal, enter, finish, tick, stars, capacity, price, tile, depot, use, buy, sense, type Mine } from '../../core/expedition';
import { decode, encode, type Book } from '../../platform/expeditionSave';
import { ExpeditionView } from '../three/ExpeditionView';
import type { LanternGallery } from '../three/LanternGallery';
import { YouTubePlayables } from '../../platform/youtube-playables';
import './expedition.css';
const el = (id: string) => document.getElementById(id) as HTMLElement;
const button = (id: string, text: string, disabled = false) => '<button data-cmd="' + id + '" ' + (disabled ? 'disabled' : '') + '>' + text + '</button>';
const key = 'shiny-expedition-v1';
const directions = ['left', 'up', 'down', 'right'];
const keys: Record<string, string> = {
    a: 'left',
    w: 'up',
    d: 'right',
    s: 'down',
    arrowleft: 'left',
    arrowright: 'right',
    arrowup: 'up',
    arrowdown: 'down',
    escape: 'pause',
    i: 'tools',
    m: 'map',
    b: 'shop'
};

export class ExpeditionScene extends Phaser.Scene {
    protected gallery?: LanternGallery;
    private book: Book = { version: 1, j: journal(), s: null };
    private mine = mines[0] as Mine;
    private view?: ExpeditionView;
    private panel = 'boot';
    private pad = new Map<string, string>();
    private tap = '';
    private touch: { id:number; x:number; y:number; dragged:boolean } | undefined;
    private acc = 0;
    private fpsEnabled = true;
    private test60 = false;
    private previousDraw = 0;
    private measuredMs = 0;
    private intervals = 0;
    private slowIntervals = 0;
    private sampleStart = 0;
    private sampleFrames = 0;
    private audible = true;
    private audio?: AudioContext;
    private host = new YouTubePlayables();
    private suspended = false;
    private last = '';
    private ready = false;
    private cloud = '';
    private saving = Promise.resolve();
    private pendingReady = false;
    create() {
        try {
            if (!this.host.active) this.fpsEnabled = localStorage.getItem('expedition-fps') !== 'off';
        } catch { /* Storage is optional. */ }
        this.test60 = !!this.gallery && new URLSearchParams(location.search).get('fps') === '60';
        if (this.test60) this.fpsEnabled = true;
        const arrows = this.gallery ? '' : directions.map((d,i)=>button(d,['◀','▲','▼','▶'][i]??'')).join('');
        document.body.innerHTML = `<div id="rush"><div id="meters"></div><div id="shaft"><span id="fps" hidden></span></div><div id="news"></div>
 <div id="pad">${arrows}${button('tools', 'Kits')}${button('shop', 'Shop')}${button('map', 'Map')}${button('pause', 'Ⅱ')}</div>
 <div id="shade"><div id="card">Unpacking expedition…</div></div></div>`;
        for (const [i, name] of ['Left', 'Up', 'Down', 'Right', 'Equipment', 'Shop', 'Map', 'Pause'].slice(this.gallery?4:0).entries()) {
            el('pad').children[i]?.setAttribute('aria-label', name);
        }
        if (this.gallery) {
            el('rush').classList.add('gallery');
            el('shaft').insertAdjacentHTML('beforeend','<div id="stick" hidden aria-hidden="true"><i></i></div>');
            this.bindSteering();
        }
        this.view = new ExpeditionView(el('shaft'), this.gallery, this.test60);
        const clear = () => {
            this.resetTouch();
            this.pad.clear();
            this.tap = '';
        };
        const keyId = (e:KeyboardEvent) => e.code || e.key.toLowerCase();
        window.addEventListener('keydown', e => {
            if (this.suspended) return;
            const cmd = keys[/^Key[AWSD]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase()];
            if (!cmd || e.repeat)
                return;
            if (directions.includes(cmd) && !this.panel) {
                this.pad.set(keyId(e), cmd);
                this.tap = cmd;
                e.preventDefault();
            }
            else if (!directions.includes(cmd))
                this.command(cmd);
        });
        window.addEventListener('keyup', e => this.pad.delete(keyId(e)),true);
        window.addEventListener('pointerdown', e => {
            if (this.suspended) return;
            if (!this.audio && this.audible && this.host.audioEnabled)
                this.audio = new AudioContext();
            if (this.host.audioEnabled && this.audio?.state === 'suspended')
                void this.audio.resume();
            const b = (e.target as Element).closest('button');
            const cmd = b?.dataset.cmd;
            if (cmd && directions.includes(cmd) && !this.panel) {
                this.pad.set(String(e.pointerId), cmd);
                this.tap = cmd;
                b?.setPointerCapture(e.pointerId);
            }
        });
        for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
            window.addEventListener(event, e => this.pad.delete(String((e as PointerEvent).pointerId)));
        document.addEventListener('click', e => {
            if (this.suspended) return;
            const cmd = (e.target as Element).closest('button')?.dataset.cmd;
            if (cmd && !directions.includes(cmd))
                this.command(cmd);
            else if ((this.panel === 'aim' || this.panel === 'overview') && el('shaft').contains(e.target as Node)) {
                const p = this.view?.cell(this.mine, e.clientX, e.clientY) ?? -1;
                if (this.panel === 'aim' && this.book.s && p >= 0)
                    use(this.mine, this.book.s, this.book.j, 6, p);
                this.show('');
            }
        });
        const pause = () => {
            clear();
            if (!this.panel)
                this.show('pause');
            this.save();
        };
        el('shaft').querySelector('canvas')?.addEventListener('webglcontextlost', pause);
        if (!this.host.active) {
            window.addEventListener('blur', pause);
            window.addEventListener('pagehide', () => this.save());
        }
        this.host.onPause(() => {
            this.suspended = true;
            this.resetTouch();
            // Stop holds, but keep a tap already accepted before the next fixed step.
            this.pad.clear();
            el('rush').inert = true;
            void this.audio?.suspend();
            this.game.loop.sleep();
        });
        this.host.onResume(() => {
            this.suspended = false;
            el('rush').inert = false;
            this.previousDraw = 0;
            this.game.loop.wake();
            if (this.host.audioEnabled) void this.audio?.resume();
            if (this.pendingReady) this.openBook();
        });
        this.host.onAudioEnabledChange(v => {
            if (!v && this.audio)
                void this.audio.suspend();
            else if (v && !this.suspended) void this.audio?.resume();
        });
        void this.loadBook();
    }
    private resetTouch() {
        if (!this.touch) return;
        this.touch = undefined;
        this.pad.delete('stick');
        el('stick').hidden = true;
    }
    private bindSteering() {
        const shaft=el('shaft'),stick=el('stick');
        const direction=(dx:number,dy:number)=>Math.abs(dx)>Math.abs(dy)
            ? dx<0?'left':'right' : dy<0?'up':'down';
        shaft.addEventListener('contextmenu',e=>e.preventDefault());
        shaft.addEventListener('pointerdown',e=>{
            if (this.suspended||this.panel||this.touch||e.button!==0||!e.isPrimary) return;
            this.touch={id:e.pointerId,x:e.clientX,y:e.clientY,dragged:false};
            shaft.setPointerCapture(e.pointerId);
        });
        shaft.addEventListener('pointermove',e=>{
            const t=this.touch;
            if (!t||e.pointerId!==t.id) return;
            const dx=e.clientX-t.x,dy=e.clientY-t.y,len=Math.hypot(dx,dy);
            if (len<(t.dragged?9:15)) {
                if (t.dragged) {
                    this.pad.delete('stick');
                    this.tap='';
                    stick.hidden=true;
                }
                return;
            }
            t.dragged=true;
            const d=direction(dx,dy);
            if(this.pad.get('stick')!==d){
                this.tap=d;
                this.pad.set('stick',d);
            }
            stick.hidden=false;
            stick.style.left=t.x+'px';
            stick.style.top=t.y+'px';
            stick.style.transform='translate(-50%,-50%) rotate('+Math.atan2(dy,dx)+'rad)';
        });
        shaft.addEventListener('pointerup',e=>{
            const t=this.touch,s=this.book.s,m=this.mine;
            if(!t||t.id!==e.pointerId)return;
            this.resetTouch();
            if(t.dragged||!s||this.panel||this.suspended)return;
            const p=this.view?.cell(m,e.clientX,e.clientY)??-1;
            if(p>=0&&p!==s.at)this.tap=direction(p%m.w-s.at%m.w,Math.floor(p/m.w)-Math.floor(s.at/m.w));
        });
        const cancel=(e:PointerEvent)=>{
            if(e.pointerId===this.touch?.id){this.resetTouch();this.tap=''}
        };
        shaft.addEventListener('lostpointercapture',cancel);
        shaft.addEventListener('pointercancel',cancel);
    }
    private async loadBook() {
        this.host.firstFrameReady();
        try {
            const result = await this.host.loadData();
            if (result.kind === 'error')
                throw Error();
            this.cloud = result.kind === 'loaded' ? result.data : '';
            const root = this.cloud ? JSON.parse(this.cloud) : {};
            if (!root || typeof root !== 'object' || Array.isArray(root))
                throw Error();
            const raw = this.host.active ? root.expedition : localStorage.getItem(key);
            if (raw) {
                const b = decode(raw);
                if (!b)
                    throw Error();
                this.book = b;
            }
            this.ready = true;
        }
        catch {
            this.ready = false;
        }
        if (this.suspended) this.pendingReady = true;
        else this.openBook();
    }
    private openBook() {
        this.pendingReady = false;
        const s = this.book.s;
        if (s)
            this.mine = mines.find(m => m.id === s.id) ?? this.mine;
        this.show(s ? s.ended ? 'result' : s.supply ? 'shop' : 'pause' : 'levels');
        this.host.gameReady();
    }
    private save() {
        if (!this.ready)
            return;
        try {
            const raw = encode(this.book);
            if (!this.host.active)
                localStorage.setItem(key, raw);
            else {
                const payload = JSON.stringify({ ...JSON.parse(this.cloud || '{}'), expedition: raw });
                if (new TextEncoder().encode(payload).length > 512000)
                    throw Error();
                this.saving = this.saving.then(async () => {
                    if (!await this.host.saveData(payload))
                        this.ready = false;
                });
            }
        }
        catch {
            this.ready = false;
        }
    }
    private tone(hz: number) {
        const a = this.audio;
        if (!this.audible || !a || !this.host.audioEnabled)
            return;
        const o = a.createOscillator(), v = a.createGain();
        o.frequency.value = hz;
        o.frequency.exponentialRampToValueAtTime(hz * .65, a.currentTime + .11);
        v.gain.value = .055;
        v.gain.exponentialRampToValueAtTime(.001, a.currentTime + .14);
        o.connect(v);
        v.connect(a.destination);
        o.start();
        o.stop(a.currentTime + .15);
    }
    private start(m: Mine) {
        if (m.index === null || !m.menu || !challenge(m.index) && !this.book.j.open.includes(m.index))
            return;
        this.mine = m;
        this.book.s = enter(m, this.book.j);
        this.show('brief');
        this.save();
    }
    private command(cmd: string) {
        if (this.panel === 'boot' || this.suspended)
            return;
        const { s, j } = this.book, m = this.mine;
        if (cmd === 'fps') {
            this.fpsEnabled = !this.fpsEnabled;
            try {
                if (!this.test60 && !this.host.active) localStorage.setItem('expedition-fps', this.fpsEnabled ? 'on' : 'off');
            } catch { /* Keep the setting for this session. */ }
            this.show(this.panel);
            return;
        }
        if (cmd === 'classic' || cmd === 'menu') {
            this.save();
            void this.saving.then(() => location.assign(cmd === 'classic' ? '?classic' : './'));
            return;
        }
        if (/^level\d+$/.test(cmd)) {
            const selected = mines[Number(cmd.slice(5))];
            if (selected)
                this.start(selected);
            return;
        }
        if (!s)
            return;
        if (cmd === 'sound') {
            this.audible = !this.audible;
            this.show('pause');
            return;
        }
        if (cmd === 'restart') {
            this.start(m);
            return;
        }
        if (cmd === 'levels') {
            this.book.s = null;
            this.save();
            this.show('levels');
            return;
        }
        if (s.ended)
            return;
        if (cmd === 'finish') {
            finish(m, s, j);
            this.show('result');
            this.save();
            return;
        }
        if (cmd.startsWith('buy')) {
            if (buy(m, s, j, Number(cmd.slice(3))))
                this.tone(740);
            this.show('shop');
            this.save();
            return;
        }
        if (cmd.startsWith('kit')) {
            const k = Number(cmd.slice(3));
            if (k === 6) {
                this.show('aim');
                return;
            }
            if (use(m, s, j, k)) {
                this.tone(330);
                this.show('');
                this.save();
            }
            else
                el('tip').textContent = 'No valid target here. Move, then try again.';
            return;
        }
        if (cmd === 'resume' || cmd === 'pause' && this.panel) {
            s.supply = false;
            this.show('');
            this.save();
            return;
        }
        if (cmd === 'map' && (this.panel === 'overview' || this.panel === 'aim')) {
            this.show('');
            return;
        }
        if (this.panel)
            return;
        if (cmd === 'pause') {
            this.show('pause');
            this.save();
            return;
        }
        if (cmd === 'map') {
            this.show('overview');
            return;
        }
        if (s.left) {
            s.message = 'Finish the current action first';
            s.notice = s.tick + 50;
            return;
        }
        if (cmd === 'shop' && !depot(tile(s, s.at))) {
            s.message = 'Stand at the surface bank to trade';
            s.notice = s.tick + 100;
            return;
        }
        this.show(cmd);
    }
    private show(mode: string) {
        this.panel = mode;
        this.resetTouch();
        this.pad.clear();
        this.tap = '';
        this.last = '';
        const { s, j } = this.book, m = this.mine;
        const shade = el('shade');
        shade.hidden = !mode || mode === 'aim' || mode === 'overview';
        el('fps').hidden = !shade.hidden || !this.fpsEnabled;
        el('fps').textContent = '– FPS';
        this.previousDraw = 0;
        this.sampleStart = performance.now();
        this.sampleFrames = this.view?.frames ?? 0;
        if (shade.hidden)
            return;
        if (s)
            this.view?.draw(m, s);
        const back = button('resume', 'Back to mine');
        let html = '<small>SHINY BURROWS　/　GOLD RUSH</small>';
        if (!this.ready)
            html += '<p>Save unavailable. Progress is session only.</p>';
        if (this.test60 && ['levels', 'brief', 'pause', 'result'].includes(mode)) {
            const report = this.intervals
                ? (this.measuredMs / 1000).toFixed(1) + 's · ' + (1000 * this.intervals / this.measuredMs).toFixed(1)
                    + ' FPS average · ' + (100 * this.slowIntervals / this.intervals).toFixed(1) + '% of frames over 25 ms'
                : 'Play for 30 seconds, then pause to see your results.';
            html += '<p id="frame-report"><b>60 FPS test</b><br>' + report + '</p>';
        }
        if (mode === 'levels' || mode === 'pause')
            html += button('fps', this.fpsEnabled ? 'FPS: On' : 'FPS: Off');
        if (mode === 'levels') {
            html += '<h1>Expedition' + (this.gallery ? ' 3D' : '') + '</h1><p>' + j.stars.reduce((a, b) => a + b, 0) + ' stars　·　' + j.totems.length + '/6 totems</p>';
            for (const zone of new Set(mines.filter(v => v.menu).map(v => v.zone))) {
                html += '<h3>' + zone + '</h3><div class="choices">';
                for (const l of mines.filter(v => v.menu && v.zone === zone)) {
                    const i = l.index ?? -1, open = challenge(i) || j.open.includes(i);
                    html += button('level' + i, (open ? '' : '◇ ') + l.title.replaceAll('"', '') + '<br><small>' + (challenge(i) ? 'Challenge / ' : '') + (open ? '★'.repeat(j.stars[i] ?? 0) + ' ' + (j.best[i] || 'Explore') : 'Locked') + '</small>', !open);
                }
                html += '</div>';
            }
            html += '<p>Earn a star in mine 3 to open the next pair. Clear both mines in each pair to advance. The last two bonus challenges are separate from campaign progression. Six totems unlock the Legendary Mine.</p>' + button('classic', 'Classic burrows');
        }
        else if (s) {
            html += '<h2>' + m.title.replaceAll('"', '') + '</h2>';
            if (mode === 'brief' || mode === 'pause' || mode === 'result') {
                const goals = m.goals;
                html += '<h3>' + ('★'.repeat(stars(m, s)) || '☆') + '　' + s.money.toLocaleString('en-US') + ' gold</h3><p>Stars at ' + goals.milestones.join(' / ') + '</p>';
                if (goals.rescueCount)
                    html += '<p>Rescue ' + (goals.rescueCount - s.lost.length) + ' / ' + goals.rescueCount + ' miners</p>';
                if (goals.totem)
                    html += '<p>Totem · ' + (s.totem || j.totems.includes(m.index ?? -1) ? 'recovered' : 'hidden') + '</p>';
                if (goals.depth)
                    html += '<p>Depth ' + s.depth + ' / ' + goals.depth + '</p>';
                if (goals.reachSurface)
                    html += '<p>Return to surface ' + (s.surface ? '✓' : '') + '</p>';
                if (mode === 'result')
                    html += '<p>' + (stars(m, s) ? 'Mine cleared' : 'Below the first milestone') + '</p>' + button('restart', 'Play again') + button('levels', 'Mine map');
                else {
                    const steering = this.gallery
                        ? 'Tap beside your mole for one action. Drag and hold to keep moving or digging. Release to stop. You can also use WASD or arrows.'
                        : 'Hold arrows or WASD to walk and excavate.';
                    html += '<p>'+steering+' Mine veins from beside them, then take your pack to BANK on the surface. Kits break red stone. Brace shaking tunnels. Finish from Pause after earning a star.</p><p>Green gas slows you down. Ice carries you across tunnels. Watch the warning bars and leave the blast zone. A thief takes one chunk. A red burrower costs 10 stamina.</p>';
                    html += button('resume', mode === 'brief' ? 'Enter mine' : 'Resume');
                    if (mode === 'pause')
                        html += button('finish', stars(m, s) ? 'Finish mine' : 'End attempt') + button('restart', 'Retry') + (this.host.active ? '' : button('sound', this.audible ? 'Mute' : 'Sound on')) + button('classic', 'Classic burrows');
                }
            }
            else {
                const shop = mode === 'shop';
                html += '<h3>' + (shop ? s.supply ? 'Supply cache · free' : 'Surface shop · ' + s.money : 'Equipment') + '</h3><div class="choices">';
                const hints = ['3 across', '5 across', '5 down', '5 up', 'Reveal scattered cells', 'Brace tunnel', 'Tap map to reveal', 'Recover 40 stamina'];
                m.shop.forEach((v, i) => {
                    const cost = s.supply ? 0 : price(m, s, i), stock = (s.supply ? s.free : s.stock)[i];
                    if (!shop && i === 7)
                        return;
                    html += button((shop ? 'buy' : 'kit') + i, v.item + ' · ' + (shop ? cost : s.kits[i]) + '<br><small>' + hints[i] + (shop ? ' · ' + (stock === -1 ? '∞' : stock) + ' left' : '') + '</small>', shop ? !stock || cost > s.money : !s.kits[i]);
                });
                if (shop && !s.supply && (m.index ?? 0) >= 28 && !j.upgraded.includes(m.index ?? -1))
                    ['Pack', 'Boots', 'Braces'].forEach((v, k) => {
                        const cost = [25000, 50000, 75000][j.upgrades[k] ?? 3];
                        if (cost)
                            html += button('buy' + (8 + k), v + ' upgrade · ' + cost, cost > s.money);
                    });
                html += '</div><p id="tip">' + (s.supply ? 'Closing discards unused supplies.' : '') + '</p>' + back;
            }
        }
        if (['levels', 'pause', 'result'].includes(mode)) html += button('menu', 'Mode menu');
        el('card').innerHTML = html;
        el('card').scrollTop = 0;
        if (s && !s.supply && document.getElementById('tip'))
            el('tip').textContent = s.message;
    }
    update(_time: number, delta: number) {
        const { s, j } = this.book, m = this.mine;
        if (!s || this.suspended)
            return;
        if (!this.panel) {
            this.acc = Math.min(150, this.acc + delta);
            while (this.acc >= 1000 / 60 && !this.panel) {
                this.acc -= 1000 / 60;
                const d = this.tap || [...this.pad.values()].at(-1) || '';
                // tick can finish an action and accept the next input on the same step.
                if (s.left <= 1)
                    this.tap = '';
                const energy = s.energy, old = s.money, bag = s.bag, action = s.action, fuses = s.fuses.length;
                tick(m, s, j, [-1, -m.w, m.w, 1][directions.indexOf(d)] ?? 0);
                if (fuses > s.fuses.length)
                    this.tone(77);
                else if (s.energy < energy - 2)
                    this.tone(105);
                else if (s.money > old || s.bag > bag)
                    this.tone(980);
                else if (action === 'dig' && s.action !== 'dig')
                    this.tone(195);
                if (s.ended)
                    this.show('result');
                else if (s.supply)
                    this.show('shop');
                if (s.ended || s.supply || s.tick % (this.host.active ? 600 : 120) === 0)
                    this.save();
            }
        }
        if (this.view && (!this.panel || this.panel === 'aim' || this.panel === 'overview')) {
            const before = this.view.frames;
            this.view.draw(m, s, !!this.panel);
            // Measure actual draw intervals during gameplay. Menus and pauses break the sample.
            if (this.test60 && !this.panel && before !== this.view.frames) {
                const now = performance.now();
                if (this.previousDraw) {
                    const gap = now - this.previousDraw;
                    this.measuredMs += gap;
                    this.intervals++;
                    if (gap > 25) this.slowIntervals++;
                }
                this.previousDraw = now;
            }
        }
        // Count completed draws, excluding cached frames and simulation catch-up ticks.
        if (this.fpsEnabled && this.view && !el('fps').hidden) {
            const now = performance.now(), elapsed = now - this.sampleStart;
            if (elapsed >= 500) {
                el('fps').textContent = Math.round((this.view.frames - this.sampleFrames) * 1000 / elapsed) + ' FPS';
                this.sampleStart = now;
                this.sampleFrames = this.view.frames;
            }
        }
        const state = [s.at, s.energy, s.bag, s.money, s.turn, s.notice, this.panel, s.tick < s.notice, this.ready].join(',');
        if (this.last === state)
            return;
        this.last = state;
        el('meters').innerHTML = '<b>◆ ' + s.money + '　' + ('★'.repeat(stars(m, s)) || '☆') + '</b><span>Pack ' + s.bag + '/' + capacity(j) + '</span><span>⚡ ' + s.energy + '</span><span>' + Math.max(0, Math.floor(s.at / m.w) - 3) + 'm</span>';
        el('meters').classList.toggle('low', s.energy < .15 * m.energy);
        el('news').textContent = this.panel === 'aim' ? 'Tap an area to reveal' : this.panel === 'overview' ? 'Tap to return' : s.tick < s.notice ? s.message : depot(tile(s, s.at)) ? 'Bank · Shop available' : m.title + '　' + '!'.repeat(sense(m, s));
        el('shaft').dataset.turn = String(s.turn);
        el('shaft').dataset.cell = s.at % m.w + ',' + Math.floor(s.at / m.w);
    }
}
