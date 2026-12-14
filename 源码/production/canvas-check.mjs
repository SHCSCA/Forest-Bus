import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {area,bayPos,parkPos,parkSize} from '../src/board-layout.mjs';
import {makeStage,mapEnd} from '../src/layout.mjs';
import {dispatch,initial,legal} from '../src/core.mjs';
import {yard} from '../src/paint-yard.mjs';
import {surface,deck,media,root,voiceText,voiceDurations,settled,debounce,createCanvas} from './game-surface.mjs';

// Verify that the static yard cache preserves pixels, reuses its surface after
// resizing or changing route, and falls back on platforms without a canvas.
{
  const canvas=createCanvas(975,1500),direct=createCanvas(975,1500);
  const cachedInk=canvas.getContext('2d'),directInk=direct.getContext('2d');
  const media=()=>null;
  let stage=makeStage({width:390,height:600,dpr:2.5}),allocations=0;
  const level={id:56,theme:2,cols:6,rows:7,vehicles:[],garages:[]};
  const cacheCanvas=(w,h)=>{allocations++;return createCanvas(w,h);};
  function paintYard(ctx,factory) {
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle='#aabbcc';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    const density=stage.scale*stage.dpr;
    ctx.setTransform(density,0,0,density,stage.x*stage.dpr,stage.y*stage.dpr);
    yard(ctx,media,{level,stage,cacheCanvas:factory,visual:{gates:[]},state:{left:[]},hitboxes:[],t:500,reduce:true});
  }
  function matchesDirect(factory) {
    paintYard(cachedInk,factory);
    paintYard(directInk);
    const actual=cachedInk.getImageData(0,0,canvas.width,canvas.height).data;
    const expected=directInk.getImageData(0,0,canvas.width,canvas.height).data;
    // Fractional viewport alignment can round a composited channel differently.
    assert.ok(actual.every((channel,i)=>Math.abs(channel-expected[i])<=2));
  }
  let blits=0;
  const drawImage=cachedInk.drawImage.bind(cachedInk);
  cachedInk.drawImage=(...args)=>{blits++;return drawImage(...args);};
  matchesDirect(cacheCanvas);
  matchesDirect(cacheCanvas);
  stage=makeStage({width:390,height:520,dpr:2.5,safeArea:{top:65,bottom:490},menu:{left:250,bottom:120}});
  level.rows=6;
  level.id=151;
  const board=area(level,stage);
  assert.ok(board.y+board.h*level.rows>stage.dock,'Cover a board that extends below the yard background');
  matchesDirect(cacheCanvas);
  assert.equal(blits,3);
  assert.equal(allocations,1,'Stage and route changes should repaint the same backing surface');
  matchesDirect(()=>null);
  assert.equal(blits,3,'Unsupported caches should paint the yard directly');
}

// 按实际操作确认乘客叫声与报站各走自己的声道。
for(const kind of ['web','wechat']){
  // 首页首触即有配乐，关掉独立音乐声道后检查是否误叠加了点击音效。
  const sound=surface({kind,snapshot:{schema:3,progress:{next:7,cleared:[1,2,3,4,5,6]},audio:{music:false}}});
  sound.tick(1510);
  const tapStart=sound.trace.length;
  const blue=sound.target('homeRider','blue'),worldButton=sound.target('worldPanel');
  sound.point(blue.x+blue.w/2,Math.min(blue.y+blue.h/2,worldButton.y-4));
  assert.equal(sound.view().riderReaction?.color,'blue');
  const tapSounds=sound.trace.slice(tapStart).map(event=>event.kind).filter(kind=>kind!=='haptic');
  assert.deepEqual(tapSounds,['call'],
    'tapping a character must not layer an electronic action effect over the recording');
  sound.idle(1100);
  assert.deepEqual(sound.trace.filter(e=>e.kind==='call').map(e=>e.key),['blue','yellow']);
  sound.tap('play');sound.tap('car',deck[6].route[0]);
  assert.equal(sound.trace.findLast(e=>e.kind==='voice')?.key,'board');
  assert.equal(sound.view().caption,voiceText.board);
  sound.tap('rider',sound.view().visual.queues[0][0]);
  sound.idle(voiceDurations.board+250);
  assert.equal(sound.view().caption,voiceText.board,'叫声结束后仍要留够读字幕的时间');
  assert.equal(sound.trace.filter(e=>e.kind==='call').length,2,'boarding and taps during PA do not produce animal calls');
  sound.tap('rider',sound.view().visual.queues[0][0]);
  assert.equal(sound.trace.filter(e=>e.kind==='call').length,3);
}

const tall=surface({width:390,height:844,kind:'wechat',viewport:{
  safeArea:{top:47,bottom:810},menu:{left:305,top:50,bottom:86}
}});
assert.equal(tall.view().screen,'splash');
tall.photo('00-splash');
tall.tick(1499);
assert.equal(tall.view().screen,'splash');
tall.tick(1);
assert.equal(tall.view().screen,'home');
tall.photo('01-home');
const settingsTarget=tall.target('settings'),homeStage=tall.view().stage;
assert.ok(settingsTarget.y*homeStage.scale>=47);
assert.ok((settingsTarget.x+settingsTarget.w)*homeStage.scale+homeStage.x<305);
tall.tap('play');
tall.idle(190);
assert.equal(tall.view().panel.name,'story');
tall.photo('02-story');
tall.tap('skip');
assert.equal(tall.view().panel,null);
tall.photo('03-first');

const one=deck[0];
const earlyStars=new Set();
for(const entry of one.route) {
  const id=typeof entry==='string'?entry:entry.id;
  tall.tap('car',id,'down');
  assert.equal(tall.view().press.value,id);
  tall.tap('car',id,'up');
  tall.until(()=>settled(tall),6000,()=>{
    const {t,visual}=tall.view();
    const beats=new Map();
    for(const p of visual.particles)if(p.kind==='stars'&&p.end>t)beats.set(p.at,(beats.get(p.at)??0)+1);
    for(const size of beats.values())earlyStars.add(size);
  });
}
assert.ok(earlyStars.has(4)&&earlyStars.has(6),'2-seat and 4-seat buses should both celebrate');
tall.until(()=>tall.view().panel?.name==='win');
assert.equal(tall.view().panel.name,'win');
assert.ok(tall.view().profile.tickets>=20);
assert.equal(tall.view().profile.next,2);
tall.photo('04-win');
tall.tap('home');
for(const [panel,footer,value] of [['shop','shopPage',1],['diary','diaryPage',1],['rank','share']]){
  tall.tap(panel);
  assert.equal(tall.target('close').y,tall.view().stage.headerY);
  if(footer){
    const target=tall.target(footer,value),{stage}=tall.view();
    assert.equal(target.y,stage.dock+12);
    assert.ok((target.y+target.h)*stage.scale<=810);
  }
  if(panel==='shop'){
    tall.tap('shopPage',1);
    assert.equal(tall.view().panel.page,1);
  }
  tall.tap('close');
}
tall.tap('map');
const previous=tall.view().panel.scroll;
tall.point(205,606,'down');
tall.tick(16);
tall.point(205,446,'move');
tall.point(205,446,'up');
assert.ok(tall.view().panel.scroll-previous>=150);
assert.equal(tall.view().screen,'home','a map drag cannot accidentally enter a station');
const released=tall.view().panel.scroll;
tall.idle(128);
assert.ok(tall.view().panel.scroll>released+70,'map should coast after release');
tall.point(205,470,'down');tall.point(205,470,'up');
const stopped=tall.view().panel.scroll;
tall.idle(105);
assert.equal(tall.view().panel.scroll,stopped,'touch brakes the map and does not select a node');
tall.point(200,400,'wheel',100000);
assert.equal(tall.view().panel.scroll,mapEnd(tall.view().stage,deck.length));
tall.point(210,615,'down');tall.tick(18);tall.point(210,483,'move');tall.point(210,483,'up');
tall.idle(180);
assert.equal(tall.view().panel.scroll,mapEnd(tall.view().stage,deck.length));
assert.equal(tall.view().panel.velocity,0);
tall.tap('mapMode',true);
tall.tap('mapLine',1);
tall.photo('05-map');
tall.tap('close');
tall.station(98);
const board=area(tall.view().level,tall.view().stage);
assert.ok(board.h*7>=295 && board.h*7<=320.1);
assert.ok(board.w/board.h<=1.27);
assert.equal(tall.view().stage.h*tall.view().stage.scale,844);
tall.photo('06-tall-night');

const long=surface({width:360,height:800,kind:'wechat',viewport:{
  safeArea:{top:30,bottom:776},menu:{left:287,top:46,bottom:77}
}});
long.tick(1510);long.tap('rank');
assert.ok(long.target('close').y*long.view().stage.scale>=30);
const share=long.target('share');
assert.ok((share.y+share.h)*long.view().stage.scale<=776);

const small=surface({width:320,height:667});
small.tick(1510);
small.station(46);
small.idle(700);
small.photo('07-rush-320');
small.tap('car','3','down');
assert.equal(small.view().state.moves,0,'down should only affect visual press');
small.point(0,0,'cancel');
assert.equal(small.view().press,null);
small.tap('car','3','down');
small.tap('car','3','up');
assert.equal(small.view().state.moves,0);
assert.equal(small.view().visual.bump.other,'2');
assert.ok(small.trace.some(e=>e.kind==='haptic'&&e.value==='medium'));
small.idle(95);
small.photo('08-rush-blocked');

small.tap('car','1');small.tick(40);small.tap('car','2');small.tick(45);small.tap('car','3');
assert.equal(small.view().state.moves,3,'three bays should take three departures without waiting');
const arrivals=[...small.view().visual.transit];
assert.equal(arrivals.length,3);
assert.ok(arrivals.every(clip=>clip.end-clip.begin>=594.9&&clip.end-clip.begin<=1025));
small.tick(230);
assert.ok(arrivals.every(clip=>{
  const {t,stage}=small.view();
  const from=clip.point(clip.begin,stage),moving=clip.point(t,stage);
  return Math.hypot(from.x-moving.x,from.y-moving.y)>2&&moving.u<.60;
}));
small.photo('09-rush-moving');
const crossings=new Map(), filled=new Map(), left=new Map();
let sawFootsteps=false,sawSquash=false,sawConfetti=false,maxParticles=0,concurrentBoarders=0;
const sheet=media.get('props/vfx-sheet.webp');
assert.equal(sheet.width,512);assert.equal(sheet.height,256);
assert.ok(fs.statSync(path.join(root,'assets/props/vfx-sheet.webp')).size<=28000);
let boardedWithNote=false,doubleDeckerPause=false,confettiCount=0;
const gold=new Map();
const launch=arrivals[0].begin;
small.until(()=>small.view().state.waveEarned&&small.view().visual.waveCount>=3&&settled(small),6500,()=>{
  const v=small.view();
  sawFootsteps||=v.visual.queueMotion.size>0;
  sawSquash||=v.visual.bays.some(b=>b?.boarded>=v.t-120);
  sawConfetti||=v.visual.particles.some(p=>p.end>v.t&&p.kind==='confetti');
  maxParticles=Math.max(maxParticles,v.visual.particles.filter(p=>p.end>v.t).length);
  const groups=new Map();
  for(const p of v.visual.particles)if(p.kind==='stars'&&p.end>v.t)
    groups.set(p.at,(groups.get(p.at)??0)+1);
  for(const [at,count] of groups)gold.set(at,Math.max(gold.get(at)??0,count));
  for(const person of v.visual.crossing)if(!crossings.has(person.id)){
    const ready=arrivals.find(clip=>clip.slot===person.slot);
    assert.ok(person.at-ready.end>=69.9,'the bus stops before passengers step out of line');
    assert.ok(Math.abs(person.end-person.at-260)<.001);
    crossings.set(person.id,person);
  }
  for(const car of v.visual.bays)if(car?.load>0) {
    const rider=[...crossings.values()].find(r=>r.car===car.id&&r.seat===car.load);
    assert.ok(rider&&rider.end<=v.t,'the seat counter should advance after entry');
    if(car.load===rider.cap)filled.set(car.id,rider.end);
  }
  const active=v.visual.particles.filter(p=>p.at<=v.t&&v.t<p.end);
  confettiCount=Math.max(confettiCount,active.filter(p=>p.kind==='confetti').length);
  boardedWithNote||=active.some(p=>p.kind==='punch')&&active.some(p=>p.kind==='music');
  for(const clip of v.visual.transit){
    if(clip.kind!=='out')continue;
    left.set(clip.id,clip.begin);
    if(v.level.vehicles.find(car=>car.id===clip.id)?.cap!==6)continue;
    const first=clip.point(clip.begin,v.stage),held=clip.point(clip.begin+39.9,v.stage);
    const moving=clip.point(clip.begin+75,v.stage);
    assert.deepEqual(held,first);
    assert.ok(Math.hypot(moving.x-first.x,moving.y-first.y)>.5);
    doubleDeckerPause=true;
  }
  if(v.visual.crossing.length>concurrentBoarders){
    concurrentBoarders=v.visual.crossing.length;
    small.photo('10-boarding');
  }
});
assert.ok(sawFootsteps&&sawSquash&&sawConfetti);
assert.ok(boardedWithNote&&doubleDeckerPause);
assert.equal(confettiCount,12);
assert.ok(maxParticles>0&&maxParticles<=45);
assert.equal(crossings.size,14);
assert.equal(concurrentBoarders,3);
assert.equal(filled.size,3);
for(const [id,fullAt] of filled)assert.ok(left.get(id)-fullAt>=139.9);
assert.deepEqual([...gold.values()],[6,6]);
const starts=[...crossings.values()].map(r=>r.at);
assert.ok(starts.slice(1).every((start,i)=>Math.abs(start-starts[i]-115)<.001));
const relayDuration=Math.round(small.view().t-launch);
const lastEntry=Math.max(...[...crossings.values()].map(r=>r.end));
assert.ok(left.get('3')<lastEntry&&left.get('2')<lastEntry,'the first two buses should leave while the third is still boarding');
console.log(JSON.stringify({arrivals:arrivals.map(p=>Math.round(p.end-p.begin)),relayDuration,
  boardingTime:260,gap:115,concurrentBoarders,landed:14,smallBursts:[...gold.values()]}));
small.photo('11-rush-relay');
assert.ok(small.view().state.wave);
small.tap('car',deck[45].route[3]);
let waveSpan=0;
small.until(()=>settled(small),5500,()=>{
  const rider=small.view().visual.crossing[0];
  if(rider)waveSpan=rider.end-rider.at;
});
assert.ok(Math.abs(waveSpan-208)<.001,'boarding has the exact 1.25x green wave speed');
for(const id of deck[45].route.slice(4)){small.tap('car',id);small.until(()=>settled(small));}
small.until(()=>small.view().panel?.name==='win');
assert.equal(small.view().panel.name,'win');
assert.equal(small.view().profile.tickets,0);
assert.equal(small.memory.has('run'),false);
assert.ok(small.trace.some(e=>e.kind==='tone'));
assert.ok(small.trace.some(e=>e.kind==='voice'));
small.tap('map');
small.tap('mapLine',0);small.seekStation(100);
small.tap('pickLevel',100);
assert.equal(small.view().level.id,100);
for(const step of deck[99].route){
  if(typeof step==='object'&&step.side!==small.view().state.prefer)small.tap('side',step.side);
  small.tap('car',typeof step==='string'?step:step.id);
  small.until(()=>settled(small));
}
assert.equal(small.view().state.status,'won');
small.until(()=>['story','win'].includes(small.view().panel?.name));
if(small.view().panel?.name==='story')small.tap('skip');
assert.equal(small.view().panel.name,'win');
assert.equal(small.view().profile.cleared.length,0);
small.photo('12-finale');

const ad=surface({profile:{next:46,undoVoucher:true}});
ad.tick(1510);ad.tap('play');ad.tap('skip');ad.tap('car','1');
assert.ok(ad.view().visual.transit.some(p=>p.kind==='in'));
let resolveAd;
ad.host.reward=()=>new Promise(resolve=>{resolveAd=resolve;});
ad.tap('openbay',3);
assert.equal(ad.view().panel.name,'ad');
assert.equal(ad.view().state.bays.length,3);
resolveAd(true);await debounce();
assert.equal(ad.view().state.bays.length,4);
assert.ok(ad.view().visual.transit.some(p=>p.kind==='in'));
assert.ok(ad.view().visual.unlockAt[3]>=0);
ad.tap('undo');
assert.equal(ad.view().buffered,'undo');
ad.until(()=>ad.view().state.moves===0);
assert.equal(ad.view().state.bays.length,4,'unlocked berth survives an undo');
assert.equal(ad.view().profile.undoVoucher,false);
ad.tap('pause');ad.tap('restart');ad.tick(330);ad.tap('restartYes');
assert.equal(ad.view().state.bays.length,3);

const decorated=surface({width:430,height:932,profile:{next:15,tickets:400,cleared:[1,2],owned:[]}});
decorated.tick(1510);
decorated.tap('shop');
decorated.tap('previewDecor',1);decorated.tap('purchase',1);
assert.deepEqual(decorated.view().profile.owned,[1]);
assert.equal(decorated.view().profile.tickets,360);
decorated.tick(510);
decorated.photo('11-decor');
decorated.tap('settings');
decorated.tap('toggle','haptics');
decorated.tap('toggle','reduce');
assert.deepEqual(decorated.memory.get('preferences'),{haptics:false,reduce:true,voiceStyle:'human'});

// 回放手机第七站存档，直接核对车身绘制，避免只验证到连胜计数。
function countCrownPixels(game,{x,y},rgb,car) {
  const {stage,level}=game.view();
  const ctx=game.host.canvas.getContext('2d');
  // 行进和靠站的金冠在左上角。停车场的金冠紧贴方向牌左侧，竖车改在右侧避开顶牌和铁链。
  let left=x-28,top=y-62,width=32,height=58;
  if(car){
    const {w,h}=parkSize(area(level,stage),car);
    if(car.cap===6){
      const vertical=car.dir==='up'||car.dir==='down';
      left=x+(vertical?w*.5-11:-31)-11;
      top=y+(vertical&&car.lockKey?h*.5-3:(vertical?33:16)-h*.5)-15;
      width=22;height=17;
    }else{
      left=x-w/2;top=y-h/2;width=w;height=h;
    }
  }
  const region=ctx.getImageData(Math.round(stage.x+left*stage.scale),Math.round(stage.y+top*stage.scale),
    Math.ceil(width*stage.scale),Math.ceil(height*stage.scale)).data;
  let count=0;
  for(let i=0;i<region.length;i+=4)
    if(region[i]===rgb[0]&&region[i+1]===rgb[1]&&region[i+2]===rgb[2])count++;
  return count;
}
for(const streak of [2,3,5,6]){
  const game=surface({width:390,height:764,profile:{next:7,cleared:[1,2,3,4,5,6],streak,tickets:66},
    preferences:{reduce:streak===5}});
  game.tick(1510);game.tap('play');game.tick(17);
  const {level,stage}=game.view(),initialTargets=game.view().visual.visible;
  assert.equal(level.id,7);
  const gold=streak===3?[240,179,72]:[255,207,82];
  for(const car of level.vehicles.filter(it=>initialTargets.has(it.id))){
    const count=countCrownPixels(game,parkPos(level,car,stage),gold,car);
    const crowned=streak>=3&&car.cap===6&&(!car.blind||game.view().visual.revealed.has(car.id));
    assert.ok(crowned?count>=4:count===0,'Car '+car.id+' crown pixels '+count+' at streak '+streak);
  }
  if(streak!==6)continue;
  game.photo('18-streak-yard');
  const route=deck[6].route;
  const id=route.find(id=>level.vehicles.find(v=>v.id===id)?.cap===6);
  for(const prior of route.slice(0,route.indexOf(id))){game.tap('car',prior);game.until(()=>settled(game));}
  game.tap('car',id);
  const clip=game.view().visual.transit.find(it=>it.id===id);
  game.tick((clip.end-clip.begin)*.56);
  assert.ok(countCrownPixels(game,clip.point(game.view().t,stage),gold)>=4,'Moving bus carries its crown');
  game.photo('19-streak-in-transit');
  game.until(()=>game.view().visual.bays.some(it=>it?.id===id));
  const slot=game.view().visual.bays.findIndex(it=>it?.id===id);
  assert.ok(countCrownPixels(game,bayPos(slot,stage),gold)>=4,'Crown is visible beside the occupancy meter');
  game.photo('20-streak-bay');
}

// 密集棋盘的竖向甜品车，检查普通、铁链和未揭帆布三种状态。
{
  const game=surface({profile:{next:200,streak:5,skins:{
    unlocked:['oak','lotus','lights'],equippedByColor:{blue:'oak',green:'lotus',purple:'lights'}}}});
  game.tick(1510);game.tap('play');
  if(game.view().panel?.name==='story')game.tap('skip');
  game.tick(100);
  const {level,stage,visual}=game.view();
  assert.equal(level.id,200);
  for(const car of level.vehicles.filter(v=>v.cap===6)){
    const count=countCrownPixels(game,parkPos(level,car,stage),[255,207,82],car);
    const hidden=car.blind&&!visual.revealed.has(car.id);
    assert.ok(hidden?count===0:count>=4,'Vertical car '+car.id+' crown pixels '+count);
  }
}

// 用 6×7 棋盘检查隐藏六座车、普通车和 4/6 乘员读数。
const dense=surface({width:375,height:780,profile:{next:56,streak:6,tickets:66,owned:[]}});
dense.tick(1510);
assert.equal(dense.target('previewDecor',1),undefined);
dense.tap('shop');
assert.ok(dense.target('previewDecor',1));
dense.photo('21-station-collection');
dense.tap('close');
dense.tap('play');
if(dense.view().panel?.name==='story')dense.tap('skip');
if(dense.view().panel?.name==='mechanic')dense.tap('mechanicOK');
const painted=[],ink=dense.host.canvas.getContext('2d'),fillText=ink.fillText.bind(ink);
ink.fillText=function(word,x,y,...options){
  const result=fillText(word,x,y,...options);
  if(String(word)==='4/6'||String(word)==='66'){
    const m=this.getTransform();
    const px=m.a*x+m.c*y+m.e,py=m.b*x+m.d*y+m.f;
    const region=[Math.floor(px)-21,Math.floor(py)-6,42,12];
    painted.push({word:String(word),x:px,y:py,region,pixels:this.getImageData(...region).data});
  }
  return result;
};
const {level:denseLevel,stage:denseStage}=dense.view();
assert.deepEqual([denseLevel.cols,denseLevel.rows],[6,7]);
dense.tick(16);dense.photo('22-six-by-seven');
assert.ok(!painted.some(row=>row.word==='66'),'Wallet must stay hidden while boarding');
dense.tap('car','11');dense.until(()=>settled(dense));
dense.tap('car','8');dense.until(()=>dense.view().visual.bays[1]?.load===4);
const meter=painted.findLast(row=>row.word==='4/6'),berth=bayPos(1,denseStage);
assert.ok(meter&&Math.abs(meter.x-(denseStage.x+berth.x*denseStage.scale))<=1&&
  Math.abs(meter.y-(berth.y-34)*denseStage.scale)<=1,'Four of six seats drawn at bay center');
assert.deepEqual(ink.getImageData(...meter.region).data,meter.pixels,'Boarders and particles must leave the meter visible');
assert.ok(!painted.some(row=>row.word==='66'));
dense.photo('23-six-by-seven-four-of-six');
ink.fillText=fillText;

function findLoss(level,state=initial(level),route=[]){
  if(state.status==='lost')return route;
  if(state.status==='won'||route.length>8)return null;
  for(const car of legal(level,state)){
    const result=findLoss(level,dispatch(level,state,car.id).state,[...route,car.id]);
    if(result)return result;
  }
}
const losing=findLoss(deck[45].level);
const stranded=losing.reduce((state,id)=>dispatch(deck[45].level,state,id).state,initial(deck[45].level));
for(const [streak,width,height] of [[6,375,667],[66,390,844],[100,320,568],[Number.MAX_SAFE_INTEGER,320,568]]){
  const game=surface({width,height,profile:{next:46,streak},run:{id:46,state:stranded,history:[]}});
  game.tick(1510);game.tap('play');game.until(()=>game.view().panel?.name==='lost');
  const ctx=game.host.canvas.getContext('2d'),draw=ctx.fillText.bind(ctx),layout=[];
  ctx.fillText=function(value,x,y,maxWidth){
    const color=this.fillStyle.toLowerCase();
    if(color==='#b83731'||color==='#594332')layout.push({value,color,font:this.font,width:this.measureText(value).width,maxWidth});
    return maxWidth===undefined?draw(value,x,y):draw(value,x,y,maxWidth);
  };
  game.tick(900);
  const warnings=layout.filter(line=>line.color==='#b83731');
  assert.equal(warnings.map(row=>row.value).join(''),'重来将中断'+streak+'连胜并失去金冠！');
  if(streak===6)assert.equal(warnings.length,1,'Six wins must fit on one line');
  if(streak===Number.MAX_SAFE_INTEGER)assert.ok(warnings.length>1,'Cover a genuinely wrapped warning');
  game.photo('24-loss-'+streak+'-'+width);
  if(streak===Number.MAX_SAFE_INTEGER){
    const body=layout.find(line=>line.color==='#594332');
    ctx.font=body.font;
    const fit='站'.repeat(Math.floor(body.maxWidth/ctx.measureText('站').width));
    // 将开闭标点恰好放在实测换行边界。
    game.view().panel.detail=fit+'！？”\n'+fit.slice(1)+'《站名》。';
    game.tick(16);
    assert.ok(layout.some(line=>line.value.endsWith('！？”')));
    assert.ok(layout.some(line=>line.value.includes('《站名》')));
  }
  for(const row of layout){
    assert.ok(row.width<=row.maxWidth+.01,'Modal text must fit without horizontal compression: '+row.value);
    assert.doesNotMatch(row.value,/^[，。、！？；：）】》”’]/u);
    assert.doesNotMatch(row.value,/[（【《“‘]$/u);
  }
}
for(const [canReward,supplies] of [[true,{}],[false,{bay:1}],[false,{magnet:1}],[false,{}]]){
  const late=surface({profile:{next:46,streak:6,supplies},canReward});
  late.tick(1510);late.tap('play');late.tap('skip');
  for(const [i,id] of losing.entries()){
    late.tap('car',id);
    if(i<losing.length-1)late.until(()=>settled(late));
  }
  late.until(()=>late.view().panel?.name==='lost');
  const rescue=late.view().panel.rescue;
  const wantsRescue=canReward||Object.keys(supplies).length>0;
  assert.equal(Boolean(rescue),wantsRescue);
  assert.equal(late.view().profile.streak,6);
  if(wantsRescue){
    assert.ok(late.target(rescue));assert.ok(!late.target('home'));assert.ok(!late.target('restart'));
    assert.equal(late.view().t,late.view().panel.lostAt);
    late.tick(799);
    const futureY=late.view().stage.h/2+184-22-2*44+17.5;
    assert.equal(late.point(187.5,futureY),false,'Hidden retry must have no hitbox');
    assert.equal(late.view().panel.name,'lost');
    late.tick(1);
    assert.ok(late.target('home'));assert.ok(late.target('restart'));
    assert.ok(late.target(rescue).y<late.target('restart').y);
    assert.ok(late.target(rescue).w>late.target('restart').w);
    late.photo('12-rescue');
    if(supplies.bay){
      late.tap('restart');assert.equal(late.view().profile.streak,0);assert.equal(late.view().state.moves,0);
    }else{
      late.tap(rescue);await debounce();
      assert.notEqual(late.view().state.cause,'bays');assert.equal(late.view().profile.streak,6);
    }
  }else{
    assert.ok(late.target('restart'));assert.ok(late.target('home'));
    late.tap('home');assert.equal(late.view().profile.streak,0);assert.equal(late.view().savedRun,null);
  }
}

const previousProgress={next:91,cleared:[1,2],tickets:158,owned:[1]};
for(const index of [1,91]){
  const row=deck[index-1];
  const initialRun=dispatch(row.level,initial(row.level),legal(row.level,initial(row.level))[0].id).state;
  const saved=surface({profile:previousProgress,run:{id:index,state:initialRun,history:[]}});
  saved.tick(1510);saved.tap('play');
  assert.equal(saved.view().state.moves,index===1?1:0);
  assert.equal(saved.view().profile.tickets,158);
  assert.deepEqual(saved.view().profile.owned,[1]);
  saved.visibility(true);
  const time=saved.view().t;
  saved.tick(5500);
  assert.equal(saved.view().t,time);
  saved.visibility(false);saved.tick(17);
  assert.equal(saved.view().t,time+17);
}

for(const [stop,done,expected] of [[2,false,false],[3,false,false],[4,false,false],[5,false,true],[5,true,false]]){
  let shown=0;
  const game=surface({kind:'wechat',preferences:{reduce:true},profile:{
    next:stop,cleared:Array.from({length:stop-1},(_,i)=>i+1),streak:2,recommend:{done}
  },overrides:{recommend:{canGuide:true,preload(){},async open(){shown++;return true;}}}});
  game.tick(1510);game.tap('play');
  if(game.view().panel?.name==='story')game.tap('skip');
  if(game.view().panel?.name==='mechanic')game.tap('mechanicOK');
  for(const entry of deck[stop-1].route){
    game.tap('car',typeof entry==='string'?entry:entry.id);
    game.until(()=>settled(game));
  }
  game.until(()=>game.view().panel?.name==='win');
  assert.equal(Boolean(game.target('recommend')),expected);
  assert.equal(shown,0,'Winning alone does not open the native component');
  assert.equal(game.view().profile.recommend.promptCount,Number(expected));
  if(expected){game.tap('recommend');assert.equal(shown,1);}
}

const tenth=surface({profile:{next:10}});
tenth.tick(1510);tenth.tap('play');
for(const id of ['4','1','5','6']){
  tenth.tap('car',id);
  tenth.until(()=>settled(tenth));
}
tenth.tick(8000);
assert.equal(tenth.view().clue?.id,'8','The silent hint must use a solvable continuation.');
assert.equal(tenth.view().clue.auto,true);
tenth.tap('clue');
assert.equal(tenth.view().clue.id,'8','Requesting a clue chooses the only solvable continuation.');
tenth.tap('pause');tenth.tap('restart');
assert.equal(tenth.view().panel.name,'restart');
tenth.tap('close');tenth.tap('close');assert.equal(tenth.view().state.moves,4);

for(const [id,delay] of [[1,4000],[6,7000],[16,10000]]){
  const idle=surface({profile:{next:id}});
  idle.tick(1510);idle.tap('play');
  if(idle.view().panel?.name==='story')idle.tap('skip');
  if(idle.view().panel?.name==='mechanic')idle.tap('mechanicOK');
  idle.tick(2200);idle.tick(delay-2201);
  assert.equal(idle.view().clue,null);
  const before=idle.trace.filter(e=>e.kind==='voice'||e.kind==='haptic').length;
  idle.tick(1);
  if(id===1){assert.equal(idle.view().clue,null);assert.equal(idle.view().guide.kind,'spot');}
  else if(id===16){
    assert.equal(idle.view().clue,null);
    idle.tap('clue');assert.ok(idle.view().clue);
  }else{
    assert.equal(idle.view().clue?.auto,true);
    assert.equal(idle.view().notice,'');
    assert.equal(idle.trace.filter(e=>e.kind==='voice'||e.kind==='haptic').length,before);
    const blocked=deck[id-1].level.vehicles.find(car=>!legal(deck[id-1].level,idle.view().state).some(v=>v.id===car.id));
    if(blocked){
      idle.tap('car',blocked.id);assert.equal(idle.view().clue,null);
      idle.tick(delay+4300);assert.equal(idle.view().clue,null);
    }
  }
}

const pair=surface({width:390,height:844});
pair.tick(1510);pair.station(101);
assert.equal(pair.view().level.id,101);
pair.photo('13-pair-pilot');
pair.tap('car','1');
pair.until(()=>pair.view().visual.crossing.length===2);
const [p1,p2]=pair.view().visual.crossing;
assert.equal(p1.at,p2.at);
assert.equal(p1.end,p2.end);
assert.equal(p1.car,p2.car);
assert.equal(p1.pair,p2.pair);
pair.photo('14-pair-boards');

const purse=surface({profile:{next:100,cleared:[1,2,3,4,5,100],tickets:880,owned:[1,2,3,4,5]},canReward:false});
purse.tick(1510);
assert.equal(purse.view().profile.next,101,'A finished 100th station migrates to the main pilot entry.');
purse.tap('shop');purse.tap('shopTab','supplies');
purse.tap('exchange','undo');purse.tap('exchange','undo');
assert.equal(purse.view().profile.tickets,640);
assert.equal(purse.view().profile.supplies.undo,2);
assert.equal(purse.target('exchange','undo'),undefined);
purse.photo('15-supply-shop');
purse.tap('close');purse.tap('diary');
purse.photo('16-diary-locked');
purse.tap('memory',0);purse.tick(740);
assert.equal(purse.view().profile.tickets,700);
purse.photo('17-diary-reveal');
purse.tap('diary');purse.tap('memory',0);
assert.equal(purse.view().profile.tickets,700,'A memory may be viewed multiple times but paid once.');
purse.tap('diary');purse.tap('memory',8);
assert.equal(purse.view().profile.tickets,850);
assert.equal(purse.view().profile.supplies.magnet,1);
assert.deepEqual(purse.view().profile.memories,[5,100]);
assert.equal(purse.memory.get('progress').supplies.magnet,1);

purse.tap('diary');purse.tap('diaryPage',1);
assert.equal(purse.target('memory'),undefined,'Page two is visible before the first new photo unlocks');
purse.tap('diaryPage',0);assert.ok(purse.target('memory',8));
const lateStops=[101,110,120,130,150,151,165,185,200];
const veteran=surface({kind:'wechat',profile:{cleared:[100,...lateStops],memories:[100],tickets:0}});
veteran.tick(1510);veteran.tap('diary');
assert.equal(veteran.view().panel.page,1);
for(const [i,stop] of lateStops.entries()){
  assert.ok(media.get('album/'+(10+i)+'.webp')?.width,'Missing new diary artwork for stop '+stop);
  veteran.tap('memory',9+i);
  assert.equal(veteran.view().panel.reward,60);
  assert.ok(veteran.view().profile.memories.includes(stop));
  veteran.tap('diary');assert.equal(veteran.view().panel.page,1);
}
veteran.photo('18-diary-second-volume');
const reopened=surface({kind:'wechat',snapshot:veteran.memory.get('snapshot-v1')});
reopened.tick(1510);reopened.tap('diary');reopened.tap('memory',17);
assert.equal(reopened.view().panel.reward,0);
assert.equal(reopened.view().profile.tickets,lateStops.length*60);
assert.deepEqual(reopened.view().profile.memories,[100,...lateStops]);
reopened.tick(740);reopened.photo('19-diary-last-bus');

console.log('Canvas routes passed at small, reference and full-screen sizes. Splash, cap, board geometry, tap and drag, first and last route, 14-rider relay, particles, overlapping unlock, tool buffer, rescue, decor, preferences and legacy-save migration checked.');
