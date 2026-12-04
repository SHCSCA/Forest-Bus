import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {drawStationReflections} from '../src/station-reflections.mjs';
import {stationWorlds} from '../src/station.mjs';
import {media} from './game-surface.mjs';

const req=createRequire(import.meta.url);
const {createCanvas}=req(req.resolve('@napi-rs/canvas',{paths:[...(req.resolve.paths('@napi-rs/canvas')||[]),process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES].filter(Boolean)}));
const all=Array.from({length:10},(_,i)=>i+1),projection={top:0,worldW:560,x:()=>0};
function render(id,built,placed,cacheCanvas){
  const canvas=createCanvas(560,415),c=canvas.getContext('2d'),draw=c.drawImage.bind(c);
  let calls=0;c.drawImage=(...args)=>{calls++;draw(...args);};
  const name=id===1?'lake':'sakura',finished=built.length===10&&media.get('worlds/'+name+'-finished.webp');
  const view={cacheCanvas,kind:'web',t:0,reduce:true,profile:{builtLandmarks:{['world'+id]:built},placedDecor:placed}};
  drawStationReflections(c,key=>media.get(key),view,projection,stationWorlds[id-1],finished);
  const pixels=c.getImageData(0,0,560,415).data;
  let ink=0,top=0;
  for(let i=3;i<pixels.length;i+=4){ink+=pixels[i];if(i<560*184*4)top+=pixels[i];}
  return {ink,top,pixels:Buffer.from(pixels),calls};
}
for(const id of [1,2]){
  const placed=id===2?[2,12,13]:[];
  const empty=render(id,[],placed,()=>null);
  const middle=render(id,[1,3,4,7],placed,()=>null);
  const full=render(id,all,placed,()=>null);
  for(const frame of [empty,middle,full]){
    assert.ok(frame.ink>1000,'a missing offscreen surface must still show actual shore reflections');
    assert.equal(frame.top,0,'sky and the station approach must stay clear');
    assert.ok(frame.calls<=6,'low-cost fallback uses at most one plate per registered feature');
  }
  assert.ok(!empty.pixels.equals(middle.pixels));assert.ok(!middle.pixels.equals(full.pixels));
  assert.ok(full.pixels.equals(render(id,all,placed,undefined).pixels));
  const cached=render(id,all,placed,createCanvas);
  assert.ok(cached.ink>1000);assert.equal(cached.calls,1);
}
const f=(built,ids)=>render(2,built,ids,()=>null).pixels;
assert.ok(!f([1,3],[]).equals(f([1,3],[2,12,13])),'equipped riverside props reflect before the station is fully built');
assert.ok(f([1,3],[]).equals(f([1,3],[15,28])),'unrelated inland equipment has no reflection');
assert.ok(f(all,[]).equals(f(all,[15,28])));
for(const id of [2,12,13,16])assert.ok(!f(all,[]).equals(f(all,[id])),`full water reflection for ${id}`);
console.log('双站零建、在建、满建均通过无离屏画布回退。已摆设施有影，收起和排除装扮无残影。');
