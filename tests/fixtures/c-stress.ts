// QA only. Reuses the production controller/Core/renderer; never in the game bundle.
import {GameController} from '../../src/app/GameController';
import {ThreeWorld} from '../../src/presentation/three/ThreeWorld';
import {cameraConfig,boundCamera} from '../../src/app/camera';
import type {LevelDefinition,Tile} from '../../src/core/model';
import {revealAll} from './discovery';
import {loadArt} from '../../src/presentation/three/Art';
void loadArt().then(()=>{
const width=16,height=14,tiles:Tile[]=Array.from({length:width*height},(_,i)=>{const x=i%width,y=Math.floor(i/width);return {kind:x===0||x===15||y===13?'bedrock':y===5&&x>=4&&x<=12||(y===7||y===9)&&x>=4&&x<=10?'fragile':y===11||y===7&&x===12?'hard':'empty'};});
const level:LevelDefinition={id:'qa-c-stress',name:'C stress fixture',width,height,depth:0,tiles,spawn:{x:48,y:352},killY:height*32,startWallet:0,treasureQuota:0,overlays:[],boulders:[...Array.from({length:6},(_,i)=>[{id:'bottom-'+i,cell:{x:i+4,y:4}},{id:'top-'+i,cell:{x:i+4,y:3}}]).flat(),{id:'braced',cell:{x:12,y:4}}]};
const parent=document.querySelector<HTMLElement>('#game');if(!parent)throw Error('host');
const world=new ThreeWorld(parent,false);let controller=new GameController(level),explosions=0,collapses=0;
const reset=()=>{controller=new GameController(level);controller.state=revealAll({...controller.state,supports:[{x:12,y:6}],explosives:[5,7,9].map(x=>({id:'qa-charge-'+x,cell:{x,y:6},detonateTick:120}))});controller.previous=controller.state;controller.pause(true);explosions=collapses=0;world.reset(controller.state);};reset();
let config=cameraConfig(800,600,width*32,height*32);
new ResizeObserver(()=>{const b=parent.getBoundingClientRect();world.resize(Math.floor(b.width),Math.floor(b.height));config=cameraConfig(b.width,b.height,width*32,height*32);}).observe(parent);
document.querySelector('#run')?.addEventListener('click',()=>controller.pause(false));document.querySelector('#reset')?.addEventListener('click',reset);
let previous=performance.now();function draw(now:number){const dt=(now-previous)/1000;previous=now;const events=controller.advance(dt);for(const e of events){if(e.type==='Explosion')explosions++;if(e.type==='TileBroken')collapses++;}world.effects(events,controller.state);if(controller.state.tick>=240)controller.pause(true);world.draw({state:controller.state,previous:controller.previous,alpha:controller.paused?1:controller.alpha,paused:controller.paused,dt,camera:boundCamera({x:96,y:96},config),config});world.canvas.dataset.stress=JSON.stringify({tick:controller.state.tick,explosions,collapses,rocks:controller.state.boulders,status:controller.state.status});requestAnimationFrame(draw);}requestAnimationFrame(draw);
});
