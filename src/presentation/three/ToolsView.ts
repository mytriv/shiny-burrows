import {Group,Color} from 'three';
import type {GameState,Vec2} from '../../core/model';
import {isDiscovered} from '../../core/discovery';
import {toolTarget,validateSupport} from '../../core/supports';
import {blastArea,validateCharge} from '../../core/explosives';
import {Batch} from './Batch';
import {Resources} from './geometry';
import {cellPoint,SIN} from './coordinates';

/** Original reusable cell-sized arches, charges and restrained Core-derived previews. */
export class ToolsView {
 readonly root=new Group();
 private wood:Batch;private metal:Batch;private charges:Batch;private marks:Batch;private ghost:Batch;
 constructor(r:Resources){
  this.wood=new Batch(r.box,r.matte('#c8893c'),1024);this.metal=new Batch(r.facet,r.matte('#eacb98'),512);this.charges=new Batch(r.box,r.matte('#ec7840'),512);
  this.marks=new Batch(r.box,r.flat('#ffd277',.18),1024);this.ghost=new Batch(r.box,r.flat('#ffffff',.42),16);
  this.wood.mesh.name='functional-mining-supports';this.charges.mesh.name='fused-mining-charges';this.marks.mesh.name='bounded-blast-preview';
  this.root.add(this.wood.mesh,this.metal.mesh,this.charges.mesh,this.marks.mesh,this.ghost.mesh);
 }
 sync(s:GameState):void {
  for(const b of [this.wood,this.metal,this.charges,this.marks,this.ghost])b.clear();
  const visible=(c:Vec2)=>c.x>=0&&c.y>=0&&c.x<s.level.width&&c.y<s.level.height&&isDiscovered(s,c.y*s.level.width+c.x);
  for(const cell of s.supports??[]){if(!visible(cell))continue;const [x,y]=cellPoint(cell);
   for(const sign of [-1,1]){this.wood.add([x+sign*11,y-1.5,4],[4,27,5]);this.wood.add([x+sign*8,y+8,4],[3,10,5],sign*-.55);this.metal.add([x+sign*11,y+12,7],[1.2,1.2,.7]);}
   this.wood.add([x,y+13,4],[31,5,7]);
  }
  const mark=(cell:Vec2,color:Color)=>{if(visible(cell)){const [x,y]=cellPoint(cell);this.marks.add([x,y+9*SIN,9],[30,30,.08],0,color);}};
  for(const charge of s.explosives??[]){if(!visible(charge.cell))continue;const [x,y]=cellPoint(charge.cell);
   this.charges.add([x,y-2,5],[10,16,7]);this.charges.add([x,y+6,5],[12,3,8]);this.wood.add([x,y+10,6],[1.5,5,1.5]);this.metal.add([x,y+13,7],[s.tick%12<6?1.5:.8,1.2,.8],0,new Color('#ffdb4b'));
   for(const cell of blastArea(s,charge.cell))mark(cell,new Color('#ffad62'));
  }
  const tool=s.selectedTool??'platform',cell=toolTarget(s);
  if(tool!=='platform'&&s.status==='playing'&&visible(cell)){
   const reason=tool==='support'?validateSupport(s):validateCharge(s),color=new Color(reason?'#e88c72':'#a6df8b'),[x,y]=cellPoint(cell);
   if(tool==='support'){for(const sign of [-1,1])this.ghost.add([x+sign*11,y-1,8],[4,27,3],0,color);this.ghost.add([x,y+13,8],[31,5,3],0,color);}
   else {this.ghost.add([x,y,8],[10,16,4],0,color);for(const c of blastArea(s,cell))mark(c,color);}
  }
  for(const b of [this.wood,this.metal,this.charges,this.marks,this.ghost])b.commit();
 }
 dispose():void {for(const b of [this.wood,this.metal,this.charges,this.marks,this.ghost])b.dispose();this.root.removeFromParent();}
}
