import assert from 'node:assert/strict';
import {dayKey} from '../src/game-date.mjs';
import {weeklyTrip} from '../src/growth-trips.mjs';
import {activeHonor,growthView} from '../src/growth-model.mjs';
import {releaseConfig} from '../src/release-config.mjs';
import {applySaveEvent} from '../src/save-economy.mjs';
import {normalizeProfile} from '../src/save-profile.mjs';
import {createSaveSession} from '../src/save-session.mjs';
import {busSkins} from '../src/skins.mjs';

const numbers=n=>Array.from({length:n},(_,i)=>i+1);
const plain=p=>{const {growth,...rest}=p;return rest;};
const empty=normalizeProfile();
const blank=growthView(empty);
assert.ok(!('growth' in empty)&&blank.partners.every(row=>row.level===0));
assert.ok(blank.milestones.every(m=>!m.done));
assert.ok(!applySaveEvent(empty,{kind:'honor',on:true}).ok);
assert.equal(blank.honorLevel,0);
assert.equal(activeHonor(empty),0);
const all={cleared:numbers(200),oneHand:numbers(101),tickets:415,
  skins:{unlocked:['candy','crown'],equippedByColor:{yellow:'candy',all:'crown'}}};
const veteran=normalizeProfile(all);
const traced=growthView(veteran);
assert.equal(traced.stamps,0,'历史通关不能代领新周章');
assert.deepEqual(traced.partners.map(row=>row.value),[200,600,101,15,33]);
assert.equal(new Set(traced.partners.map(row=>row.keepsake)).size,5);
assert.ok(traced.partners.every(row=>row.max===5&&row.level===row.max));
assert.ok(traced.milestones.every(m=>m.done));
const partial=growthView(normalizeProfile({cleared:numbers(5),oneHand:[1,1,69,69,102],
  skins:{unlocked:['candy','candy','crown']}}));
assert.deepEqual(partial.partners.map(row=>row.value),[5,15,2,1,1]);
assert.deepEqual(partial.partners.map(row=>row.level),[2,2,1,1,1]);
assert.deepEqual(partial.milestones.filter(m=>m.done).map(m=>m.target),[5]);
assert.equal(busSkins.length,16,'荣誉车衣不占用旧车皮和联名徽章名额');

const first=Date.parse('2026-12-13T16:00:00Z'),week=604800000,clock=Date.now;
let t=first;
try{
  Date.now=()=>t;
  const settle=(p,op)=>applySaveEvent(p,{stamp:dayKey(),...op});
  const fresh=normalizeProfile(),control=normalizeProfile();
  for(const event of [
    {kind:'win',id:1,uses:1},{kind:'win',id:1,uses:0},{kind:'win',id:1,uses:0},
    {kind:'daily',day:dayKey()},{kind:'daily',day:dayKey()},{kind:'oneHand',id:1},
    {kind:'win',id:2,uses:0},{kind:'win',id:3,uses:2}
  ]){
    const {weekly,...result}=settle(fresh,event);
    assert.deepEqual(result,applySaveEvent(control,event),'旧奖励及去重结果必须一致');
    assert.deepEqual(plain(fresh),control);
  }
  assert.deepEqual(growthView(fresh).weekly.keys,['s1','d2026-12-14','s2']);
  assert.equal(growthView(fresh).stamps,1);
  assert.ok(!growthView(fresh).honorOn);
  const replay={kind:'weekReplay',id:1,uses:0};
  for(const change of [{id:4},{id:'1'},{uses:-1},{uses:null},{stamp:'2026-12-21'},{stamp:'2026-12-13'}]){
    assert.ok(!settle(fresh,{...replay,...change}).ok);
  }
  t=first+week-1;
  assert.equal(growthView(fresh).weekly.start,'2026-12-14');
  t++;
  assert.deepEqual([dayKey(),growthView(fresh).weekly.kind,growthView(fresh).weekly.value],['2026-12-21','hand',0]);
  assert.ok(!settle(fresh,replay).ok);
  assert.equal(settle(fresh,{kind:'oneHand',id:1}).weekly,true);
  assert.equal(settle(fresh,{kind:'oneHand',id:1}).weekly,undefined);
  assert.equal(settle(fresh,{kind:'oneHand',id:2}).weekly,true);
  assert.equal(settle(fresh,{kind:'oneHand',id:69}).weekly,true);
  assert.equal(growthView(fresh).stamps,2);
  t=first+2*week;
  assert.ok(!settle(fresh,{...replay,id:3,uses:2}).ok);
  assert.ok(settle(fresh,{...replay,id:3,uses:1}).weekly);
  assert.equal(fresh.stars[3],1,'定向练习达标不能改主线星级');
  assert.equal(settle(fresh,{kind:'win',id:1,uses:2}).weekly,undefined,'按本次表现计分');
  assert.ok(settle(fresh,{kind:'win',id:1,uses:0}).weekly);
  assert.deepEqual(normalizeProfile(fresh).growth,fresh.growth);
  t=first+3*week;
  assert.equal(settle(fresh,{kind:'oneHand',id:2}).weekly,undefined);
  assert.equal(settle(fresh,{kind:'oneHand',id:69}).weekly,true);
  assert.equal(growthView(fresh).weekly.start,'2027-01-04');
  assert.deepEqual(growthView(fresh).weekly.keys,['h69']);

  // 200 站和 101 题均已打通；逐次重新启动真实存档会话，检查重玩旧题与旧站的写入。
  t=first;
  const key=releaseConfig.snapshotKey;
  const map=new Map([[key,{schema:3,progress:structuredClone(veteran)}]]);
  const store={get:k=>structuredClone(map.get(k)),set(k,v){map.set(k,structuredClone(v));return true;}};
  const open=()=>createSaveSession(store);
  let s=open();
  function commit(event){
    const prev=map.get(key).revision;
    const result=s.act(event);
    assert.ok(result.ok&&s.localOK);
    assert.equal(map.get(key).revision,prev+1);
    assert.deepEqual(map.get(key),map.get(key+'-backup'));
    const stored=structuredClone(s.disk);
    assert.deepEqual(plain(stored.progress),veteran);
    s=open();
    assert.deepEqual(s.disk,stored,'重启后进度、原有穿戴及纪念必须一致');
    const before=structuredClone(map);
    const repeat=s.act(event);
    assert.ok(repeat.ok&&repeat.duplicate&&!repeat.weekly);
    assert.deepEqual(map,before,'重复提交不能改动版本或校验码');
    return result;
  }
  for(let w=0;w<12;w++){
    t=first+week*w;
    const {kind,value}=growthView(s.disk.progress).weekly;
    assert.equal(kind,['route','hand','stars','advanced'][w%4]);
    assert.equal(value,0);
    for(const id of [1,2,3]){
      const hand=kind==='hand'||kind==='advanced';
      const event={kind:hand?'oneHand':id===1?'win':'weekReplay',id:kind==='advanced'?68+id:id,uses:0,stamp:dayKey()};
      const result=commit(event);
      assert.ok(result.weekly);
      if(event.kind!=='weekReplay')assert.ok(result.duplicate);
      const view=growthView(s.disk.progress);
      assert.equal(view.weekly.value,id);
      assert.equal(view.stamps,w+Number(id===3));
    }
    if(!w)commit({kind:'honor',on:true});
    const view=growthView(s.disk.progress);
    assert.ok(view.weekly.done&&view.honorOn);
    assert.equal(view.honorLevel,w===11?3:w>=3?2:1);
    assert.equal(activeHonor(s.disk.progress),view.honorLevel);
    assert.equal(view.honorName,view.honors[view.honorLevel-1].name);
  }
  assert.equal(growthView(s.disk.progress).stamps,12);
  assert.equal(weeklyTrip(veteran,growthView(veteran,'2027-01-11').weekly).value,4);
  assert.equal(weeklyTrip(veteran,growthView(veteran,'2027-01-18').weekly).value,4);
  assert.equal(weeklyTrip(veteran,growthView(veteran,'2027-02-01').weekly).value,72);
  assert.equal(s.act({kind:'honor',on:true,tier:4}).ok,false);
  commit({kind:'honor',on:true,tier:1});
  assert.equal(activeHonor(s.disk.progress),1);
  commit({kind:'honor',on:true,tier:2});
  assert.equal(activeHonor(s.disk.progress),2);
  commit({kind:'honor',on:true,tier:3});
  assert.equal(activeHonor(s.disk.progress),3);
  commit({kind:'honor',on:false});
  assert.equal(activeHonor(s.disk.progress),0);
  const preserved=structuredClone(s.disk);
  map.get(key).progress.growth.honorOn=true;
  const recovered=open();
  assert.equal(recovered.status,'recovered');
  assert.deepEqual(recovered.disk,preserved);
  assert.deepEqual(map.get(key),map.get(key+'-backup'));
  const invalid=normalizeProfile({...all,growth:{honorOn:true,weeks:{
    '2026-12-14':['s1','s1','s0002','d2026-12-09','h1',null],
    '2026-12-15':['s1','s2','s3'],'2026-12-21':['s2','s3','h102'],
    '2027-01-04':['h1','h2','h3'],'2027-02-30':['h1','h2','h3']
  }}});
  assert.deepEqual(invalid.growth,{weeks:{'2026-12-14':['s1']},honorOn:false});
}finally{Date.now=clock;}
console.log('5 位伙伴、车站纪念、北京时间周一轮换、12 周重玩、3 档荣誉车衣、无损重启和重复校验通过。');
