import assert from 'node:assert/strict';
import {activeCars,dispatch,vehicle} from '../src/core.mjs';
import {parkPos} from '../src/board-layout.mjs';
import {oneHandPuzzle,oneHandResult} from '../src/one-hand.mjs';
import {releaseConfig} from '../src/release-config.mjs';
import {render} from '../src/paint.mjs';

// 可选参数 -- <截图目录>，也兼容其他 Canvas 验收脚本直接传目录的用法。
if(process.argv[2]==='--')process.argv.splice(2,1);
const {surface,deck,settled,createCanvas}=await import('./game-surface.mjs');
const levels=deck.map(x=>x.level),key=releaseConfig.snapshotKey;
const canvas=createCanvas(375,900).getContext('2d');
let ads=0,bodyTaps=0,buttonTaps=0,steps=0;
function launch(query,options={}){
  let menu,receive,sent;
  const ad=async()=>{ads++;return false;};
  const g=surface({kind:'wechat',...options,overrides:{
    setupSharing(make,open){menu=make;receive=open;open(query);},
    share(title,payload){sent=payload;return true;},
    reward:ad,canInterstitial:true,interstitial:ad
  }});
  g.tick(1510);
  return {...g,receive,menu,send(){
    g.tap('share');
    assert.deepEqual(sent,menu());
    return Object.fromEntries(new URLSearchParams(sent.query));
  }};
}
function card(id){return {from:'hand',puzzle:String(id),v:'1'};}
function checkBoard(g,p){
  const v=g.view();
  assert.equal(v.hand.id,p.id);
  assert.equal(v.level.id,p.level.id);
  assert.equal(v.practice,true);
  assert.equal(v.timer,null);
  assert.equal(v.panel,null);
  assert.deepEqual(v.state,p.state);
  for(const action of ['undo','magnet','shuffle','clue','openbay','side','pause','restart','double']){
    assert.ok(!g.target(action),'一手挑战不应提供 '+action);
  }
  for(const car of activeCars(v.level,v.state)){
    assert.equal(Boolean(g.target('car',car.id)),p.choices.includes(car.id),'非候选车不应有热区');
  }
  assert.deepEqual(Object.fromEntries(new URLSearchParams(g.menu().query)),card(p.id));
}
function press(g,p,id,button=false){
  const v=g.view(),expected=dispatch(p.level,p.state,id);
  let pos=parkPos(v.level,vehicle(v.level,id),v.stage);
  if(button){
    // 棋盘和底部共用 car 事件。按实际渲染的底部热区点击，避免误测第一块车身热区。
    const boxes=render(canvas,v,g.host.load).filter(b=>b.action==='car'&&b.y>=v.stage.dock);
    assert.deepEqual(boxes.map(b=>b.value),p.choices);
    const b=boxes.find(b=>b.value===id);
    pos={x:b.x+b.w/2,y:b.y+b.h/2};
    buttonTaps++;
  }else bodyTaps++;
  g.point(pos.x,pos.y,'down');
  assert.equal(g.point(pos.x,pos.y,'up'),true);
  assert.deepEqual(g.view().state,expected.state);
  assert.ok(g.view().visual.transit.length>0,'需实际启动发车动画');
  assert.deepEqual(g.view().hand.outcome,oneHandResult(p,id));
  for(const other of p.choices)assert.ok(!g.target('car',other),'调度中不能重复选择');
  g.tick(16000);g.tick(260);
  assert.ok(settled(g));
  assert.equal(g.view().panel?.name,'handDone');
  assert.equal(Boolean(g.target('handStep')),id===p.answer);
  assert.ok(g.target('play'));
}
function demonstration(g,p){
  const saved=structuredClone(g.memory.get(key));
  for(const [i,id] of p.follow.entries()){
    const before=g.view(),target=g.target('handStep');
    assert.ok(target);
    if(i){
      assert.equal(before.hand.ready,true);
      assert.equal(target.value,id);
    }
    g.tap('handStep');steps++;
    assert.equal(g.view().hand.step,i+1);
    assert.equal(g.view().hand.ready,false);
    assert.deepEqual(g.view().state,dispatch(p.level,before.state,id).state);
    assert.ok(g.view().visual.transit.length);
    assert.ok(!g.target('handStep'));
    g.tick(16000);g.tick(260);
    if(!i&&(p.id===1||p.id===69))g.photo('演示中-'+p.id);
    assert.ok(settled(g));
  }
  assert.equal(g.view().state.status,'won');
  assert.equal(g.view().panel.name,'handDone');
  assert.ok(!g.target('handStep'));
  assert.deepEqual(g.memory.get(key),saved);
  if(p.id===1||p.id===69)g.photo('演示完站-'+p.id);
}

// 以北京时间 2026-12-14 森林通车周为基准，独立推算每周可计入的一手题。
// 同一次完整题库遍历固定在启动时刻，避免恰好跨过周一零点。
const weekMs=7*86400000,anchor=Date.parse('2026-12-14T00:00:00+08:00');
const realNow=Date.now,started=realNow();
Date.now=()=>started;
function expectWeek(progress,id){
  const index=Math.floor((Date.now()-anchor)/weekMs);
  const phase=(index%4+4)%4;
  if(phase!==1&&!(phase===3&&id>68))return false;
  const start=new Date(anchor+index*weekMs+8*3600000).toISOString().slice(0,10);
  const growth=progress.growth??={weeks:{},honorOn:false};
  const keys=growth.weeks[start]??=[];
  if(keys.length===3||keys.includes('h'+id))return false;
  keys.push('h'+id);
  return true;
}
const original=launch(null,{profile:{next:2,cleared:[1],streak:4,tickets:123,adWatchTotal:1}});
original.tap('play');original.tap('car',deck[1].route[0]);original.tick(6000);
const mainBoard=structuredClone(original.view().state);
original.visibility(true);
const snapshot=structuredClone(original.memory.get(key));
assert.equal(snapshot.run.state.moves,1);
const g=launch(null,{snapshot});
g.photo('挑战首页');
g.tap('challengeHub');
g.tap('handBook');
assert.equal(g.view().panel.name,'handBook');
assert.equal(g.view().panel.advanced,false);
const grants=new Map([[5,'night-red'],[73,'lotus'],[76,'night-blue'],[83,'night-yellow'],[92,'night-green'],[101,'night-purple']]);
const expected=structuredClone(snapshot);
function matches(game,want=expected){
  const saved=game.memory.get(key);
  // 单快照测试宿主在重新启动后补齐第二份存档，会增加完整性校验序号。
  assert.deepEqual(saved,game.memory.get(key+'-backup'));
  assert.ok(saved.check&&saved.revision>=want.revision);
  assert.deepEqual(saved.progress.growth,want.progress.growth,'只允许本周符合条件的三道不同题目记入进度');
  assert.deepEqual(saved,{...want,revision:saved.revision,check:saved.check});
  return saved;
}
for(let id=1;id<=101;id++){
  const p=oneHandPuzzle(levels,id);
  if(id===69)g.tap('handBook',69);
  const page=Math.floor((id-(p.advanced?69:1))/16);
  if(page!==g.view().panel.page)g.tap('handPage',page);
  assert.equal(g.view().panel.advanced,p.advanced);
  if(id===1||id===69)g.photo('题库-'+id);
  g.tap('handStart',id);
  checkBoard(g,p);
  if([1,69,83,101].includes(id))g.photo('棋盘-'+id);
  const blocked=activeCars(p.level,p.state).find(c=>!p.choices.includes(c.id));
  if(blocked){
    const pos=parkPos(p.level,blocked,g.view().stage);
    g.point(pos.x,pos.y);
    assert.deepEqual(g.view().state,p.state);
    assert.ok(!g.view().hand.outcome);
  }
  press(g,p,p.choices.find(c=>c!==p.answer));
  if(id===1||id===69)g.photo('选错-'+id);
  matches(g);
  g.tap('handStart',id);
  checkBoard(g,p);
  press(g,p,p.answer);
  expected.progress.oneHand.push(id);
  assert.equal(Boolean(g.target('growth',1)),expectWeek(expected.progress,id));
  const unlock=grants.get(id);
  if(unlock){
    assert.ok(g.target('seeSkins'));
    expected.progress.skins.unlocked.push(unlock);
    g.photo('解锁-'+unlock);
  }
  assert.deepEqual(g.view().hand.unlocks,unlock?[unlock]:[]);
  assert.deepEqual(g.view().profile,expected.progress);
  matches(g);
  if(id===1||id===69){
    g.photo('选对-'+id);
    assert.deepEqual(g.send(),card(id));
  }
  demonstration(g,p);
  g.tap('close');
  assert.equal(g.view().panel.name,'handBook');
  assert.equal(g.view().practice,false);
}

// 从挑战返回后打开路线图，继续按主线进度选站。
g.tap('close');
g.tap('map');
assert.equal(g.view().panel.free,false);
const complete=matches(g);

// 旧存档再次由同题卡进入，两个底部选项都实际点一遍，检查重复答对、重试和主线续玩。
for(let id=1;id<=101;id++){
  const p=oneHandPuzzle(levels,id);
  const friend=launch(card(id),{snapshot:complete,height:812});
  checkBoard(friend,p);
  assert.deepEqual(friend.send(),card(id));
  press(friend,p,p.choices.find(x=>x!==p.answer),true);
  friend.tap('handStart',id);
  press(friend,p,p.answer,true);
  assert.equal(friend.view().hand.repeat,true);
  assert.deepEqual(friend.view().hand.unlocks,[]);
  matches(friend);
  if(id===69){
    friend.tap('play');
    assert.equal(friend.view().practice,false);
    assert.deepEqual(friend.view().state,mainBoard);
    friend.receive(card(1));friend.tick();
    checkBoard(friend,oneHandPuzzle(levels,1));
  }
}
const newcomer=launch(card(1));
press(newcomer,oneHandPuzzle(levels,1),'4');
newcomer.tap('play');
assert.equal(newcomer.view().level.id,1);
assert.equal(newcomer.view().practice,false);
for(const fields of [{puzzle:'102'},{puzzle:'0'},{puzzle:'01'},{v:'2'},{pk:'1'},{day:'2026-12-14'},{stop:'33'},{memory:'5'}]){
  assert.equal(launch({...card(1),...fields}).view().screen,'home');
}
assert.equal(bodyTaps,203);
assert.equal(buttonTaps,202);
// 覆盖 2027 年相交的 53 个自然周。用同一份未完主线档接收好友卡片，交替测试两类题。
try{
  for(let week=2;week<=54;week++){
    Date.now=()=>anchor+week*weekMs;
    const id=week%8<4?1:69,p=oneHandPuzzle(levels,id);
    const friend=launch(card(id),{snapshot}),want=structuredClone(snapshot);
    press(friend,p,p.answer);
    want.progress.oneHand.push(id);
    const weekly=expectWeek(want.progress,id);
    const goal=friend.target('growth',1),play=friend.target('play');
    assert.equal(Boolean(goal),weekly);
    if(weekly)assert.ok(play.x+play.w<=goal.x,'周进度入口不应覆盖好友返回主线的按钮');
    assert.deepEqual(friend.view().profile,want.progress);
    matches(friend,want);
    friend.tap('play');
    assert.equal(friend.view().practice,false);
    assert.deepEqual(friend.view().state,mainBoard);
  }
}finally{Date.now=realNow;}
await new Promise(resolve=>setImmediate(resolve));
assert.equal(ads,0);
assert.equal(bodyTaps,256);
console.log('101 道题两选项的车身和底部点击通过，另验新用户第 1 站、奖励、重复、分享、53 周续玩、无广告和 '+steps+' 步后续演示。');
