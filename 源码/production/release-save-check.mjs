import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Script,createContext} from 'node:vm';

// 这些名称固定来自旧版微信客户端。不能通过读取新版本配置来生成测试键。
const prefix='forest-bus-v3.',primary=prefix+'snapshot-v1';
const fixture=name=>JSON.parse(readFileSync(new URL('./fixtures/'+name+'.json',import.meta.url),'utf8'));
const copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const turn=()=>new Promise(resolve=>setImmediate(resolve));

// 不依赖原生图形库。只模拟设备表面；读档、实际触摸事件、存档和隐藏事件均走微信包入口。
function canvas(){
  const gradient={addColorStop(){}};
  const context=new Proxy({
    measureText:s=>({width:String(s).length*10}),
    createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,globalAlpha:1
  },{get:(obj,k)=>obj[k]??(()=>{})});
  return context.canvas={getContext:()=>context};
}
function engine(read){
  const scripts=new Map();
  function program(name){
    if(!scripts.has(name))scripts.set(name,new Script('(function(module,require,exports){\n'+read(name)+'\n})',{filename:name}));
    return scripts.get(name);
  }
  return function launch(disk,epoch){
    const cache=new Map(),reads=[],writes=[],errors=[];
    let time=0,frame,down,up,hide,game;
    const wx={
      getWindowInfo:()=>({windowWidth:375,windowHeight:806,pixelRatio:1}),
      createCanvas:canvas,createImage:()=>({}),loadSubpackage:o=>o.success(),
      getStorageSync(k){reads.push(k);return disk.has(k)?copy(disk.get(k)):'';},
      setStorageSync(k,v){writes.push(k);disk.set(k,copy(v));},
      onTouchStart(fn){down=fn;},onTouchEnd(fn){up=fn;},onShow(){},onHide(fn){hide=fn;}
    };
    const context=createContext({
      wx,GameGlobal:{performance:{now:()=>time},requestAnimationFrame(fn){frame=fn;}},
      Date:class extends Date{static now(){return epoch+time;}},
      console:{error:(label,info)=>errors.push(info?.event||String(label))},setTimeout,clearTimeout
    });
    function load(name){
      if(cache.has(name))return cache.get(name).exports;
      const module={exports:{}};
      cache.set(name,module);
      program(name).runInContext(context)(module,id=>load(path.posix.join(path.posix.dirname(name),id)),module.exports);
      if(name==='modules/game.js'){
        const start=module.exports.createGame;
        module.exports.createGame=(...args)=>game=start(...args);
      }
      return module.exports;
    }
    load('game.js');
    function tick(ms=32){time+=ms;frame();assert.deepEqual(errors,[],'微信包启动或运行异常 '+errors.join(','));}
    tick(1600);
    function tap(action,value){
      const box=game.targets().find(x=>x.action===action&&(value===undefined||x.value===value));
      assert.ok(box,'找不到操作 '+action+' '+(value??''));
      const {stage}=game.view();
      const point={identifier:1,clientX:(box.x+box.w/2)*stage.scale+stage.x,clientY:(box.y+box.h/2)*stage.scale};
      down({changedTouches:[point]});up({changedTouches:[point]});
    }
    return {view:game.view,tick,tap,hide,reads,writes,errors};
  };
}

const nextCar={'3.1.1':'2','3.2.1':'g0-0','3.3.0':'10','3.4.1':'g0-1','3.4.11':'g0-0','3.4.18':'12','3.4.19':'9','3.5.0':'3'};
function checkPlayer(view,old){
  const p=copy(view.profile),original=old.progress;
  for(const [field,value] of Object.entries(original)){
    if(field==='skins'||field==='normalWins')continue;
    assert.deepEqual(p[field],value,'未保留旧进度字段 '+field);
  }
  assert.equal(p.normalWins,Math.max(original.cleared.length,original.normalWins));
  // 最早两版没有星数，按旧版规则为每个已通关站点补三星。
  const stars=original.stars??Object.fromEntries(original.cleared.map(id=>[id,3]));
  assert.deepEqual(p.stars,stars,'星级分布改变');
  assert.equal(p.blueprints,original.blueprints??Math.floor(original.cleared.length/10),'蓝图数量改变');
  for(const id of original.skins?.unlocked||[])assert.ok(p.skins.unlocked.includes(id),'旧车皮丢失 '+id);
  const colors={lights:'purple',candy:'yellow'};
  const worn=original.skins?.equipped??original.skins?.equippedBody;
  const expected=original.skins?.equippedByColor??(worn?{[colors[worn]]:worn}:{});
  assert.deepEqual(p.skins.equippedByColor,expected,'原穿戴状态改变');
  for(const [field,obj] of [['prefs',old.preferences],['audio',old.audio]]){
    for(const [name,value] of Object.entries(obj||{}))assert.equal(view[field][name],value,'玩家偏好改变 '+name);
  }
}
function checkRun(restored,run){
  assert.equal(restored?.id,run.id,'未恢复原站点');
  assert.ok(!restored.restart,'旧棋盘被强制重开');
  for(const field of ['board','state','history','timer'])assert.deepEqual(copy(restored[field]),run[field],'原棋盘改变 '+field);
  for(const [key,v] of Object.entries(run.stats||{}))assert.equal(restored.stats[key],v,'局内统计改变 '+key);
}
function byPlacement(obj){
  // 旧存档自动摆放与后续规则按不同顺序遍历，逐件校验实际摆放集合。
  const result=copy(obj);
  result.placedDecor.sort((a,b)=>a-b);
  return result;
}
function fingerprint(view){
  return copy({progress:view.profile,preferences:view.prefs,audio:view.audio});
}
function checkMirror(disk,old){
  const snap=disk.get(primary),original=disk.get(primary+'-original');
  assert.deepEqual(disk.get(primary+'-backup'),snap,'完整备份与主档不同步');
  assert.ok(Number.isSafeInteger(snap.revision)&&snap.revision>0,'存档序号异常');
  const text=JSON.stringify([snap.revision,snap.schema,snap.progress,snap.run,snap.preferences,snap.audio]);
  let h=2166136261;
  for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);
  assert.equal(snap.check,(h>>>0).toString(36),'落盘校验码不匹配');
  for(const k of ['progress','run','preferences','audio'])assert.deepEqual(original?.[k],old[k]??null,'首次迁移原档丢失 '+k);
}
async function checkRecovery(launch,disk,epoch,old){
  // 分键全部移除，分别制造一份结构合法但内容已损坏的快照，只有另一份可恢复。
  for(const broken of [primary,primary+'-backup']){
    const test=structuredClone(disk),intact=disk.get(primary);
    for(const k of ['progress','run','preferences','audio'])test.delete(prefix+k);
    const damaged=test.get(broken);
    damaged.progress.tickets=1;
    const restored=launch(test,epoch),view=restored.view();
    assert.equal(view.saveStatus,'recovered','未识别损坏 '+broken);
    assert.deepEqual(byPlacement(view.profile),byPlacement(intact.progress));
    assert.deepEqual(copy(view.prefs),intact.preferences);
    assert.deepEqual(copy(view.audio),intact.audio);
    checkRun(view.savedRun,intact.run);
    assert.deepEqual(test.get(primary+'-damaged'),damaged,'损坏原值未归档');
    checkMirror(test,old);
    assert.ok(test.get(primary).revision>intact.revision,'恢复后序号未前进');
    restored.tap('play');
    assert.deepEqual(copy(restored.view().state),intact.run.state);
    restored.hide();
    await turn();
    assert.deepEqual(restored.errors,[]);
    checkMirror(test,old);
  }
}
async function replayArchive(launch,archive){
  const epoch=archive.testTime??1797206400000,old=archive.snapshot??archive;
  const disk=new Map();
  if(archive.snapshot)disk.set(primary,copy(old));
  else for(const k of ['progress','run'])disk.set(prefix+k,copy(old[k]));
  const first=launch(disk,epoch);
  assert.ok(first.reads.includes(primary),'未读取旧版完整快照键');
  if(!archive.snapshot)for(const key of ['progress','run'])assert.ok(first.reads.includes(prefix+key),'未读取旧版分键 '+key);
  const view=first.view();
  assert.equal(view.screen,'home');
  assert.equal(view.saveStatus,'local');
  checkPlayer(view,old);
  checkRun(view.savedRun,old.run);
  // 通过实际触摸完成一次进度交易、两类设置更新、回到旧盘再发一辆车。
  const expected=fingerprint(view);
  first.tap('map');first.tap('starBox');first.tap('close');
  expected.progress.starBoxes++;
  expected.progress.tickets+=50;
  expected.progress.supplies.undo++;
  first.tap('settings');first.tap('toggle','haptics');first.tap('toggle','music');first.tap('close');
  expected.preferences.haptics=!expected.preferences.haptics;
  expected.audio.music=!expected.audio.music;
  assert.deepEqual(fingerprint(first.view()),expected,'领取星箱或修改设置时出现非预期变化');
  first.tap('play');
  const resumed=first.view();
  assert.equal(resumed.level.id,old.run.id);
  assert.deepEqual(copy(resumed.state),old.run.state);
  if(old.run.timer)assert.equal(resumed.timer.remaining,old.run.timer.remaining);
  first.tap('car',nextCar[archive.version]);
  first.tick(6200);
  const played=first.view();
  assert.equal(played.state.moves,old.run.state.moves+1);
  assert.equal(played.state.status,'playing');
  first.hide();
  await turn();
  assert.deepEqual(first.errors,[]);
  const written=disk.get(primary);
  checkMirror(disk,old);
  assert.ok(first.writes.includes(primary),'实际写入未使用旧版命名空间');
  assert.equal(written.schema,3);
  for(const k of ['progress','preferences','audio','run']){
    assert.ok(first.writes.includes(prefix+k),'未回写兼容分键 '+k);
    assert.deepEqual(disk.get(prefix+k),written[k],'兼容分键不同步 '+k);
    if(k!=='run')assert.deepEqual(written[k],expected[k],'快照未保存最新内容 '+k);
  }
  assert.equal(written.run.id,old.run.id);
  assert.equal(written.run.board,old.run.board);
  assert.deepEqual(written.run.state,copy(played.state));
  assert.deepEqual(written.run.history,[...old.run.history,old.run.state],'撤回历史丢失');
  if(played.timer)assert.equal(written.run.timer.remaining,played.timer.remaining);
  // 冷启动必须重新执行微信 game.js，连同其 CommonJS 模块缓存也重建。
  const second=launch(disk,epoch+10000);
  assert.equal(second.view().saveStatus,'local');
  const seen=fingerprint(second.view());
  assert.deepEqual({...seen,progress:byPlacement(seen.progress)},{...expected,progress:byPlacement(expected.progress)},'重启后进度、车皮或设置改变');
  checkRun(second.view().savedRun,written.run);
  second.tap('play');
  assert.deepEqual(copy(second.view().state),written.run.state,'重启后未能继续最新棋盘');
  second.hide();
  await turn();
  assert.deepEqual(second.errors,[]);
  assert.deepEqual(byPlacement(disk.get(primary).progress),byPlacement(expected.progress),'再次切后台不应重复发奖');
  checkMirror(disk,old);
  if(archive.version==='3.5.0')await checkRecovery(launch,disk,epoch+20000,old);
}

// 周章与原有进度分开验收。模拟旧包仅认识旧字段、重新写入两份带校验的完整存档。
async function checkGrowthSave(launch,archive,heartGifts){
  const old=copy(archive.snapshot),epoch=Date.parse('2026-12-14T04:00:00Z');
  old.progress.growth={weeks:{'2026-12-14':['s1','s2','s3']},honorOn:false};
  const disk=new Map([[primary,copy(old)]]),first=launch(disk,epoch);
  first.tap('growth');first.tap('growthTab',3);first.tap('honorWear');first.tap('close');
  if(heartGifts){
    const {tickets,supplies:{undo,shuffle}}=first.view().profile;
    first.tap('boat',0);first.tap('heartClaim','red');
    const p=first.view().profile;
    assert.equal(p.hearts.claimed.red,3);
    assert.equal(p.tickets,tickets+20);
    assert.equal(p.supplies.undo,undo+1);
    assert.equal(p.supplies.shuffle,shuffle+1);
    first.tap('close');first.tap('close');
  }
  first.hide();await turn();
  assert.deepEqual(first.errors,[]);
  assert.equal(first.view().honor,1);
  checkMirror(disk,old);
  const latest=copy(disk.get(primary)),rollback=copy(latest);
  delete rollback.progress.growth;
  delete rollback.progress.hearts;
  rollback.preferences.haptics=!rollback.preferences.haptics;
  rollback.revision++;
  const text=JSON.stringify([rollback.revision,rollback.schema,rollback.progress,rollback.run,rollback.preferences,rollback.audio]);
  let hash=2166136261;
  for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
  rollback.check=(hash>>>0).toString(36);
  for(const k of [primary,primary+'-backup'])disk.set(k,copy(rollback));
  disk.set(prefix+'progress',copy(rollback.progress));
  const second=launch(disk,epoch+4000);
  assert.equal(second.view().honor,1,'降级后荣誉穿戴丢失');
  assert.deepEqual(copy(second.view().profile),latest.progress,'回退后周章或原有进度改变');
  assert.equal(second.view().prefs.haptics,rollback.preferences.haptics);
  checkRun(second.view().savedRun,old.run);
  second.tap('play');second.tap('car',nextCar[archive.version]);second.tick(6200);
  second.hide();await turn();
  assert.deepEqual(second.errors,[]);
  checkMirror(disk,old);
  assert.deepEqual(disk.get(primary).progress,latest.progress);
  assert.equal(disk.get(primary).run.state.moves,old.run.state.moves+1);
}

function packageRoot(dest){
  const root=path.resolve(dest);
  const config=dir=>JSON.parse(readFileSync(path.join(dir,'project.config.json'),'utf8'));
  const project=config(root);
  const pkg=path.resolve(root,project.miniprogramRoot||(existsSync(path.join(root,'game.js'))?'.':'微信小游戏'));
  assert.ok(project.appid&&config(pkg).appid===project.appid,'父工程与微信包 AppID 不一致');
  for(const dir of new Set([root,pkg])){
    const file=path.join(dir,'project.private.config.json');
    if(!existsSync(file))continue;
    const local=JSON.parse(readFileSync(file,'utf8'));
    if(local.appid)assert.ok(local.appid===project.appid,'私有微信工程配置覆盖了 AppID');
    if(local.miniprogramRoot)assert.equal(path.resolve(dir,local.miniprogramRoot),pkg,'私有工程配置指向另一份小游戏');
  }
  return {pkg,appIdConfigured:/^wx[\da-f]{16}$/i.test(project.appid)};
}
export async function checkReleaseSave(dest){
  const {pkg,appIdConfigured}=packageRoot(dest);
  const files=new Map();
  const launch=engine(name=>{
    const code=readFileSync(path.join(pkg,name),'utf8');
    if(name!=='settings.js')files.set(name,code);
    return code;
  });
  const archives=['3.1.1','3.2.1','3.3.0','3.4.1'].map(v=>fixture('save-'+v)).concat(fixture('release-saves').profiles);
  const versions=archives.map(a=>a.version);
  assert.deepEqual(versions,Object.keys(nextCar),'历史存档基线缺失');
  for(const archive of archives){
    try{await replayArchive(launch,archive);}
    catch(error){throw new Error('微信包未通过 '+archive.version+' 存档升级验收：'+error.message,{cause:error});}
  }
  if(existsSync(path.join(pkg,'modules','growth-model.js')))
    await checkGrowthSave(launch,archives.at(-1),existsSync(path.join(pkg,'modules','friend-livery.js')));
  // 仅指纹化实际载入的运行代码，排除各渠道单独配置的广告参数。
  const hash=createHash('sha256');
  for(const name of [...files.keys()].sort())hash.update(name+'\0').update(files.get(name)).update('\0');
  return {versions,key:primary,appIdConfigured,runtimeSha256:hash.digest('hex')};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=await checkReleaseSave(process.argv[2]||'dist');
  console.log(result.versions.join(' / ')+' 微信包旧档升级、续玩、写回、重启及主备恢复均通过。',result.runtimeSha256);
}
