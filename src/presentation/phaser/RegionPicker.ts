import { localize } from '../../i18n';
import type { WebGLRenderer } from 'three';
import { mines, challenge, type Journal, type Mine } from '../../core/expedition';
import { regionWorld } from '../three/RegionWorld';
import './regions.css';

const zones = [...new Set(mines.filter(m=>m.menu).map(m=>m.zone))];
const name = (m:Mine) => m.title.replaceAll('"','').replace(/^\d+\.\s*/,'');
const arrow = (dir:string) => '<button class="round" data-cmd="'+dir+'" aria-label="'+
    (dir==='prev'?'Previous':'Next')+' region"><svg viewBox="0 0 40 40"><path d="'+
    (dir==='prev'?'M25 7L11 20L25 33':'M15 7L29 20L15 33')+'"/></svg></button>';

export class RegionPicker {
    private zone = 0;
    private selected = 0;
    private group: Mine[] = [];
    private world?: ReturnType<typeof regionWorld>;
    private observer: ResizeObserver;
    private sizeChanged = true;
    private swipe?: {x:number;y:number;id:number};
    private suppress = false;
    private swipeEnded = -Infinity;
    private elapsed = 0;
    private budget = 0;

    constructor(private card: HTMLElement, private renderer: WebGLRenderer, private j: Journal,
        current: Mine, private motion: boolean, private fps: boolean, private ready: boolean) {
        this.zone = zones.indexOf(current.zone);
        this.draw(current.index);
        this.observer = new ResizeObserver(()=>{this.sizeChanged=true;});
        this.observer.observe(card);
        card.onpointerdown = e=>{
            if (!e.isPrimary || e.button!==0) return;
            this.suppress=false;
            this.swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
        };
        card.onpointercancel = ()=>{delete this.swipe;};
        card.onscroll = ()=>{this.sizeChanged=true;};
        card.onpointerup = e=>{
            const start = this.swipe;
            if (!start || start.id!==e.pointerId) return;
            delete this.swipe;
            const dx=e.clientX-start.x,dy=e.clientY-start.y;
            // Chromium can suppress the click immediately after a fast swipe.
            // Activate a stationary touch once, ignoring its later synthetic click.
            if (e.pointerType==='touch' && e.timeStamp-this.swipeEnded<500 && Math.hypot(dx,dy)<12) {
                const button=(e.target as Element).closest('button');
                if(button && button.contains(document.elementFromPoint(e.clientX,e.clientY))){
                    this.suppress=true;
                    this.swipeEnded=-Infinity;
                    button.click();
                }
                return;
            }
            if (Math.abs(dx)<48 || Math.abs(dx)<Math.abs(dy)*1.6) return;
            this.suppress=true;
            this.swipeEnded=e.timeStamp;
            this.change(dx<0?1:-1);
        };
        card.onclick = e=>{
            if(this.suppress && e.detail) e.stopPropagation();
        };
    }

    private unlocked(i:number) {
        return challenge(i) || this.j.open.includes(i);
    }

    setFPS(enabled:boolean){
        this.fps=enabled;
        this.card.querySelector('[data-cmd=fps]')?.setAttribute('aria-pressed',String(enabled));
    }

    change(dir:number) {
        this.zone=(this.zone+zones.length+dir)%zones.length;
        const focus = document.activeElement?.getAttribute('data-cmd');
        this.draw(null);
        if(focus==='prev'||focus==='next') this.card.querySelector<HTMLButtonElement>('[data-cmd='+focus+']')?.focus();
    }

    private draw(id:number|null) {
        this.world?.dispose();
        this.group=mines.filter(m=>m.menu && m.zone===zones[this.zone]);
        const j=this.j;
        const open=this.group.map(m=>this.unlocked(Number(m.index)));
        let index=this.group.findIndex(m=>m.index===id);
        if(index<0) index=this.group.findIndex((m,k)=>open[k]&&!j.stars[Number(m.index)]);
        if(index<0) index=Math.max(0,open.indexOf(true));
        this.world=regionWorld(this.renderer,this.zone,open,j.totems.length,this.motion);
        const pins=this.group.map((m,k)=>{
            const i=Number(m.index), bonus= i>=25 && i<=29, stars=j.stars[i]??0;
            const score = j.best[i]??0;
            const label=bonus?'Bonus':i===39?'★':String(i+1);
            const crowns=Array.from({length:3},(_,n)=>'<i class="'+(n<stars?'lit':'')+'">★</i>').join('');
            return '<button class="mine-pin'+(bonus?' chest':'')+'" data-cmd="level'+i+'" '+
                'aria-label="'+name(m)+', '+(open[k]?stars+' of 3 stars, best '+score:'locked')+'" '+(open[k]?'':'disabled')+'>'+
                '<span>'+label+'</span>'+(open[k]?(stars?'<b aria-hidden="true">'+crowns+'</b>':''):'<i class="padlock"></i>')+
                '<span class="sr">'+score+'</span></button>';
        }).join('');
        this.card.innerHTML='<h1 class="sr">Expedition</h1><div class="atlas-top">'+
            '<div class="atlas-tools"><button class="round" data-cmd="menu" aria-label="Main menu"><svg viewBox="0 0 40 40">'+
            '<path style="stroke-width:5" d="M4 19L20 5L36 19M9 15V34H17V23H23V34H31V15"/></svg></button>'+
            (import.meta.env.MODE==='crazygames'?'':'<button data-cmd="fps" aria-pressed="'+this.fps+'">FPS</button>')+
            '<span aria-label="Stars"><strong>★</strong>'+j.stars.reduce((sum,n)=>sum+n,0)+' / 93</span>'+
            '<span aria-label="Totems"><strong>◆</strong>'+j.totems.length+' / 6</span></div>'+
            '<div class="sign-row">'+arrow('prev')+'<div class="region-sign" aria-live="polite"><small>REGION '+(this.zone+1)+' / '+zones.length+
            '</small><div>'+zones[this.zone]+'</div></div>'+arrow('next')+'</div></div>'+
            '<div class="pin-area">'+pins+'</div><div class="atlas-detail" aria-live="polite"></div>';
        localize(this.card);
        this.select(index);
        this.sizeChanged=true;
        this.frame(0);
    }

    private select(index:number){
        const m=this.group[index];
        if(!m) return;
        this.selected=index;
        this.world?.select(index);
        this.card.querySelectorAll('.mine-pin').forEach((el,k)=>el.setAttribute('aria-pressed',String(k===index)));
        const i=Number(m.index), earned=this.j.stars[i]??0, best=this.j.best[i]??0;
        const kind= i<25?'MINE '+(i+1):challenge(i)?'CHALLENGE':i===39?'LEGENDARY':'BONUS';
        const first=m.goals.milestones[earned];
        const unlocked=this.unlocked(i);
        const closed=i===39?'Collect all six totems to enter.':'Earn a star in mine 3, then clear both mines in each pair.';
        const note=first?'★ '+first.toLocaleString('en-US')+' gold':'★★★';
        const detail=this.card.querySelector('.atlas-detail');
        if(detail)detail.innerHTML='<div><small>'+kind+(!this.ready?' · Session only':'')+'</small><div class="mine-name">'+name(m)+'</div>'+
            '<div class="mine-note">'+(unlocked?note+(best?' · Best '+best.toLocaleString('en-US'):''):closed)+'</div></div>'+
            '<button data-cmd="depart" '+(unlocked?'':'disabled')+'>'+(unlocked?'▶ Play':'Locked')+'</button>';
        if(detail) localize(detail);
    }

    // A first tap moves the marker. Tapping the active mine again also enters it.
    choose(id?:number) {
        const index=id===undefined?this.selected:this.group.findIndex(m=>m.index===id);
        const m=this.group[index];
        if (!m || !this.unlocked(Number(m.index))) return;
        if(index===this.selected)return m;
        this.select(index);
        this.sizeChanged=true;
    }

    frame(delta:number){
        if(!this.world)return;
        const force=this.sizeChanged;
        if(force){
            const area=this.card.querySelector<HTMLElement>('.pin-area');
            if(!area || !area.offsetHeight || !area.offsetWidth)return;
            const points=this.world.resize(this.card.clientWidth,this.card.clientHeight,
                {left:area.offsetLeft,top:area.offsetTop-this.card.scrollTop,width:area.offsetWidth,height:area.offsetHeight});
            area.querySelectorAll<HTMLElement>('.mine-pin').forEach((el,k)=>{
                const point=points[k];
                if(!point)return;
                const [x,y,scale]=point;
                el.style.left=(x-area.offsetLeft)+'px';
                el.style.top=(y-area.offsetTop+this.card.scrollTop)+'px';
                el.style.setProperty('--pin',String(Math.min(1.45,scale)));
            });
            this.sizeChanged=false;
        }else if(!this.motion)return;
        this.elapsed+=delta;
        this.budget+=delta;
        const interval=1000/60;
        if(!force && this.budget<interval-.75)return;
        this.world.render(Math.min(.06,this.elapsed/1000));
        this.elapsed=0;
        this.budget=Math.max(0, Math.min(interval,this.budget-interval));
    }

    dispose(){
        this.observer.disconnect();
        this.card.onscroll=this.card.onpointercancel=this.card.onpointerdown=this.card.onpointerup=this.card.onclick=null;
        this.card.scrollTop=0;
        this.world?.dispose();
    }
}
