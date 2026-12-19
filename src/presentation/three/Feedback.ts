import type { Cue } from '../../platform/audio';
import type { Run } from '../../core/expedition';

const colors:Record<Cue,string> = {
    gold:'#ffdc52', gem:'#f8a3ff', bank:'#ffca32', prize:'#fff098', buy:'#abff80',
    rescue:'#8affa4', scan:'#64ffec', ice:'#8cefff', step:'#edb176', ladder:'#ffcf84',
    chip:'#ffcd92', break:'#dc834c', fuse:'#ffdf52', blast:'#ff9037', strike:'#ffbe63',
    hurt:'#ff5043', warn:'#ff7d4a', collapse:'#ba8061', gas:'#c5ee6e', support:'#e59749',
    stop:'#fff2d6',win:'#ffe051',tap:'#fffabd'
};

// Coordinates stay attached to the mine, even while the camera pans.
export class Feedback {
    private events:{run:Run;at:number;cue:Cue;start:number}[] = [];
    add(run:Run,at:number,cue:Cue) {
        if (this.events.length>=18) this.events.shift();
        this.events.push({run,at,cue,start:run.tick});
    }
    clear() { this.events.length=0; }
    draw(c:CanvasRenderingContext2D,s:Run,w:number,time:number) {
        if (!this.events.length) return;
        c.save();
        for (let i=this.events.length-1;i>=0;i--) {
            const event = this.events[i];
            if (!event) continue;
            const {run,at,cue,start}=event;
            const small = cue==='step'||cue==='chip'||cue==='ladder';
            const reward = ['gold','gem','bank','prize','buy','rescue','win'].includes(cue);
            const heavy = cue==='blast'||cue==='collapse';
            const t=(time-start)/(small?14:reward||heavy?38:26);
            if (s!==run||t>=1) { this.events.splice(i,1); continue; }
            if (t<0||s.fog[at]!==2) continue;
            const x=(at%w+.5)*64, y=(Math.floor(at/w)+.5)*64+(cue==='step'?26:0);
            const r=1-(1-t)**3, color=colors[cue];
            if (heavy||reward||cue==='scan'||cue==='warn'||cue==='hurt'||cue==='stop'||cue==='strike') {
                c.strokeStyle=color;
                c.lineWidth=(1-t)*4+.5;
                c.globalAlpha=(1-t)*.89;
                c.beginPath();
                c.arc(x,y,6+r*(cue==='scan'?138:heavy?79:37),0,Math.PI*2);
                c.stroke();
            }
            const n=heavy?23:reward?12:small?4:9;
            for (let j=0;j<n;j++) {
                const a=j*2.4+start, spread=(.55+(j*7%11)/20)*(small?16:heavy?77:39);
                const dx=x+Math.sin(a)*spread*r;
                const dy=y+Math.cos(a)*spread*r+(reward||cue==='gas'?-49*t:cue==='step'?-10*t:48*t*t-19*t);
                const size=(small?2:heavy?6:3.8)*(1-t*t);
                c.fillStyle=j%3?color:'#fff5cc';
                c.globalAlpha=(1-t*t)*(small ? .68:1);
                c.beginPath();
                if (reward || cue==='ice'||cue==='fuse') {
                    for (let k=0;k<8;k++) {
                        const angle=t*3+k*Math.PI/4, len=size*(k%2 ? .42:1.55);
                        c.lineTo(dx+Math.cos(angle)*len,dy+Math.sin(angle)*len);
                    }
                } else if (cue==='step'||cue==='gas'||heavy&&j%2) {
                    c.globalAlpha*=.38;
                    c.arc(dx,dy,size*(1+3*t),0,Math.PI*2);
                } else {
                    c.moveTo(dx-size,dy);
                    c.lineTo(dx+size*Math.sin(a+7*t),dy-size*1.6);
                    c.lineTo(dx+size,dy+size*.7);
                }
                c.fill();
            }
        }
        c.restore();
    }
}
