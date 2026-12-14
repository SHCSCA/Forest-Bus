import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {webHost, wechatHost} from '../src/platform.mjs';
import {makeStage} from '../src/layout.mjs';
import {stationWorlds} from '../src/station.mjs';
import {releaseConfig,wechatAssetPath} from '../src/release-config.mjs';
import {checkHomeGuide} from './home-guide-cases.mjs';
import {cleanRun} from '../src/save-run.mjs';

const dest=process.argv[2]??'dist';
const require=createRequire(import.meta.url);
const runtime=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const lookup=[...(require.resolve.paths('@napi-rs/canvas')||[]),...(runtime?[runtime]:[])];
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:lookup}));
const web=fs.readFileSync(path.join(dest,'森林巴士站_'+releaseConfig.version+'试玩.html'),'utf8');
const code=web.match(/<script>([\s\S]*)<\/script>/)?.[1];
assert.ok(code&&!/<script\s+src=/.test(web));
assert.ok(!code.includes('fetch('));
const retired='props/dock-bar.webp';
assert.ok(!code.includes(retired),'old toolbar image embedded in the HTML build');
assert.ok(!fs.existsSync(path.join(dest,'微信小游戏','assets',retired)),'old toolbar image shipped with WeChat');
for(const color of ['red','blue','yellow','green','purple']){
  const accent='foley/'+color+'.mp3';
  assert.ok(!code.includes('"'+accent+'":"data:'),'electronic tap accent embedded in HTML');
  assert.ok(!fs.existsSync(path.join(dest,'微信小游戏','assets',accent)),'electronic tap accent shipped with WeChat');
}
for(const sprite of ['dock-wood.webp','btn-tile.webp']){
  assert.ok(code.includes('"props/'+sprite+'":"data:image/webp;base64,'));
  assert.ok(fs.statSync(path.join(dest,'微信小游戏',wechatAssetPath('props/'+sprite))).size>0);
}
const archivedSaves=['3.1.1','3.2.1','3.3.0','3.4.1'].map(version=>
  JSON.parse(fs.readFileSync(new URL('fixtures/save-'+version+'.json',import.meta.url),'utf8')));
const guideSave={snapshot:{schema:3,progress:{cleared:Array.from({length:110},(_,i)=>i+1)},preferences:{dialectPromptSeen:true}}};
for(const mode of ['web','wechat'])for(const archive of [null,...archivedSaves,guideSave]){
  const store=new Map();
  const old=archive?.snapshot??archive;
  if(archive?.snapshot){
    const value=structuredClone(archive.snapshot);
    store.set('forest-bus-v3.snapshot-v1',mode==='web'?JSON.stringify(value):value);
  }else if(archive)for(const key of ['progress','run']){
    const value=structuredClone(archive[key]);
    store.set('forest-bus-v3.'+key,mode==='web'?JSON.stringify(value):value);
  }
  const viewport={width:390,height:844,dpr:1};
  if(mode==='wechat'){
    viewport.menu={left:300,top:54,bottom:86};
    viewport.safeArea={top:47,bottom:810};
  }
  const stage=makeStage(viewport);
  const {width,height}=viewport;
  const canvas=createCanvas(width,height);
  const inputs={};
  let frame,now=0;
  const on=(k,fn)=>{inputs[k]=fn;};
  const window={innerWidth:width,innerHeight:height,devicePixelRatio:1,performance:{now:()=>now},
    localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
    Image:class{constructor(){this.width=0;this.height=0;}},
    addEventListener:on,requestAnimationFrame(fn){frame=fn;}
  };
  const document={querySelector:()=>canvas,addEventListener(){},defaultView:window};
  canvas.ownerDocument=document;
  canvas.addEventListener=on;
  canvas.getBoundingClientRect=()=>({left:0,top:0});
  const wx={
    createCanvas:()=>canvas,loadSubpackage:({success})=>success(),createImage:()=>({}),
    getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio:1,safeArea:viewport.safeArea}),
    getMenuButtonBoundingClientRect:()=>viewport.menu,
    getStorageSync:key=>store.get(key),setStorageSync:(key,data)=>store.set(key,data),
    onHide(){},onShow(){},onTouchStart:fn=>on('touchstart',fn),onTouchMove:fn=>on('touchmove',fn),
    onTouchEnd:fn=>on('touchend',fn)
  };
  const archiveClock=archive?.testTime?class extends Date{static now(){return archive.testTime;}}:Date;
  const context={wx,window,document,Date:archiveClock,GameGlobal:window,require:createRequire(path.resolve(dest,'微信小游戏/game.js'))};
  const script=mode==='web'?code:fs.readFileSync(path.join(dest,'微信小游戏/game.js'),'utf8');
  // Observe the real platform adapter's render targets and restored model.
  const observed=script.replace(/modules\.game\.createGame\((?=modules\.platform\.)/,
    'globalThis.restoredGame=modules.game.createGame(');
  assert.notEqual(observed,script);
  const program=new vm.Script(observed,{filename:mode+'.js'});
  function boot(){
    const fresh={...context};
    program.runInNewContext(fresh);
    context.restoredGame=fresh.restoredGame;
  }
  boot();
  function touch(phase,id,x,y){
    const clientX=x*stage.scale+stage.x, clientY=y*stage.scale;
    if(mode==='web'){
      inputs['pointer'+phase]({isPrimary:id===1,pointerId:id,pointerType:'touch',button:0,clientX,clientY});
    } else {
      const name={down:'touchstart',move:'touchmove',up:'touchend'}[phase];
      inputs[name]({changedTouches:[{identifier:id,clientX,clientY}]});
    }
  }
  function tap(x,y){touch('down',1,x,y);touch('up',1,x,y);}
  now=1499;frame(now);
  assert.equal(context.restoredGame.targets().some(hit=>hit.action==='play'),false);
  // 首启没有存档，旧档则在首次绘制前完成主备校验，并同步旧版的 run 分键。
  assert.equal(store.has('forest-bus-v3.run'),Boolean(archive));
  if(archive){
    const read=k=>{const data=store.get('forest-bus-v3.'+k);return mode==='web'?JSON.parse(data):data;};
    assert.deepEqual(read('snapshot-v1'),read('snapshot-v1-backup'));
    assert.ok(read('snapshot-v1').check&&read('snapshot-v1').revision>0);
    assert.deepEqual(JSON.parse(JSON.stringify(read('run'))),cleanRun(old.run,200));
  }
  now=1516;frame(now);
  const play=context.restoredGame.targets().find(hit=>hit.action==='play');
  assert.ok(play,'home exposes start or continue after the splash');
  if(archive===guideSave){
    checkHomeGuide({mode,canvas,stage,touch,tap,game:()=>context.restoredGame,
      advance(ms){now+=ms;frame(now);},
      reload(){now=0;boot();now=1516;frame(now);}});
    continue;
  }
  if(!archive){
    const game=context.restoredGame,y=stage.h*.5;
    assert.equal(game.view().homeCamera.zoom,1,mode+' opens on the complete station');
    touch('down',1,145,y);touch('down',2,225,y);
    touch('move',1,80,y);touch('move',2,290,y);
    assert.ok(Math.abs(game.view().homeCamera.zoom-2.3)<.001,mode+' pinch opens the close view');
    touch('up',2,290,y);
    touch('move',1,play.x+play.w/2,play.y+play.h/2);
    touch('up',1,play.x+play.w/2,play.y+play.h/2);
    assert.equal(game.view().screen,'home',mode+' releasing residual fingers cannot start a level');
    // A fresh two-finger gesture can return to the exact overview without a button.
    touch('down',1,80,y);touch('down',2,290,y);
    touch('move',1,150,y);touch('move',2,220,y);
    touch('up',1,150,y);touch('up',2,220,y);
    assert.ok(Math.abs(game.view().homeCamera.zoom-1)<.001,mode+' reverse pinch recovers the full width');
  }
  tap(play.x+play.w/2,play.y+play.h/2);
  const raw=store.get('forest-bus-v3.run');
  const run=mode==='web'?JSON.parse(raw):raw;
  if(archive){
    const persisted=k=>{const v=store.get('forest-bus-v3.'+k);return mode==='web'?JSON.parse(v):v;};
    assert.equal(run.id,old.run.id);
    assert.equal(run.board,old.run.board);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(run.state)),old.run.state);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(run.history)),old.run.history);
    if(old.run.timer)assert.deepEqual(JSON.parse(JSON.stringify(run.timer)),old.run.timer);
    assert.deepStrictEqual(persisted('recent-turns').at(-1).event,'resume');
    const restored=JSON.parse(JSON.stringify(context.restoredGame.view().profile));
    const snapshot=persisted('snapshot-v1');
    const progress=JSON.parse(JSON.stringify(snapshot.progress));
    for(const key of archive.snapshot?Object.keys(old.progress):['next','tickets','owned','cleared','memories','streak','supplies']){
      if(old.progress[key]!==undefined){
        const expected=key==='skins'&&archive.version==='3.4.1'
          ?{unlocked:[...old.progress.skins.unlocked,'trail-red','trail-blue','trail-yellow','trail-green','trail-purple'],
            equippedByColor:{yellow:'candy'}}:old.progress[key];
        assert.deepStrictEqual(restored[key],expected,mode+' '+archive.version+' '+key);
        assert.deepEqual(progress[key],expected);
      }
    }
    if(archive.snapshot){
      assert.deepEqual(JSON.parse(JSON.stringify(snapshot.preferences)),old.preferences);
      assert.deepEqual(JSON.parse(JSON.stringify(snapshot.audio)),old.audio);
    }
    if(archive.version==='3.3.0')assert.equal(progress.blueprints,10);
    if(archive.version==='3.4.1'){
      const expected=[[2,0,1,1,1],[1,0,2,1,1]];
      for(const [i,spec] of stationWorlds.entries()){
        const purchased=restored.builtLandmarks['world'+spec.id];
        assert.deepEqual(spec.slotPairs.map(pair=>pair.filter(id=>purchased.includes(id)).length),expected[i]);
      }
      // WeChat's CommonJS modules share the host clock while HTML uses the VM clock.
      const actualNow=Date.now;
      try{
        Date.now=archiveClock.now;
        assert.equal(context.restoredGame.view().coffee.count,3);
      }finally{Date.now=actualNow;}
    }
    continue;
  }
  assert.equal(run.id,1);
  assert.ok(run.board);
  now=1800;frame(now);
  tap(277.5,483+(stage.h-667)/2);
  // Resume the deployed build from its saved attempt and ensure the splash is still safe.
  if(mode==='wechat')assert.ok(stage.controlsY*stage.scale>=viewport.menu.bottom+8);
}

assert.equal(await webHost({ownerDocument:{defaultView:{}}},{}).loadSubpackage('line23'),undefined);
const packs=[];
const nativePacks=wechatHost({createCanvas:()=>({}),loadSubpackage({name,success,fail}){
  packs.push(name);name==='worlds'?fail(new Error('Not installed')):success();
}},{});
await nativePacks.loadSubpackage('line23');
await assert.rejects(nativePacks.loadSubpackage('worlds'),/Not installed/);
assert.equal(nativePacks.loadArt('scenes/dawn.webp'),'assets/scenes/dawn.jpg');
assert.equal(await nativePacks.loadArt('scenes/noon.webp'),'packs/stage-art/assets/scenes/noon.jpg');
assert.equal(await nativePacks.loadArt('scenes/night.webp'),'packs/stage-art/assets/scenes/night.jpg');
assert.deepEqual(packs,['line23','worlds','stage-art']);
await assert.rejects(wechatHost({createCanvas:()=>({})},{}).loadSubpackage('line23'),/unavailable/);
const packageConfig=JSON.parse(fs.readFileSync(path.join(dest,'微信小游戏/game.json'),'utf8'));
assert.deepEqual(packageConfig.subpackages,[
  {name:releaseConfig.galleryPack,root:releaseConfig.galleryRoot},
  ...['worlds','line23','voice-ext','stage-art'].map(name=>({name,root:`packs/${name}/`}))
]);
const events=[];
let onHide,onShow,rewardLoad,rewardClose,rewardError,interClose,interError;
let breakInterstitial=false;
let created=0,stale=false;
const context={
  state:'running',
  async suspend(){events.push('audio:suspend');this.state='suspended';},
  async resume(){events.push('audio:resume');this.state='running';}
};
const fake={
  createCanvas:()=>({}),
  createWebAudioContext:()=>context,
  onHide:fn=>{onHide=fn;},onShow:fn=>{onShow=fn;},
  vibrateShort({type}){events.push('haptic:'+type);return Promise.reject(new Error('Hardware unavailable'));},
  createRewardedVideoAd(){
    created++;
    return {
      onLoad(fn){rewardLoad=fn;},
      onClose(fn){rewardClose=fn;},
      onError(fn){rewardError=fn;},
      async load(){events.push('reward:load');rewardLoad();},
      async show(){
        events.push('reward:show');
        if(stale){stale=false;throw new Error('Expired creative');}
      }
    };
  },
  createInterstitialAd:()=>({
    onClose(fn){interClose=fn;},offClose(fn){if(interClose===fn)interClose=null;},
    onError(fn){interError=fn;},offError(fn){if(interError===fn)interError=null;},
    async show(){events.push('interstitial:show');if(breakInterstitial)throw new Error('No fill');},
    destroy(){events.push('interstitial:destroy');}
  })
};
const app=wechatHost(fake,{},{rewardedAdUnitId:'qa-rewarded',interstitialAdUnitId:'qa-interstitial'});
app.audioContext();app.hidden(()=>{});
const turn=()=>new Promise(resolve=>setImmediate(resolve));
await turn();
assert.equal(created,1);
assert.deepEqual(events,['reward:load'],'startup should load silently without showing an ad');
const initial=events.length;
const closed=app.reward();
assert.deepEqual(events.slice(initial),['audio:suspend','reward:show']);
assert.equal(await app.interstitial(),false,'active ads cannot overlap');
assert.equal(await app.reward(),false,'two taps cannot show two rewarded ads');
rewardClose({isEnded:false});
assert.equal(await closed,false);
assert.equal(context.state,'running');
await turn();
assert.equal(events.filter(e=>e==='reward:load').length,2,'closing primes the next ad');
const earned=app.reward();
onHide();
rewardClose({isEnded:true});
assert.equal(await earned,true);
assert.equal(context.state,'suspended');
onShow();assert.equal(context.state,'running');
await turn();
const beforeRetry=events.length;
stale=true;
const refreshed=app.reward();
await turn();
assert.deepEqual(events.slice(beforeRetry),['audio:suspend','reward:show','reward:load','reward:show']);
rewardClose({isEnded:true});
assert.equal(await refreshed,true);
assert.equal(context.state,'running');
await turn();
const noReward=app.reward();
await turn();
rewardError();
assert.equal(await noReward,false);
assert.equal(context.state,'running');
assert.equal(created,1,'rewarded videos share one ad instance');

const inter=app.interstitial();
const err=interError,close=interClose;
err();close();
assert.equal(await inter,false);
assert.equal(events.filter(e=>e==='interstitial:destroy').length,1);
breakInterstitial=true;
assert.equal(await app.interstitial(),false);
assert.equal(events.filter(e=>e==='interstitial:destroy').length,2);
breakInterstitial=false;
const shown=app.interstitial();interClose();
assert.equal(await shown,true);
assert.equal(events.filter(e=>e==='interstitial:destroy').length,3);
assert.equal(context.state,'running');
app.vibrate('medium');
assert.ok(events.includes('haptic:medium'));
assert.equal(await wechatHost(fake,{},{}).reward(),false);

console.log('HTML and WeChat builds resumed 3.1.1, 3.2.1, 3.3.0 and 3.4.1 saves, including the out-of-order landmark purchases and timed board. Subpackage, audio, and ad callbacks passed.');
