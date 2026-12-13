import type {GameController} from '../app/GameController';
import type {GameEvent} from '../core/model';
import {ladderAt} from '../core/ladders';
import {platformSupports,validatePlatform} from '../core/platforms';
import {kitCount,toolPrice,validateSupport} from '../core/supports';
import {validateCharge} from '../core/explosives';
import {BALANCE} from '../core/config';
import {cellBox,overlaps,playerBox} from '../core/world';
import type {GameState} from '../core/model';
import {adventureLevels} from '../content/levels/first-burrow';

export function exitLockMessage(state:GameState):string|null {
    const exit=state.level.overlays.find(overlay=>overlay.kind==='exit');
    if(!exit||state.levelGoldCollected>=state.level.treasureQuota||!overlaps(playerBox(state.player.position),cellBox(exit.cell)))return null;
    return 'Exit locked · Find '+(state.level.treasureQuota-state.levelGoldCollected)+' more gold';
}
export class Hud {
    private feedbackUntil=0;
    private failureKind:'rock'|'fall'|null=null;
    private introPosition:{x:number;y:number}|undefined;
    private introActive=true;
    private text(selector:string,value:string):void{const el=document.querySelector(selector);if(el&&el.textContent!==value)el.textContent=value;}
    reset():void{this.feedbackUntil=0;this.failureKind=null;this.introPosition=undefined;this.introActive=true;}
    events(events:readonly GameEvent[],now:number):void {
        const urgent=(e:GameEvent)=>['BoulderReleased','SupportDestroyed','Explosion','PlayerCrushed'].includes(e.type);
        for(const e of [...events.filter(e=>!urgent(e)),...events.filter(urgent)]){
            if(e.type==='PlayerCrushed')this.failureKind='rock';
            if(e.type==='PlayerFell')this.failureKind='fall';
            const reasons={outOfRange:'Choose an adjacent cell',indestructible:'Solid rock',cooldown:'Wait for the next strike',playerOverlap:'Keep the cell clear',outOfBounds:'Outside the mine',notGrounded:'Stand still or grip a ladder',occupied:'That cell is occupied',insufficientFunds:'Not enough gold',noPlatform:'Buy a platform first',noKit:'Buy a kit first',busy:'Finish this step first',noAnchor:'Support needs a solid floor'};
            const message=e.type==='ActionRejected'?reasons[e.reason]:e.type==='ToolBought'?'One '+e.tool+' kit ready.':e.type==='SupportPlaced'?'Arch braces this cell and its ceiling.':e.type==='SupportDestroyed'?'Support removed · Watch the ceiling!':e.type==='ChargePlaced'?'Charge set · Cross marked · Two-second fuse':e.type==='Explosion'?'Cross cleared · Buried gold preserved':e.type==='PlayerCrushed'?'Rock impact · Try the mine again':e.type==='TreasureCollected'?'+'+e.value+' gold!':e.type==='SolidBlocked'?'Solid rock · Choose another direction':e.type==='PlatformBought'?'One platform ready to place.':e.type==='PlatformPlaced'?'Platform built. Hold Down to descend one ladder cell at a time.':e.type==='BoulderReleased'?'Rumble! Rock shaking — move clear!':e.type==='QuotaReached'?'Gold goal reached! Find the green exit.':null;
            if(message){this.text('#feedback',message);this.feedbackUntil=now+2200;this.introActive=false;}
        }
    }
    draw(controller:GameController,now:number):void {
        const s=controller.state,campaign=controller.campaign,playing=s.status==='playing'&&!controller.paused;
        if(!this.introPosition)this.introPosition={...s.player.position};
        else if(s.player.position.x!==this.introPosition.x||s.player.position.y!==this.introPosition.y||s.levelGoldCollected>0)this.introActive=false;
        this.text('#stats','◆ '+s.levelGoldCollected+'/'+s.level.treasureQuota+' gold   ● '+s.wallet+' coins   ✦ Claws '+s.pickaxePower+'   ▰ '+s.inventory.platforms+'   ↓ '+(s.level.depth+Math.max(0,Math.floor(s.player.position.y/32)-4))+'m');
        const tool=s.selectedTool??'platform',price=toolPrice(tool),name=tool==='platform'?'Platform':tool==='support'?'Support':'Charge';
        this.text('#level-name',s.level.name);this.text('#wallet',String(s.wallet));this.text('#power',String(s.pickaxePower));this.text('#inventory',String(kitCount(s,tool)));this.text('#tool-price',price+' gold');
        const place=document.querySelector<HTMLButtonElement>('[data-action=platform]'),buy=document.querySelector<HTMLButtonElement>('[data-action=buy]'),select=document.querySelector<HTMLButtonElement>('#equipment-select');
        const reason=tool==='platform'?validatePlatform(s):tool==='support'?validateSupport(s):validateCharge(s);
        if(place){place.setAttribute('aria-label',tool==='platform'?'Platform':'Place '+name.toLowerCase());place.title=reason==='occupied'?'Blocked here · choose an empty nearby cell':reason==='notGrounded'?'Stand on solid ground to place':reason==='noAnchor'?'Choose a cell with a solid floor':reason??'Place '+name;place.dataset.selectedTool=tool;place.setAttribute('aria-invalid',String(!!reason));}
        if(buy){buy.setAttribute('aria-label',tool==='platform'?'Buy ▰ 5':'Buy '+name.toLowerCase()+' '+price);buy.dataset.selectedTool=tool;}
        if(select){select.setAttribute('aria-label','Choose equipment · '+name);select.title=name+' selected · Q to cycle';}
        this.text('#tool-name',name);this.text('#tool-symbol',tool==='platform'?'▰':tool==='support'?'Π':'●');
        document.querySelectorAll<HTMLElement>('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===tool)));
        const depth=s.level.depth+Math.max(0,Math.floor(s.player.position.y/32)-4);const depthElement=document.querySelector<HTMLElement>('#depth');if(depthElement&&depthElement.dataset.value!==String(depth)){depthElement.innerHTML=depth+'<span>m</span>';depthElement.dataset.value=String(depth);}
        this.text('#goal-label',s.levelGoldCollected+' / '+s.level.treasureQuota);const progress=document.querySelector<HTMLProgressElement>('#goal');if(progress){if(progress.max!==s.level.treasureQuota)progress.max=s.level.treasureQuota;if(progress.value!==s.levelGoldCollected)progress.value=s.levelGoldCollected;}
        const disabled=(action:string,value:boolean)=>{const b=document.querySelector<HTMLButtonElement>('[data-action="'+action+'"]');if(b&&b.disabled!==value)b.disabled=value;};
        const ladder=ladderAt(s);disabled('up',!playing);disabled('down',!playing||(!ladder&&!s.player.grounded));
        // Keep placement tappable when a kit is available: the Core rejection
        // explains why a spot is invalid instead of leaving a silent dead button.
        disabled('platform',!playing||kitCount(s,tool)<1);disabled('buy',!playing||s.wallet<price);
        if(controller.paused)this.text('#feedback','Paused · Pause or Esc to resume');
        else if(s.status==='failed')this.text('#feedback',this.failureKind==='rock'?'Rock impact · Try the mine again':'You reached the bottom · Try the mine again');
        else if(now>=this.feedbackUntil)this.text('#feedback',exitLockMessage(s)??(this.introActive?'Walk one cell at a time · Hold Down to dig and descend · Up climbs':s.levelGoldCollected>=s.level.treasureQuota?'Gold goal reached · Green exit below':s.platforms.some(p=>platformSupports(s,p))?'Down to descend through platform':''));
        const station=document.querySelector<HTMLElement>('#station');if(station)station.hidden=!campaign||campaign.phase==='playing';
        if(campaign){
            const isFinal=campaign.phase==='finished',nextLevel=adventureLevels[campaign.levelIndex+1];
            const progress='Mine '+(campaign.completed.length)+' of '+adventureLevels.length+' cleared';
            this.text('#station-kicker',isFinal?'ADVENTURE COMPLETE':progress.toUpperCase());
            this.text('#station-stats',s.levelGoldCollected+' / '+s.level.treasureQuota+' gold found · '+campaign.wallet+' coins to spend');
            this.text('#station-detail',isFinal?'All three burrows are open. Dig again and look for gold you left behind.':nextLevel?'Next up: '+nextLevel.name+'. You can improve your claws before heading down.':'Your next burrow is ready.');
            const cost=BALANCE.upgradePrices[campaign.pickaxeTier],b=document.querySelector<HTMLButtonElement>('#upgrade');
            if(b){b.hidden=isFinal;b.textContent=cost===undefined?'Claws fully upgraded':'Claw power '+(campaign.pickaxeTier+2)+' — '+cost+' coins';b.disabled=campaign.phase!=='surface'||cost===undefined||campaign.wallet<cost;}
            this.text('#station-title',isFinal?'You explored every burrow!':s.level.name+' cleared');
            const next=document.querySelector<HTMLButtonElement>('#next');if(next&&nextLevel)next.textContent='Next: '+nextLevel.name;
            const replay=document.querySelector<HTMLButtonElement>('#new-adventure');if(replay)replay.textContent=isFinal?'Dig again':'Start a fresh dig';
        }
        const next=document.querySelector<HTMLButtonElement>('#next');if(next)next.hidden=campaign?.phase!=='surface';
        if(s.status==='failed'){
            this.text('#death-title',this.failureKind==='rock'?'A falling rock caught you':'You reached the bottom of the mine');
            this.text('#death-detail',this.failureKind==='rock'?'A rumble and an amber shake are your warning. Move clear when a rock starts shaking; it now waits about 1.5 seconds before dropping.':'The mine gets deeper, but the safe tunnel ends here. Restart and try a route that keeps you above the bottom edge.');
            this.text('#death-depth',depth+' m');this.text('#death-gold',s.levelGoldCollected+' / '+s.level.treasureQuota);this.text('#death-level',s.level.name);
        }
    }
}
