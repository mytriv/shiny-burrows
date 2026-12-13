import type { GameEvent } from '../core/model';
/** Original synthesized feedback. No assets/network, gameplay timers or audio autoplay. */
export class GameAudio {
    private context:AudioContext|undefined;
    private localEnabled=true;private hostAllowed=true;
    private lastTime=-1;
    private lifetime=new AbortController();
    get enabled():boolean{return this.localEnabled&&this.hostAllowed;}
    constructor(){
        const unlock=()=>{if(!this.enabled)return;this.context??=new AudioContext();if(this.context.state==='suspended')void this.context.resume();};
        window.addEventListener('pointerdown',unlock,{signal:this.lifetime.signal});window.addEventListener('keydown',unlock,{signal:this.lifetime.signal});
        document.querySelector('#sound')?.addEventListener('click',()=>this.setEffectsEnabled(!this.localEnabled),{signal:this.lifetime.signal});
        document.querySelector<HTMLInputElement>('#effects-enabled')?.addEventListener('change',event=>this.setEffectsEnabled((event.currentTarget as HTMLInputElement).checked),{signal:this.lifetime.signal});
        this.syncButton();
    }
    setEffectsEnabled(enabled:boolean):void{this.localEnabled=enabled;this.syncButton();this.suspendIfMuted();}
    setHostAllowed(allowed:boolean):void{this.hostAllowed=allowed;this.syncButton();if(this.enabled&&this.context?.state==='suspended')void this.context.resume();else this.suspendIfMuted();}
    events(events:readonly GameEvent[]):void {
        const e=events.find(e=>e.type==='Explosion')??events.find(e=>e.type==='ChargePlaced')??events.find(e=>e.type==='BoulderReleased')??events.find(e=>e.type==='PlayerCrushed')??events.find(e=>e.type==='BoulderImpact')??events.find(e=>e.type==='TreasureCollected')??events.find(e=>e.type==='TileDug')??events.find(e=>e.type==='TileHit');
        if(e)this.tone(e.type==='Explosion'?65:e.type==='ChargePlaced'?550:e.type==='BoulderReleased'?430:e.type==='PlayerCrushed'||e.type==='BoulderImpact'?90:e.type==='TreasureCollected'?750:e.type==='TileDug'?160:240);
    }
    upgrade():void {this.tone(960);}
    private syncButton():void{const button=document.querySelector<HTMLButtonElement>('#sound'),toggle=document.querySelector<HTMLInputElement>('#effects-enabled');button?.setAttribute('aria-pressed',String(!this.localEnabled));if(button){button.textContent=this.localEnabled?'♪':'×♪';button.setAttribute('aria-label',this.localEnabled?'Turn sound effects off':'Turn sound effects on');}if(toggle)toggle.checked=this.localEnabled;}
    private suspendIfMuted():void{if(!this.enabled&&this.context?.state==='running')void this.context.suspend();}
    private tone(frequency:number):void {
        const c=this.context;if(!this.enabled||!c||c.state!=='running'||c.currentTime-this.lastTime<.045)return;
        this.lastTime=c.currentTime;const oscillator=c.createOscillator(),gain=c.createGain();oscillator.type='sine';oscillator.frequency.setValueAtTime(frequency,c.currentTime);oscillator.frequency.exponentialRampToValueAtTime(frequency*.6,c.currentTime+.08);gain.gain.setValueAtTime(.035,c.currentTime);gain.gain.exponentialRampToValueAtTime(.001,c.currentTime+.1);oscillator.connect(gain);gain.connect(c.destination);oscillator.start();oscillator.stop(c.currentTime+.11);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
    }
    dispose():void {this.lifetime.abort();if(this.context)void this.context.close();}
}
