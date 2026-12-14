import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {changeEnergy,coffeePrice,coffeeState,rechargeMs,restoreTimer,roundMs,timedService} from '../src/energy.mjs';
import {makeStage} from '../src/layout.mjs';
import {wechatHost} from '../src/platform.mjs';
import {releaseConfig,wechatAssetPack,wechatAssetPath} from '../src/release-config.mjs';
import {applySaveEvent} from '../src/save-economy.mjs';
import {normalizeProfile} from '../src/save-profile.mjs';
import {createSaveSession} from '../src/save-session.mjs';
import {compatibleRun} from '../src/saved-board.mjs';
import {decorPanoramaPlot,landmarkReady,worldAvailable,stationWorlds} from '../src/station.mjs';

const readJson=file=>JSON.parse(fs.readFileSync(new URL(file,import.meta.url),'utf8'));
const plain=value=>JSON.parse(JSON.stringify(value));
const total=releaseConfig.totalStops;
const key=releaseConfig.snapshotKey;
const now=1_800_000_000_000;
const emptyCoffee={count:0,updatedAt:now,infiniteUntil:0};

assert.equal(coffeeState(emptyCoffee,now+rechargeMs-1).count,0);
assert.deepEqual(coffeeState(emptyCoffee,now+2*rechargeMs+27),{
  ...emptyCoffee,count:2,updatedAt:now+2*rechargeMs
});
assert.equal(coffeeState(emptyCoffee,now+20*rechargeMs).count,5);
const rolled=coffeeState({...emptyCoffee,count:2},now-120_000);
assert.deepEqual(rolled,{...emptyCoffee,count:2,updatedAt:now-120_000},'a rolled-back clock neither grants nor takes coffee immediately');
assert.equal(coffeeState(rolled,now).count,2,'restoring the original clock by two minutes grants no cup');
assert.equal(changeEnergy(emptyCoffee,'spend',now).ok,false);
const infinite=changeEnergy(emptyCoffee,'infinite',now).value;
assert.equal(infinite.infiniteUntil,now+rechargeMs);
assert.deepEqual(changeEnergy(infinite,'spend',now+rechargeMs-1).value,infinite);
assert.equal(changeEnergy(infinite,'spend',now+rechargeMs).value.count,0,'the exact expiry consumes the cup that just recharged');
assert.equal(changeEnergy({...emptyCoffee,count:4},'reward',now).value.count,5);
assert.equal(changeEnergy(emptyCoffee,'reward',now).value.count,3);
const buyer=normalizeProfile({energy:emptyCoffee,tickets:coffeePrice},total);
assert.equal(applySaveEvent(buyer,{kind:'energy',mode:'buy',at:now},total).ok,true);
assert.equal(buyer.tickets,0);
assert.equal(buyer.energy.count,1);
assert.equal(applySaveEvent(buyer,{kind:'energy',mode:'buy',at:now},total).ok,false);
const full=normalizeProfile({energy:{...emptyCoffee,count:5},tickets:coffeePrice},total);
assert.equal(applySaveEvent(full,{kind:'energy',mode:'buy',at:now},total).ok,false);
assert.equal(full.tickets,coffeePrice,'a declined purchase must not consume tickets');

// Produced by playing two moves in the supplied 3.3.0 WeChat build and firing its hide event.
const fixture=readJson('fixtures/save-3.3.0.json');
const old=fixture.snapshot;
assert.equal(fixture.version,'3.3.0');
assert.match(fixture.sourceSha256,/^[0-9a-f]{64}$/);
assert.equal(old.schema,2);
const store=new Map([[key,structuredClone(old)]]);
const storage={get:name=>store.get(name),set:(name,value)=>{store.set(name,structuredClone(value));return true;}};
let save=createSaveSession(storage,total);
assert.equal(save.disk.schema,3);
for(const [name,value] of Object.entries(old.progress))assert.deepEqual(save.disk.progress[name],value,name);
for(const name of ['run','preferences','audio'])assert.deepEqual(save.disk[name],old[name],name);
const pilot=readJson('pilot.json');
const levels=new Array(total);
for(const {level} of pilot)levels[level.id-1]=level;
assert.deepEqual(compatibleRun(save.disk.run,levels),old.run,'real 3.3.0 unfinished board and undo history');
assert.equal(save.disk.progress.blueprints,10);
assert.deepEqual(save.disk.progress.energy,{count:5,updatedAt:0,infiniteUntil:0});
assert.equal(save.disk.progress.adWatchTotal,0);
assert.equal(save.write(),true);
assert.equal(store.get(key).schema,3);
save=createSaveSession(storage,total);
assert.equal(save.disk.progress.blueprints,10,'reopening schema 3 does not grant migration blueprints again');
assert.equal(worldAvailable(save.disk.progress,2),true);
assert.equal(save.act({kind:'worldBuild',id:1}).ok,true);
assert.equal(save.act({kind:'worldBuild',id:1}).duplicate,true);
assert.equal(save.act({kind:'worldSelect',id:2}).ok,true);
assert.equal(landmarkReady(save.disk.progress,2,1),false);
assert.equal(save.act({kind:'worldBuild',id:1}).ok,false,'stockpiled blueprints cannot bypass the next landmark threshold');
assert.equal(createSaveSession(storage,total).disk.progress.blueprints,9);
for(const id of old.progress.owned)assert.ok(decorPanoramaPlot(id),`owned decoration ${id} still has a plot`);
// This file was written by the unmodified, delivered 3.4.1 engine in isolated storage.
const latest=readJson('fixtures/save-3.4.1.json');
assert.equal(latest.sourceSha256,'2fc6bce85509b688a2023fd68e30a2bd39589d1800c8e9cac4632265f5643dd4');
const legacy=new Map([[key,structuredClone(latest.snapshot)]]);
const memory={get:name=>legacy.get(name),set:(name,value)=>legacy.set(name,structuredClone(value))};
const upgraded=createSaveSession(memory,total);
const {placedDecor,lakeParasol,lakeBlossom,skins,recommend,slips,oneHand,...legacyProgress}=upgraded.disk.progress;
assert.deepEqual(oneHand,[],'旧存档没有一手挑战答题记录');
assert.deepEqual(slips,[],'旧存档不预发建议票');
assert.deepEqual(recommend,{done:false,lastPromptAt:0,lastPromptClears:0,promptCount:0});
const legacySkins=latest.snapshot.progress.skins;
assert.deepEqual(skins,{unlocked:[...legacySkins.unlocked,'trail-red','trail-blue','trail-yellow','trail-green','trail-purple'],
  equippedByColor:{yellow:'candy'}},'保留旧车皮权益和穿戴，按旧通关记录补齐邮班车');
assert.deepEqual({...upgraded.disk,progress:{...legacyProgress,skins:legacySkins}},latest.snapshot,
  'unrelated 3.4.1 fields survive migration');
assert.deepEqual(new Set(placedDecor),new Set([27,12,3]),'only owned decorations are placed by default');
assert.equal(lakeParasol,false);assert.equal(lakeBlossom,false);
for(const {level} of readJson('line23.json'))levels[level.id-1]=level;
assert.deepEqual(compatibleRun(upgraded.disk.run,levels),latest.snapshot.run);
assert.equal(coffeeState(upgraded.disk.progress.energy,latest.testTime).count,3);
const tiers=(profile,spec)=>spec.slotPairs.map(pair=>pair.filter(id=>profile.builtLandmarks['world'+spec.id].includes(id)).length);
for(const [i,spec] of stationWorlds.entries())assert.deepEqual(tiers(upgraded.disk.progress,spec),[[2,0,1,1,1],[1,0,2,1,1]][i]);
assert.equal(upgraded.act({kind:'worldBuild',id:6}).ok,true);
const reopened=createSaveSession(memory,total).disk;
assert.deepEqual(new Set(reopened.progress.placedDecor),new Set([27,12,3]),'reopening preserves the migrated placements');
assert.equal(reopened.progress.blueprints,9);
assert.deepEqual(tiers(reopened.progress,stationWorlds[1]),[1,0,2,1,2]);
assert.deepEqual(reopened.run,latest.snapshot.run);

const settledStops=Array.from({length:11},(_,index)=>index+1);
const missingClears={schema:3,progress:{
  next:12,cleared:[],blueprints:0,normalWins:11,stars:{11:3},tickets:45,
  placedDecor:[],lakeParasol:false,lakeBlossom:false,
  bonuses:{...Object.fromEntries(settledStops.map(id=>['s'+id,id===10?0:20])),s201:20,'d2026-12-04':20}
}};
const recoveredStore=new Map([[key,structuredClone(missingClears)]]);
const recoveredHost={get:name=>recoveredStore.get(name),set:(name,value)=>recoveredStore.set(name,structuredClone(value))};
const recoveredSave=createSaveSession(recoveredHost,total);
assert.deepEqual(recoveredSave.disk.progress.cleared,settledStops);
assert.deepEqual(recoveredStore.get(key).progress.cleared,settledStops,'repaired clears are persisted on load');
assert.equal(recoveredSave.disk.progress.next,12);
assert.equal(recoveredSave.disk.progress.tickets,45);
assert.equal(recoveredSave.disk.progress.stars[11],3);
assert.equal(recoveredSave.disk.progress.stars[10],1,'settled stations with no surviving rating receive the guaranteed star');
assert.equal(recoveredSave.disk.progress.blueprints,1);
assert.equal(recoveredSave.act({kind:'win',id:10,uses:0}).reward,0,'replaying a recovered clear cannot pay its first-clear reward twice');
assert.equal(recoveredSave.act({kind:'worldBuild',id:1}).ok,true);
assert.equal(createSaveSession(recoveredHost,total).disk.progress.blueprints,0,'reopening cannot refund a spent blueprint');
assert.equal(normalizeProfile({next:12,normalWins:11}).blueprints,0,'a level number alone proves no clears');

const tenth=normalizeProfile({cleared:Array.from({length:9},(_,i)=>i+1),next:10},total);
assert.equal(applySaveEvent(tenth,{kind:'win',id:10,uses:2},total).blueprint,1);
assert.equal(applySaveEvent(tenth,{kind:'win',id:10,uses:0},total).reward,0);
assert.equal(applySaveEvent(tenth,{kind:'win',id:10,uses:0},total).duplicate,true);
assert.equal(tenth.blueprints,1);

const lateStops=readJson('line23.json').map(row=>row.level);
assert.equal(lateStops.filter(level=>level.lanes.some(lane=>lane.some(person=>person.vip))).length,79);
for(const level of lateStops){
  const vip=level.lanes.flat().filter(person=>person.vip).length;
  const base=level.id%5===0?60:20;
  const plain=normalizeProfile({next:level.id},total);
  assert.equal(applySaveEvent(plain,{kind:'win',id:level.id,vip:0},total).reward,base,`station ${level.id} base`);
  const withVip=normalizeProfile({next:level.id},total);
  assert.equal(applySaveEvent(withVip,{kind:'win',id:level.id,vip},total).reward,base+vip*10,`station ${level.id} with VIPs`);
  assert.equal(withVip.tickets,base+vip*10);
}

assert.deepEqual([5,10,14,15,16,20,100,105,200].map(id=>timedService({id},false)),
  [false,false,false,true,false,true,true,true,true]);
assert.equal(timedService({id:1},true),true);
assert.equal(timedService({id:15},false,true),false);
assert.deepEqual(restoreTimer({remaining:roundMs+10,extensions:3}),{remaining:roundMs,extensions:2});
assert.deepEqual(restoreTimer({remaining:-3,extensions:-1}),{remaining:0,extensions:0});
save.field('run',{...old.run,timer:{remaining:14_350,extensions:2}});
assert.deepEqual(createSaveSession(storage,total).disk.run,{...old.run,timer:{remaining:14_350,extensions:2}});

const manifests=['gallery','worlds','line23','voice-ext','stage-art'].map(name=>({name,root:`packs/${name}/`}));
assert.deepEqual(readJson('../wechat/game.json').subpackages,manifests);
const samples={
  'scenes/home.webp':['','assets/scenes/home.jpg'],
  'worlds/lake-dawn-preview.webp':['','assets/worlds/lake-dawn-preview.jpg'],
  'decor/07.webp':['','assets/decor/07.jpg'],
  'album/01.webp':['gallery','assets/album/01.jpg'],
  'decor/08.webp':['gallery','assets/decor/08.jpg'],
  'worlds/lake-dawn-base.webp':['worlds','assets/worlds/lake-dawn-base.jpg'],
  'line23/scenes/sakura.webp':['line23','assets/line23/scenes/sakura.jpg'],
  'line23/scenes/rain.webp':['line23','assets/line23/scenes/rain.jpg'],
  'line23/coaches/paper-courier.webp':['line23','assets/line23/coaches/paper-courier.png'],
  'voice-dongbei/rush.mp3':['voice-ext','assets/voice-dongbei/rush.mp3'],
  'scenes/dawn.webp':['','assets/scenes/dawn.jpg'],
  'scenes/noon.webp':['stage-art','assets/scenes/noon.jpg'],
  'scenes/sunset.webp':['stage-art','assets/scenes/sunset.jpg'],
  'scenes/night.webp':['stage-art','assets/scenes/night.jpg']
};
const requested=[];
const unavailable=new Set(['worlds','stage-art']);
const adapter=wechatHost({createCanvas:()=>({}),loadSubpackage({name,success,fail}){
  requested.push(name);
  if(unavailable.has(name))fail(new Error('QA simulated weak network'));
  else success();
}},{});
for(const [asset,[pack,file]] of Object.entries(samples)){
  const target=pack?`packs/${pack}/${file}`:file;
  assert.equal(wechatAssetPack(asset),pack||null,asset);
  assert.equal(wechatAssetPath(asset),target,asset);
  if(unavailable.has(pack)){
    await assert.rejects(adapter.loadArt(asset),/simulated weak network/);
    unavailable.delete(pack);
  }
  assert.equal(await adapter.loadArt(asset),target,asset);
}
assert.deepEqual(requested,['gallery','worlds','worlds','line23','voice-ext','stage-art','stage-art'],
  'package requests deduplicate and failures can be retried');

const dest=process.argv[2];
if(dest)await checkBuild(path.resolve(dest,'微信小游戏'));
console.log('v3.4 coffee math, real 3.3.0 save, blueprint idempotence, timer persistence and WeChat subpackages passed'+(dest?', including Canvas runtime.':'.'));

async function checkBuild(project){
  const entry=path.join(project,'game.js');
  const gameJson=JSON.parse(fs.readFileSync(path.join(project,'game.json'),'utf8'));
  assert.deepEqual(gameJson.subpackages,manifests);
  for(const asset of Object.keys(samples)){
    assert.ok(fs.statSync(path.join(project,wechatAssetPath(asset))).size,`missing packaged asset ${asset}`);
  }
  const require=createRequire(import.meta.url);
  const bundled=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
  const lookup=[...(require.resolve.paths('@napi-rs/canvas')||[]),...(bundled?[bundled]:[])];
  const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:lookup}));
  const script=fs.readFileSync(entry,'utf8').replace(/modules\.game\.createGame\((?=modules\.platform\.)/,
    'globalThis.game=modules.game.createGame(');
  const viewport={width:390,height:844,dpr:1,menu:{left:300,top:54,bottom:86},safeArea:{top:47,bottom:810}};
  const stage=makeStage(viewport);
  function run(snapshot,{ads=false}={}){
    const cache=new Map([['forest-bus-v3.'+key,structuredClone(snapshot)]]);
    const inputs={};
    const packageRequests=[];
    const packages={};
    let frame,elapsed=0,onRewardClose;
    const canvas=createCanvas(viewport.width,viewport.height);
    const wx={
      createCanvas:()=>canvas,createImage:()=>({}),
      loadSubpackage(args){packageRequests.push(args.name);packages[args.name]=args;},
      getWindowInfo:()=>({windowWidth:viewport.width,windowHeight:viewport.height,pixelRatio:viewport.dpr,safeArea:viewport.safeArea}),
      getMenuButtonBoundingClientRect:()=>viewport.menu,
      getStorageSync:name=>cache.get(name),setStorageSync:(name,value)=>cache.set(name,plain(value)),
      onHide:fn=>{inputs.hide=fn;},onShow:fn=>{inputs.show=fn;},
      onTouchStart:fn=>{inputs.down=fn;},onTouchEnd:fn=>{inputs.up=fn;}
    };
    if(ads)wx.createRewardedVideoAd=()=>({onClose:fn=>{onRewardClose=fn;},load:async()=>{},show:async()=>{}});
    const load=createRequire(entry);
    const context={wx,require:name=>ads&&name==='./settings.js'?{...load(name),rewardedAdUnitId:'qa-rewarded'}:load(name),setTimeout,clearTimeout,console,
      GameGlobal:{performance:{now:()=>elapsed},requestAnimationFrame:fn=>{frame=fn;}}};
    new vm.Script(script,{filename:entry}).runInNewContext(context);
    const game=context.game;
    assert.ok(game?.view,'the built game exposes its model when observed by this test');
    return {game,cache,packageRequests,packages,hide:inputs.hide,show:inputs.show,
      reward(ended){assert.ok(onRewardClose,'native reward close listener registered');onRewardClose({isEnded:ended});},
      tick(delta){elapsed+=delta;assert.ok(frame,'the game scheduled a Canvas frame');frame(elapsed);},
      tap(action,value){
        const hit=game.targets().find(hit=>hit.action===action&&(value===undefined||hit.value===value));
        assert.ok(hit,`missing ${action}${value===undefined?'':' '+value} in ${game.view().panel?.name||game.view().screen}`);
        const touch={identifier:1,clientX:(hit.x+hit.w/2)*stage.scale+stage.x,clientY:(hit.y+hit.h/2)*stage.scale+stage.y};
        inputs.down({changedTouches:[touch]});inputs.up({changedTouches:[touch]});
      }
    };
  }
  const turn=()=>new Promise(resolve=>setImmediate(resolve));
  const repaired=run(missingClears);
  repaired.tick(1500);
  repaired.tap('worldPanel','dock');
  const firstLandmark=repaired.game.targets().find(hit=>hit.action==='worldBuild'&&hit.value===1);
  assert.equal(firstLandmark?.w,160,'the whole landmark tile is clickable');
  repaired.tap('worldBuildHint',2);
  assert.match(repaired.game.view().toast,/再首通 9 个主线站点/);
  repaired.tap('worldBuild',1);
  assert.equal(repaired.game.view().panel,null);
  assert.equal(repaired.game.view().landmarkFx.id,1);
  assert.deepEqual(plain(repaired.game.view().profile.builtLandmarks.world1),[1]);
  assert.equal(repaired.game.view().profile.blueprints,0);

  const legacy=run(old);
  legacy.tick(1500);
  await turn();
  assert.equal(legacy.game.view().screen,'home');
  assert.ok(legacy.packageRequests.includes('line23'),'line 2+ silently preloads for an established player');
  legacy.packages.line23.success();
  legacy.tick(1100);
  await turn();
  assert.ok(legacy.packageRequests.includes('worlds'),'panorama art starts loading quietly after the home screen');
  legacy.packages.worlds.fail(new Error('QA simulated weak network'));
  await turn();
  legacy.tick(20);
  assert.equal(legacy.game.view().homePackState,'failed');
  legacy.tap('worldPackRetry');
  await turn();
  legacy.packages.worlds.success();
  await turn();
  legacy.tick(20);
  assert.equal(legacy.game.view().homePackState,'ready');
  assert.equal(legacy.packageRequests.filter(name=>name==='worlds').length,2);
  legacy.tap('worldPanel');
  legacy.tap('worldBuild',1);
  assert.equal(legacy.game.view().profile.blueprints,9);
  legacy.tap('worldSelect',2);
  assert.equal(legacy.game.view().profile.activeWorld,2);
  legacy.tap('worldPanel');
  assert.equal(legacy.game.targets().some(hit=>hit.action==='worldBuild'),false,'world 2 landmarks need additional clears');
  legacy.tap('close');
  legacy.tap('settings');
  legacy.tap('voiceStyle','dongbei');
  await turn();
  assert.equal(legacy.game.view().prefs.voiceStyle,'animal');
  legacy.packages['voice-ext'].fail(new Error('QA simulated weak network'));
  await turn();
  assert.equal(legacy.game.view().prefs.voiceStyle,'animal');
  legacy.tap('voiceStyle','dongbei');
  await turn();
  legacy.packages['voice-ext'].success();
  await turn();
  assert.equal(legacy.game.view().prefs.voiceStyle,'dongbei');
  assert.equal(legacy.packageRequests.filter(name=>name==='voice-ext').length,2);
  legacy.tap('close');
  legacy.tap('play');
  assert.equal(legacy.game.view().level.id,105);
  assert.deepEqual(plain(legacy.game.view().state),old.run.state);
  assert.deepEqual(legacy.cache.get('forest-bus-v3.'+key).run.history,old.run.history);

  const beginner=run({schema:3,progress:{energy:{count:0,updatedAt:Date.now(),infiniteUntil:0}}});
  beginner.tick(1500);
  beginner.tap('play');
  beginner.tap('skip');
  assert.equal(beginner.game.view().timer,null,'normal tutorial play is untimed');
  beginner.tap('car',readJson('levels.json')[0].route[0]);
  assert.equal(beginner.game.view().state.moves,1);
  beginner.tap('pause');beginner.tap('restart');
  beginner.tick(330);beginner.tap('restartYes');
  assert.equal(beginner.game.view().state.moves,0,'tutorial retries remain free when the player has no coffee');
  assert.equal(beginner.game.view().coffee.count,0);

  const daily=run({schema:3,progress:{}});
  daily.tick(1500);
  daily.tap('challengeHub');daily.tap('daily');
  assert.equal(daily.game.view().panel.name,'dailyIntro');
  daily.tap('dailyStart');
  assert.equal(daily.game.view().timer.remaining,roundMs,'daily dispatch is timed for new players too');

  const practice=run({schema:3,progress:{next:15,energy:{count:0,updatedAt:Date.now(),infiniteUntil:0}}});
  practice.tick(1500);
  practice.tap('map');practice.tap('mapMode',true);practice.tap('pickLevel',15);
  assert.equal(practice.game.view().practice,true);
  assert.equal(practice.game.view().timer,null,'free practice on a high-peak station has no timer');
  practice.tap('car',readJson('levels.json')[14].route[0]);
  assert.equal(practice.game.view().state.moves,1);
  practice.tap('pause');practice.tap('restart');practice.tick(330);practice.tap('restartYes');
  assert.equal(practice.game.view().state.moves,0,'retrying free practice works with no coffee');
  assert.equal(practice.game.view().coffee.count,0);
  assert.equal(practice.game.view().timer,null);
  for(const car of ['6','9','8']){
    practice.tap('car',car);practice.tick(7000);
  }
  assert.equal(practice.game.view().panel?.name,'lost');
  practice.tap('restart');
  assert.equal(practice.game.view().state.moves,0,'retry after losing a free-practice stage leaves its board and coffee playable');
  assert.equal(practice.game.view().coffee.count,0);

  const withoutAds=run({schema:3,progress:{next:15}});
  withoutAds.tick(1500);withoutAds.tap('play');withoutAds.tick(roundMs);
  assert.equal(withoutAds.game.view().panel?.name,'timeout');
  const availableActions=withoutAds.game.targets().map(hit=>hit.action);
  assert.ok(availableActions.includes('restart')&&availableActions.includes('home'),'no-ad timeout first frame has both actions');
  assert.ok(!availableActions.includes('extendTime'));

  const timed=run({schema:3,progress:{cleared:Array.from({length:14},(_,i)=>i+1),next:15,streak:5}},{ads:true});
  timed.tick(1500);
  timed.tap('play');
  // A first-entry story or mechanic card has to be acknowledged before work starts.
  for(let turns=0;timed.game.view().panel&&turns<8;turns++){
    const close=timed.game.targets().find(hit=>['close','skip','mechanicOK'].includes(hit.action));
    assert.ok(close,`initial panel cannot be dismissed in timer test: ${timed.game.view().panel.name}`);
    timed.tap(close.action,close.value);
  }
  assert.equal(timed.game.view().level.id,15);
  assert.equal(timed.game.view().timer.remaining,roundMs);
  timed.tick(60_000);
  assert.equal(timed.game.view().timer.remaining,120_000);
  timed.tap('settings');
  timed.tap('guide');
  timed.tick(60_000);
  assert.equal(timed.game.view().timer.remaining,120_000,'timer freezes while the guide is open');
  timed.tap('close');
  timed.tap('close');
  timed.hide();
  timed.tick(60_000);
  timed.show();
  assert.equal(timed.game.view().timer.remaining,120_000,'timer freezes while WeChat is in the background');
  assert.equal(timed.cache.get('forest-bus-v3.'+key).run.timer.remaining,120_000);
  const resumed=run(timed.cache.get('forest-bus-v3.'+key));
  resumed.tick(1500);
  resumed.tap('play');
  assert.equal(resumed.game.view().timer.remaining,120_000,'reopening a saved run restores the last timer state');
  assert.deepEqual(plain(resumed.game.view().state),plain(timed.game.view().state));
  timed.tick(75_000);
  assert.equal(timed.game.view().timer.remaining,45_000);
  assert.equal(timed.game.view().timer.warned,true);
  timed.tick(30_000);
  assert.equal(timed.game.view().timer.remaining,15_000);
  assert.equal(timed.game.view().timer.lastSecond,15);
  const stopped=plain(timed.game.view().state);
  timed.tick(15_000);
  assert.equal(timed.game.view().panel?.name,'timeout');
  assert.equal(timed.game.view().timer.remaining,0);
  assert.deepEqual(plain(timed.game.view().state),stopped);
  assert.equal(timed.cache.get('forest-bus-v3.'+key).run.timer.remaining,0);
  assert.equal(timed.game.targets().some(hit=>hit.action==='restart'),false,'restart is delayed at timeout');
  timed.tick(800);
  assert.equal(timed.game.targets().some(hit=>hit.action==='restart'),true);
  timed.tap('extendTime');
  await turn();
  timed.tick(5000);
  assert.equal(timed.game.view().timer.remaining,0);
  timed.reward(false);
  await turn();
  assert.equal(timed.game.view().panel.name,'timeout');
  assert.equal(timed.game.view().timer.extensions,0);
  for(let used=1;used<=2;used++){
    timed.tap('extendTime');
    await turn();
    timed.reward(true);
    await turn();
    assert.equal(timed.game.view().panel,null);
    assert.equal(timed.game.view().timer.remaining,60_000);
    assert.equal(timed.game.view().timer.extensions,used);
    assert.deepEqual(plain(timed.game.view().state),stopped);
    assert.equal(timed.game.view().profile.streak,5);
    assert.equal(timed.game.view().coffee.count,5);
    assert.deepEqual(timed.cache.get('forest-bus-v3.'+key).run.timer,{remaining:60_000,extensions:used});
    timed.tick(60_000);
    assert.equal(timed.game.view().panel.name,'timeout');
  }
  assert.equal(timed.game.targets().some(hit=>hit.action==='extendTime'),false,'at most two completed extensions');
  assert.ok(timed.game.targets().some(hit=>hit.action==='restart'),'restart is immediately available with no extension left');
  timed.tap('restart');
  if(timed.game.view().panel?.name==='restart')timed.tap('restartYes');
  assert.equal(timed.game.view().timer.remaining,roundMs);
  assert.equal(timed.game.view().coffee.count,4);
  assert.equal(timed.game.view().profile.streak,0);
}
