import assert from 'node:assert/strict';
import {createSaveSession} from '../src/save-session.mjs';
import {normalizeProfile} from '../src/save-profile.mjs';
import {applySaveEvent} from '../src/save-economy.mjs';
import {growthView,friendWear,heartReady} from '../src/growth-model.mjs';

const key='snapshot-v1',mirror=key+'-backup',weeks=key+'-growth',first=key+'-hearts',second=first+'-backup';
const ids=n=>Array.from({length:n},(_,i)=>i+1);
const colors=['purple','yellow','blue','green','red'];
const tools=['undo','shuffle','magnet','bay'];
const all={cleared:ids(200),oneHand:ids(101),tickets:120,
  skins:{unlocked:['candy','crown'],equippedByColor:{yellow:'candy',all:'crown'}},
  growth:{weeks:{'2026-12-14':['s1','s2','s3']},honorOn:true}};
const copy=structuredClone;
const claim=color=>({kind:'heartClaim',color});
const wear=(color,on=true)=>({kind:'friendWear',color,on});
const row=(p,color)=>growthView(p).partners.find(r=>r.color===color);
function host(data=[]){
  const map=new Map(copy(data));
  return {
    map,writes:[],
    get(k){
      if(this.unreadable===k)throw Error('模拟读取失败');
      return copy(map.get(k)??null);
    },
    set(k,v){
      this.writes.push(k);
      if(this.fail===k){
        if(this.mode==='throw')throw Error('模拟磁盘已满');
        if(this.mode==='torn')map.set(k,{schema:3,progress:{},check:v.check});
        if(this.mode==='silent')return true;
        if(this.mode==='readback'){map.set(k,copy(v));this.unreadable=k;return true;}
        return false;
      }
      map.set(k,copy(v));return true;
    }
  };
}
const open=h=>createSaveSession(h,200);
function intact(h,p){
  assert.deepEqual(h.get(key),h.get(mirror));
  assert.deepEqual(h.get(first),h.get(second));
  assert.deepEqual(h.get(first).progress,{hearts:p.hearts});
  assert.deepEqual(h.get(key).progress,p);
}
const fresh=host(),start=open(fresh);
assert.equal(heartReady(start.disk.progress),0);
for(const event of [claim('red'),claim('constructor'),wear('red'),wear('purple',false)]){
  assert.equal(start.act(event).ok,false);
}
assert.equal(fresh.map.size,0,'未达标不能生成领取记录');
assert.equal(normalizeProfile({...all,hearts:{claimed:{red:6,blue:-1,green:'5'},worn:{yellow:true}}}).hearts,undefined);
assert.equal(normalizeProfile({cleared:[1],hearts:{claimed:{red:5},worn:{red:true}}}).hearts,undefined);
start.act({kind:'win',id:1,uses:0});
assert.equal(heartReady(start.disk.progress),2);
assert.deepEqual(start.act(claim('red')),{ok:true,from:1,to:1,count:1,reward:20,skin:false});
assert.equal(heartReady(start.disk.progress),1);
assert.equal(start.act(wear('red')).ok,false);
for(const id of [2,3,4,5])start.act({kind:'win',id,uses:0});
assert.equal(heartReady(start.disk.progress),3);
const five=open(fresh),balance=five.disk.progress.tickets;
assert.deepEqual(five.act(claim('red')),{ok:true,from:2,to:2,count:1,reward:0,skin:false});
assert.equal(five.disk.progress.tickets,balance);
assert.equal(five.disk.progress.supplies.undo,1);
assert.ok(five.disk.progress.undoVoucher,'第三站原有免费撤回不受影响');
assert.equal(five.disk.progress.growth,undefined,'没有周章也可单独保存伙伴奖励');

for(const item of ['tickets',...tools]){
  const full=normalizeProfile({...all,...(item==='tickets'?{tickets:9999981}:{supplies:{[item]:10000}})});
  const before=copy(full);
  assert.deepEqual(applySaveEvent(full,claim('red')),{ok:false,full:true,item});
  assert.deepEqual(full,before,'容量不足时不得部分发奖或提前标记领取');
  assert.ok(applySaveEvent(full,item==='tickets'?{kind:'decor',id:1}:{kind:'use',key:item}).ok);
  assert.equal(applySaveEvent(full,claim('red')).count,5);
  assert.deepEqual(normalizeProfile(full).supplies,full.supplies);
  assert.equal(normalizeProfile(full).tickets,full.tickets);
}

const old=host([[key,{schema:3,progress:all,run:{id:73,restart:true}}]]);
open(old);
const baseline=copy(old.map);
const h=host(baseline),s=open(h),p=s.disk.progress,skins=copy(p.skins);
assert.equal(heartReady(p),25);
assert.deepEqual(h.writes,[],'查看旧档或好感提示不能写入');
assert.ok(!p.hearts&&!h.get(first)&&!h.get(second));
for(const [index,color] of colors.entries()){
  assert.equal(row(p,color).claimable,5);
  assert.deepEqual(s.act({...claim(color),reward:999,count:99}),
    {ok:true,from:1,to:5,count:5,reward:20,skin:true});
  assert.equal(heartReady(p),20-index*5);
  assert.deepEqual([row(p,color).claimed,row(p,color).skinOwned,row(p,color).skinOn],[5,true,false]);
  assert.ok(s.act(wear(color)).ok);
  assert.equal(friendWear(p)[color],true);
  assert.equal(row(p,color).skinOn,true);
  const saved=copy(h.map);
  assert.ok(s.act(claim(color)).duplicate&&s.act(wear(color)).duplicate);
  assert.ok(!s.act(wear(color,1)).ok);
  assert.deepEqual(h.map,saved,'重复操作不滚动序号和校验码');
}
assert.deepEqual(p.supplies,{undo:5,shuffle:5,magnet:5,bay:5});
assert.equal(p.tickets,220);
assert.deepEqual(p.skins,skins);
assert.deepEqual(p.growth,all.growth);
assert.deepEqual(s.disk.run,{id:73,restart:true});
assert.ok(s.act(wear('green',false)).ok);
assert.deepEqual(friendWear(p),{red:true,blue:true,yellow:true,purple:true});
intact(h,p);
const n=h.writes.length;
assert.deepEqual(open(h).disk.progress,p);
assert.equal(h.writes.length,n,'不同顺序领取、穿戴的档案重启不能触发额外写入');

// 按已发布包的校验规则重写主备，模拟旧客户端消费券、切换周章穿戴且过滤未知字段。
function seal(v){
  const text=JSON.stringify([v.revision,v.schema,v.progress,v.run,v.preferences,v.audio]);
  let hash=2166136261;
  for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
  v.check=(hash>>>0).toString(36);
  return v;
}
function downgrade(d,version){
  // 3.5.1 和 3.8.0 都会在主备中选校验通过且序号最高的一份。
  // 直接读主档会漏掉“备档已付款，主档仍旧”的降级路径。
  const raw=version==='3.5.0'?d.get(key):[d.get(key),d.get(mirror)]
    .filter(v=>v?.revision>0&&v.check===seal(copy(v)).check)
    .sort((a,b)=>b.revision-a.revision)[0];
  assert.ok(raw,'旧版应读到至少一份完整存档');
  if(raw.progress.supplies.bay)raw.progress.supplies.bay--;
  delete raw.progress.hearts;
  if(version==='3.8'){
    raw.progress.growth.honorOn=false;
    raw.progress.growth.weeks['2026-12-21']=['h1','h2','h3'];
    d.set(weeks,seal({schema:3,revision:raw.revision+1,progress:{growth:raw.progress.growth}}));
  }else delete raw.progress.growth;
  if(version==='3.5.0'){
    delete raw.check;delete raw.revision;
  }else{
    raw.revision++;
    d.set(mirror,seal(raw));
  }
  d.set(key,raw);d.set('progress',raw.progress);
}
for(const chain of [['3.8'],['3.5.1'],['3.5.0'],['3.8','3.5.1','3.5.0']]){
  const d=host(h.map);
  for(const version of chain)downgrade(d,version);
  d.map.get(first).progress.hearts.claimed.red=1;
  const up=open(d),restored=up.disk.progress;
  assert.ok(up.localOK);
  assert.deepEqual(restored.hearts,p.hearts);
  assert.equal(restored.supplies.bay,5-chain.length,'旧版花过的券不能补发');
  assert.equal(restored.tickets,p.tickets);
  assert.equal(growthView(restored).stamps,chain.includes('3.8')?2:1);
  assert.equal(growthView(restored).honorOn,!chain.includes('3.8'));
  assert.equal(heartReady(restored),0);
  for(const color of colors)assert.ok(up.act(claim(color)).duplicate);
  intact(d,restored);
}

const report=console.error;
let faults=0,rollbacks=0;
console.error=(tag,info,...args)=>{
  if(tag!=='[森林巴士站]'||!['save.write','save.read'].includes(info?.event))report(tag,info,...args);
};
try{
  for(const k of [first,second]){
    const d=host(h.map);d.unreadable=k;
    assert.equal(open(d).status,'read');
    assert.deepEqual(d.writes,[]);
  }
  const broken=host(h.map);downgrade(broken,'3.8');
  for(const k of [first,second])broken.map.get(k).check='broken';
  const before=copy(broken.map),held=open(broken);
  assert.equal(held.status,'damaged');
  assert.equal(held.act(claim('red')).ok,false);
  assert.deepEqual(broken.map,before);
  for(const k of [mirror,key,first,second,'progress',weeks]){
    for(const mode of ['refuse','torn','throw','silent','readback']){
      const d=host(baseline),live=open(d);
      d.fail=k;d.mode=mode;
      live.act(claim('red'));
      assert.equal(live.status,'failed',k+' '+mode);
      if(k===mirror){
        assert.deepEqual(d.get(key),baseline.get(key),'首份备档校验失败不能覆盖原有主档');
        assert.ok(!d.writes.includes(key),'未通过备档校验不能写入主档');
      }
      // 不让新版先重启或重试，直接让旧版重写两份快照和分键。
      if(k===key||k===mirror||k===first||k===second)for(const version of ['3.5.1','3.8']){
        const tag=[version,k,mode].join(' / ');
        const older=host(d.map);
        downgrade(older,version);
        const issued=older.get(key).progress.tickets===140;
        if(k!==mirror||mode==='readback')assert.ok(issued,tag+' 已写入的新版奖励不能被旧主档覆盖');
        assert.equal(older.get(key).progress.hearts,undefined,tag);
        const restored=open(older);
        assert.ok(restored.localOK,tag);
        assert.equal(Boolean(restored.act(claim('red')).duplicate),issued,tag+' 只能补领尚未写入的奖励');
        assert.equal(restored.disk.progress.tickets,140,tag);
        assert.equal(restored.disk.progress.supplies.bay,issued?0:1,tag+' 不能补回旧包已消费的券');
        for(const name of ['undo','shuffle','magnet'])assert.equal(restored.disk.progress.supplies[name],1,tag);
        assert.equal(restored.disk.progress.hearts.claimed.red,5,tag);
        assert.deepEqual(restored.disk.run,baseline.get(key).run,tag+' 原站点应保留');
        intact(older,restored.disk.progress);
        rollbacks++;
      }
      const reboot=host(d.map),next=open(reboot);
      assert.ok(next.localOK,k+' '+mode);
      const spent=next.disk.progress.tickets===140;
      assert.equal(Boolean(next.act(claim('red')).duplicate),spent);
      assert.equal(next.disk.progress.tickets,140);
      for(const name of tools)assert.equal(next.disk.progress.supplies[name],1);
      intact(reboot,next.disk.progress);
      d.fail=null;d.unreadable=null;
      assert.ok(live.write());
      intact(d,live.disk.progress);
      assert.deepEqual(open(d).disk.progress,next.disk.progress);
      faults++;
    }
  }
}finally{console.error=report;}
assert.equal(rollbacks,40);
console.log('伙伴 25 心补领、独立穿脱、满仓保留、旧版消费及连降恢复、重复防护、'+faults+' 组中断重试及 '+rollbacks+' 组中断后立即降级通过。');
