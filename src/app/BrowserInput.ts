import type { InputIntent,ToolKind } from '../core/model';
export class BrowserInput {
    private lifetime = new AbortController();
    private keys = new Set<string>();
    private pointers = new Map<number, string>();
    private down = false;
    private place = false;
    private buy = false;
    private enabled=true;
    private toolPlace=false;private toolBuy=false;private selected:ToolKind='platform';
    constructor(onPause: () => void, onRestart: () => void, hostManagedLifecycle=false, onStart: () => void = () => undefined) {
        const options = { signal: this.lifetime.signal };
        window.addEventListener('keydown', e => {
            if(!this.enabled)return;
            const code = e.code;
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) e.preventDefault();
            // Held state comes from the original physical press, never OS key repeat.
            if (e.repeat || this.keys.has(code)) return;
            if (['KeyA','KeyD','ArrowLeft','ArrowRight','KeyW','KeyS','ArrowUp','ArrowDown','KeyE','KeyB','KeyF','KeyG','KeyQ'].includes(code)) onStart();
            this.keys.add(code);
            if (code === 'KeyS' || code === 'ArrowDown') this.down = true;
            if (code === 'KeyE') this.place = true;
            if (code === 'KeyB') this.buy = true;
            if (code === 'KeyF') this.toolPlace = true;
            if (code === 'KeyG') this.toolBuy = true;
            if (code === 'KeyQ') this.selected=this.selected==='platform'?'support':this.selected==='support'?'explosive':'platform';
            if (code === 'Escape') { this.clear(); onPause(); }
            if (code === 'KeyR') { this.clear(); onRestart(); }
        }, options);
        window.addEventListener('keyup', e => this.keys.delete(e.code), options);
        if(!hostManagedLifecycle){window.addEventListener('blur', () => this.clear(), options);document.addEventListener('visibilitychange', () => this.clear(), options);}
        document.querySelectorAll<HTMLButtonElement>('button[data-action]').forEach(button => {
            const action = button.dataset.action;
            if (!action) return;
            button.addEventListener('contextmenu', e => e.preventDefault(), options);
            button.addEventListener('pointerdown', e => {
                if (!this.enabled||button.disabled) return;
                onStart();
                e.preventDefault(); button.setPointerCapture(e.pointerId);
                this.pointers.set(e.pointerId, action); button.classList.add('held');
                if (action === 'down') this.down = true;
                if (action === 'platform') {
                    if(this.selected==='platform')this.place=true;else this.toolPlace=true;
                    if(menu)menu.hidden=true;
                    document.querySelector('#equipment-select')?.setAttribute('aria-expanded','false');
                }
                if (action === 'buy') {if(this.selected==='platform')this.buy=true;else this.toolBuy=true;}
            }, options);
            const release = (e: PointerEvent) => {
                this.pointers.delete(e.pointerId);
                if (![...this.pointers.values()].includes(action)) button.classList.remove('held');
            };
            button.addEventListener('pointerup', release, options);
            button.addEventListener('pointercancel', release, options);
            button.addEventListener('lostpointercapture', release, options);
        });
        const menu=document.querySelector<HTMLElement>('#equipment-menu');
        // Secondary touch pointers do not synthesize click while another finger moves.
        const activate=(selector:string,action:(button:HTMLButtonElement)=>void)=>document.querySelectorAll<HTMLButtonElement>(selector).forEach(button=>{
            button.addEventListener('pointerdown',e=>{if(!this.enabled||button.disabled)return;onStart();e.preventDefault();action(button);},options);
            button.addEventListener('click',e=>{if(this.enabled&&e.detail===0&&!button.disabled)action(button);},options);
        });
        activate('#equipment-select',()=>{if(menu){menu.hidden=!menu.hidden;document.querySelector('#equipment-select')?.setAttribute('aria-expanded',String(!menu.hidden));}});
        activate('[data-tool]',button=>{this.selected=button.dataset.tool as ToolKind;});
        document.querySelector('#pause')?.addEventListener('click', () => { if(this.enabled){this.clear();onPause();} }, options);
        document.querySelector('#restart')?.addEventListener('click', () => { if(this.enabled){this.clear();onRestart();} }, options);
    }
    setEnabled(enabled:boolean):void{this.enabled=enabled;if(!enabled)this.clear();}
    destroy(): void { this.clear(); this.lifetime.abort(); }
    clear(): void {
        this.keys.clear(); this.pointers.clear(); this.down = this.place = this.buy = false;
        this.toolBuy=this.toolPlace=false;
        const menu=document.querySelector<HTMLElement>('#equipment-menu');if(menu)menu.hidden=true;
        document.querySelector('#equipment-select')?.setAttribute('aria-expanded','false');
        document.querySelectorAll('.held').forEach(e => e.classList.remove('held'));
    }
    read(): InputIntent {
        if(!this.enabled)return {moveX:0,climbY:0,selectTool:this.selected};
        const held = new Set(this.pointers.values());
        const key = (...codes: string[]) => codes.some(code => this.keys.has(code));
        const left = key('KeyA', 'ArrowLeft') || held.has('left');
        const right = key('KeyD', 'ArrowRight') || held.has('right');
        const up = key('KeyW', 'ArrowUp') || held.has('up');
        const down = key('KeyS', 'ArrowDown') || held.has('down');
        const result: InputIntent = {
            moveX: left === right ? 0 : left ? -1 : 1,
            climbY: up === down ? 0 : up ? -1 : 1,
            downPressed: this.down, placePlatformPressed: this.place, buyPlatformPressed: this.buy,
            selectTool:this.selected,buyToolPressed:this.toolBuy,placeToolPressed:this.toolPlace,
        };
        this.down = this.place = this.buy = false;
        this.toolBuy=this.toolPlace=false;
        return result;
    }
    resetEquipment():void {this.selected='platform';}
}
