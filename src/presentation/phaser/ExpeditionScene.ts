import { DirectionLock, lockCandidate, lockHelp, lockMarkup, stickMarkup } from './DirectionLock';
import { localize, t } from '../../i18n';
import { crazy } from '../../platform/crazyGames';
import { soundtrack, type Cue } from '../../platform/audio';
import { bindOptions } from '../../platform/options';
import { RegionPicker } from './RegionPicker';
import { returnRoute, staminaWarning, type ReturnRoute } from '../../core/returnRoute';
import { session } from '../../platform/playablesSession';
import { Preferences } from '../../platform/preferences';
import { onSurface, needsDecision, discoveries, followingMine, gearLessons, lessons, trapReason, type Guide, type Lesson } from '../../core/expeditionGuide';
import type { Run } from '../../core/expedition';
import Phaser from 'phaser';
import { cancelDig, purchasePreview, upgradePrice, challenge, mines, journal, enter, finish, tick, stars, capacity, price, tile, depot, use, buy, sense, type Mine } from '../../core/expedition';
import { decode, encode, type Book } from '../../platform/expeditionSave';
import { ExpeditionView } from '../three/ExpeditionView';
import { dock, meters, pauseButton } from './MiningHud';
import { LanternGallery } from '../three/LanternGallery';
import { YouTubePlayables } from '../../platform/youtube-playables';
import './expedition.css';
const el = (id: string) => document.getElementById(id) as HTMLElement;
const button = (id: string, text: string, disabled = false) => '<button data-cmd="' + id + '" ' + (disabled ? 'disabled' : '') + '>' + text + '</button>';
const title = (mine: Mine) => mine.title.replaceAll('"', '').replace(/^(\d+)\.\s*/, '$1. ');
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
    private picker: RegionPicker | undefined;
    private panel = 'boot';
    private purchase = -1;
    private wayBack: ReturnRoute | undefined;
    private routeKey = '';
    private heldDig = false;
    private pad = new Map<string, string>();
    private tap = '';
    private drive?:DirectionLock;
    private touch: { id:number; x:number; y:number; dragged:boolean; armed:string; stopping:boolean } | undefined;
    private acc = 0;
    private fpsEnabled = true;
    private sampleStart = 0;
    private sampleFrames = 0;
    private host = session?.host ?? new YouTubePlayables();
    private prefs = session?.prefs ?? new Preferences(this.host.active);
    private audio = soundtrack(this.prefs,this.host);
    private suspended = false;
    private last = '';
    private ready = false;
    private cloud = '';
    private saving = Promise.resolve();
    private pendingReady = false;
    private gallery?: LanternGallery;
    create() {
        this.fpsEnabled = this.prefs.get('fps');
        const options = session ? (el('options') as HTMLDialogElement) :
            bindOptions(this.prefs,this.host,()=>this.save());
        options.addEventListener('close',()=>{
            if (session?.inMenu || this.panel!=='pause') return;
            this.fpsEnabled = this.prefs.get('fps');
            this.view?.feedback.clear();
            this.gallery?.setMotion(this.prefs.get('motion'));
            this.routeKey = '';
            this.show('pause');
        });
        const markup = `<div id="rush">
            <div id="shaft">${crazy?'':'<span id="fps" hidden></span>'}${stickMarkup}</div>${lockMarkup}
            <header><div id="meters"></div>${pauseButton}</header><div id="news" role="status"></div>
            <aside id="coach" hidden><div id="lesson" role="status"></div><button data-cmd="dismiss" aria-label="Dismiss tip">×</button></aside>
            <div id="pad">${dock}<button class="tool" data-cmd="stop" hidden><svg viewBox="0 0 40 40" aria-hidden="true"><rect x="6" y="6" width="28" height="28" rx="7" fill="#ffdd89" stroke="#542537" stroke-width="3"/><path d="M12 12h16" stroke="#fff4c2" stroke-width="3" stroke-linecap="round"/></svg>Stop dig</button></div>
            <div id="shade"><div id="card">Unpacking expedition…</div></div></div>`;
        if (session) {
            document.body.insertAdjacentHTML('beforeend', markup);
            el('rush').hidden = true;
        } else {
            const languages = el('languages');
            document.body.innerHTML = markup;
            document.body.append(options,languages);
        }
        localize(el('rush'));
        this.bindSteering();
        if (!session) this.createView();
        const clear = () => {
            this.resetTouch();
            this.pad.clear();
            this.tap = '';
        };
        const keyId = (e:KeyboardEvent) => e.code || e.key.toLowerCase();
        window.addEventListener('keydown', e => {
            if (crazy?.transition || options.open || el('languages').hasAttribute('open') || this.suspended || this.panel === 'boot') return;
            if(this.picker && ['ArrowLeft','ArrowRight'].includes(e.key)) {
                e.preventDefault();
                if(!e.repeat)this.picker.change(e.key==='ArrowRight'?1:-1);
                return;
            }
            if (e.key==='Escape' && this.drive?.open) {
                this.drive.expand(false);
                el('lockToggle').focus();
                e.preventDefault();
                return;
            }
            if (!this.panel && e.code === 'Space' && (this.drive?.active || this.book.s?.action === 'dig')) {
                e.preventDefault();
                this.stopDig();
                return;
            }
            const cmd = keys[/^Key[AWSD]$/.test(e.code) ? e.code.slice(3).toLowerCase() : e.key.toLowerCase()];
            if (!cmd || e.repeat)
                return;
            if (directions.includes(cmd) && !this.panel) {
                if(this.drive?.active) this.stopDig();
                this.drive?.expand(false);
                this.pad.set(keyId(e), cmd);
                this.tap = cmd;
                e.preventDefault();
            }
            else if (!directions.includes(cmd))
                this.command(cmd);
        });
        window.addEventListener('keyup', e => {
            if (this.pad.delete(keyId(e)) && !this.pad.size && this.heldDig) this.stopDig();
        },true);
        window.addEventListener('pointerdown', e => {
            if (this.suspended) return;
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
                    this.feedback(use(this.mine, this.book.s, this.book.j, 6, p)?'scan':'warn',this.book.s.at);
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
        if (!session && !this.host.active) {
            window.addEventListener('blur', pause);
            window.addEventListener('pagehide', () => this.save());
        }
        const pauseHost = () => {
            this.suspended = true;
            this.resetTouch();
            // Stop holds, but keep a tap already accepted before the next fixed step.
            this.pad.clear();
            el('rush').inert = true;
            options.inert = true;
            this.audio.pause(true);
            this.game.loop.sleep();
        };
        const resumeHost = () => {
            this.suspended = false;
            el('rush').inert = false;
            this.game.loop.wake();
            options.inert = false;
            this.audio.pause(false);
            if (this.pendingReady) this.loaded();
        };
        if (session) {
            const app = session;
            let deferredLoad = app.paused;
            app.suspendScene = paused => {
                if (paused) pauseHost();
                else if (!app.inMenu) {
                    resumeHost();
                    if (deferredLoad) {
                        deferredLoad = false;
                        void this.loadBook();
                    }
                }
            };
            app.checkpoint = () => this.save();
            app.enter = (firstMine=false) => {
                if (!app.inMenu || app.paused || this.pendingReady) return;
                app.inMenu = false;
                app.showMenu?.(false);
                el('rush').hidden = false;
                this.routeKey = '';
                this.fpsEnabled = this.prefs.get('fps');
                if (!this.view) this.createView();
                this.gallery?.setMotion(this.prefs.get('motion'));
                if (firstMine) {
                    this.start(this.mine);
                    this.show('');
                } else this.openBook();
                resumeHost();
            };
        } else {
            this.host.onPause(pauseHost);
            this.host.onResume(resumeHost);
        }
        if (session?.paused) pauseHost();
        else void this.loadBook();
    }
    private createView() {
        this.gallery = new LanternGallery(this.prefs.get('motion'));
        this.view = new ExpeditionView(el('shaft'), this.gallery);
        if (session) this.view.gpu.domElement.addEventListener('webglcontextlost', () => {
            this.host.reportWarning();
            if (!this.panel) this.show('pause');
            this.save();
        });
    }
    private resetTouch() {
        if(this.drive?.active){
            this.tap='';
            this.heldDig=false;
            if(this.book.s) cancelDig(this.book.s);
        }
        this.drive?.set('');
        this.touch = undefined;
        this.pad.delete('stick');
        el('stick').hidden = true;
        el('stick').classList.remove('armed','lockable');
    }
    private lockDirection(dir:string) {
        if(this.panel || this.suspended || !this.book.s || this.book.s.ended) return;
        this.resetTouch();
        this.drive?.set(dir);
        this.pad.set('stick',dir);
        this.tap=dir;
    }
    private stopDig() {
        const s = this.book.s;
        this.heldDig = false;
        const cancelled=!this.panel && s && cancelDig(s);
        if(this.drive?.active) this.resetTouch();
        if (!s || !cancelled) return;
        this.feedback('stop',s.at);
        this.pad.clear();
        this.tap = '';
        this.resetTouch();
        this.last = '';
        this.save();
    }

    private bindSteering() {
        const shaft=el('shaft'),stick=el('stick');
        const direction=(dx:number,dy:number)=>Math.abs(dx)>Math.abs(dy)
            ? dx<0?'left':'right' : dy<0?'up':'down';
        this.drive=new DirectionLock(dir=>this.lockDirection(dir),()=>this.stopDig());
        window.addEventListener('blur',()=>{if(this.drive?.active) this.stopDig();});
        document.addEventListener('visibilitychange',()=>{
            if(document.hidden && this.drive?.active) this.stopDig();
        });
        shaft.addEventListener('contextmenu',e=>e.preventDefault());
        shaft.addEventListener('pointerdown',e=>{
            if (this.suspended||this.panel||this.touch||e.button!==0||!e.isPrimary) return;
            const stopping=!!this.drive?.active || !!this.drive?.open;
            if(this.drive?.active) this.stopDig();
            this.drive?.expand(false);
            this.touch={id:e.pointerId,x:e.clientX,y:e.clientY,dragged:false,armed:'',stopping};
            shaft.setPointerCapture(e.pointerId);
        });
        shaft.addEventListener('pointermove',e=>{
            const t=this.touch;
            if (!t||e.pointerId!==t.id) return;
            const dx=e.clientX-t.x,dy=e.clientY-t.y,len=Math.hypot(dx,dy);
            if (len<(t.dragged?9:15)) {
                if (t.dragged) {
                    t.armed='';
                    if (this.heldDig) this.stopDig();
                    this.pad.delete('stick');
                    this.tap='';
                    stick.hidden=true;
                }
                return;
            }
            t.dragged=true;
            const d=direction(dx,dy);
            // Once a long drag turns, require a fresh gesture to lock again.
            if(t.armed && t.armed!==d) t.stopping=true;
            const lockable=e.pointerType==='touch' && !t.stopping;
            t.armed=lockable && lockCandidate(dx,dy,t.armed===d)?d:'';
            stick.classList.toggle('lockable',lockable);
            stick.classList.toggle('armed',!!t.armed);
            stick.style.setProperty('--angle',Math.atan2(dy,dx)+'rad');
            if(this.pad.get('stick')!==d){
                this.tap=d;
                this.pad.set('stick',d);
            }
            stick.hidden=false;
            stick.style.left=t.x+'px';
            stick.style.top=t.y+'px';
        });
        shaft.addEventListener('pointerup',e=>{
            const t=this.touch,s=this.book.s,m=this.mine;
            if(!t||t.id!==e.pointerId)return;
            if(t.armed){
                this.lockDirection(t.armed);
                return;
            }
            if (t.dragged && this.heldDig) this.stopDig();
            this.resetTouch();
            if(t.dragged||t.stopping||!s||this.panel||this.suspended)return;
            const p=this.view?.cell(m,e.clientX,e.clientY)??-1;
            if(p===s.at) this.stopDig();
            if(p>=0&&p!==s.at)this.tap=direction(p%m.w-s.at%m.w,Math.floor(p/m.w)-Math.floor(s.at/m.w));
        });
        const cancel=(e:PointerEvent)=>{
            if(e.pointerId===this.touch?.id){this.resetTouch();this.tap=''}
        };
        shaft.addEventListener('lostpointercapture',cancel);
        shaft.addEventListener('pointercancel',cancel);
    }
    private async loadBook() {
        if (!session) this.host.firstFrameReady();
        try {
            const result = await this.host.loadData();
            if (result.kind === 'error')
                throw Error();
            this.cloud = result.kind === 'loaded' ? result.data : '';
            const root = this.cloud ? JSON.parse(this.cloud) : {};
            if (!root || typeof root !== 'object' || Array.isArray(root))
                throw Error();
            // The public Playables URL is a session-only preview outside YouTube.
            if (session && !this.host.active) {
                this.loaded();
                return;
            }
            if (session) { this.prefs.restore(root.expeditionSettings); this.audio.sync(); }
            const raw = this.host.active ? root.expedition : localStorage.getItem(key);
            if (session && raw !== undefined && typeof raw !== 'string') throw Error();
            if (raw || (session && raw !== undefined)) {
                const b = decode(raw);
                if (!b)
                    throw Error();
                this.book = b;
            }
            this.ready = true;
        }
        catch {
            this.ready = false;
            session?.host.reportWarning();
        }
        if (this.suspended) this.pendingReady = true;
        else this.loaded();
    }
    private loaded() {
        this.pendingReady = false;
        if (session) {
            this.returnToMenu();
            this.host.gameReady();
            if (crazy) {
                const total=this.book.j.stars.reduce((sum,n)=>sum+n,0);
                void crazy.sendScore(total);
                if (!this.book.s && !total && !this.book.guide?.seen.length) {
                    session.enter?.(true);
                }
            }
        } else this.openBook();
    }
    private returnToMenu() {
        if (!session) return;
        crazy?.gameplay(false);
        session.inMenu = true;
        this.picker?.dispose();
        this.picker = undefined;
        this.suspended = true;
        this.pad.clear();
        this.tap = '';
        this.resetTouch();
        this.game.loop.sleep();
        this.audio.scene('home');
        el('rush').hidden = true;
        session.showMenu?.(true);
    }
    private openBook() {
        this.pendingReady = false;
        const s = this.book.s;
        if (s)
            this.mine = mines.find(m => m.id === s.id) ?? this.mine;
        const pending = s && this.guide.decision === 'pending' && stars(this.mine,s);
        const sealed = s && trapReason(this.mine,s,this.book.j) === 'sealed';
        this.show(!s ? 'levels' : s.ended ? 'result' : s.supply ? 'shop' : sealed ? 'sealed' : pending ? 'earned' : 'pause');
        if (!session) this.host.gameReady();
    }
    private save() {
        if (!this.ready)
            return;
        try {
            const raw = encode(this.book);
            if (!this.host.active)
                localStorage.setItem(key, raw);
            else {
                const payload = JSON.stringify({ ...JSON.parse(this.cloud || '{}'), expedition: raw,
                    ...(session && {expeditionSettings: this.prefs.snapshot()}) });
                if (new TextEncoder().encode(payload).length > 512000)
                    throw Error();
                if (session) {
                    const total = mines.reduce((sum, mine) => sum + (mine.menu && mine.index !== null ? this.book.j.stars[mine.index] ?? 0 : 0), 0);
                    session.save(payload, total);
                    return;
                }
                this.saving = this.saving.then(async () => {
                    if (!await this.host.saveData(payload))
                        this.ready = false;
                });
            }
        }
        catch {
            this.ready = false;
            session?.host.reportWarning();
        }
    }
    private blockedUntil = 0;
    private feedback(cue:Cue, at:number) {
        this.audio.play(cue);
        const s = this.book.s;
        if (s && this.prefs.get('motion') && this.prefs.get('particles'))
            this.view?.feedback.add(s,at,cue);
    }
    private get guide(): Guide {
        return this.book.guide ??= {seen: []};
    }
    private checkKey = '';
    private pending: Lesson[] = [];
    private until = 0;
    private activeTip: Lesson | undefined;

    private teach(id: Lesson) {
        if (!this.guide.seen.includes(id)) this.guide.seen.push(id);
        const [heading, text] = lessons[id];
        return '<strong>' + heading + '</strong> ' + text;
    }

    private guidePlayer(s: Run) {
        const m = this.mine, j = this.book.j, guide = this.guide;
        const key = [s.turn, s.fuses.length, s.warnings.length, s.left > 0, s.slide].join('/');
        const changed = key !== this.checkKey;
        if (changed) {
            this.checkKey = key;
            const reason = trapReason(m,s,j);
            if (reason === 'sealed') {
                this.show('sealed');
                this.save();
                return;
            }
            if (!reason && !s.left && !s.slide && !s.fuses.length && !s.warnings.some(w=>w.due)) guide.retryDismissed = false;
            if (reason === 'retry' && !guide.retryDismissed) {
                this.show('trapped');
                return;
            }
        }
        if (needsDecision(m,s,guide)) {
            guide.returnPrompt = false;
            guide.decision = 'pending';
            this.audio.play('win');
            if (stars(m,s)===3 && (j.stars[m.index ?? -1] ?? 0)<3) crazy?.celebrate();
            this.show('earned');
            this.save();
            return;
        }
        if (changed) {
            if (!this.prefs.get('tips')) return;
            const incoming = discoveries(m,s,j);
            // Keep the tip on the side of the screen opposite the mole.
            el('coach').classList.toggle('below', Math.floor(s.at / m.w) < m.h / 2);
            if (!s.bag) this.pending = this.pending.filter(id => id !== 'bank' && id !== 'haul' && id !== 'full');
            if (!s.turn && Math.floor(s.at / m.w) === 3) incoming.unshift('move');
            if (s.depth || s.rung[s.at + m.w] || s.action === 'dig') incoming.unshift('dig');
            for (const id of incoming) {
                if (guide.seen.includes(id) || this.pending.includes(id)) continue;
                if (['collapse','lava','gas','ice','thief','biter','full','bank','haul','ore','dig'].includes(id)) {
                    this.pending.unshift(id);
                    this.until = 0;
                } else this.pending.push(id);
            }
        }
        if (s.tick < this.until || (!this.activeTip && !this.pending.length)) return;
        const id = this.pending.shift();
        const coach = el('coach');
        if (!id) {
            if (this.activeTip) coach.hidden = true;
            this.activeTip = undefined;
            return;
        }
        this.activeTip = id;
        this.until = s.tick + 480;
        let copy = this.teach(id);
        if (m.index === 0 && id === 'move') copy = '<strong>First stop · the ladder</strong> Drag right past the bank. Stop at the ladder, then drag down. You can also use the arrow keys.';
        if (m.index === 0 && id === 'dig' && s.at % m.w === 10 && s.depth < 5)
            copy = '<strong>Dig down to 5 m</strong> Hold down to break the soil and step through. Release to stop digging. Look for gold on your left!';
        if (id === 'ore' && m.index === 0 && s.at % m.w === 10 && s.depth <= 5 && !s.bag && !s.money)
            copy = '<strong>Gold on the left!</strong> Go down to 5 m. Dig left through the soil and keep holding toward the gold until you have four chunks.';
        if (id === 'bank' && s.bag * 1000 + s.money < (m.goals.milestones[0] ?? Infinity))
            copy = '<strong>Nice find!</strong> Each chunk is worth 1,000 at BANK. Keep digging or climb back up to unload.';
        el('lesson').innerHTML = copy;
        localize(el('lesson'));
        coach.hidden = false;
    }

    private advice(mode: string, s: Run) {
        const m = this.mine;
        if (!this.prefs.get('tips')) return '';
        const topics: Lesson[] = [];
        if (mode === 'brief') {
            if (s.kits.slice(0,4).some(Boolean)) topics.push('blast');
            if (m.goals.depth) topics.push('depth');
            if (m.goals.reachSurface) topics.push('surface');
            if (m.goals.rescueCount) topics.push('rescue');
            if (m.goals.totem) topics.push('totem');
            if (m.zones.length) topics.push('collapse');
            topics.push(...gearLessons(s));
        }
        if (mode === 'shop') {
            topics.push(s.supply ? 'cache' : 'shop');
            if (!s.supply && (m.index ?? 0) >= 28) topics.push('upgrades');
        }
        if (mode === 'tools') topics.push(...gearLessons(s));
        return topics.filter(id => !this.guide.seen.includes(id))
            .map(id => '<p class="lesson">' + this.teach(id) + '</p>').join('');
    }

    private start(m: Mine) {
        if (m.index === null || !m.menu || !challenge(m.index) && !this.book.j.open.includes(m.index))
            return;
        this.mine = m;
        this.routeKey = '';
        this.view?.setTrail(undefined);
        this.book.s = enter(m, this.book.j);
        this.book.guide = {seen: this.guide.seen};
        this.pending = [];
        this.activeTip = undefined;
        this.until = 0;
        this.checkKey = '';
        el('coach').hidden = true;
        this.show('brief');
        this.save();
    }
    private command(cmd: string) {
        if (crazy?.transition || this.panel === 'boot' || this.suspended)
            return;
        const { s, j } = this.book, m = this.mine;
        if (!crazy && cmd === 'fps') {
            this.fpsEnabled = !this.fpsEnabled;
            this.prefs.set('fps', this.fpsEnabled);
            session?.checkpoint?.();
            if (this.picker) this.picker.setFPS(this.fpsEnabled);
            else this.show(this.panel);
            return;
        }
        if (cmd === 'menu') {
            this.save();
            if (session) return this.returnToMenu();
            void this.saving.then(() => location.assign(this.prefs.route('./')));
            return;
        }
        if (this.picker && (cmd === 'prev' || cmd === 'next')) {
            this.picker.change(cmd==='prev'?-1:1);
            return;
        }
        if (cmd === 'depart' || /^level\d+$/.test(cmd)) {
            const selected = this.picker?.choose(cmd === 'depart'?undefined:Number(cmd.slice(5)));
            if (selected)
                this.start(selected);
            return;
        }
        if (!s)
            return;
        if (['leave','finish','next'].includes(cmd) && !s.ended && !onSurface(m,s)) return;
        if (this.drive?.active && cmd!=='dismiss' && cmd!=='stop') this.stopDig();
        if (cmd === 'stop') {
            this.stopDig();
            return;
        }
        if (cmd === 'route' && this.panel === 'pause') {
            this.prefs.set('route', !this.prefs.get('route'));
            session?.checkpoint?.();
            this.routeKey = '';
            this.show('pause');
            return;
        }
        if (cmd === 'leave') {
            if (!this.panel) this.show('leave');
            return;
        }
        if (cmd === 'dismiss') {
            this.until = 0;
            el('coach').hidden = true;
            return;
        }
        if (cmd === 'guide') {
            this.show('guide');
            return;
        }
        if (cmd === 'back') {
            this.show('pause');
            return;
        }
        if (cmd === 'next' && stars(m,s)) {
            const next = followingMine(m,s,j);
            if (!next) return;
            const completed = !s.ended;
            finish(m,s,j);
            if (crazy && completed) {
                void crazy.clearMine(s.money,stars(m,s));
                this.save();
                crazy.betweenMines(()=>this.start(next));
            } else this.start(next);
            return;
        }
        if (cmd === 'settings' && this.panel==='pause') {
            (el('options') as HTMLDialogElement).showModal();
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
        if (s.ended || this.panel === 'sealed')
            return;
        if (cmd === 'finish') {
            finish(m, s, j);
            if (s.ended) void crazy?.clearMine(s.money,stars(m,s));
            this.show('result');
            this.save();
            return;
        }
        if (this.panel === 'confirm' && (cmd === 'cancel' || cmd === 'pause')) {
            this.show('shop');
            return;
        }
        if ((cmd.startsWith('buy') && this.panel === 'shop') || (cmd === 'confirm' && this.panel === 'confirm')) {
            if (cmd !== 'confirm') {
                this.purchase = Number(cmd.slice(3));
                if (purchasePreview(m,s,j,this.purchase)) {
                    this.show('confirm');
                    return;
                }
            }
            const purchased = buy(m, s, j, this.purchase);
            this.audio.play(purchased?'buy':'warn');
            this.show('shop');
            if (this.prefs.get('motion')) el('card').querySelector('h2')?.animate?.(
                [{color:purchased?'#9aff70':'#ff9679',filter:'brightness(1.4)'},{filter:'none'}],490);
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
                this.feedback(k<4?'fuse':k===5?'support':'scan',s.at);
                this.show('');
                this.save();
            }
            else {
                this.audio.play('warn');
                el('tip').textContent = t('No valid target here. Move, then try again.');
            }
            return;
        }
        if (cmd === 'resume' || cmd === 'remind' || cmd === 'pause' && this.panel) {
            if (this.panel === 'earned') {
                this.guide.decision = 'continue';
                this.guide.offered = stars(m,s);
                this.guide.returnPrompt = cmd === 'remind';
            }
            if (this.panel === 'trapped') this.guide.retryDismissed = true;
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
            this.feedback('warn',s.at);
            s.message = 'Finish the current action first';
            s.notice = s.tick + 50;
            return;
        }
        if (cmd === 'shop' && !depot(tile(s, s.at))) {
            this.feedback('warn',s.at);
            s.message = 'Stand at the surface bank to trade';
            s.notice = s.tick + 100;
            return;
        }
        this.show(cmd);
    }
    private show(mode: string) {
        this.picker?.dispose();
        this.picker = undefined;
        el('rush').classList.toggle('atlas',mode==='levels');
        this.panel = mode;
        crazy?.gameplay(!mode);
        this.heldDig = false;
        if (!mode) { this.checkKey = ''; this.blockedUntil = 0; }
        el('rush').classList.toggle('in-mine', !mode);
        this.resetTouch();
        this.pad.clear();
        this.tap = '';
        this.last = '';
        const { s, j } = this.book, m = this.mine;
        const shade = el('shade');
        el('rush').classList.toggle('map-open', mode === 'overview' || mode === 'aim');
        shade.hidden = !mode || mode === 'aim' || mode === 'overview';
        el('rush').classList.toggle('panel-open', !shade.hidden);
        if (!crazy) {
            el('fps').hidden = !shade.hidden || !this.fpsEnabled;
            el('fps').textContent = '– FPS';
        }
        this.sampleStart = performance.now();
        this.sampleFrames = this.view?.frames ?? 0;
        if (shade.hidden)
            return;
        if (s)
            this.view?.draw(m, s);
        const back = button('resume', 'Back to mine');
        let html = '';
        if (!this.ready)
            html += '<p>Save unavailable. Progress is session only.</p>';
        if (mode === 'levels' && this.view) {
            this.picker = new RegionPicker(el('card'),this.view.gpu,j,m,this.prefs.get('motion'),this.fpsEnabled,this.ready);
            return;
        }
        if (mode === 'pause')
            html += '<div class="actions">' + button('menu', '‹ Menu') + (crazy?'':button('fps', this.fpsEnabled ? 'FPS: On' : 'FPS: Off')) + '</div>';
        if (s) {
            html += '<h2>' + title(m) + '</h2>';
            const next = followingMine(m,s,j);
            const surface = onSurface(m,s);
            const advance = next && (surface || s.ended) ? button('next', 'Next mine · ' + title(next)) : '';
            if (mode === 'confirm') {
                const preview = purchasePreview(m,s,j,this.purchase);
                if (!preview) return;
                const {before,after,balance,cost} = preview;
                const name = m.shop[this.purchase]?.item ?? ['Pack','Boots','Braces'][this.purchase-8] + ' upgrade';
                html = '<h2>Spend gold and lose ' + (before-after===1?'a star':(before-after)+' stars') + '?</h2><p>' + name + ' costs ' + cost.toLocaleString('en-US') + ' gold.</p>' +
                    '<div class="won">' + '★'.repeat(before) + ' → ' + ('★'.repeat(after) || '☆') + '</div>' +
                    '<p>You’ll have ' + balance.toLocaleString('en-US') + ' gold and ' + after + (after===1?' star':' stars') +
                    ' this run. Your best stays safe.</p>' + button('cancel','Keep my gold') + button('confirm','Buy anyway');
            } else if (mode === 'earned' || mode === 'leave') {
                const rating = stars(m,s), goal = m.goals.milestones[rating];
                const headline = mode === 'leave' ? 'Leave this mine?' : rating === 3 ? 'All three stars!' : rating === 2 ? 'Two stars!' : 'First star!';
                const prompt = !surface ? 'Climb to the surface to leave. Shall I ask again when you get there?' :
                    !rating ? 'Leaving now ends this attempt without a star.' :
                    goal ? 'Leave now or keep digging for ' + goal.toLocaleString('en-US') + ' gold?' : 'Leave now or keep exploring?';
                html = '<div class="won">' + '★'.repeat(rating) + '</div><h2>' + headline + '</h2><p>' +
                    s.money.toLocaleString('en-US') + ' gold · ' + title(m) + '</p><p>' + prompt + '</p>' +
                    (surface && s.bag ? '<p>Visit BANK first to save the gold in your pack.</p>' : '') +
                    (surface ? (mode === 'earned' && advance || button('finish','Leave mine')) : button('remind','Ask me at the surface')) +
                    button('resume','Continue digging');
            } else if (mode === 'sealed') {
                html = '<h2>Game over</h2><p>This tunnel is sealed. There’s no way back with the tools you have.</p>' +
                    '<p>Restart to try another route. Your previous best is safe.</p>' +
                    button('restart','Restart mine') + button('levels','Mine map');
            } else if (mode === 'trapped') {
                html = '<h2>Need a fresh tunnel?</h2><p>I can’t find another productive move with the tools we have. Restarting resets this attempt. Your previous best stays safe.</p>' +
                    button('resume','Keep exploring') + button('restart','Restart mine');
            } else if (mode === 'guide') {
                html = '<h2>Mining guide</h2>' + button('back','Back to pause') +
                    '<p>Earn a star by reaching the first gold target. Spend carefully. Your score is the gold you still have.</p>' +
                    '<p class="lesson"><strong>Direction lock</strong> '+lockHelp+'</p>'+
                    Object.values(lessons).map(([name,text])=>'<p class="lesson"><strong>'+name+'</strong> '+text+'</p>').join('') +
                    button('back','Back to pause');
            } else if (mode === 'brief' || mode === 'pause' || mode === 'result') {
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
                if (mode === 'result') {
                    if (session && mines.every(mine => !mine.menu || (mine.index !== null && j.stars[mine.index])))
                        html += '<p>All 31 mines cleared! Replay any mine to improve your best score.</p>';
                    if (s.energy <= 0) html = '<h2>Game over</h2><p>Out of stamina. ' +
                        (stars(m,s) ? 'Your earned stars still count.' : 'Bank your haul early and rest at the shop.') + '</p>' + html;
                    html += '<p>' + (stars(m, s) ? 'Mine cleared' : 'Below the first milestone') + '</p>' + advance +
                        button('restart', s.energy <= 0 ? 'Restart mine' : 'Play again') + button('levels', 'Mine map');
                } else {
                    if (mode === 'brief') {
                        const goal = goals.milestones[0] ?? 0;
                        html += '<p>Earn your first star with <b>' + goal.toLocaleString('en-US') + ' gold</b>. Each chunk you carry into BANK is worth 1,000.</p>';
                        if (this.prefs.get('tips') && !this.guide.seen.includes('move'))
                            html += '<p class="lesson"><strong>Let’s go digging!</strong> Tap beside me for one step. Drag and hold to move or dig. Release to stop. Tap Stop dig or press Space to cancel a tap. WASD and arrows work too.</p>';
                        html += this.advice(mode,s);
                    } else {
                        html += advance + button('guide', 'Mining guide') +
                            button('route', 'Way back · ' + (this.prefs.get('route') ? 'On' : 'Off'));
                        if (this.prefs.get('route')) html += '<p>Follow the mint arrows through explored tunnels. The energy estimate can change as hazards move.</p>';
                    }
                    html += button('resume', mode === 'brief' ? 'Enter mine' : 'Resume');
                    if (mode === 'pause')
                        html += button('finish', surface ? 'Leave mine' : 'Leave at surface', !surface) + button('restart', 'Retry') + button('settings','Settings');
                }
            }
            else {
                const shop = mode === 'shop';
                html += '<h3>' + (shop ? s.supply ? 'Supply cache · free' : 'Surface shop · ' + s.money : 'Equipment') + '</h3>' + this.advice(mode,s) + '<div class="choices">';
                const hints = ['3 across', '5 across', '5 down', '5 up', 'Reveal scattered cells', 'Brace tunnel', 'Tap map to reveal', 'Recover 40 stamina'];
                m.shop.forEach((v, i) => {
                    const cost = s.supply ? 0 : price(m, s, i), stock = (s.supply ? s.free : s.stock)[i];
                    if (!shop && i === 7)
                        return;
                    html += button((shop ? 'buy' : 'kit') + i, v.item + ' · ' + (shop ? cost : s.kits[i]) + '<br><small>' + hints[i] + (shop ? ' · ' + (stock === -1 ? '∞' : stock) + ' left' : '') + '</small>', shop ? !stock || cost > s.money : !s.kits[i]);
                });
                if (shop && !s.supply && (m.index ?? 0) >= 28 && !j.upgraded.includes(m.index ?? -1))
                    ['Pack', 'Boots', 'Braces'].forEach((v, k) => {
                        const cost = upgradePrice(j,k);
                        if (cost)
                            html += button('buy' + (8 + k), v + ' upgrade · ' + cost, cost > s.money);
                    });
                html += '</div><p id="tip">' + (s.supply ? 'Closing discards unused supplies.' : '') + '</p>' + back;
            }
        }
        if (mode === 'result') html += button('menu', 'Main menu');
        el('card').innerHTML = html;
        localize(el('card'));
        if (this.prefs.get('motion')) {
            const celebration = mode==='earned'||mode==='result';
            if (celebration && this.prefs.get('particles') && s && stars(m,s)>0) {
                const heading = el('card').querySelector('h2');
                if (heading) {
                    heading.style.position = 'relative';
                    for (let i=0;i<14;i++) {
                        const spark = document.createElement('i');
                        spark.setAttribute('aria-hidden','true');
                        spark.style.cssText = 'position:absolute;pointer-events:none;top:50%;left:50%;height:8px;width:8px;background:#ffe375;border-radius:2px';
                        heading.append(spark);
                        const x = Math.sin(i*2.4)*100, y = Math.cos(i*2.4)*48;
                        spark.animate([
                            {transform:'scale(0)'},
                            {transform:'translate('+x+'px,'+(y-28)+'px) rotate(135deg)',opacity:1,offset:.46},
                            {transform:'translate('+x*1.25+'px,'+(y+40)+'px) rotate(320deg)',opacity:0}
                        ],750+i*25).onfinish = ()=>spark.remove();
                    }
                }
            }
            el('card').animate?.([
                {opacity:.65,transform:celebration?'scale(.91)':'translateY(6px)'},
                {opacity:1,transform:'none'}
            ],{duration:celebration?300:135,easing:'ease-out'});
        }
        el('card').scrollTop = 0;
        if (s && !s.supply && document.getElementById('tip'))
            el('tip').textContent = t(s.message);
    }
    update(_time: number, delta: number) {
        const { s, j } = this.book, m = this.mine;
        if (this.suspended) return;
        this.audio.scene(this.picker ? 'home' : this.panel ? 'quiet' : s && s.at>=4*m.w ? 'deep' : 'home');
        if (this.picker) {
            this.picker.frame(delta);
            return;
        }
        if (!s) return;
        if (!this.panel) {
            this.acc = Math.min(150, this.acc + delta);
            while (this.acc >= 1000 / 60 && !this.panel) {
                this.acc -= 1000 / 60;
                const d = this.tap || [...this.pad.values()].at(-1) || '';
                // tick can finish an action and accept the next input on the same step.
                if (s.left <= 1)
                    this.tap = '';
                const old = s.money, bag = s.bag, before = s.at, lost = s.lost.length;
                const dir = [-1, -m.w, m.w, 1][directions.indexOf(d)] ?? 0;
                if (dir && s.action === 'dig' && s.at + dir !== s.target) {
                    cancelDig(s);
                    this.tap = '';
                    this.heldDig = false;
                }
                const {action,left,target,damage,fuses,warnings} = s;
                const material = tile(s,target);
                tick(m, s, j, dir);
                // A failed step (bedrock, map edge or full pack) ends auto input.
                if(this.drive?.active && !s.left) this.resetTouch();
                // Short taps still request a whole dig. Releasing a sustained
                // press stops the current swing, including repeated excavation.
                this.heldDig = s.action === 'dig' && this.pad.size > 0 &&
                    (this.heldDig || s.duration - s.left >= 10);
                if (dir && !left && !s.left && !s.ended && s.tick>=this.blockedUntil) {
                    this.feedback('warn',s.at);
                    this.blockedUntil = s.tick+48;
                }
                for (const f of fuses) if (f.due===s.tick) this.feedback('blast',f.at);
                for (const w of warnings) if (w.due===s.tick && s.base[w.at]===57 && s.fog[w.at]===2) this.feedback('collapse',w.at);
                if (s.warnings.length>warnings.length) this.feedback('warn',s.at);
                if (s.lost.length<lost) this.feedback('rescue',s.at);
                else if (bag>s.bag && s.money>old) this.feedback('bank',s.at);
                else if (s.bag>bag) this.feedback('gold',target);
                else if (left===1 && action==='dig' && material===48) this.feedback('prize',target);
                else if (s.money>old || s.supply) this.feedback(material===39||material===40?'gem':'prize',target);
                else if (left===1 && action==='dig') this.feedback(material===54?'ice':'break',target);
                else if (left===1 && action==='strike') this.feedback('strike',target);
                else if (s.damage>damage) this.feedback('chip',target);
                else if (before!==s.at) this.feedback(s.gas[s.at]?'gas':s.slide?'ice':action==='climb'?'ladder':'step',s.at);
                if (s.ended || (s.notice===s.tick+135 && /^(Scorched|Raided|Cave-in)/.test(s.message))) this.feedback('hurt',s.at);
                if (s.ended) {
                    void crazy?.clearMine(s.money,stars(m,s));
                    this.show('result');
                }
                else if (s.supply)
                    this.show('shop');
                else if ((s.money > old || this.guide.returnPrompt) && needsDecision(m,s,this.guide)) break;
                if (s.ended || s.supply || s.tick % (this.host.active ? 600 : 120) === 0)
                    this.save();
            }
        }
        if (!this.panel) this.guidePlayer(s);
        const routeKey = [s.turn,s.at,s.fuses.length,s.warnings.length,s.kits.join(),s.energy,j.upgrades[1]].join('/');
        if (this.routeKey !== routeKey) {
            this.routeKey = routeKey;
            this.wayBack = returnRoute(m,s,j);
            this.view?.setTrail(this.prefs.get('route') ? this.wayBack?.cells : undefined);
        }
        if (!this.panel || this.panel === 'aim' || this.panel === 'overview')
            this.view?.draw(m, s, !!this.panel, this.panel ? 0 : Math.min(1, this.acc * 60 / 1000));
        // Count completed draws, excluding cached frames and simulation catch-up ticks.
        if (this.fpsEnabled && this.view && !el('fps').hidden) {
            const now = performance.now(), elapsed = now - this.sampleStart;
            if (elapsed >= 500) {
                el('fps').textContent = Math.round((this.view.frames - this.sampleFrames) * 1000 / elapsed) + ' FPS';
                this.sampleStart = now;
                this.sampleFrames = this.view.frames;
            }
        }
        const state = [routeKey, s.action, s.at, s.energy, s.bag, s.money, s.turn, s.notice, this.panel, s.tick < s.notice, this.ready].join(',');
        if (this.last === state)
            return;
        this.last = state;
        const leave = document.querySelector<HTMLButtonElement>('[data-cmd=leave]');
        if (leave) {
            leave.disabled = !onSurface(m,s) || !!this.panel;
            leave.title = t(onSurface(m,s) ? 'Leave mine' : 'Climb to the surface to leave');
        }
        const counters = el('meters');
        const prior = this.prefs.get('motion') ? Array.from(counters.children,c=>c.textContent) : [];
        el('meters').innerHTML = meters(s.money,s.bag,capacity(j),s.energy,Math.max(0, Math.floor(s.at / m.w) - 3));
        localize(el('meters'));
        prior.forEach((value,i)=>{
            const counter = counters.children[i];
            if (counter && value!==counter.textContent) counter.animate?.([
                {filter:'brightness(1.65)',transform:'translateY(-2px)'},{filter:'none',transform:'none'}
            ],260);
        });
        el('meters').classList.toggle('low', s.energy < .15 * m.energy);
        const digging = s.action === 'dig' && !this.panel;
        el('pad').classList.toggle('digging', digging);
        const stop = el('pad').querySelector<HTMLButtonElement>('[data-cmd=stop]');
        if (stop) stop.hidden = !digging;
        const warning = staminaWarning(m,s,this.wayBack);
        const hint = this.prefs.get('route') && !onSurface(m,s) ?
            (this.wayBack ? 'Way up · ' + this.wayBack.steps + ' steps · ~' + this.wayBack.cost + ' energy' : 'No known path up') : '';
        el('news').classList.toggle('warning', !!warning && !this.panel);
        el('news').textContent = t(!this.panel && warning ? warning : this.panel === 'aim' ? 'Tap an area to reveal' : this.panel === 'overview' ? 'Tap to return' : s.tick < s.notice ? s.message : hint ? hint : depot(tile(s, s.at)) ? 'Bank · Shop available' : ('★'.repeat(stars(m, s)) || '☆') + ' ' + (s.bag >= capacity(j) ? 'Return to the bank' : title(m)) + ' ' + '!'.repeat(sense(m, s)));
        el('shaft').dataset.turn = String(s.turn);
        el('shaft').dataset.cell = s.at % m.w + ',' + Math.floor(s.at / m.w);
    }
}
