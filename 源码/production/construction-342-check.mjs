import assert from 'node:assert/strict';
import {home} from '../src/paint-home.mjs';
import {stationWorlds} from '../src/station.mjs';
import {surface,media} from './game-surface.mjs';

const expectedPairs=[
  [[3,5],[4,9],[2,10],[1,6],[7,8]],
  [[2,7],[1,8],[3,5],[4,9],[6,10]]
];
const game=surface();
game.tick(1550);
const initial=game.view();
const ctx=game.host.canvas.getContext('2d');
const artKeys=new Map([...media].map(([key,img])=>[img,key]));
assert.equal([...artKeys.values()].filter(key=>key.startsWith('worlds/slots/')).length,20);
const drawn=new Set();
const draw=ctx.drawImage.bind(ctx);
ctx.drawImage=(img,...args)=>{const key=artKeys.get(img);if(key)drawn.add(key);return draw(img,...args);};
function render(world,owned,{missing=[],loading=false,building=false}={}){
  const profile={...initial.profile,activeWorld:world,builtLandmarks:{...initial.profile.builtLandmarks,['world'+world]:owned}};
  drawn.clear();
  home(ctx,key=>missing.includes(key)?null:media.get(key),{
    ...initial,profile,reduce:!building,hitboxes:[],posterMode:true,
    kind:'wechat',homePackState:loading?'loading':'ready',
    landmarkFx:building?{world,id:owned.at(-1),at:initial.t-100}:null
  });
  return {tiles:[...drawn].filter(key=>key.startsWith('worlds/slots/')).sort(),
    scenery:[...drawn].filter(key=>/^worlds\/(lake|sakura)(-dawn|-night)?-(overview|finished|base|preview)\.webp$/.test(key)).sort()};
}
for(const world of [1,2]){
  const spec=stationWorlds[world-1],pairs=expectedPairs[world-1];
  assert.deepEqual(spec.slotPairs,pairs);
  const key=(slot,tier)=>'worlds/slots/'+(world===1?'lake':'sakura')+'-'+String(slot+1).padStart(2,'0')+'-'+tier+'.webp';
  const finished='worlds/'+(world===1?'lake':'sakura')+'-finished.webp',base='worlds/'+spec.finish+'-base.webp';
  const overview=finished.replace('-finished','-overview');
  const partial=tiles=>({tiles:tiles.sort(),scenery:[base]});
  const complete=pairs.flat(),fullTiles=pairs.map((_,i)=>key(i,2));
  assert.deepEqual(render(world,[]),partial([]));
  for(const [slot,[first,second]] of pairs.entries()){
    assert.deepEqual(render(world,[first]),partial([key(slot,1)]));
    assert.deepEqual(render(world,[second]),partial([key(slot,1)]));
    assert.deepEqual(render(world,[second,first]),partial([key(slot,2)]));
  }
  assert.deepEqual(render(world,complete.slice(0,-1)),partial([...fullTiles.slice(0,-1),key(4,1)]));
  assert.deepEqual(render(world,complete,{building:true}),partial([...fullTiles,key(4,1)]));
  assert.deepEqual(render(world,complete),{tiles:[],scenery:[overview]});
  assert.deepEqual(render(world,complete,{missing:[overview]}),{tiles:[],scenery:[finished]});
  assert.deepEqual(render(world,complete,{missing:[overview,finished]}),partial(fullTiles));
  assert.deepEqual(render(world,complete,{loading:true}),{tiles:[],scenery:['worlds/'+spec.finish+'-preview.webp']});
}
console.log('两站零建、乱序建设、九建和最终落成过渡通过。满建展示整幅原画，缺图和分包等待均有对应场景。');
