import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createPerfGuard} from '../src/perf-guard.mjs';
import {createPanorama,panoramaProjection,WORLD_W,WORLD_H} from '../src/panorama.mjs';
import {createWorldFx} from '../src/world-fx.mjs';
import {worldArtLayout} from '../src/world-art-layout.mjs';
import {stationWorlds,stationEffects} from '../src/station.mjs';
import {makeStage} from '../src/layout.mjs';
import {webHost,wechatHost} from '../src/platform.mjs';
import {media,surface} from './game-surface.mjs';

const stage=makeStage(),camera=createPanorama();camera.resize(stage);
const p=()=>panoramaProjection(stage,camera.offset);
assert.equal(p().x(WORLD_W/2),187.5);
assert.ok(Math.abs(p().x(100)-p().x(90)-(p().y(100)-p().y(90)))<1e-9);
assert.equal(p().worldH/WORLD_H,p().worldW/WORLD_W);
camera.begin(0,0);camera.move(1200,20);
assert.ok(camera.scrollX<0&&camera.scrollX>=-44&&p().x(0)>0);
camera.end(25,false);
for(let t=32;t<=1200;t+=16)camera.step(t,false);
assert.equal(camera.scrollX,0);
camera.begin(190,1210);camera.move(-1300,1227);camera.end(1234,true);
assert.equal(camera.scrollX,camera.maxScrollX);
camera.center();camera.begin(200,1600);camera.move(150,1616);camera.end(1618,false);
const atRelease=camera.scrollX;camera.step(1618,false);camera.step(1640,false);
assert.ok(camera.scrollX>atRelease,'inertia moves the fixed-aspect camera after release');
camera.focus(0);assert.equal(camera.scrollX,0);camera.step(1700,false);assert.equal(camera.scrollX,0);
camera.focus(WORLD_W);assert.equal(camera.scrollX,camera.maxScrollX);
camera.focus(WORLD_W/2);assert.ok(Math.abs(p().x(WORLD_W/2)-187.5)<1e-7);

const fps=[],perf=createPerfGuard({setFps:n=>fps.push(n)});
perf.setActive(true);perf.sample(0);
let t=0;
for(let i=0;i<30;i++){perf.sample(t+=26);}
assert.deepEqual(fps,[60]);
for(let i=0;i<30;i++){perf.sample(t+=16);}
for(let i=0;i<59;i++){perf.sample(t+=27);}
assert.equal(perf.fps,60);
perf.sample(t+=27);
assert.deepEqual(fps,[60,30]);assert.equal(perf.particleLimit,24);
perf.setActive(false);perf.setActive(true);
assert.deepEqual(fps,[60,30],'retain the learned frame budget when changing scenes');
const rested=[],idleGuard=createPerfGuard({setFps:fps=>rested.push(fps)});
idleGuard.setActive(true);
idleGuard.setIdle(true);
for(let frame=0;frame<90;frame++)idleGuard.sample(frame*1000/30);
idleGuard.setIdle(false);
assert.equal(idleGuard.fps,60,'intentional idle throttling must not lower the learned frame budget');
assert.deepEqual(rested,[60,30,60]);
for(const kind of ['web','wechat']){
  let next,count=0;
  const runtime={requestAnimationFrame:fn=>{next=fn;}};
  const host=kind==='web'?webHost({ownerDocument:{defaultView:runtime}},{}):wechatHost({createCanvas:()=>({})},runtime);
  function frame(){count++;host.frame(frame);}
  host.setFps(30);host.frame(frame);
  for(let i=0;i<120;i++)next(i*1000/120);
  assert.equal(count,30,kind+' renders thirty frames per second on a 120 Hz screen');
  host.setFps(60);
  for(let i=120;i<240;i++)next(i*1000/120);
  assert.equal(count,90,kind+' switches back to sixty frames per second for the board');
}

const req=createRequire(import.meta.url),{createCanvas}=req('@napi-rs/canvas');
const img=media.get('worlds/fx/vista.webp');assert.equal(img.width,672);assert.equal(img.height,560);
const fx=createWorldFx(createPerfGuard({})),surfaceCanvas=createCanvas(375,667),c=surfaceCanvas.getContext('2d');
fx.step(0,false);fx.step(82,false);assert.equal(fx.frame,0);fx.step(84,false);assert.equal(fx.frame,1);
fx.reset();fx.step(4_000,false);assert.equal(fx.time,84);
fx.step(4_020,true);assert.equal(fx.time,84);
const frameImage=(world,v,include)=>{
  c.clearRect(0,0,375,667);
  for(const layer of include)fx[layer](c,world,v,()=>img);
  return surfaceCanvas.toBuffer('image/png');
};
const full={kind:'web',profile:{activeWorld:2,builtLandmarks:{world2:[1,2,3,4,5,6,7,8,9,10]},worldFx:[]}};
const right=panoramaProjection(stage,.94),layers=['drawSky','drawWater','drawProps','drawFront'];
const still=frameImage(right,{...full,reduce:true},layers);
const live=frameImage(right,full,layers);
for(let i=1;i<=50;i++)fx.step(4020+i*16,false);
assert.notDeepEqual(frameImage(right,full,layers),live);
assert.deepEqual(frameImage(right,{...full,reduce:true},layers),still);
for(const effect of stationEffects){
  const enabled={...full,profile:{...full.profile,worldFx:[effect.id]}};
  assert.ok([0,.25,.5,.75,1].some(offset=>{
    const projection=panoramaProjection(stage,offset);
    return !frameImage(projection,enabled,layers).equals(frameImage(projection,full,layers));
  }),'purchased effect changes a visible home scene: '+effect.id);
}
const native={...full,kind:'wechat'};
const middle=panoramaProjection(stage,.5);
assert.deepEqual(frameImage(middle,{...native,homePackState:'ready'},layers),frameImage(middle,full,layers));
assert.deepEqual(frameImage(middle,{...native,homePackState:'loading'},layers),frameImage(middle,full,[]));
// When the engine passes, water, station hangers and the night sky keep independent budgets.
for(const fine of [true,false]){
  const engine=createWorldFx({allowFineWater:fine,particleLimit:fine?48:24});
  for(let ms=0;ms<=3200;ms+=100)engine.step(ms,false);
  const model={...full,profile:{...full.profile,worldFx:stationEffects.map(effect=>effect.id)}};
  const visible=new Set();
  for(const offset of [0,.25,.5,.75,1]){
    const calls=[],projection=panoramaProjection(stage,offset);
    const ctx=createCanvas(1,1).getContext('2d');
    ctx.drawImage=(tex,x,y)=>calls.push(x/112+','+y/112);
    for(const layer of ['drawSky','drawWater','drawProps'])engine[layer](ctx,projection,model,()=>img);
    for(const cell of calls)visible.add(cell);
    if(calls.includes('4,3')&&projection.x(1485)>0&&projection.x(1485)<375)assert.ok(calls.includes('2,3'));
  }
  for(const cell of ['5,3','2,3','3,3','4,3','5,4'])assert.ok(visible.has(cell),'missing lotus, lantern, chime, train or star: '+cell);
}
// 铁道与列车仍由旧档第 10 项驱动，独立于“极光”展示开关。
const railCtx={globalAlpha:1,save(){},restore(){},translate(){},rotate(){},drawImage(){}};
function trains(ids){
  let count=0;
  railCtx.drawImage=(image,sx,sy)=>{if(sx===4*112&&sy===3*112)count++;};
  fx.drawProps(railCtx,right,{kind:'web',profile:{activeWorld:2,builtLandmarks:{world2:ids},worldFx:[]}},()=>img);
  return count;
}
assert.equal(trains([6]),0);assert.equal(trains([10]),1);
// The 3.4.1 ID 10 alone draws the initial viaduct. Its rail bed has a different curve.
const legacy=JSON.parse(readFileSync(new URL('fixtures/save-3.4.1.json',import.meta.url),'utf8'));
const oldRailIds=legacy.snapshot.progress.builtLandmarks.world2;
assert.ok(oldRailIds.includes(10)&&!oldRailIds.includes(6));
const railView=panoramaProjection(stage,1);
function wheelPositions(ids){
  const engine=createWorldFx(createPerfGuard({})),probe=createCanvas(375,667).getContext('2d'),positions=[];
  probe.drawImage=(_image,sx,sy)=>{
    if(sx!==4*112||sy!==3*112)return;
    const {e,f}=probe.getTransform();
    positions.push([(e-railView.x(0))/railView.scale,f/railView.scale]);
  };
  const model={kind:'web',profile:{activeWorld:2,builtLandmarks:{world2:ids},worldFx:[]}};
  for(let t=0;t<=7900;t+=100){engine.step(t,false);engine.drawProps(probe,railView,model,key=>media.get(key));}
  return positions;
}
function verifyRailbed(positions,tier,checkpoints){
  const sprite=media.get('worlds/slots/sakura-05-'+tier+'.webp');
  const plate=createCanvas(sprite.width,sprite.height).getContext('2d');
  plate.drawImage(sprite,0,0);
  const [cx,cy]=worldArtLayout[1].slots[4][tier-1];
  const pixels=plate.getImageData(0,0,sprite.width,sprite.height).data;
  assert.equal(positions.length,79);
  for(const [wx,wy] of positions){
    const x=Math.round(wx-cx),y=Math.round(wy-cy);
    assert.ok(x>=0&&x<sprite.width&&y>=0&&y<sprite.height);
    assert.ok(pixels[(y*sprite.width+x)*4+3]>=220,'wheels must stay on the opaque rail painting');
  }
  for(const [x,y] of checkpoints){
    assert.ok(positions.some(([wx,wy])=>Math.hypot(wx-x,wy-y)<11),'wheels must follow the painted centreline');
  }
}
const initialRail=wheelPositions([10]),finishedRail=wheelPositions([6,10]);
assert.deepEqual(wheelPositions(oldRailIds),initialRail);
assert.deepEqual(wheelPositions([6]),[]);
verifyRailbed(initialRail,1,[[2011,240],[1971,300],[1923,348],[1791,402],[1710,432]]);
verifyRailbed(finishedRail,2,[[2080,211],[1988,256],[1952,317],[1929,412],[1825,477]]);
assert.notDeepEqual(initialRail,finishedRail);

const applied=[],sim=surface({overrides:{setFps:n=>applied.push(n),cacheCanvas:createCanvas}});
sim.tick(1505);sim.tick(16);sim.idle(65*30,30);
assert.equal(sim.view().homeFps,30);assert.equal(applied.at(-1),30);
sim.tap('settings');const paused=sim.view().homeTime;
sim.tick(500);assert.equal(sim.view().homeTime,paused);assert.equal(applied.at(-1),30);
sim.tap('close');sim.tick(16);const resumed=sim.view().homeTime;
assert.ok(resumed>=paused&&resumed-paused<50);assert.equal(applied.at(-1),30);
sim.visibility(true);sim.tick(20_000);sim.visibility(false);sim.tick(16);
assert.ok(sim.view().homeTime-resumed<=16);
sim.tap('play');const frozen=sim.view().homeTime;sim.tick(20);assert.equal(sim.view().homeTime,frozen);
assert.equal(applied.at(-1),30);assert.equal(sim.view().screen,'game');

const boardRates=[],idleBoard=surface({profile:{seen:[1]},overrides:{setFps:fps=>boardRates.push(fps)}});
idleBoard.tick(1516);idleBoard.tap('play');
if(idleBoard.view().panel?.name==='story')idleBoard.tap('skip');
idleBoard.idle(700,16);
assert.equal(boardRates.at(-1),60);
idleBoard.idle(80,16);
assert.equal(boardRates.at(-1),30,'station throttles only after a stable wait');
idleBoard.idle(3000,33);
const firstCar=idleBoard.view().guide.car.id;
idleBoard.tap('car',firstCar,'down');
assert.equal(boardRates.at(-1),60,'touch restores the active frame rate before the next frame');
idleBoard.tap('car',firstCar,'up');
assert.equal(idleBoard.view().state.moves,1);
idleBoard.idle(500,16);
assert.equal(boardRates.at(-1),60,'first dispatch animates at full rate');
const cleared=Array.from({length:200},(_,i)=>i+1);
const project=surface({profile:{next:200,cleared,blueprints:20}});
project.tick(1516);
for(const spec of stationWorlds){
  project.tap('worldSelect',spec.id);
  for(const slot of [0,4]){
    const target=worldArtLayout[spec.id-1].slotCenters[slot];
    let position;
    for(const id of [...spec.slotPairs[slot]].reverse()){
      project.tap('worldPanel');project.tap('worldBuild',id);
      assert.equal(project.view().panel,null);
      assert.equal(project.view().landmarkFx.id,id);
      const current=project.view().panoramaOffset;
      const point=project.view().homeProjection.x(target);
      assert.ok(point>=0&&point<=375,'newly built landmark is in the camera viewport');
      if(position!==undefined)assert.equal(current,position,'second upgrade holds the same registered location');
      position=current;project.tick(730);
      assert.equal(project.view().panoramaOffset,current,'camera holds its reveal without residual inertia');
    }
  }
}
console.log('3.4.2 全景相机、双节拍动态图集、列车旧档、降帧与场景休眠通过。');
