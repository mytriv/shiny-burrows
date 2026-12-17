import Phaser from 'phaser';
import { challenge, mines, journal, enter, finish, tick, stars, capacity, price, tile, depot, use, buy, sense, type Mine } from '../../core/expedition';
import { decode, encode, type Book } from '../../platform/expeditionSave';
import { ExpeditionView } from '../three/ExpeditionView';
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
    private book: Book = { version: 1, j: journal(), s: null };
    private mine = mines[0] as Mine;
    private view?: ExpeditionView;
    private panel = 'boot';
    private pad = new Map<string, string>();
    private tap = '';
    private acc = 0;
    private audible = true;
    private audio?: AudioContext;
    private host = new YouTubePlayables();
    private suspended = false;
    private last = '';
    private ready = false;
    private cloud = '';
    private saving = Promise.resolve();
    create() {
        document.body.innerHTML = `<div id="rush"><div id="meters"></div><div id="shaft"></div><div id="news"></div>
 <div id="pad">${directions.map((d, i) => button(d, ['◀', '▲', '▼', '▶'][i] ?? '')).join('')}${button('tools', 'Kits')}${button('shop', 'Shop')}${button('map', 'Map')}${button('pause', 'Ⅱ')}</div>
 <div id="shade"><div id="card">Unpacking expedition…</div></div></div>`;
        for (const [i, name] of ['Left', 'Up', 'Down', 'Right', 'Equipment', 'Shop', 'Map', 'Pause'].entries()) {
            el('pad').children[i]?.setAttribute('aria-label', name);
        }
        this.view = new ExpeditionView(el('shaft'));
        const clear = () => {
            this.pad.clear();
            this.tap = '';
        };
        window.addEventListener('keydown', e => {
            const cmd = keys[e.key.toLowerCase()];
            if (!cmd || e.repeat)
                return;
            if (directions.includes(cmd) && !this.panel) {
                this.pad.set(e.key, cmd);
                this.tap = cmd;
                e.preventDefault();
            }
            else if (!directions.includes(cmd))
                this.command(cmd);
        });
        window.addEventListener('keyup', e => this.pad.delete(e.key));
        window.addEventListener('pointerdown', e => {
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
        window.addEventListener('blur', pause);
        window.addEventListener('pagehide', () => this.save());
        this.host.onPause(() => {
            this.suspended = true;
            pause();
        });
        this.host.onResume(() => { this.suspended = false; });
        this.host.onAudioEnabledChange(v => {
            if (!v && this.audio)
                void this.audio.suspend();
        });
        void this.loadBook();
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
        this.host.gameReady();
        const s = this.book.s;
        if (s)
            this.mine = mines.find(m => m.id === s.id) ?? this.mine;
        this.show(s ? s.ended ? 'result' : s.supply ? 'shop' : 'pause' : 'levels');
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
        this.pad.clear();
        this.tap = '';
        this.last = '';
        const { s, j } = this.book, m = this.mine;
        const shade = el('shade');
        shade.hidden = !mode || mode === 'aim' || mode === 'overview';
        if (shade.hidden)
            return;
        if (s)
            this.view?.draw(m, s);
        const back = button('resume', 'Back to mine');
        let html = '<small>SHINY BURROWS　/　GOLD RUSH</small>';
        if (!this.ready)
            html += '<p>Save unavailable. Progress is session only.</p>';
        if (mode === 'levels') {
            html += '<h1>Expedition</h1><p>' + j.stars.reduce((a, b) => a + b, 0) + ' stars　·　' + j.totems.length + '/6 totems</p>';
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
                    html += '<p>Hold arrows or WASD to walk and excavate. Mine veins from beside them, then take your pack to BANK on the surface. Kits break red stone. Brace shaking tunnels. Finish from Pause after earning a star.</p><p>Green gas slows you down. Ice carries you across tunnels. Watch the warning bars and leave the blast zone. A thief takes one chunk. A red burrower costs 10 stamina.</p>';
                    html += button('resume', mode === 'brief' ? 'Enter mine' : 'Resume');
                    if (mode === 'pause')
                        html += button('finish', stars(m, s) ? 'Finish mine' : 'End attempt') + button('restart', 'Retry') + button('sound', this.audible ? 'Mute' : 'Sound on') + button('classic', 'Classic burrows');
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
                if (!s.left)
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
        if (!this.panel || this.panel === 'aim' || this.panel === 'overview')
            this.view?.draw(m, s, !!this.panel);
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
