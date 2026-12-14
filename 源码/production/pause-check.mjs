import assert from 'node:assert/strict';
import fs from 'node:fs';
import {surface,deck,settled} from './game-surface.mjs';
import {dayKey} from '../src/game-date.mjs';
import {solve} from '../src/generator.mjs';
import {releaseConfig} from '../src/release-config.mjs';

const key=releaseConfig.snapshotKey,copy=structuredClone,realNow=Date.now;
let now=Date.parse('2026-12-14T04:00:00Z');
Date.now=()=>now;
function start(options={}){
  const g=surface({kind:'wechat',height:812,profile:{
    next:15,cleared:Array.from({length:14},(_,i)=>i+1),streak:5,supplies:{undo:2}
  },preferences:{dialectPromptSeen:true},...options});
  g.tick(1510);
  return g;
}
function pause(g){
  assert.ok(g.target('pause')&&!g.target('restart'));
  g.tap('pause');g.tick(260);
  assert.equal(g.view().panel.name,'pause');
  assert.ok(g.target('pauseHome')&&g.target('close')&&g.target('restart'));
  assert.ok(!g.target('car'));
}
function daily(g){
  g.tap('challengeHub');g.tap('daily');g.tap('dailyStart');
  assert.equal(g.view().level.id,0);
}
function snapshot(g){
  const s=g.memory.get(key);
  assert.deepEqual(s,g.memory.get(key+'-backup'));
  return copy(s);
}
function confirm(g){
  g.tap('restart');assert.equal(g.view().panel.name,'restart');
  assert.ok(!g.target('restartYes'));g.tick(310);g.tap('restartYes');
}
function playDaily(g,steps){
  for(const {id} of steps){g.tap('car',id);g.tick(5000);}
  g.until(()=>g.view().panel?.name==='win');
}
// 在主备或旧分键写入期间关闭游戏，重启后不能只扣咖啡却仍是旧局。
function interruptRestart(saved,isDaily,failAt){
  const disk=new Map([[key,copy(saved)],[key+'-backup',copy(saved)]]);
  let writing=false,n=0;
  const overrides={
    readSaveKey:name=>copy(disk.get(name)??null),
    set(name,value){
      if(writing&&name!=='recent-turns'&&++n===failAt)return false;
      disk.set(name,copy(value));return true;
    }
  };
  function launch(){
    const g=start({overrides});
    if(isDaily)daily(g);else g.tap('play');
    return g;
  }
  const g=launch(),balance=g.view().coffee.count;
  pause(g);writing=true;confirm(g);writing=false;
  assert.equal(g.view().saveBlocked,true);
  const r=launch(),{state,coffee,profile}=r.view();
  assert.ok(coffee.count===balance-1&&state.moves===0||coffee.count===balance&&state.moves===1);
  if(isDaily)assert.deepEqual(disk.get(key).run,saved.run);
  else assert.equal(profile.streak,coffee.count===balance?saved.progress.streak:0);
}
try{
  for(const kind of ['wechat','web']){
    const g=start({kind,width:320,height:568});
    g.tap('play');g.tick(6000);pause(g);g.tick(4100);
    assert.equal(g.view().timer.remaining,174000);
    g.photo('01-零步暂停');
    g.tap('pauseHome');assert.equal(g.view().screen,'home');
    const first=snapshot(g);
    assert.equal(first.run.timer.remaining,174000);
    assert.equal(first.run.state.moves,0);
    assert.equal(first.run.stats.elapsedMs,6000);
    g.tap('play');g.tap('car',deck[14].route[0]);
    const state=copy(g.view().state);
    assert.ok(g.view().visual.transit.length);
    g.tap('undo');assert.equal(g.view().buffered,'undo');
    pause(g);g.tick(4300);assert.equal(g.view().buffered,null);
    assert.ok(g.view().visual.transit.length,'暂停期间不推进表现层');
    g.tap('close');g.until(()=>settled(g));assert.deepEqual(g.view().state,state);
    const current=g.view().timer.remaining;
    pause(g);g.tap('pauseHome');
    const saved=snapshot(g);assert.equal(saved.run.timer.remaining,current);
    assert.equal(saved.run.history.length,1);
    const resumed=start({kind,snapshot:saved});
    resumed.tap('map');resumed.tap('pickLevel',15);
    assert.deepEqual(resumed.view().state,state);
    assert.equal(resumed.view().timer.remaining,current);
    assert.equal(resumed.view().coffee.count,5);assert.equal(resumed.view().profile.streak,5);
    resumed.tap('undo');assert.equal(resumed.view().state.moves,0);
    assert.equal(resumed.view().profile.supplies.undo,1);
  }
  const old=JSON.parse(fs.readFileSync(new URL('./fixtures/release-saves.json',import.meta.url))).profiles;
  for(const {snapshot:prior} of old){
    const g=start({snapshot:prior});
    g.tap('play');pause(g);g.tap('pauseHome');
    const saved=snapshot(g),h=start({snapshot:saved});h.tap('play');
    assert.deepEqual(h.view().state,prior.run.state);
    assert.deepEqual(saved.run.history,prior.run.history);
    assert.equal(h.view().level.id,prior.run.id);
    assert.equal(h.view().profile.streak,g.view().profile.streak);
  }
  const a=start();a.tap('play');
  pause(a);confirm(a);assert.equal(a.view().coffee.count,5);assert.equal(a.view().profile.streak,5);
  a.tap('car',deck[14].route[0]);a.tick(3600);pause(a);a.photo('02-暂停调度');
  a.tap('restart');a.tick(260);assert.ok(!a.target('restartYes'));a.tick(100);a.photo('03-重开确认');
  a.tap('close');assert.equal(a.view().panel.name,'pause');assert.equal(a.view().state.moves,1);
  assert.equal(a.view().profile.streak,5);assert.equal(a.view().coffee.count,5);
  const beforePaidRetry=snapshot(a);
  confirm(a);assert.equal(a.view().state.moves,0);
  assert.equal(a.view().coffee.count,4);assert.equal(a.view().profile.streak,0);
  a.tap('car',deck[14].route[0]);pause(a);a.tap('pauseHome');
  const main=snapshot(a).run;
  a.station(16);pause(a);a.photo('04-自由试玩');a.tap('pauseHome');
  assert.deepEqual(snapshot(a).run,main);

  const blocked=start({snapshot:snapshot(a)});blocked.tap('play');pause(blocked);
  const set=blocked.host.set;
  blocked.host.set=()=>false;
  blocked.tap('pauseHome');assert.equal(blocked.view().screen,'game');
  assert.equal(blocked.view().saveStatus,'failed');assert.ok(blocked.target('retryStorage'));
  blocked.host.set=set;blocked.tap('retryStorage');assert.equal(blocked.view().panel.name,'pause');
  blocked.tap('pauseHome');assert.equal(blocked.view().screen,'home');
  assert.deepEqual(snapshot(blocked).run.state,main.state);

  const d=start({snapshot:snapshot(a)});daily(d);
  const solution=solve(d.view().level).route;
  d.tap('car',solution[0].id);d.tick(5500);pause(d);d.photo('05-每日暂停');d.tap('pauseHome');
  const dailySaved=snapshot(d);
  assert.equal(dailySaved.progress.dailyPause.timer.remaining,174500);
  assert.deepEqual(dailySaved.run,main);
  const log=console.error,errors=[];
  console.error=(tag,event)=>errors.push(event?.event);
  try{
    for(const mainRun of [true,false]){
      // 主线写入两份快照和两个分键，每日仅额外写 progress 分键。
      for(let i=1;i<=(mainRun?4:3);i++)interruptRestart(mainRun?beforePaidRetry:dailySaved,!mainRun,i);
    }
  }finally{console.error=log;}
  assert.deepEqual(errors,Array(7).fill('save.write'));
  const next=start({snapshot:dailySaved});
  assert.equal(next.view().dailyResume.remaining,174500);
  daily(next);assert.equal(next.view().timer.remaining,174500);
  assert.deepEqual(next.view().state,dailySaved.progress.dailyPause.state);
  const before=next.view().profile.tickets;
  playDaily(next,solution.slice(1));
  const earned=next.view().profile.tickets;
  assert.ok(earned>before);assert.equal(next.view().profile.dailyPause,undefined);
  next.tap('home');daily(next);playDaily(next,solution);
  assert.equal(next.view().profile.tickets,earned,'当日重复完成不能重复发票');
  assert.ok(!snapshot(next).progress.dailyPause);
  assert.deepEqual(snapshot(next).run,main);

  const timed=start({snapshot:dailySaved,canReward:false});
  daily(timed);timed.tick(180000);timed.tap('home');assert.equal(timed.view().dailyResume.remaining,0);
  daily(timed);assert.equal(timed.view().panel.name,'timeout');
  timed.tap('restart');assert.equal(timed.view().coffee.count,3);
  assert.equal(snapshot(timed).progress.dailyPause.timer.remaining,180000);
  assert.deepEqual(snapshot(timed).run,main);
  const reload=start({snapshot:snapshot(timed)});
  daily(reload);assert.equal(reload.view().coffee.count,3);assert.equal(reload.view().state.moves,0);

  const changed=copy(dailySaved);
  delete changed.check;delete changed.revision;changed.progress.dailyPause.board='changed';
  const upgraded=start({snapshot:changed});
  daily(upgraded);assert.equal(upgraded.view().state.moves,0);
  assert.equal(upgraded.view().coffee.count,4);assert.deepEqual(snapshot(upgraded).run,main);

  const expired=start({snapshot:dailySaved});daily(expired);pause(expired);
  now=Date.parse('2026-12-14T16:00:01Z');expired.tick(200);
  assert.ok(expired.view().dayExpired);expired.tap('pauseHome');
  const tomorrow=start({snapshot:snapshot(expired)});
  assert.equal(tomorrow.view().dailyResume,null);
  daily(tomorrow);assert.equal(tomorrow.view().timer.remaining,180000);
  assert.equal(tomorrow.view().state.moves,0);assert.equal(tomorrow.view().coffee.count,5,'跨日后咖啡已自然回满');
  assert.equal(snapshot(tomorrow).progress.dailyPause.day,dayKey());
  assert.deepEqual(snapshot(tomorrow).run,main);
}finally{Date.now=realNow;}
console.log('暂停及回站通过：零步、动画中、撤回、重开防误触、存档异常、7 处重开写入中断、4 份历史存档、每日隔离续玩、超时、跨日、换题及重复奖励。');
