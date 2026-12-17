import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, AdditiveBlending, DoubleSide } from 'three';
import type { GameEvent, GameState, Vec2 } from '../../core/model';
import { boulderPositionAt } from '../../core/boulders';
import { boulderPose } from './ObjectsView';
import type { Resources } from './geometry';
import { items, images, frame, poses, position, spriteMaterial, texture } from './Art';
import { visible, visibleOverlay } from './visibility';

type Action = keyof typeof poses;
export class Characters {
    readonly root = new Group();
    private items = spriteMaterial(texture(images.items));
    private mole = spriteMaterial(texture(images.mole));
    private surface = spriteMaterial(texture(images.surface));
    private warning = new MeshBasicMaterial({map:this.items.map, color:'#ffb44d',transparent:true,depthWrite:false});
    private glow: MeshBasicMaterial;
    private sprites: Mesh<PlaneGeometry,MeshBasicMaterial>[] = [];
    private geometry = new Map<string,PlaneGeometry>();
    private used = 0;
    private hit = -100;
    private reward = -100;
    private downward = false;
    private impacts = new Map<string,number>();
    size = {width:0,height:0};
    action: Action = 'idle';
    constructor(r: Resources, private reduced: boolean) {
        this.mole.side = DoubleSide;
        this.glow = new MeshBasicMaterial({map:r.glowTexture, transparent:true, depthWrite:false, blending:AdditiveBlending});
        for (const [name,rect] of Object.entries(items)) this.geometry.set(name,frame(images.items,rect));
        for (const [name,rect] of Object.entries(poses)) this.geometry.set(name,frame(images.mole,rect));
        this.geometry.set('sky',frame(images.surface,[0,132,2172,592]));
        this.geometry.set('light',new PlaneGeometry(1,1));
    }
    reset(){this.hit=this.reward=-100;this.impacts.clear();}
    celebrate(tick:number){this.reward=tick;}
    event(e:GameEvent,s:GameState) {
        if(e.type==='TileHit'){
            this.hit=s.tick;
            this.downward=e.cell.y*32>=s.player.position.y;
        }
        if(e.type==='TreasureCollected')this.celebrate(s.tick);
        if(e.type==='BoulderImpact')this.impacts.set(e.id,s.tick);
    }
    private draw(name:string, x:number,y:number,z:number,w:number,h:number,mat=this.items,rotation=0) {
        const geometry=this.geometry.get(name);
        if(!geometry)throw new Error('Missing sprite '+name);
        let m=this.sprites[this.used++];
        if(!m){
            m=new Mesh(geometry,mat);
            this.sprites.push(m);
            this.root.add(m);
        }
        m.visible=true;m.geometry=geometry;m.material=mat;
        position(m,x,y,z,w,h,rotation);
    }
    private pose(s:GameState):Action {
        if(s.traversal?.kind==='climb')return Math.floor(s.tick/9)%2?'climb':'pull';
        if(s.traversal?.kind==='walk')return Math.floor(s.tick/6)%2?'step':'run';
        if(s.tick-this.hit<8)return this.downward?'down':'reach';
        if(s.tick-this.reward<26||s.status==='won')return 'cheer';
        if(s.miningContact&&s.nextDigTick>s.tick)return 'ready';
        if(s.player.climbing&&!s.player.grounded)return 'climb';
        return 'idle';
    }
    sync(s:GameState,p:Vec2,alpha:number){
        this.used=0;
        const t=this.reduced?0:s.tick-1+alpha;
        if(s.level.surfaceArt)this.draw('sky',s.level.width*16,41,1,s.level.width*32,82,this.surface);
        for(const {x,y} of s.ladders){
            if(visible(s,x,y))this.draw('ladder',x*32+16,y*32+16,2,22,32.4);
        }
        for(const o of s.level.overlays) {
            const {x,y}=o.cell;
            if(!visibleOverlay(s,o))continue;
            const name=o.kind==='exit'?'exit':o.appearance??'blue';
            const size={exit:32,coin:17,blue:22,violet:21,chest:31,bag:25}[name];
            const rests=['exit','bag','chest'].includes(name);
            const cx=x*32+16,cy=y*32+(rests?32-size/2:16+1.4*Math.sin(t*.067+x*1.1));
            if(name==='chest'||name==='exit')this.draw('light',cx,cy-3,3,69,60,this.glow);
            this.draw(name,cx,cy,4,size,size);
        }
        for(const b of s.boulders){
            if(!visible(s,b.position.x/32,b.position.y/32))continue;
            const pose=boulderPose(b,s.tick,s.tick-(this.impacts.get(b.id)??-100),this.reduced);
            const at=boulderPositionAt(b,s.tick-1+alpha);
            if(!visible(s,Math.floor((at.x+16)/32),Math.floor((at.y+16)/32)))continue;
            const alert=b.warningTicks>0 && (this.reduced||s.tick%22<13);
            if(alert)this.draw('light',at.x+16,at.y+16,5,62,62,this.glow);
            this.draw('rock',at.x+16,at.y+32-pose.y,6,pose.x*2,pose.y*2,alert?this.warning:this.items,pose.angle);
        }
        this.action=this.pose(s);
        const [, ,w,h]=poses[this.action],scale=(this.action==='cheer'?30:32)/Math.max(w,h);
        const bob=this.reduced?0:this.action==='idle'?.22*(1+Math.sin(t*.069)):this.action==='cheer'?1.5*Math.max(0,Math.sin((s.tick-this.reward)*.23)):0;
        this.size.width=w*scale;
        this.size.height=h*scale;
        this.draw(this.action,p.x,p.y-h*scale/2-bob,19,w*scale*s.player.facing,h*scale,this.mole);
        for(let i=this.used;i<this.sprites.length;i++){const sprite=this.sprites[i];if(sprite)sprite.visible=false;}
    }
    dispose(){
        this.root.clear();
        for(const g of this.geometry.values())g.dispose();
        for(const m of [this.items,this.mole,this.surface]){m.map?.dispose();m.dispose();}
        this.warning.dispose();this.glow.dispose();
    }
}
