import { t } from '../../i18n';
import copy from '../../i18n/steering.json';

const padlock = `<svg viewBox="0 0 32 32" aria-hidden="true">
    <path class="shackle" d="M9 15V10a7 7 0 0 1 14 0v5" fill="none" stroke="#fff4c9" stroke-width="4" stroke-linecap="round"/>
    <rect x="4" y="13" width="24" height="17" rx="5" fill="#ffda71" stroke="#552533" stroke-width="2"/>
    <path d="M16 20v4" stroke="#552533" stroke-width="4" stroke-linecap="round"/></svg>`;
const arrows:Record<string,string>={left:'←',up:'↑',down:'↓',right:'→'};
const label=(dir:string)=>dir.slice(0,1).toUpperCase()+dir.slice(1);
export const lockHelp=copy.en[6] ?? '';
export const stickMarkup=`<div id="stick" hidden aria-hidden="true"><i></i><b>${padlock}</b></div>`;
export const lockMarkup=`<div id="drive">
    <button id="lockToggle" aria-label="Direction lock" aria-expanded="false" aria-controls="lockChoices" aria-describedby="lockHint">${padlock}<span aria-hidden="true"></span></button>
    <div id="lockChoices" hidden role="group" aria-label="Direction lock">
        <div>${Object.entries(arrows).map(([dir,arrow])=>'<button data-steer="'+dir+'" aria-label="'+label(dir)+'">'+arrow+'</button>').join('')}</div>
        <p id="lockHint">${lockHelp}</p>
    </div>
    <span class="lock-status" role="status" aria-atomic="true"></span></div>`;

// A clear axis and a second, smaller release radius avoid jitter at the rim.
export function lockCandidate(dx:number,dy:number,alreadyArmed:boolean){
    const major=Math.max(Math.abs(dx),Math.abs(dy));
    return major>=(alreadyArmed?78:96) && Math.min(Math.abs(dx),Math.abs(dy))<=major*.65;
}

export class DirectionLock {
    private root=document.getElementById('drive') as HTMLElement;
    private toggle=document.getElementById('lockToggle') as HTMLButtonElement;
    private choices=document.getElementById('lockChoices') as HTMLElement;
    private status=this.root.querySelector('.lock-status') as HTMLElement;
    private arrow=this.toggle.querySelector('span') as HTMLElement;
    active='';
    constructor(start:(dir:string)=>void,stop:()=>void){
        this.toggle.onclick=()=>{
            if(this.active) stop();
            else this.expand(this.choices.hidden);
        };
        this.choices.querySelectorAll('button').forEach(button=>{
            button.onclick=()=>{
                const dir=button.dataset.steer;
                if(dir) start(dir);
                this.toggle.focus({preventScroll:true});
            };
        });
    }
    get open(){return !this.choices.hidden;}
    expand(value:boolean){
        this.choices.hidden=!value;
        this.toggle.setAttribute('aria-expanded',String(value));
    }
    set(dir:string){
        this.expand(false);
        if(this.active===dir)return;
        this.active=dir;
        this.root.classList.toggle('locked',!!dir);
        this.arrow.textContent=arrows[dir] ?? '';
        const name=dir?t('Stop automatic digging')+' · '+t(label(dir)):t('Direction lock');
        this.toggle.setAttribute('aria-label',name);
        this.status.textContent=t('Direction lock')+' · '+(dir?t(label(dir)):t('Off'));
    }
}
