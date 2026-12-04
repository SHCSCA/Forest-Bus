import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {render} from '../src/paint.mjs';
import {stationEffects} from '../src/station.mjs';
import {getCycleDuration} from '../src/vista-timing.mjs';
import {createStationVista} from '../src/station-vista.mjs';
import {createHomeCamera,WORLD_W,WORLD_H} from '../src/panorama.mjs';
import {debounce,media,surface} from './game-surface.mjs';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const keys=new Map([...media].map(([name,image])=>[image,name]));
const actorColors=new WeakMap();
// This test counts image submissions through the real scene and cache logic.
// Pixel output is tested separately. Recording every cached actor drawing in
// Skia would retain a second copy of the frame history during the long sweep.
const noDraw=()=>{};
const gradient={addColorStop:noDraw};
const vectorOps=['translate','rotate','scale','setTransform','transform','beginPath','rect','roundRect','clip',
  'fillRect','strokeRect','clearRect','fill','stroke','closePath','moveTo','lineTo','arc','arcTo','ellipse',
  'bezierCurveTo','quadraticCurveTo','fillText','strokeText','setLineDash'];
function trackedCanvas(w,h){
  const canvas=createCanvas(w,h),metrics=canvas.getContext('2d');
  const stack=[];
  const ctx={canvas,globalAlpha:1,save(){stack.push(this.globalAlpha);},restore(){this.globalAlpha=stack.pop()??1;},
    createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    measureText(value){metrics.font=this.font||'10px sans-serif';return metrics.measureText(value);}};
  for(const method of vectorOps)ctx[method]=noDraw;
  canvas.getContext=()=>ctx;
  ctx.drawImage=source=>{
    const color=actorColors.get(source)||keys.get(source)?.match(/^cast\/rig-(red|blue|yellow)-/)?.[1];
    if(color)actorColors.set(canvas,color);
  };
  return canvas;
}
const complete=Array.from({length:10},(_,i)=>i+1);
const owned=Array.from({length:28},(_,i)=>i+1);
const effects=stationEffects.map(effect=>effect.id);
const profile={next:200,cleared:Array.from({length:200},(_,i)=>i+1),owned,
  placedDecor:[1,5,7,8,9,10,12,13,14,15,16,22,23,25,26,27,28],lakeBlossom:true,
  builtLandmarks:{world1:complete,world2:complete},worldFxOwned:effects,worldFx:effects};
const expected=[['lake-bell/bell','lake-boat/wave','lake-cup/cup'],
  ['sakura-chime/chime','sakura-firefly/firefly','sakura-lamp/lantern','sakura-lamp/wave']];
const peaks=[];
for(const [width,height] of [[375,667],[390,844],[360,800]]){
  const g=surface({kind:'wechat',width,height,profile,overrides:{cacheCanvas:trackedCanvas}});
  g.tick(2750);await debounce();g.tick(16);
  // Exercise the real render path and cached layers. Count image submissions instead
  // of rasterizing thousands of copies of the same main-canvas frame.
  const ctx=trackedCanvas(1,1).getContext('2d');
  let calls=[];
  ctx.drawImage=(image,...args)=>calls.push({image,args,key:keys.get(image),color:actorColors.get(image)});
  for(const world of [1,2]){
    if(world===2){g.tap('worldSelect',2);g.tick(170);}
    const view=g.view(),cycle=getCycleDuration(world,new Set(view.profile.placedDecor));
    const art='worlds/'+(world===1?'lake':'sakura');
    assert.equal(view.homePackState,'ready');
    assert.deepEqual(new Set(view.profile.worldFx),new Set(effects));
    assert.equal(view.profile.placedDecor.length,17);
    const peak={device:width+'×'+height,world,count:0,frames:0,trainFrames:0},poses=new Set();
    const camera=createHomeCamera();camera.resize(view.stage);
    const positions=[['overview',.5],...['medium','detail'].flatMap(mode=>[0,.25,.5,.75,1].map(x=>[mode,x]))];
    for(const [mode,position] of positions){
      camera.setMode(mode,0,true,{x:position*WORLD_W,y:WORLD_H/2});
      const homeProjection=camera.projection(),homeCamera=camera.state;
      const stationVista=createStationVista();
      for(let sample=0;sample<=Math.ceil(cycle/100);sample++){
        const at=sample*100;
        calls=[];
        render(ctx,{...view,stationVista,homeProjection,homeCamera,panoramaOffset:camera.offset,t:view.t+at,homeTime:view.homeTime+at},key=>media.get(key));
        assert.ok(calls.some(c=>c.key===art+(mode==='overview'?'-overview.webp':'-finished.webp')),'must draw the full registered painting');
        // The last two images are the foreground HUD atlas, after both scene borders.
        const bands=calls.slice(-2).filter(({key,color,args})=>!key&&!color&&args.length===8&&args[0]===0&&args[4]===0);
        assert.equal(bands.length,2,'both HUD bands must be composited');
        assert.equal(bands[0].image,bands[1].image);
        assert.equal(bands[0].args[1],0);
        assert.equal(bands[1].args[1],bands[0].args[3]);
        const frame=stationVista.frame;
        for(const actor of frame.actors){
          if(actor.reach>.35&&calls.some(c=>c.color===actor.color))poses.add(frame.activeId+'/'+actor.pose);
        }
        if(calls.some(c=>c.key==='worlds/fx/vista.webp'&&c.args[0]===448&&c.args[1]===336))peak.trainFrames++;
        if(calls.length>peak.count)Object.assign(peak,{count:calls.length,camera:mode+' '+position,ms:at});
        peak.frames++;
      }
    }
    peak.poses=[...poses].sort();
    assert.deepEqual(peak.poses,expected[world-1],'registered actor art must be drawn performing every scene');
    if(world===2)assert.ok(peak.trainFrames>0,'full station must draw the moving locomotive');
    peaks.push(peak);
  }
}
console.log(JSON.stringify(peaks,null,2));
assert.ok(peaks.every(p=>p.count<=45),'full-effects home frame exceeds 45 main-canvas drawImage calls');
