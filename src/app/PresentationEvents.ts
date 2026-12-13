import type {GameEvent,GameState} from '../core/model';

/** Event presentation only: Core rewards/collision still happen at committed occupancy. */
export class PresentationEvents {
    private pending:{event:GameEvent;state:GameState;ready:number}[]=[];
    clear():void {this.pending=[];}
    add(events:readonly GameEvent[],state:GameState):void {
        for(const event of events){
            const move=state.traversal;
            const ready=event.type==='Landed'&&move?.kind==='fall'?move.startedTick+move.ticks:state.tick-1;
            this.pending.push({event,state,ready});
        }
    }
    drain(tick:number,alpha:number):readonly {event:GameEvent;state:GameState}[] {
        const ready=this.pending.filter(e=>e.ready<=tick-1+alpha);
        this.pending=this.pending.filter(e=>e.ready>tick-1+alpha);
        return ready;
    }
}
