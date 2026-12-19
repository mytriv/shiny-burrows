import { submitMineScore, type LeaderboardUser } from './crazyLeaderboard';
import { resolveLanguage, setLanguage } from '../i18n';
import type { CloudLoad } from './youtube-playables';

type Settings = {muteAudio:boolean};
type SDK = {
    user?: LeaderboardUser & {systemInfo?: {locale?:string}};
    init():Promise<void>;
    game:{
        settings:Settings;
        addSettingsChangeListener(fn:(settings:Settings)=>void):void;
        gameplayStart():void; gameplayStop():void;
        loadingStart():void; loadingStop():void;
        happytime():void;
        reportGameCompletedPercentage(value:number):void;
    };
    data:Pick<Storage,'getItem'|'setItem'>;
    ad:{requestAd(kind:'midgame', callbacks:{adStarted():void;adFinished():void;adError():void}):void};
};
declare global { interface Window { CrazyGames?:{SDK:SDK} } }
const key='shiny-expedition-v1';
export class CrazyHost {
    readonly active=true;
    private api?:SDK;
    private writable=false;
    private playing=false;
    private requested=false;
    private hidden=false;
    transition=false;
    private ad=false;
    private muted=false;
    private lastPercent=-1;
    private sound?: (v:boolean)=>void;
    private pause?: ()=>void;
    private resume?: ()=>void;
    get audioEnabled(){return !this.muted && !this.ad && !this.hidden;}
    onAudioEnabledChange(fn:(v:boolean)=>void){this.sound=fn;}
    onPause(fn:()=>void){this.pause=fn;}
    onResume(fn:()=>void){this.resume=fn;}
    private notify(fn:(game:SDK['game'])=>void) {
        try { if(this.api) fn(this.api.game); } catch { this.reportWarning(); }
    }
    firstFrameReady(){
        const visibility=()=>{
            if(this.hidden===document.hidden) return;
            this.hidden=document.hidden;
            this.sync();
            if(this.hidden) this.pause?.();
            else this.resume?.();
        };
        document.addEventListener('visibilitychange',visibility);
        window.addEventListener('pagehide',()=>{this.hidden=true;this.sync();this.pause?.();});
        window.addEventListener('pageshow',visibility);
        visibility();
    }
    async loadData():Promise<CloudLoad>{
        try {
            const api=window.CrazyGames?.SDK;
            if(!api) return {kind:'error'};
            let timeout=0;
            try {
                await Promise.race([api.init(),new Promise((_,reject)=>{timeout=window.setTimeout(reject,12000);})]);
            } finally {clearTimeout(timeout);}
            this.api=api;
            try { setLanguage(resolveLanguage(api.user?.systemInfo?.locale)); }
            catch { /* Missing locale must not disable saves or audio. */ }
            this.notify(g=>g.loadingStart());
            const settings=(v:Settings)=>{ this.muted=!!v.muteAudio; this.sound?.(this.audioEnabled); };
            settings(api.game.settings);
            api.game.addSettingsChangeListener(settings);
            const data=api.data.getItem(key) ?? '';
            this.writable=true;
            return {kind:'loaded',data};
        } catch { return {kind:'error'}; }
    }
    gameReady(){this.notify(g=>g.loadingStop());}
    async saveData(data:string){
        if(!this.writable||!this.api) return false;
        try {this.api.data.setItem(key,data);return true;}
        catch {this.reportWarning();return false;}
    }
    // Only fresh clear events can enter the weekly competition. Autosaves,
    // lifetime stars and restored result screens are independent.
    async clearMine(gold:number,rating:number){
        const key=import.meta.env.VITE_CRAZYGAMES_LEADERBOARD_KEY;
        if(!key || rating<1 || rating>3 || !Number.isInteger(rating)) return;
        try { await submitMineScore(this.api?.user,key,gold); }
        catch { console.warn('CrazyGames leaderboard submission unavailable'); }
    }
    async sendScore(stars:number){
        const percent=Math.floor(stars*100/93);
        if(percent>this.lastPercent){
            this.lastPercent=percent;
            this.notify(g=>g.reportGameCompletedPercentage(percent));
        }
        return true;
    }
    gameplay(value:boolean){ this.requested=value; this.sync(); }
    private sync(){
        const next=this.requested&&!this.hidden&&!this.ad;
        if(next===this.playing)return;
        this.playing=next;
        this.notify(g=>next?g.gameplayStart():g.gameplayStop());
    }
    celebrate(){this.notify(g=>g.happytime());}
    // Called only between completed mines. The platform controls availability.
    betweenMines(next:()=>void){
        if(!this.api) return next();
        let finished=false;
        this.transition=true;
        const rush=document.getElementById('rush');
        if(rush)rush.inert=true;
        const done=()=>{
            if(finished)return;
            finished=true;
            this.ad=false;
            this.transition=false;
            if(rush)rush.inert=this.hidden;
            this.sound?.(this.audioEnabled);
            next();
        };
        try {
            this.api.ad.requestAd('midgame',{
                adStarted:()=>{if(!finished){this.ad=true;this.sync();this.sound?.(false);}},
                adFinished:done,adError:done
            });
        } catch {done();}
    }
    reportWarning(){console.warn('CrazyGames integration unavailable');}
    reportError(){console.error('Shiny Burrows encountered an error');}
}
export const crazy = import.meta.env.MODE==='crazygames' ? new CrazyHost() : undefined;
