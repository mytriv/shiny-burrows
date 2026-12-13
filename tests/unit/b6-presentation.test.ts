import {expect,it} from 'vitest';
import {cameraConfig,CAMERA_FRAMING,followCamera} from '../../src/app/camera';
import {PresentationEvents} from '../../src/app/PresentationEvents';
import {createState} from '../../src/core/levels';
import {firstBurrow} from '../../src/content/levels/first-burrow';
import {Resources} from '../../src/presentation/three/geometry';
import {Particles} from '../../src/presentation/three/Particles';
import {MoleView} from '../../src/presentation/three/MoleView';
import {Vector3} from 'three';

it.each([[390,660],[844,270],[1920,850],[1280,500],[768,830]])('nearby framing is bounded and uniformly quantized at %ix%i',(width,height)=>{
 const c=cameraConfig(width,height,512,864);
 expect(c.zoom).toBeGreaterThanOrEqual(CAMERA_FRAMING.minZoom);expect(c.zoom).toBeLessThanOrEqual(CAMERA_FRAMING.maxZoom);
 expect(c.zoom/CAMERA_FRAMING.zoomStep%1).toBe(0);expect(c.viewWidth/32).toBeLessThan(13);expect(c.viewHeight/32).toBeGreaterThanOrEqual(3.5);
 expect(width/c.viewWidth).toBe(height/c.viewHeight);
});
it('camera remains stationary at a settled mining cell and follows interpolated movement without jumps',()=>{
 const c=cameraConfig(900,600,1024,2048),p={x:480,y:800},settled=followCamera({x:0,y:0},p,1,false,c,1/60,true);
 expect(followCamera(settled,p,1,false,c,1/60)).toEqual(settled);
 let previous=settled;
 for(let i=1;i<=12;i++){const next=followCamera(previous,{x:p.x+i*32/12,y:p.y},1,false,c,1/60);expect(Math.abs(next.x-previous.x)).toBeLessThan(5);expect(next.y).toBe(previous.y);previous=next;}
});
it('landing reaction waits for the visible six-tick fall, while mining and collection stay immediate',()=>{
 const initial=createState(firstBurrow),s={...initial,tick:101,traversal:{from:{x:80,y:96},startedTick:100,ticks:6,kind:'fall' as const}};
 const before=JSON.stringify(s),queue=new PresentationEvents();queue.add([{type:'Landed'},{type:'TreasureCollected',id:'one',value:10},{type:'TileDug',cell:{x:2,y:4}}],s);
 expect(queue.drain(101,0).map(e=>e.event.type)).toEqual(['TreasureCollected','TileDug']);expect(queue.drain(106,.9)).toEqual([]);expect(queue.drain(107,0).map(e=>e.event.type)).toEqual(['Landed']);expect(queue.drain(107,1)).toEqual([]);expect(JSON.stringify(s)).toBe(before);
 queue.add([{type:'Landed'}],s);queue.clear();expect(queue.drain(500,1)).toEqual([]);
});
it('collection particles originate at the visible mole rather than the committed destination',()=>{
 const r=new Resources(),p=new Particles(r),s=createState(firstBurrow),before=JSON.stringify(s);
 p.emit([{type:'TreasureCollected',id:'one',value:10}],s,false,{x:200,y:300});p.step(0);
 const center=new Vector3();
 // Instance bounds enclose the particle cluster at the supplied visible X.
 p.batch.mesh.computeBoundingBox();p.batch.mesh.boundingBox?.getCenter(center);expect(center.x).toBeCloseTo(200,5);expect(JSON.stringify(s)).toBe(before);p.dispose();r.dispose();
});
it('landing pose never hides a newly started walking or climbing gait',()=>{
 const r=new Resources(),m=new MoleView(r),s=createState(firstBurrow);
 for(const kind of ['walk','climb'] as const){const state={...s,tick:30,traversal:{from:{x:48,y:128},startedTick:29,ticks:12,kind},player:{...s.player,climbing:kind==='climb',velocity:{x:kind==='walk'?160:0,y:kind==='climb'?-160:0}}};expect(m.stateAnimation(state,-100,-100,-100,29)).toBe(kind);}
 r.dispose();
});
