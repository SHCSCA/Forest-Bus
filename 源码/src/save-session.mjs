import {releaseConfig} from './release-config.mjs';
import {logGameError} from './diagnostics.mjs';
import {cleanSettings,normalizeProfile} from './save-profile.mjs';
import {applySaveEvent} from './save-economy.mjs';
import {cleanRun,storageBytes} from './save-run.mjs';
import {boardSignature,compatibleRun,levelForRun} from './saved-board.mjs';

const main=releaseConfig.snapshotKey,backup=main+'-backup',original=main+'-original';
const journal=main+'-growth';
const receipts=[main+'-hearts',main+'-hearts-backup'];
const fields=['progress','run','preferences','audio'];
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const newer=v=>v?.schema>3||v?.progress?.schema>3;
const played=v=>v?.progress?.cleared?.length||v?.progress?.next>1||v?.progress?.tickets>0||
  v?.progress?.oneHand?.length||v?.progress?.owned?.length||v?.progress?.days?.length||
  v?.progress?.skins?.unlocked?.length>1||Object.keys(v?.progress?.bonuses||{}).length;

// 校验版本号和完整内容，能识别空写、截断和部分字段丢失。版本号不依赖设备时钟。
function checksum(v){
  let hash=2166136261;
  const text=JSON.stringify([v.revision,v.schema,...fields.map(k=>v[k])]);
  for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
  return (hash>>>0).toString(36);
}
function verified(v){
  return Number.isSafeInteger(v?.revision)&&v.revision>0&&v.check===checksum(v);
}

export function createSaveSession(host,count=releaseConfig.totalStops,levels,{requireExisting=false}={}) {
  let locked='',failed=false,depth=0;
  const read=k=>(host.readSaveKey||host.get).call(host,k)??null;
  function load(k){
    try{return read(k);}
    catch(error){locked='read';logGameError('save.read',error,{key:k});return null;}
  }
  function usable(v){
    const p=v?.progress;
    if(![1,2,3].includes(v?.schema)||!object(p)||newer(v))return false;
    if(('revision' in v||'check' in v)&&!verified(v))return false;
    if(!v.revision&&Object.keys(p).length&&!Object.keys(normalizeProfile()).some(k=>k in p))return false;
    if(['owned','days','oneHand'].some(k=>k in p&&!Array.isArray(p[k]))||
       p.skins?.unlocked!=null&&!Array.isArray(p.skins.unlocked))return false;
    if('cleared' in p&&(!Array.isArray(p.cleared)||p.cleared.some(id=>!Number.isInteger(id)||id<1||id>count)))return false;
    if('next' in p&&(!Number.isInteger(p.next)||p.next<1||p.next>count))return false;
    if('tickets' in p&&(!Number.isSafeInteger(p.tickets)||p.tickets<0||p.tickets>10000000))return false;
    if(v.run==null)return true;
    const run=cleanRun(v.run,count);
    if(!run)return false;
    if(!levels||run.restart)return true;
    if(!levels[run.id-1])return false;
    const board=levelForRun(levels[run.id-1],run);
    // 经版本更新的旧地图允许重开原站。相同地图内的坏局面必须先寻找备份。
    return !run.board||run.board!==boardSignature(board)||!compatibleRun(run,levels)?.restart;
  }
  const a=load(main),b=load(backup),legacy=load('progress');
  const goodA=usable(a),goodB=verified(b)&&usable(b);
  // 回退旧版本游玩后，主档没有序号。保留旧版最后一次结算和局面，补回旧版不认识的永久权益。
  let raw=goodB&&(!goodA||(a.revision?b.revision>a.revision:!played(a)&&(played(b)||(!a.run&&b.run))))?b:goodA?a:null;
  if(newer(a)||newer(b)||newer(legacy))locked='future';
  if(goodA&&goodB&&a.revision===b.revision&&a.check!==b.check)locked='changed';
  const broken=a!==null&&!goodA||b!==null&&!goodB;
  // 不让过渡期的空对象遮住原有分键进度；车票和局面始终取自同一次存档。
  if(!raw||(!raw.revision&&!played(raw))){
    const old={schema:1,progress:legacy,...Object.fromEntries(fields.slice(1).map(k=>[k,load(k)]))};
    const p=old.progress;
    if(usable(old)){
      if(played(old)||(!raw&&!broken)||(!raw?.run&&old.run))raw=old;
    }else if(p!==null||old.run!==null)locked||='damaged';
    if(!played(raw)&&!raw?.run&&(broken||load(original)!==null))locked||='damaged';
    raw??=object(a?.progress)?a:old;
  }
  if(requireExisting&&!raw.revision&&!played(raw)&&!raw.run)locked||='damaged';
  const recovered=raw===b||broken||(a&&raw!==a);
  let data=raw.progress;
  if(raw===a&&!a.revision&&goodB){
    const prev=b.progress;
    data={...data,growth:data.growth??prev.growth,hearts:data.hearts??prev.hearts,
      oneHand:[...(data.oneHand||[]),...prev.oneHand],slips:data.slips?.length?data.slips:prev.slips,
      skins:{...data.skins,unlocked:[...(data.skins?.unlocked||[]),...prev.skins.unlocked]}};
    if(!a.progress.oneHand&&data.skins.equippedByColor){
      const slots={...data.skins.equippedByColor};
      for(const [color,id] of Object.entries(prev.skins.equippedByColor)){
        if(/^(trail|night)-/.test(id))slots[color]??=id;
      }
      data.skins.equippedByColor=slots;
    }
  }
  // 3.5 旧包保存时会过滤不认识的字段。只为已有的、校验通过的存档补回成长记录。
  // 此副本没有车票、穿戴表、关卡或局面，绝不作为玩家主存档。
  let revision=Math.max(raw.revision||0,goodB?b.revision:0);
  if(!locked&&revision&&!data?.growth&&played(raw)){
    const memo=load(journal);
    if(verified(memo)&&memo.schema===3&&memo.revision<=revision&&memo.progress?.growth)
      data={...data,growth:memo.progress.growth};
  }
  // 旧包会重写周章副本，伙伴领取凭证使用独立的双份校验记录。只恢复权益，不重放物品交易。
  const notes=!locked&&played(raw)?receipts.map(load):[];
  const valid=notes.filter(n=>verified(n)&&n.schema===3&&n.progress?.hearts).sort((a,b)=>b.revision-a.revision);
  if(notes.some(newer))locked='future';
  if(!locked&&notes.some(n=>n!==null)){
    if(revision&&valid[0]?.revision>revision)locked='changed';
    else if(!data.hearts){
      if(valid.length===2&&valid[0].revision===valid[1].revision&&valid[0].check!==valid[1].check)locked='changed';
      else if(valid[0])data={...data,hearts:valid[0].progress.hearts};
      else locked='damaged';
    }
    if(!revision)revision=valid[0]?.revision||0;
  }
  const disk={schema:3,progress:normalizeProfile(data,count),run:cleanRun(raw.run,count),
    preferences:cleanSettings(raw.preferences),audio:cleanSettings(raw.audio,true)};
  const dirty=new Set(),expected=new Map([[main,JSON.stringify(a)],[backup,JSON.stringify(b)]]);
  const state=JSON.stringify(disk.progress.hearts);
  let lastReceipt=valid.length===2&&valid.every(n=>JSON.stringify(n.progress.hearts)===state)?state:null;
  let safe=raw===b?backup:main,pending,lastJournal;
  // 首次迁移前保留原始旧档；有故障时单独保留原值，不替换已有归档。
  const archives=[],damaged=main+'-damaged';
  if(!locked&&!raw.revision&&raw.progress){
    const prior=load(original);
    if(newer(prior))locked='future';
    else if(!usable(prior))archives.push([original,raw]);
  }
  if(!locked&&broken&&load(damaged)===null)archives.push([damaged,!goodA&&a!==null?a:b]);
  function put(k,v,firstCopy=false){
    const text=JSON.stringify(v);
    if(expected.has(k))pending={k,text};
    const saved=host.set(k,JSON.parse(text));
    if(saved===false)throw Error('存档写入校验失败');
    let stored;
    try{stored=read(k);}
    catch(error){
      // 平台确认写入、回读接口却报错时，旧版仍可能读到新奖励。
      // 只留下同序号凭证，保留另一份已核验的旧档并提示重试。
      if(firstCopy&&saved===true)writeReceipts(v);
      throw error;
    }
    if(JSON.stringify(stored)!==text)throw Error('存档写入校验失败');
    if(expected.has(k)){expected.set(k,text);safe=k;revision=v.revision;pending=null;}
  }
  function writeReceipts(snapshot){
    const hearts=snapshot.progress.hearts;
    if(!hearts||JSON.stringify(hearts)===lastReceipt)return;
    const receipt={schema:3,revision:snapshot.revision,progress:{hearts}};
    receipt.check=checksum(receipt);
    let failure;
    for(const k of receipts)try{put(k,receipt);}catch(error){failure=error;}
    if(failure)throw failure;
    lastReceipt=JSON.stringify(hearts);
  }
  function write(){
    if(locked||!dirty.size)return !locked&&!failed;
    try{
      const now=[read(main),read(backup)];
      for(const [i,k] of [main,backup].entries()){
        const v=now[i],text=JSON.stringify(v);
        if(newer(v))locked='future';
        else if(text!==expected.get(k)){
          // 写入成功、回读失败时也能重试，不能把当前进程的半次提交当成外部更新。
          if(pending?.k===k&&pending.text===text){safe=k;revision=v.revision;expected.set(k,text);}
          else if(pending?.k!==k||usable(v))locked='changed';
        }
        if(locked)return false;
      }
      if(dirty.has('progress')&&newer(read('progress'))){locked='future';return false;}
      const next={...disk,revision:revision+1};
      next.check=checksum(next);
      if(storageBytes(next)>releaseConfig.snapshotBytes)throw Error('存档超出容量');
      while(archives.length){put(...archives[0]);archives.shift();}
      // 先写较旧的一侧，读回校验成功后再更新另一侧，最后兼容旧版分键。
      const order=safe===backup?[main,backup]:[backup,main];
      put(order[0],next,true);
      // 旧版会采用最新的有效副本。第二份写失败也要保留已发奖励的凭证。
      try{put(order[1],next);}
      finally{writeReceipts(next);}
      for(const name of dirty)put(name,disk[name]);
      if(dirty.has('progress')&&disk.progress.growth){
        const growth=disk.progress.growth,text=JSON.stringify(growth);
        if(text!==lastJournal){
          const memo={schema:3,revision:next.revision,progress:{growth}};
          memo.check=checksum(memo);put(journal,memo);lastJournal=text;
        }
      }
      dirty.clear();failed=false;
    }catch(error){
      if(!failed)logGameError('save.write',error);
      failed=true;
    }
    return !failed;
  }
  function changed(name){dirty.add(name);if(!depth)write();}
  function act(event){
    if(locked)return {ok:false};
    const result=applySaveEvent(disk.progress,event,count);
    if(result.ok&&(!result.duplicate||result.weekly))changed('progress');
    return result;
  }
  if(!locked&&raw.progress){
    if(!goodA||!goodB||a.check!==b.check)for(const k of fields)dirty.add(k);
    if(state&&(!lastReceipt||!raw.progress.hearts))dirty.add('progress');
    write();
  }
  return {disk,act,write,get localOK(){return !locked&&!failed;},get readOnly(){return !!locked;},
    get status(){return locked||(failed?'failed':recovered?'recovered':'local');},
    field(name,value){
      if(locked)return;
      const next=name==='run'?cleanRun(value,count):cleanSettings(value,name==='audio');
      if(value!=null&&!next){locked='damaged';return;}
      disk[name]=next;changed(name);
    },
    batch(fn){depth++;try{return fn();}finally{if(--depth===0)write();}}};
}
