// QA-only identical-state renderer comparison. Dataset is a preserved B.6 attempt.
import {ThreeWorld} from '../../src/presentation/three/ThreeWorld';
import {cameraConfig,followCamera} from '../../src/app/camera';
import type {GameState} from '../../src/core/model';
import {loadArt} from '../../src/presentation/three/Art';
void loadArt().then(()=>{
void fetch('/__c-states.json').then(r=>r.json()).then((states:GameState[])=>{
 const index=Number(new URLSearchParams(location.search).get('scene')??0),state=states[index],parent=document.querySelector<HTMLElement>('#game');if(!state||!parent)throw Error('Missing matched fixture');
 const world=new ThreeWorld(parent,false);world.reset(state);const rect=parent.getBoundingClientRect();world.resize(Math.floor(rect.width),Math.floor(rect.height));const config=cameraConfig(rect.width,rect.height,state.level.width*32,state.level.height*32),camera=index===2?{x:0,y:0}:followCamera({x:0,y:0},state.player.position,1,false,config,1,true);
 let previous=performance.now();const frame=(now:number)=>{world.draw({state,previous:state,alpha:1,paused:true,dt:(now-previous)/1000,camera,config});previous=now;requestAnimationFrame(frame);};requestAnimationFrame(frame);
});
});
