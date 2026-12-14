import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSaveSession} from '../src/save-session.mjs';
import {webHost,wechatHost} from '../src/platform.mjs';
import {releaseConfig} from '../src/release-config.mjs';

const json=file=>JSON.parse(readFileSync(new URL(file+'.json',import.meta.url)));
const levels=['levels','pilot','line23'].flatMap(file=>json(file).map(row=>row.level));
const key=releaseConfig.snapshotKey,mirror=key+'-backup',original=key+'-original';
const old=json('fixtures/save-3.1.1'),archive=json('fixtures/save-3.4.1').snapshot;
const copy=structuredClone;
function device(data=[]){
  const map=new Map(copy(data));
  const h={
    map,writes:[],
    get:k=>copy(map.get(k)??null),
    readSaveKey(k){
      if(h.failRead===k)throw Error('simulated unavailable storage');
      return h.get(k);
    },
    set(k,v){
      h.writes.push(k);
      if(k===h.failWrite){
        if(h.failure==='torn')map.set(k,{schema:3,check:v.check,progress:{}});
        if(h.failure==='silent')return true;
        if(h.failure==='readback'){map.set(k,copy(v));h.failRead=k;return true;}
        if(h.failure==='throw')throw Error('simulated full disk');
        return false;
      }
      map.set(k,copy(v));return true;
    }
  };
  return h;
}
const open=(h,options)=>createSaveSession(h,levels.length,levels,options);
function blocked(h,status,options){
  const before=copy(h.map),s=open(h,options);
  assert.equal(s.status,status);
  assert.ok(s.readOnly&&!s.localOK);
  assert.ok(!s.act({kind:'oneHand',id:1}).ok);
  s.field('run',null);
  assert.equal(s.write(),false);
  assert.deepEqual(h.map,before);
  assert.deepEqual(h.writes,[]);
}
function pair(h){
  const a=h.get(key),b=h.get(mirror);
  assert.ok(a?.schema===3&&a.check&&a.revision>0);
  assert.deepEqual(a,b);
}
const errors=[],report=console.error;
console.error=(tag,detail,...args)=>{
  if(tag==='[森林巴士站]'&&['save.write','save.read'].includes(detail?.event))errors.push(detail.event);
  else report(tag,detail,...args);
};
try{
  const fresh=device();
  assert.equal(open(fresh).status,'local');
  blocked(fresh,'damaged',{requireExisting:true});
  const first=open(fresh);
  first.field('preferences',{haptics:false});pair(fresh);
  assert.ok(open(fresh,{requireExisting:true}).localOK,'sealed zero-stop save');

  const h=device([[key,archive]]);
  let s=open(h);pair(h);
  assert.deepEqual(h.get(original),archive,'migration preserves the source snapshot');
  assert.deepEqual(s.disk.run,archive.run);
  assert.equal(s.status,'local');
  const good=copy(h.map),profile=copy(s.disk.progress);
  for(const damaged of [key,mirror]){
    const other=damaged===key?mirror:key;
    const d=device(good);
    d.map.get(damaged).progress.tickets++;
    const fixed=open(d);
    assert.equal(fixed.status,'recovered');
    assert.deepEqual(fixed.disk.progress,profile);
    assert.deepEqual(fixed.disk.run,archive.run);
    assert.ok(d.writes.indexOf(damaged)<d.writes.indexOf(other),'never rewrite the sole healthy copy first');
    pair(d);
    assert.deepEqual(d.get(original),archive);
  }
  const absent=device(good);absent.map.delete(key);
  assert.equal(open(absent).status,'recovered');pair(absent);
  const legacy=device([[key,{schema:3,progress:{}}],['progress',old.progress],['run',old.run]]);
  const restored=open(legacy);
  assert.equal(restored.disk.progress.next,7);
  assert.deepEqual(restored.disk.run.state,old.run.state);
  assert.deepEqual(legacy.get(original).progress,old.progress);
  pair(legacy);
  const spent=restored.disk.progress.tickets;
  restored.act({kind:'oneHand',id:1});
  assert.ok(restored.act({kind:'skin',id:'trail-red',mode:'equip'}).ok);
  const rev=legacy.get(key).revision;
  const downgrade=copy(restored.disk);
  delete downgrade.progress.oneHand;
  downgrade.progress.skins={unlocked:['default'],equippedByColor:{}};
  downgrade.progress.tickets=spent-1;
  downgrade.run.timestamp+=2000;
  legacy.map.set(key,downgrade);
  const upgraded=open(legacy);
  assert.equal(upgraded.disk.progress.tickets,spent-1,'newer transactions from a downgraded client win');
  assert.deepEqual(upgraded.disk.progress.oneHand,[1]);
  assert.equal(upgraded.disk.progress.skins.equippedByColor.red,'trail-red');
  assert.equal(upgraded.disk.run.timestamp,downgrade.run.timestamp);
  assert.ok(legacy.get(key).revision>rev);pair(legacy);

  const corrupt=device([[key,{schema:3,progress:{cleared:'bad'}}]]);
  blocked(corrupt,'damaged');
  blocked(device([[key,{schema:3,progress:{unknown:1}}]]),'damaged');
  blocked(device([['progress',{}],[original,archive]]),'damaged');
  blocked(device([[key,{schema:3,progress:{}}],[original,archive]]),'damaged');
  blocked(device([[key,'broken'],['progress',{cleared:[],next:1,tickets:0}]]),'damaged');
  const invalid=copy(archive);invalid.run.state.left=['missing'];
  blocked(device([[key,invalid]]),'damaged');
  blocked(device([[key,archive],[mirror,{schema:4}]]),'future');
  blocked(device([[key,{schema:4,progress:old.progress}],[mirror,h.get(mirror)]]),'future');
  blocked(device([['progress',{...old.progress,schema:4}]]),'future');
  blocked(device([...good,['progress',{schema:4}]]),'future');
  for(const k of [key,mirror,'progress','run']){
    const d=device(k===key||k===mirror?good:[['progress',old.progress],['run',old.run]]);
    d.failRead=k;
    blocked(d,'read');
    d.failRead=null;
    assert.ok(open(d,{requireExisting:true}).localOK);
  }
  const conflict=device(good),older=open(conflict),newer=open(conflict);
  newer.act({kind:'oneHand',id:1});
  const saved=copy(conflict.map);
  older.act({kind:'oneHand',id:2});
  assert.equal(older.status,'changed');
  assert.deepEqual(conflict.map,saved,'stale sessions may not roll back newer progress');

  const failures=['refuse','throw','silent','torn','readback'];
  for(const failure of failures){
    const d=device([[key,archive]]);
    d.failWrite=original;d.failure=failure;
    const migrate=open(d);
    assert.equal(migrate.status,'failed');
    assert.deepEqual(d.writes,[original]);
    assert.deepEqual(d.get(key),archive,'failed migration must not replace the only playable save');
    const restarted=device(d.map);
    assert.ok(open(restarted).localOK);
    assert.deepEqual(restarted.get(original),archive);
    pair(restarted);
    d.failWrite=null;d.failRead=null;
    assert.ok(migrate.write());
    assert.deepEqual(d.get(original),archive);pair(d);
  }
  for(const k of [mirror,key,'progress'])for(const failure of failures){
    const d=device(good);s=open(d);
    d.failWrite=k;d.failure=failure;
    s.act({kind:'oneHand',id:1});
    assert.equal(s.status,'failed',k+' '+failure);
    assert.deepEqual(s.disk.progress.oneHand,[1]);
    const next=open(device(d.map));
    assert.equal(next.localOK,true,k+' '+failure);
    assert.deepEqual(next.disk.progress.oneHand,k===mirror&&failure!=='readback'?[]:[1]);
    assert.deepEqual(next.disk.run,archive.run);
    d.failWrite=null;d.failRead=null;
    assert.ok(s.write(),k+' retry after '+failure);
    assert.deepEqual(open(d).disk.progress.oneHand,[1]);
    pair(d);
  }
  const interrupted=device(good);
  const clearing=open(interrupted);
  interrupted.failWrite=key;interrupted.failure='torn';
  clearing.batch(()=>{
    clearing.act({kind:'oneHand',id:1});
    clearing.field('run',null);
  });
  const complete=open(device(interrupted.map));
  assert.deepEqual(complete.disk.progress.oneHand,[1]);
  assert.equal(complete.disk.run,null,'never combine a new settlement with a stale resume board');

  const raw=new Map([['forest-bus-v3.'+key,'{bad'],['forest-bus-v3.'+mirror,JSON.stringify(h.get(mirror))]]);
  const localStorage={getItem:k=>raw.get(k),setItem:(k,v)=>raw.set(k,v)};
  const web=webHost({ownerDocument:{defaultView:{localStorage}}},{});
  assert.deepEqual(open(web).disk.run,archive.run);
  assert.equal(raw.get('forest-bus-v3.'+key),raw.get('forest-bus-v3.'+mirror));
  const writes=[];
  const wx=wechatHost({createCanvas:()=>({}),getStorageSync:()=>'',getStorageInfoSync:()=>({keys:['forest-bus-v3.'+key]}),
    setStorageSync:k=>writes.push(k)},{});
  assert.equal(open(wx).status,'read');
  assert.deepEqual(writes,[]);
  assert.ok(errors.includes('save.read')&&errors.includes('save.write'));
}finally{console.error=report;}
console.log('旧档留存、主备恢复、升降级、不可读与高版本保护、并发冲突及 20 组中断重试通过。');
