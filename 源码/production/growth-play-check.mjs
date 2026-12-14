import assert from 'node:assert/strict';
import {deck,surface,settled} from './game-surface.mjs';
import {growthView} from '../src/growth-model.mjs';
import {oneHandPuzzle} from '../src/one-hand.mjs';
import {releaseConfig} from '../src/release-config.mjs';

const levels=deck.map(row=>row.level),key=releaseConfig.snapshotKey;
const ids=n=>Array.from({length:n},(_,i)=>i+1);
const originalClock=Date.now;
const mondays=['2026-12-14','2026-12-21','2026-12-28','2027-01-04'];
let day=mondays[0],moves=0,boots=0,publications=0;
// 全通老玩家，前三站仅一星。双星周练习成功后仍应保留原星级。
const disk=new Map([
  ['progress',{next:200,cleared:ids(200),seen:ids(200),seenMechanics:ids(200),
    tickets:315,streak:5,stars:{1:1,2:1,3:1},oneHand:ids(101),supplies:{magnet:3,undo:4},
    skins:{unlocked:['trail-red','oak','candy','lotus','lights','crown'],equippedByColor:{
      red:'trail-red',blue:'oak',yellow:'candy',green:'lotus',purple:'lights',all:'crown'
    }}}],
  ['preferences',{seenRouteTip:true,dialectPromptSeen:true}]
]);
function launch(height=667){
  const game=surface({kind:'wechat',height,overrides:{
    get:k=>structuredClone(disk.get(k)??null),
    set(k,v){disk.set(k,structuredClone(v));return true;},
    publishRank(){publications++;}
  }});
  game.tick(1600);
  boots++;
  assert.equal(game.view().screen,'home');
  assert.equal(game.view().saveBlocked,false);
  return game;
}
function drive(g,id){
  const before=g.view().state.moves;
  g.tap('car',id);
  assert.equal(g.view().state.moves,before+1);
  assert.ok(g.view().visual.transit.length);
  g.tick(16000);g.tick(260);
  assert.ok(settled(g));
  moves++;
}
function selectWeek(g){
  g.tap('growth');
  assert.equal(g.view().panel.name,'growth');
  assert.equal(g.view().panel.tab,0);
  g.tap('growthTab',1);
  assert.equal(g.view().panel.tab,1);
}
function replayStop(g,id){
  g.tap('weekTrip',id);
  assert.equal(g.view().level.id,id);
  assert.equal(g.view().practice,true);
  assert.equal(g.view().timer,null);
  for(const car of deck[id-1].route)drive(g,car);
  const {state,panel}=g.view();
  assert.equal(state.status,'won');
  assert.equal(panel.name,'win');
  assert.ok(panel.weekTrip&&panel.weekNote);
  assert.equal(panel.reward,0);
  assert.equal(panel.rating,3);
  assert.ok(!g.target('double')&&!g.target('next'));
}
function replayHand(g,id,first){
  const q=oneHandPuzzle(levels,id);
  g.tap('handStart',id);
  assert.equal(g.view().hand.id,id);
  assert.equal(g.view().practice,true);
  assert.deepEqual(g.view().state,q.state);
  if(first){
    const before=structuredClone(disk);
    drive(g,q.choices.find(car=>car!==q.answer));
    assert.equal(g.view().hand.outcome.correct,false);
    assert.ok(!g.target('growth',1));
    assert.deepEqual(disk,before,'答错不能改动周进度');
    g.tap('handStart',id);
  }
  drive(g,q.answer);
  const {hand,panel}=g.view();
  assert.equal(panel.name,'handDone');
  assert.ok(hand.outcome.correct&&hand.repeat&&hand.weekNote);
  assert.deepEqual(hand.unlocks,[]);
}

try{
  Date.now=()=>Date.parse(day+'T12:00:00+08:00');
  // 先在真正的主线走一步并切后台。随后所有启动共用同一套存储键。
  let g=launch();
  g.tap('play');
  assert.equal(g.view().level.id,200);
  drive(g,deck[199].route[0]);
  g.visibility(true);
  const saved=structuredClone(disk.get(key));
  assert.equal(saved.run.state.moves,1);
  assert.deepEqual(saved.progress.skins.equippedByColor,{red:'trail-red',blue:'oak',
    yellow:'candy',green:'lotus',purple:'lights',all:'crown'});
  function verify(){
    const current=disk.get(key);
    assert.equal(publications,boots,'每次启动同步一次，周主题练习不能另发主线成绩');
    assert.deepEqual(current,disk.get(key+'-backup'));
    const {growth,...prior}=current.progress;
    assert.deepEqual(prior,saved.progress,'主线、车票、道具、星级与穿戴均应保留');
    assert.deepEqual(current.run,saved.run,'包含撤回记录与计时器的主线局面不得变化');
    assert.deepEqual(g.view().profile,current.progress);
    assert.deepEqual(g.view().savedRun,saved.run);
    assert.equal(g.view().saveBlocked,false);
    if(growth)assert.deepEqual(disk.get(key+'-growth').progress.growth,growth);
    return growthView(current.progress);
  }
  for(const [w,kind] of ['route','hand','stars','advanced'].entries()){
    day=mondays[w];
    g=launch(w%2?812:667);
    assert.equal(verify().stamps,w);
    selectWeek(g);
    const week=verify().weekly;
    assert.deepEqual([week.start,week.kind,week.value],[day,kind,0]);
    if(!w){
      g.tap('growthTab',3);
      g.tap('honorTier',3);
      assert.ok(!g.target('honorWear'),'无周章仅可预览');
      assert.equal(g.view().honor,0);
      g.tap('growthTab',1);
    }
    const keys=[];
    for(const n of [1,2,3]){
      const isHand=kind==='hand'||kind==='advanced',id=kind==='advanced'?68+n:n;
      if(isHand)replayHand(g,id,n===1);else replayStop(g,id);
      keys.push((isHand?'h':'s')+id);
      g.tap('growth',1);
      const v=g.view();
      assert.deepEqual([v.screen,v.panel.name,v.panel.tab,v.practice],['home','growth',1,false]);
      const current=verify();
      assert.deepEqual(current.weekly.keys,keys);
      assert.equal(current.stamps,w+Number(n===3));
      assert.equal(current.weekly.done,n===3);
      if(n===1){
        g.visibility(true);
        g=launch();
        selectWeek(g);
        assert.deepEqual(verify().weekly.keys,keys,'中途重启保留已盖章的站点或题目');
      }
    }
    assert.ok(!g.target('weekTrip')&&!g.target('handStart'));
    g.tap('growthTab',3);
    if(!w)g.tap('honorWear');
    assert.ok(verify().honorOn);
    assert.equal(g.view().honor,w===3?2:1);
    for(const i of [0,1,2,3,4]){
      g.tap('friend',i);
      assert.equal(g.view().panel.friend,i);
    }
    g.visibility(true);
    g=launch();
    assert.equal(verify().stamps,w+1);
    assert.equal(g.view().honor,w===3?2:1,'重启后继续穿戴最高档位');
  }
  g.tap('growth');
  g.tap('growthTab',2);
  for(const i of [0,1,2,3,4]){
    g.tap('growthStop',i);
    assert.equal(g.view().panel.stop,i);
  }
  g.tap('growthTab',3);
  g.tap('honorWear');
  assert.equal(verify().honorOn,false);
  g.visibility(true);
  g=launch();
  assert.equal(verify().stamps,4);
  assert.equal(g.view().honor,0);
  g.tap('play');
  assert.equal(g.view().practice,false);
  assert.equal(g.view().level.id,200);
  assert.deepEqual(g.view().state,saved.run.state);
  assert.equal(g.view().timer?.remaining,saved.run.timer?.remaining);
}finally{Date.now=originalClock;}
console.log('成长簿 4 周实玩通过，重温 6 站、答对 6 道旧题、答错重试 2 次，共 '+moves+' 次发车。周章、穿脱升级和第 200 站原盘续玩通过。');
