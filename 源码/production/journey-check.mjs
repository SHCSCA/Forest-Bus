import assert from 'node:assert/strict';
import {surface,deck,debounce,settled} from './game-surface.mjs';
import {activeCars,inspection,vehicle} from '../src/core.mjs';
import {boardSignature,levelForRun} from '../src/saved-board.mjs';
import {bookFrame,bookEnd} from '../src/guide-book.mjs';
import {releaseConfig} from '../src/release-config.mjs';

const timing=releaseConfig.timing;
const errors=[],originalError=console.error;
console.error=(tag,detail,...rest)=>{
  if(tag==='[森林巴士站]')errors.push(detail);
  originalError(tag,detail,...rest);
};
function boot(options={}){
  const g=surface(options);g.tick(1510);return g;
}
function begin(g){
  g.tap('play');if(g.view().panel?.name==='story')g.tap('skip');
}
function at(g,t){assert.ok(t>=g.view().t-.01);g.tick(Math.max(0,t-g.view().t));}
function finishMove(g,id){g.tap('car',id);g.tick(6000);}
function sounds(g,key){return g.trace.filter(e=>e.kind==='fx-buffer'&&e.sample===key);}
async function station(id){
  const g=boot({profile:{next:id},overrides:{sample:async key=>({key})}});
  begin(g);
  if(g.view().panel?.name==='mechanic')g.tap('mechanicOK');
  await debounce();return g;
}
function textsAtFrame(g){
  const ctx=g.host.canvas.getContext('2d'),draw=ctx.fillText,words=[];
  ctx.fillText=function(s,...args){words.push(String(s));return draw.call(this,s,...args);};
  try{g.tick(1);}finally{ctx.fillText=draw;}
  return words;
}
function replay(g,row) {
  for(const step of row.route){
    if(typeof step==='object'&&step.side!==g.view().state.prefer)g.tap('side',step.side);
    g.tap('car',typeof step==='string'?step:step.id);
    g.until(()=>settled(g));
  }
}

const calls=[],shares=[];
const g=boot({overrides:{gameClub:bounds=>calls.push(bounds),share:(title,options)=>{shares.push({title,...options});return true;}}});
assert.ok(calls.at(-1));assert.equal(g.view().panel,null);
g.tap('settings');g.tap('guide');assert.equal(calls.at(-1),null);
assert.ok(textsAtFrame(g).includes('基础必读'));assert.ok(textsAtFrame(g).includes('第 6 站解锁'));
const frame=bookFrame(g.view().stage),limit=bookEnd(g.view().stage,g.view().profile);
g.point(120,frame.top+100,'down');g.point(120,frame.top+25,'move');g.point(120,frame.top+25,'up');
const dragged=g.view().panel.scroll;g.tick(65);assert.ok(g.view().panel.scroll>dragged);
g.point(120,frame.top+100,'wheel',10000);assert.equal(g.view().panel.scroll,limit);
assert.ok(textsAtFrame(g).includes('三星 · 原盘调度'));g.photo('33-图鉴');
g.tap('close');g.tap('close');assert.ok(calls.at(-1));g.tap('settings');g.tap('voiceStyle','animal');
assert.equal(g.view().prefs.voiceStyle,'animal');assert.equal(g.trace.findLast(e=>e.kind==='voice').style,'animal');
g.tap('voiceStyle','human');assert.equal(g.trace.findLast(e=>e.kind==='voice').style,'human');
g.tap('guide');g.tap('close');assert.equal(g.view().panel.name,'settings');g.tap('close');
begin(g);assert.equal(calls.at(-1),null);
const one=deck[0],step=g.view().guide;assert.equal(step.kind,'spot');assert.equal(step.car.color,'red');assert.equal(step.car.cap,4);
g.tap('car',one.route[1]);assert.equal(g.view().state.moves,0);
g.tap('car',step.car.id,'down');g.tick(timing.preview-1);assert.equal(g.view().preview,null);
g.tick(1);assert.ok(g.view().preview.path);g.point(5,5,'move');g.point(5,5,'up');
assert.equal(g.view().state.moves,0);assert.equal(g.view().visual.bump,null);
g.tap('car',step.car.id);assert.equal(g.view().guide.kind,'next');assert.equal(g.view().guide.car.color,'yellow');
assert.ok(g.view().caption);g.tick(timing.spotFade+1);g.photo('33-首站教学');
g.tick(5500);
for(const id of one.route.slice(1))finishMove(g,id);
const reward=g.view().visual.reward;assert.ok(reward);
for(let i=0;i<timing.ticketCount;i++){
  at(g,reward.at+timing.ticketFlight+i*timing.ticketGap);
  assert.equal(reward.hits,i+1);assert.equal(reward.bounceAt,g.view().t);
  const freq=440*2**(([84,86,88,91,93,96,98][i]-69)/12);
  assert.ok(g.trace.some(e=>e.kind==='tone'&&Math.abs(e.time-g.view().t/1000)<.004&&Math.abs(e.freq-freq)<.01));
}
at(g,reward.until);assert.equal(g.view().panel.rating,3);assert.equal(g.view().profile.stars[1],3);
assert.equal(g.view().stats.totalBoarded,one.level.lanes[0].length);assert.ok(g.view().stats.maxRelay>0);
g.tick(timing.card+20);g.tap('share');
assert.match(shares[0].title,/第 1 站 · 3 星/);
assert.match(shares[0].query,/^pk=1&stop=1&stars=3&uses=0&sec=\d+$/);
assert.equal(shares[0].imageUrl,'assets/share/lake.jpg');
g.photo('33-星级结算');
g.tap('next');assert.ok(g.view().guide.other);assert.equal(g.view().guide.kind,'arrow');
const red=g.view().guide.other;g.tap('car',red.id,'down');g.tick(120);assert.ok(g.view().preview.blocked);
g.point(2,2,'move');g.point(2,2,'up');assert.equal(g.view().visual.bump,null);
const two=deck[1];finishMove(g,two.route[0]);finishMove(g,two.route[1]);assert.ok(g.view().crisis);
g.tap('car',two.route[2]);assert.ok(g.view().visual.rescuePending);
g.until(()=>Number.isFinite(g.view().visual.rescueAt));assert.equal(g.view().visual.rescuePending,false);
assert.ok(textsAtFrame(g).includes('绝处逢生！'));g.photo('33-绝处逢生');
g.tick(5500);for(const id of two.route.slice(3))finishMove(g,id);g.tick(1200);
g.tap('home');const price=g.view().profile.tickets;g.tap('shop');g.tap('previewDecor',1);g.tap('purchase',1);
assert.equal(g.view().profile.owned.includes(1),true);assert.ok(g.view().profile.tickets<price);
begin(g);assert.equal(g.view().guide.kind,'borrow');
finishMove(g,g.view().guide.car.id);assert.equal(g.view().guide,null);
const next=activeCars(g.view().level,g.view().state).find(c=>!inspection(g.view().level,g.view().state,c));
finishMove(g,next.id);assert.equal(g.view().state.moves,2);
g.visibility(true);const snapshot=g.memory.get(releaseConfig.snapshotKey),restored=boot({snapshot});
assert.ok(textsAtFrame(restored).includes('继续 · 第 3 站'));begin(restored);
assert.deepEqual(restored.view().state,g.view().state);assert.deepEqual(restored.view().profile,g.view().profile);

for(const m of releaseConfig.mechanicCards){
  const a=boot({profile:{next:m.id}});begin(a);assert.equal(a.view().panel?.mechanic?.id,m.id);
  a.tick(timing.card);assert.ok(textsAtFrame(a).includes(m.rule));a.photo('33-机关-'+m.id);
  a.tap('mechanicOK');const h=a.view().visual.mechanicHint;assert.equal(h.until-h.at,m.duration);
  assert.ok(a.view().profile.seenMechanics.includes(m.id));
  const again=boot({snapshot:a.memory.get(releaseConfig.snapshotKey)});begin(again);assert.equal(again.view().panel,null);
  if(m.id===56){assert.equal(m.duration,2200);a.tick(300);a.photo('33-双检票口');}
}
const dual=await station(101);
dual.tap('car',deck[100].route[0]);dual.until(()=>dual.view().visual.crossing.length===2);
const pair=dual.view().visual.crossing;assert.equal(pair[0].at,pair[1].at);assert.equal(pair[0].end,pair[1].end);
at(dual,pair[0].end);assert.equal(sounds(dual,'board').length,1);
at(dual,pair[0].end+timing.pair);assert.equal(sounds(dual,'board').length,2);
assert.ok(Math.abs((sounds(dual,'board')[1].time-sounds(dual,'board')[0].time)*1000-75)<.01);

const chain=await station(151);
const carrier=chain.view().level.vehicles.find(car=>car.keyId);
const chained=chain.view().level.vehicles.find(car=>car.lockKey===carrier.keyId);
const board=activeCars(chain.view().level,chain.view().state);
const blocked=board.flatMap(car=>inspection(chain.view().level,chain.view().state,car,board)??[]);
assert.deepEqual(blocked.map(x=>x.cause),['lock']);

const context=chain.host.canvas.getContext('2d'),stroke=context.stroke,curve=context.quadraticCurveTo;
const paintTrace={colors:[],arcs:[]};
context.stroke=function(...args){paintTrace.colors.push(String(this.strokeStyle).toLowerCase());return stroke.call(this,...args);};
context.quadraticCurveTo=function(...args){paintTrace.arcs.push(args);return curve.call(this,...args);};
try {
  chain.tick(1);
  assert.ok(paintTrace.colors.includes('#38c172')&&paintTrace.colors.includes('#f6c445'),'matching cars glow for the level 151 tutorial');
  chain.photo('341-第151站配对高亮');
  chain.tap('magnet');
  assert.equal(chain.view().magnetPick,false);
  assert.ok(chain.view().toast.includes('没有被困车辆'));
  chain.tick(1700);
  chain.tap('car',chained.id,'down');chain.tick(timing.preview-1);assert.equal(chain.view().preview,null);
  paintTrace.arcs.length=0;
  chain.tick(1);
  assert.equal(chain.view().preview.blocked.keyCar,carrier.id);
  assert.ok(paintTrace.arcs.length&&paintTrace.arcs.flat().every(Number.isFinite),'the chain preview uses finite arc coordinates');
  assert.ok(textsAtFrame(chain).includes('需先发走钥匙车。'));
  chain.photo('341-长按锁车');
  chain.point(2,2,'move');chain.point(2,2,'up');
} finally {context.stroke=stroke;context.quadraticCurveTo=curve;}
chain.tap('car',chained.id);
const chainHint=chain.view().visual.chainHint;
assert.equal(chain.view().state.moves,0);
assert.deepEqual([chainHint.car,chainHint.keyCar,chainHint.until-chainHint.at],[chained.id,carrier.id,260]);
chain.tick(120);chain.photo('34-钥匙指引');
chain.tap('car',carrier.id);
const [flight]=chain.view().visual.keyFlights;
assert.equal(flight.until-flight.at,340);
assert.ok(chain.view().state.unlockedKeys.includes(carrier.keyId));
at(chain,flight.at+170);chain.photo('34-钥匙飞行');
at(chain,flight.until+34);
assert.equal(chain.view().visual.unlockedKeys.has(carrier.keyId),false);
chain.tick(1);
assert.equal(chain.view().visual.chainBreak.at,chain.view().t);
assert.equal(chain.view().visual.unlockedKeys.has(carrier.keyId),true);
assert.ok(textsAtFrame(chain).includes('咔哒！铁链锁已解开'));
assert.ok(!chain.trace.some(e=>e.kind==='voice'&&e.key==='night'),'default voice must not play the finale while unlocking');
chain.tick(25);chain.photo('341-铁链断裂');

const animal=boot({profile:{next:151},preferences:{voiceStyle:'animal'}});
begin(animal);animal.tap('mechanicOK');animal.tap('car',carrier.id);
animal.until(()=>animal.view().visual.unlockedKeys.has(carrier.keyId));
assert.equal(animal.view().notice,'咔哒！铁链锁已解开');
assert.ok(!animal.trace.some(e=>e.kind==='voice'&&e.key==='night'),'animal voice must not play the finale while unlocking');

const vip=await station(12);vip.tap('car',deck[11].route[0]);vip.until(()=>vip.view().visual.vipLabels.length>0);
assert.ok(textsAtFrame(vip).includes('+10 票'));vip.photo('33-贵宾');
const legacy=levelForRun(deck[11].level,{board:'f26zvw'});assert.equal(boardSignature(legacy),'f26zvw');
assert.ok(legacy.lanes[0][36].vip);assert.ok(deck[11].level.lanes[0][0].vip);

const six=await station(6),r=deck[5].route;
for(const id of r.slice(0,3))finishMove(six,id);
const beforeFull=sounds(six,'full').length;six.tap('car',r[3]);
six.until(()=>six.view().visual.transit.some(c=>c.kind==='out'&&vehicle(six.view().level,c.id).cap===6));
const out=six.view().visual.transit.find(c=>c.kind==='out'&&vehicle(six.view().level,c.id).cap===6);
assert.ok(sounds(six,'latch').length);assert.equal(sounds(six,'full').length,beforeFull);
at(six,out.begin+timing.latch);assert.equal(six.view().visual.shakeAt,six.view().t);
assert.equal(sounds(six,'full').length,beforeFull+1);assert.equal(six.trace.findLast(e=>e.kind==='haptic').value,'medium');
assert.equal(six.view().visual.particles.filter(p=>p.kind==='confetti'&&p.at===six.view().t).length,12);six.photo('33-双层满载');

const gate=await station(41);
gate.tap('car',deck[40].route[0]);const flip=gate.view().visual.gateFlips[0];
assert.equal(flip.open,false);assert.equal(sounds(gate,'latch').length,0);
at(gate,flip.at+timing.gateCatch-1);assert.equal(sounds(gate,'latch').length,0);
gate.tick(1);assert.equal(sounds(gate,'latch').length,1);
gate.tick(5000);const gated=activeCars(gate.view().level,gate.view().state).find(c=>inspection(gate.view().level,gate.view().state,c)?.cause==='gate');
assert.ok(gated);gate.tap('car',gated.id);assert.equal(gate.view().visual.bump.cell.cause,'gate');
assert.ok(sounds(gate,'impact').length);gate.photo('33-红灯受阻');

for(const uses of [1,2]){
  const played=boot({profile:{next:1,supplies:{bay:2}}});begin(played);finishMove(played,one.route[0]);
  for(let n=0;n<uses;n++){played.tap('openbay',3+n);played.tick(500);}
  for(const id of one.route.slice(1))finishMove(played,id);played.tick(1100);
  assert.equal(played.view().profile.stars[1],3-uses);assert.equal(played.view().panel.rating,3-uses);
  const tickets=played.view().profile.tickets;
  played.tap('home');played.tap('map');played.tap('pickLevel',1);
  for(const id of one.route)finishMove(played,id);played.tick(1100);
  assert.equal(played.view().profile.stars[1],3);assert.equal(played.view().profile.tickets,tickets);
}
const old=boot({snapshot:{schema:1,progress:{cleared:[1,2,3,4,5],tickets:21},pending:[{kind:'win',id:1}]}});
assert.deepEqual(Object.values(old.view().profile.stars),[3,3,3,3,3]);
old.tap('map');old.tap('starBox');old.tap('starBox');assert.equal(old.view().profile.tickets,71);
assert.equal(old.view().profile.supplies.undo,1);assert.equal(old.view().profile.starBoxes,1);
const reopened=boot({snapshot:old.memory.get(releaseConfig.snapshotKey)});
assert.equal(reopened.view().profile.starBoxes,1);assert.equal(reopened.view().profile.supplies.undo,1);

const ten=boot({profile:{next:10,cleared:Array.from({length:9},(_,i)=>i+1)}});
begin(ten);replay(ten,deck[9]);
ten.until(()=>ten.view().panel?.name==='win');
assert.equal(ten.view().panel.blueprint,1);
assert.ok(textsAtFrame(ten).includes('+1 车站蓝图券'));

const peak=boot({profile:{next:125}});
begin(peak);replay(peak,deck[124]);
peak.until(()=>peak.view().panel?.name==='win');
const {state:peakBoard,panel:peakResult,profile:peakProfile}=peak.view();
assert.equal(peakBoard.vip,1);
assert.equal(peakResult.reward,60+peakBoard.vip*10+(peakBoard.waveEarned?12:0));
assert.equal(peakProfile.tickets,peakResult.reward);

const finale=boot({width:390,height:844,kind:'wechat',profile:{next:200}});
begin(finale);
assert.equal(finale.view().level.id,200);
assert.equal(finale.view().timer.remaining,180_000);
replay(finale,deck[199]);
assert.equal(finale.view().state.status,'won');
assert.equal(finale.view().state.bays.length,3);
finale.until(()=>['story','win'].includes(finale.view().panel?.name));
if(finale.view().panel.name==='story')finale.tap('skip');
assert.equal(finale.view().panel.name,'win');
assert.ok(textsAtFrame(finale).includes('两百站 · 全线通车'));
finale.tick(timing.card+20);
finale.photo('341-第200站全线通车');

assert.deepEqual(errors,[]);console.error=originalError;
console.log('前三站、八机关、钥匙引导和解锁、第 10 站蓝图与第 125 站奖金、第 200 站三泊位限时通关、图鉴滚动、长按取消、翻盘、六处声画、真实入口续玩与重刷领箱回归通过。');
