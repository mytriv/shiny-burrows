import type { Preferences } from './preferences';
export interface AudioHost {
    readonly active:boolean;
    readonly audioEnabled:boolean;
    onAudioEnabledChange(fn:(enabled:boolean)=>void):void;
}

// Original eighth-note phrases. Zero leaves space for the answering plucks.
const orchard = [
    [48,64,67,0,72,71,67,64,0], [45,69,72,76,0,74,72,0,69],
    [41,65,69,72,0,69,67,65,0], [43,62,0,67,69,71,0,67,0],
    [48,72,0,76,79,76,72,0,67], [40,71,67,64,0,67,71,74,0],
    [41,69,0,72,77,76,72,69,0], [43,67,69,71,0,74,71,0,0]
];
const geodes = [
    [45,76,0,72,0,0,69,0,0], [40,67,0,0,71,0,0,64,0],
    [41,65,0,69,72,0,0,76,0], [43,74,0,0,0,71,67,0,0],
    [38,69,0,0,65,0,64,62,0], [45,60,0,64,0,0,69,72,0],
    [41,76,0,0,77,0,72,0,69], [40,71,0,68,0,64,0,0,0]
];
const cues = {
    tap:[470,620], step:[105], ladder:[250,350], chip:[340], break:[150,84],
    gold:[988,1480], gem:[784,1175,1568], prize:[523,659,784,1047],
    bank:[659,784,988,1318], buy:[880,659,1047], fuse:[290,440],
    blast:[88,46], hurt:[220,147,98], support:[180,280], scan:[440,880,1320],
    rescue:[587,740,880,1175], strike:[240,120], stop:[315,210], ice:[1180,940],
    win:[523,659,784,1047,1318,1568], warn:[330,262], gas:[135], collapse:[145,90,65]
};
export type Cue = keyof typeof cues;
type Mood = 'home' | 'deep' | 'quiet';

class BurrowAudio {
    private ctx?: AudioContext;
    private music?: GainNode;
    private effects?: GainNode;
    private noise?: AudioBuffer;
    private timer?: number;
    private paused = false;
    private mood: Mood = 'home';
    private next = 0;
    private beat = 0;
    constructor(private prefs: Preferences, private host: AudioHost) {
        host.onAudioEnabledChange(() => this.sync());
        const gesture = () => {
            if (!this.allowed() || typeof AudioContext === 'undefined') return;
            if (!this.ctx) {
                try { this.init(new AudioContext()); } catch { return; }
            }
            if (this.ctx?.state !== 'running') this.sync();
        };
        document.addEventListener('keydown', gesture, true);
        document.addEventListener('pointerdown', gesture, true);
        document.addEventListener('click', e => {
            const button = (e.target as Element).closest('button');
            if (button) {
                this.play('tap');
                if (prefs.get('motion')) button.animate?.([{filter:'brightness(1.3)'},{filter:'brightness(1)'}],160);
            }
        }, true);
        if (!host.active) {
            document.addEventListener('visibilitychange', () => this.sync());
            window.addEventListener('pagehide', () => this.pause(true));
            window.addEventListener('pageshow', () => this.pause(false));
        }
    }
    private init(a: AudioContext) {
        this.ctx = a;
        this.music = a.createGain();
        this.effects = a.createGain();
        for (const bus of [this.music,this.effects]) {
            bus.gain.value = 0;
            bus.connect(a.destination);
        }
        this.noise = a.createBuffer(1,Math.ceil(a.sampleRate * .55),a.sampleRate);
        const data = this.noise.getChannelData(0);
        let seed = 7;
        for (let i=0;i<data.length;i++) data[i] = (seed=Math.imul(seed,16807)|0)/2147483648;
        this.sync();
    }
    private allowed() { return !this.paused && this.host.audioEnabled && (this.host.active || !document.hidden); }
    pause(value:boolean) { this.paused = value; this.sync(); }
    scene(mood:Mood) {
        if (mood === this.mood) return;
        if ((this.mood === 'deep') !== (mood === 'deep')) this.beat = 0;
        this.mood = mood;
        this.mix();
    }
    private mix() {
        const a = this.ctx;
        if (!a) return;
        this.music?.gain.setTargetAtTime(this.prefs.get('music') ? this.prefs.volume('musicVolume') / (this.mood==='quiet'?240:100) : 0,a.currentTime,.07);
        this.effects?.gain.setTargetAtTime(this.prefs.get('sound') ? this.prefs.volume('effectsVolume') / 100 : 0,a.currentTime,.018);
    }
    sync() {
        const a = this.ctx;
        if (!a) return;
        this.mix();
        window.clearInterval(this.timer);
        if (!this.allowed()) {
            void a.suspend().catch(()=>{});
            return;
        }
        void a.resume().catch(()=>{});
        if (this.prefs.get('music') && this.prefs.volume('musicVolume')) {
            this.schedule();
            this.timer = window.setInterval(()=>this.schedule(),100);
        }
    }
    private voice(bus:GainNode,hz:number,t:number,len:number,level:number,type:'sine'|'triangle'|'noise',bend=1) {
        const a = bus.context, env = a.createGain();
        const source = type==='noise' ? a.createBufferSource() : a.createOscillator();
        if ('buffer' in source) {
            source.buffer = this.noise ?? null;
            const filter = a.createBiquadFilter();
            filter.frequency.value = hz;
            source.connect(filter).connect(env);
        } else {
            source.type = type==='triangle'?'triangle':'sine';
            source.frequency.value = hz;
            source.frequency.exponentialRampToValueAtTime(hz*bend,t+len);
            source.connect(env);
        }
        env.gain.setValueAtTime(0,t);
        env.gain.linearRampToValueAtTime(level,t+.008);
        env.gain.exponentialRampToValueAtTime(.0001,t+len);
        env.connect(bus);
        source.start(t);
        source.stop(t+len+.01);
    }
    private schedule() {
        const bus = this.music;
        if (!bus) return;
        const now = bus.context.currentTime;
        const deep = this.mood==='deep', score = deep?geodes:orchard, speed = deep ? .39:.303;
        this.next = Math.max(this.next,now+.01);
        while (this.next<now+.2) {
            const i = this.beat%8, bar = score[Math.floor(this.beat/8)%8], t = this.next;
            if (!bar) return;
            const root = bar[0] ?? 48, note = bar[i+1];
            const pluck = (key:number,len:number,gain:number) => {
                const hz = 440*2**((key-69)/12);
                this.voice(bus,hz,t,len,gain,deep?'sine':'triangle');
                this.voice(bus,hz*(deep?3.01:2),t,len*.31,gain*.22,'sine');
            };
            if (i===0 || i===4) pluck(root+(i?7:0),1.25,.092);
            if (i===2 || i===6) pluck(root+(i===2?19:12),.51,.045);
            if (note && (this.beat%128<64 || i%2===0)) pluck(note,deep?1.6:.74,.075);
            if (!deep && i%4===2) this.voice(bus,2300,t,.09,.045,'noise');
            this.next += speed*(i%2 ? .925:1.075);
            this.beat++;
        }
    }
    play(cue:Cue) {
        const bus = this.effects;
        if (!bus || !this.allowed() || !this.prefs.get('sound') || !this.prefs.volume('effectsVolume')) return;
        const t = bus.context.currentTime;
        const heavy = cue==='blast'||cue==='collapse', small = cue==='step'||cue==='chip'||cue==='tap'||cue==='ladder';
        const impact = heavy || ['step','break','chip','strike','support','gas','fuse'].includes(cue);
        if (impact) this.voice(bus,heavy?900:2300,t,heavy ? .54:small ? .09:.26,heavy ? .45:.16,'noise');
        cues[cue].forEach((hz,i)=> this.voice(bus,hz,t+i*(small ? .035:.078),heavy ? .54:small ? .095:.32,small ? .059:.14,
            impact?'triangle':'sine',impact ? .46:1));
    }
}

let player: BurrowAudio | undefined;
export function soundtrack(prefs:Preferences,host:AudioHost) {
    return player ??= new BurrowAudio(prefs,host);
}
