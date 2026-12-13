import {Group,Mesh,Box3,Vector3,Matrix4,InstancedMesh,Object3D} from 'three';
import type {GameState,DigDirection} from '../../core/model';
import {Resources} from './geometry';
export type MoleAnimation='idle'|'walk'|'climb'|'fall'|'land'|'collect'|'upgrade'|`dig-${DigDirection}`;
export class MoleView {
    readonly root=new Group();private body=new Group();private head=new Group();
    private eyeWhites:InstancedMesh;
    private arms:Group[]=[];private legs:Group[]=[];private pupils:Mesh[]=[];private pupilCenters:number[]=[];
    animation:MoleAnimation='idle';private age=0;
    constructor(private r:Resources){
        this.root.add(this.body);this.body.add(this.head);this.head.scale.set(1.08,1.05,1);
        // Broad warm body and clear cream chest make a readable mole silhouette at cell scale.
        this.ball(this.body,'#9b5136',[0,-3.1,-.8],[8.1,8.1,5.5]);
        this.ball(this.body,'#f1cb8e',[0,-4.2,3.6],[6.2,5.4,1.8]);
        this.ball(this.body,'#d99a65',[0,1.4,1.6],[5.3,2.1,2.6]);
        this.ball(this.head,'#ad6241',[0,0,0],[7.15,7.55,5.65]);
        this.eyeWhites=new InstancedMesh(r.moleSphere,r.matte('#fff8e6'),2);
        for(const [index,x] of [-3.2,2.8].entries()){
            const eye=new Object3D();eye.position.set(x,1.45,5.05);eye.scale.set(2.65,3.15,1.55);eye.updateMatrix();
            this.eyeWhites.setMatrixAt(index,eye.matrix);
        }
        this.eyeWhites.instanceMatrix.needsUpdate=true;this.head.add(this.eyeWhites);
        for(const sign of [-1,1]){
            const eyeX=sign<0?-3.2:2.8;
            this.ball(this.head,'#70402f',[sign*5.55,5.1,-.2],[2.55,2.7,1.8]);
            this.ball(this.head,'#df9c83',[sign*5.65,5.05,1.25],[1.45,1.7,.55]);
            this.ball(this.head,'#3496c4',[eyeX,1.32,6.33],[1.65,2.15,.72]);
            this.pupils.push(this.ball(this.head,'#25202a',[eyeX,1.3,6.87],[.96,1.48,.42]));this.pupilCenters.push(eyeX);
            this.ball(this.head,'#ffffff',[eyeX-.42,2.15,7.2],[.54,.66,.25]);
            this.ball(this.head,'#d7f0f3',[eyeX+.38,.45,7.05],[.23,.3,.14]);
            for(const y of [-1.15,.45]){const w=new Mesh(r.box,r.matte('#f5ddbd'));w.position.set(sign*6.9,-1.1+y,6.5);w.scale.set(3.35,.22,.28);w.rotation.z=sign*y*.17;this.head.add(w);}
            const hip=new Group();this.body.add(hip);this.legs.push(hip);
            this.ball(hip,'#70402f',[0,-1.4,0],[1.65,2.15,1.7]);
            this.ball(hip,'#8d5037',[0,-4,1.45],[2.65,1.8,3.15]);
            this.ball(hip,'#edc28a',[0,-4.35,3.75],[1.9,.7,1]);
            for(const x of [-.75,0,.75]){const toe=new Mesh(r.claw,r.matte('#fff0cf'));toe.scale.set(.55,.65,.55);toe.position.set(x,-5,4);toe.rotation.z=Math.PI;hip.add(toe);}
            const shoulder=new Group();this.body.add(shoulder);this.arms.push(shoulder);
            this.ball(shoulder,'#8e4e34',[0,-1,0],[1.8,2.1,1.9]);
            this.ball(shoulder,'#d99a69',[0,-2.15,1.35],[1.95,1.65,1.7]);
            for(const x of [-1.05,0,1.05]){const claw=new Mesh(r.claw,r.matte('#fff0cf'));claw.scale.set(.9,1.08,.9);claw.position.set(x,-3.75,2.15);claw.rotation.z=Math.PI;shoulder.add(claw);}
        }
        // Raised muzzle, rosy button nose and two bright teeth separate the expression.
        this.ball(this.head,'#c27c55',[0,-1.2,5.45],[3.6,2.5,1.8]);
        this.ball(this.head,'#ef8d9b',[0,-.65,7.05],[2.15,1.55,1.12]);
        this.ball(this.head,'#ffd2c9',[-.58,-.12,8.02],[.72,.42,.3]);
        this.ball(this.head,'#552b2b',[0,-3.35,6.18],[1.45,.68,.52]);
        this.ball(this.head,'#fff3d4',[-.42,-3.05,6.62],[.48,.58,.3]);
        this.ball(this.head,'#fff3d4',[.42,-3.05,6.62],[.48,.58,.3]);
        for(const sign of [-1,1])this.ball(this.head,'#e98e81',[sign*4.35,-1.45,5.4],[1.55,.95,.52]);
        // Broad orange hard hat with a bright front lamp, a key silhouette in the reference.
        this.ball(this.head,'#c65310',[0,5.25,.05],[8.35,1.15,6.05]);
        this.ball(this.head,'#f18a18',[0,6.5,-.35],[7.2,3.55,5.45]);
        this.ball(this.head,'#ffb32a',[0,7.25,3.8],[4.9,.72,1.25]);
        this.ball(this.head,'#a94e16',[0,7.45,5.35],[2.4,1.95,1.1]);
        this.ball(this.head,'#f8bb3d',[0,7.45,6.12],[1.95,1.62,.72]);
        const lampLens=this.ball(this.head,'#fff7c8',[0,7.45,6.73],[1.28,1.12,.34]);lampLens.material=this.r.flat('#fff4bb');
        this.pose('idle',0,1,false);
    }
    private ball(parent:Group,color:string,p:readonly[number,number,number],scale:readonly[number,number,number]):Mesh {
        const m=new Mesh(this.r.moleSphere,this.r.matte(color));m.position.set(...p);m.scale.set(...scale);parent.add(m);return m;
    }
    pose(animation:MoleAnimation,tick:number,facing:number,reduced:boolean,strikeAge=tick%24):void {
        this.animation=animation;this.age=strikeAge;
        const phase=reduced?0:tick*.4,swing=Math.sin(phase),walking=animation==='walk',climbing=animation==='climb',digging=animation.startsWith('dig-');
        const impact=strikeAge<3?1-strikeAge/4:0,recoil=strikeAge>=3&&strikeAge<9?Math.sin((strikeAge-3)/6*Math.PI):0,prepare=strikeAge>=14?Math.sin((strikeAge-14)/10*Math.PI/2):0;
        const dir=animation==='dig-left'?-1:animation==='dig-right'?1:0;
        this.body.scale.set(.84,animation==='land'?.93:walking?1:animation==='idle'?1+(!reduced?Math.sin(tick*.07)*.008:0):.97,1);
        this.body.position.set(digging?-dir*recoil*.65:0,walking?Math.abs(swing)*.65:animation==='collect'&&!reduced?Math.sin(Math.min(strikeAge,22)/22*Math.PI)*.35:0,0);
        this.body.rotation.set(0,facing*.25,walking?facing*swing*.035:digging?dir*(prepare*.05-impact*.045):0);
        this.head.position.set(walking?-facing*swing*.25:0,2.0+(walking?Math.cos(phase*2)*.2:0),1);
        this.head.rotation.z=walking?-swing*.025:digging?-dir*prepare*.04:0;
        this.head.rotation.y=facing*.22;
        this.pupils.forEach((p,i)=>p.position.x=(this.pupilCenters[i]??0)+facing*.28);
        this.legs.forEach((leg,i)=>{const sign=i===0?-1:1;leg.position.set(sign*3.6,-6.4+(walking?Math.max(0,sign*swing)*1.1:climbing?sign*swing:0),.4);leg.rotation.set(0,0,walking?facing*sign*swing*.38:0);});
        this.arms.forEach((arm,i)=>{
            const sign=i===0?-1:1;let x=sign*6.3,y=-.6,angle=walking?-facing*sign*swing*.6:sign*.16;
            if(animation==='dig-up'){x=sign*3.9;y=7.3+impact*1.8-prepare*5.5;angle=Math.PI+sign*(recoil*.5+prepare*1.15);}
            else if(animation==='dig-down'){x=sign*4.5;y=-5.3-impact*.8+prepare*5.5;angle=sign*(recoil*.55+prepare*.9);}
            else if(dir){const active=dir===sign;x=sign*(active?4.8:5.2);y=active?.3+prepare*1.3:-1;angle=active?dir*(Math.PI/2+impact*.12-recoil*.75-prepare*1.2):sign*.3;}
            else if(climbing){y=sign*swing*2;angle=sign*swing*.6;}
            else if(animation==='fall'){y=1.5;angle=sign*-.8;}
            else if(animation==='collect'||animation==='upgrade'){x=sign*4.3;y=4;angle=Math.PI+sign*.3;}
            arm.position.set(x,y,digging?8:3);arm.rotation.z=angle;
        });
        this.root.updateWorldMatrix(true,true);
    }
    sample():Readonly<{bodyY:number;bodyAngle:number;headY:number;arms:number[];legs:number[];strikeAge:number}> {
        return {bodyY:this.body.position.y,bodyAngle:this.body.rotation.z,headY:this.head.position.y,arms:this.arms.map(a=>a.rotation.z),legs:this.legs.map(l=>l.rotation.z),strikeAge:this.age};
    }
    bounds():{width:number;height:number;depth:number} {
        this.root.updateWorldMatrix(true,true);const inverse=this.root.matrixWorld.clone().invert(),b=new Box3();
        this.body.traverse(object=>{
            if(!(object instanceof Mesh))return;
            if(!object.geometry.boundingBox)object.geometry.computeBoundingBox();const bounds=object.geometry.boundingBox;if(!bounds)return;
            if(object instanceof InstancedMesh){
                const instance=new Matrix4(),world=new Matrix4(),local=new Matrix4();
                for(let i=0;i<object.count;i++){object.getMatrixAt(i,instance);world.multiplyMatrices(object.matrixWorld,instance);local.multiplyMatrices(inverse,world);b.union(bounds.clone().applyMatrix4(local));}
            }else b.union(bounds.clone().applyMatrix4(new Matrix4().multiplyMatrices(inverse,object.matrixWorld)));
        });
        const size=b.getSize(new Vector3());return {width:size.x,height:size.y,depth:size.z};
    }
    stateAnimation(s:GameState,lastDig:number,lastCollect:number,lastUpgrade:number,lastLand=-100,lastDirection:DigDirection='right'):MoleAnimation {
        if(s.tick-lastDig<10)return `dig-${lastDirection}`;
        if(s.tick-lastDig<24&&s.miningContact)return `dig-${s.miningContact.direction}`;
        if(s.tick-lastUpgrade<36)return 'upgrade';if(s.tick-lastCollect<22)return 'collect';
        if(s.tick-lastLand<8&&s.traversal?.kind!=='walk'&&s.traversal?.kind!=='climb')return 'land';
        if(s.player.climbing&&Math.abs(s.player.velocity.y)>1)return 'climb';if(Math.abs(s.player.velocity.x)>1)return 'walk';
        if(s.player.velocity.y>40)return 'fall';return s.tick-lastLand<8?'land':'idle';
    }
}






