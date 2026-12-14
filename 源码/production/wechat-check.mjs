import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const paths=[...(require.resolve.paths('@napi-rs/canvas')||[]),process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES].filter(Boolean);
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths}));
const release=path.resolve(process.argv[2]??'dist','微信小游戏');
const requireGame=createRequire(path.join(release,'game.js'));
const openDir=JSON.parse(fs.readFileSync(path.join(release,'game.json'))).openDataContext;
const openCode=fs.readFileSync(path.join(release,openDir,'index.js'),'utf8');
const boot=fs.readFileSync(path.join(release,'game.js'),'utf8');
const observed=boot.replace('modules.game.createGame(modules.platform.wechatHost','globalThis.game=modules.game.createGame(modules.platform.wechatHost');
assert.notEqual(boot,observed,'the returned game must be observable');
const route=JSON.parse(fs.readFileSync(new URL('levels.json',import.meta.url)))[0].route;
const turn=()=>new Promise(resolve=>setImmediate(resolve));

for(const profile of [
  {system:'iOS',width:390,height:844,pixelRatio:3,safeArea:{top:47,bottom:810},menu:{left:294,right:383,top:51,bottom:83}},
  {system:'Android',width:360,height:800,pixelRatio:2.75,safeArea:{top:30,bottom:776},menu:{left:266,right:354,top:38,bottom:70}}
]){
  const {system,width,height,pixelRatio,safeArea,menu}=profile;
  const canvas=createCanvas(width,height),shared=createCanvas(1,1);
  const paint=shared.getContext('2d'),words=[];
  // 开放数据域可绘制榜单，不能改变主画布大小。
  const readOnly={getContext:()=>paint,get width(){return shared.width;},get height(){return shared.height;}};
  let listener,query,now=0,frame,hide,show,start,end,interruptionEnd,closeAd,adShown=0;
  const stored=new Map(),cloud=new Map();
  let inboxVisible=false,inboxButtons=0,inboxStyle;
  let gesture=false,needsGesture=false,toneCount=0,permission=false,settingsReads=0,settingsOpens=0,clubVisible=false,clubCreations=0;
  const forbidden=[],photos=[],shares=[];
  let recommendationPages=0,recommendationLoads=0,recommendations=0,recommendFailure=false,closeRecommendation;
  let clubStyle;
  const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
  const node=()=>({connect(){},disconnect(){},start(){},stop(){}});
  const audio={
    state:'running',get currentTime(){return now/1000;},sampleRate:22050,destination:{},
    createGain:()=>({...node(),gain:param()}),createBufferSource:node,
    createOscillator:()=>({...node(),frequency:param(),start(){if(audio.state==='running')toneCount++;}}),
    createBiquadFilter:()=>({...node(),frequency:param(),Q:param()}),
    createBuffer:(_channels,count)=>({getChannelData:()=>new Float32Array(count)}),
    async suspend(){this.state='suspended';},
    async resume(){
      if(needsGesture&&!gesture)throw new Error('Simulated iOS audio interruption');
      this.state='running';needsGesture=false;
    }
  };
  const text=paint.fillText.bind(paint),fill=paint.fillRect.bind(paint);
  paint.fillText=(message,...args)=>{words.push(String(message));return text(message,...args);};
  paint.fillRect=(x,y,w,h)=>{if(x===0&&y===0&&w===600&&h===shared.height)words.length=0;return fill(x,y,w,h);};
  new vm.Script(openCode).runInNewContext({require:createRequire(path.join(release,openDir,'index.js')),wx:{getSharedCanvas:()=>readOnly,
    onMessage(fn){listener=fn;},getFriendCloudStorage(options){query=options;},
    createImage(){
      const image=createCanvas(8,8);Object.defineProperty(image,'src',{set(url){photos.push(url);image.onload?.();}});return image;
    },
    getUserInfo({openIdList,success}){assert.deepEqual(Array.from(openIdList),['selfOpenId']);success({data:[{openId:'本人',nickName:'独行的松鼠',avatarUrl:'头像-本人'}]});}
  }});
  const wx={
    getSetting({success}){settingsReads++;success({authSetting:{'scope.WxFriendInteraction':permission}});},
    openSetting({success}){settingsOpens++;permission=true;success({authSetting:{'scope.WxFriendInteraction':true}});},
    get cloud(){forbidden.push('云开发');return {};},
    login(){forbidden.push('登录');},getUserInfo(){forbidden.push('主域头像');},createUserInfoButton(){forbidden.push('头像按钮');},
    request(){forbidden.push('业务网络');},shareAppMessage({title}){shares.push(title);},
    createGameClubButton({style}){clubCreations++;clubStyle=style;clubVisible=true;return {style,show(){assert.ok(!clubVisible);clubVisible=true;},hide(){clubVisible=false;}};},
    createFeedbackButton({style}){
      inboxButtons++;inboxStyle=style;inboxVisible=true;
      return {style,show(){assert.ok(!inboxVisible);inboxVisible=true;},hide(){inboxVisible=false;}};
    },
    createCanvas:()=>canvas,createImage:()=>({}),createWebAudioContext:()=>audio,loadSubpackage:({success})=>success(),
    getWindowInfo:()=>({windowWidth:width,windowHeight:height,pixelRatio,safeArea}),
    getAppBaseInfo:()=>({SDKVersion:'3.8.6'}),
    getMenuButtonBoundingClientRect:()=>menu,onHide(fn){hide=fn;},onShow(fn){show=fn;},
    onAudioInterruptionEnd(fn){interruptionEnd=fn;},
    onTouchStart(fn){start=fn;},onTouchEnd(fn){end=fn;},
    getStorageSync:key=>structuredClone(stored.get(key)),setStorageSync:(key,v)=>stored.set(key,structuredClone(v)),
    setUserCloudStorage({KVDataList,complete}){for(const {key,value} of KVDataList)cloud.set(key,value);complete();},
    getOpenDataContext:()=>({canvas:shared,postMessage:data=>listener(data)}),
    createRewardedVideoAd:()=>({onClose(fn){closeAd=fn;},async load(){},async show(){adShown++;}})
  };
  if(system==='iOS')wx.createPageManager=()=>{
    recommendationPages++;
    return {
      on(event,fn){if(event==='destroy')closeRecommendation=fn;},
      async load(){recommendationLoads++;},
      async show({openlink}){
        assert.ok(gesture,'Recommendation must open from the player tap');
        assert.match(openlink,/^TWFRCqV5.*VFw$/);
        recommendations++;
        if(recommendFailure)throw new Error('Simulated recommendation error');
      },
      destroy(){closeRecommendation?.();}
    };
  };
  const ctx={wx,GameGlobal:{performance:{now:()=>now},requestAnimationFrame(fn){frame=fn;}},
    require:id=>id==='./settings.js'?{rewardedAdUnitId:'simulated-test-unit',friendRanking:true}:requireGame(id),setTimeout,clearTimeout};
  new vm.Script(observed).runInNewContext(ctx);
  const {game}=ctx;
  const advance=ms=>{now+=ms;frame();};
  const target=(action,value)=>{
    const box=game.targets().find(b=>b.action===action&&(value===undefined||b.value===value));
    assert.ok(box,[system,action,value,game.view().screen,game.view().panel?.name].join(' '));
    return box;
  };
  const touch=(action,value,downOnly=false)=>{
    const b=target(action,value),{scale,x}=game.view().stage;
    const e={changedTouches:[{identifier:1,clientX:x+(b.x+b.w/2)*scale,clientY:(b.y+b.h/2)*scale}]};
    gesture=true;try{start(e);if(!downOnly)end(e);}finally{gesture=false;}
  };
  function unobstructed(page){
    const {x,scale}=game.view().stage;
    for(const b of game.targets()){
      const left=x+scale*b.x,top=scale*b.y,right=left+b.w*scale,bottom=top+b.h*scale;
      assert.ok(right<=menu.left||left>=menu.right||bottom<=menu.top||top>=menu.bottom,system+' '+page+' '+b.action);
    }
  }
  advance(1500);unobstructed('home');
  assert.equal(cloud.size,0,'Zero clears should not create a ranked score');
  assert.deepEqual(forbidden,[]);assert.equal(settingsReads,0);assert.equal(game.view().panel,null);
  assert.ok(clubVisible&&clubStyle.top>=menu.bottom);assert.equal(clubCreations,1);
  for(const action of ['settings','shop']){touch(action);assert.equal(clubVisible,false);touch('close');assert.equal(clubVisible,true);}
  advance(1200);await turn();
  assert.equal(recommendationLoads,system==='iOS'?1:0);
  const coffeeBefore=game.view().profile.energy.count;
  touch('settings');touch('suggestions');advance(350);
  assert.equal(inboxButtons,1);assert.ok(inboxVisible&&!clubVisible);
  const send=target('sendIdea'),stage=game.view().stage;
  assert.equal(inboxStyle.left,Math.round(stage.x+send.x*stage.scale));
  assert.equal(inboxStyle.top,Math.round(send.y*stage.scale));
  assert.ok(inboxStyle.top+inboxStyle.height<target('enterReceipt').y*stage.scale);
  touch('enterReceipt');advance(250);
  assert.equal(game.view().panel.name,'receipt');assert.ok(!inboxVisible);unobstructed('receipt');
  for(let i=0;i<6;i++)touch('digit','0');
  touch('claimReceipt');assert.match(game.view().panel.error,/不符/);
  touch('close');advance(300);assert.ok(inboxVisible);assert.equal(inboxButtons,1);
  touch('close');touch('close');assert.ok(!inboxVisible&&clubVisible);
  assert.equal(game.view().profile.energy.count,coffeeBefore);
  touch('settings');
  assert.equal(recommendations,0);
  if(system==='iOS'){
    const before=structuredClone(game.view().profile);
    touch('recommend');touch('recommend');await turn();
    assert.equal(recommendations,1,'Repeated taps while opening use a single request');
    assert.equal(recommendationPages,1);
    closeRecommendation({isRecommended:true});
    before.recommend.done=true;
    assert.equal(stored.get('forest-bus-v3.snapshot-v1').progress.recommend.done,true);
    recommendFailure=true;
    touch('recommend');await turn();
    recommendFailure=false;
    touch('recommend');await turn();
    assert.equal(recommendationPages,3,'Closing or a failed show allows a fresh attempt');
    assert.deepEqual(game.view().profile,before);
  }else assert.ok(!game.targets().some(box=>box.action==='recommend'));
  touch('close');
  touch('settings');touch('guide');assert.equal(clubVisible,false);touch('close');touch('close');assert.equal(clubVisible,true);
  touch('rank');unobstructed('rank');assert.equal(clubVisible,false);assert.equal(settingsReads,1);
  assert.equal(query,undefined);assert.equal(words.filter(x=>x==='虚拟搭子').length,7);
  assert.ok(words.some(x=>x.includes('可随时开启好友榜')));touch('share');assert.ok(shares[0].includes('0 站（0 ★）'));
  touch('rankSettings');assert.equal(settingsOpens,1);assert.equal(game.view().panel.mode,'available');
  assert.equal(shared.width,600);assert.ok(shared.height>=640);
  assert.deepEqual(Array.from(query.keyList),['station','stars']);
  query.success({data:[]});assert.equal(words.filter(x=>x==='虚拟搭子').length,7);assert.ok(words.includes('已通车 0 站'));
  assert.ok(words.includes('独行的松鼠'));assert.ok(photos.includes('头像-本人'));
  const old=query;touch('close');touch('rank');query.fail({});
  assert.ok(words.includes('好友数据暂未载入'));const shown=[...words];old.success({data:[]});assert.deepEqual(words,shown);
  touch('close');touch('play');touch('skip');unobstructed('game');
  touch('car',route[0]);advance(90);
  const before=game.view(),gameTime=before.t;
  const {timestamp:writtenAt,...disk}=stored.get('forest-bus-v3.run');
  assert.equal(before.state.moves,1);assert.ok(before.visual.transit.some(e=>e.kind==='in'));
  touch('map',undefined,true);hide();advance(30_000);show();advance(16);
  assert.equal(game.view().t,gameTime+16);
  assert.equal(game.view().panel,null);assert.equal(game.view().press,null);
  assert.ok(game.view().visual.transit.some(e=>e.kind==='in'));
  const {timestamp:flushedAt,...flushed}=stored.get('forest-bus-v3.run');
  assert.ok(flushedAt>=writtenAt,'hiding can flush the same board under a fresh timestamp');
  assert.ok(flushed.stats.elapsedMs>=disk.stats.elapsedMs&&flushed.stats.elapsedMs-disk.stats.elapsedMs<30000);
  assert.deepEqual(flushed,{...disk,stats:{...disk.stats,elapsedMs:flushed.stats.elapsedMs}});
  touch('map');unobstructed('map');touch('close');

  touch('openbay',3);await turn();assert.equal(adShown,1);assert.equal(audio.state,'suspended');
  closeAd({isEnded:false});await turn();
  assert.equal(game.view().adBusy,false);assert.equal(game.view().state.bays.length,3);
  assert.equal(audio.state,'running');
  touch('openbay',3);await turn();assert.equal(adShown,2);hide();
  if(system==='iOS'){needsGesture=true;show();}
  closeAd({isEnded:true});closeAd({isEnded:true});await turn();
  if(system==='Android')show();
  advance(16);
  if(system==='iOS'){
    assert.equal(audio.state,'suspended');
    needsGesture=false;interruptionEnd();
  }
  assert.equal(audio.state,'running');
  const beforeAudio=toneCount;advance(600);assert.ok(toneCount>beforeAudio,'music must schedule new notes');
  // 需要手势解锁音频的客户端可在下一次触碰时恢复。
  audio.state='interrupted';needsGesture=true;
  interruptionEnd();assert.equal(audio.state,'interrupted');touch('map');touch('close');
  assert.equal(audio.state,'running');
  assert.equal(game.view().adBusy,false);assert.equal(game.view().state.bays.length,4);
  assert.equal(stored.get('forest-bus-v3.run').state.bays.length,4);
  for(const id of route.slice(1)){advance(5000);touch('car',id);}
  advance(5000);advance(1500);
  assert.equal(game.view().panel?.name,'win');
  assert.equal(game.view().coffee.count,5);
  assert.equal(cloud.get('station'),'1','the station result is uploaded when play settles');
  assert.equal(cloud.get('stars'),'2');
  const official=JSON.parse(cloud.get('Station')).wxgame;
  assert.equal(official.score,1);
  assert.ok(Number.isInteger(official.update_time)&&Math.abs(Date.now()/1000-official.update_time)<10);
  assert.equal(settingsReads,2,'publishing a score does not request friend permissions');
  touch('home');touch('rank');
  assert.equal(cloud.get('station'),'1');assert.equal(cloud.get('stars'),'2');
  const row=(nickname,value)=>({openid:nickname==='本站玩家'?'本人':nickname,nickname,avatarUrl:'头像-'+nickname,KVDataList:[{key:'station',value}]});
  query.success({data:[row('本站玩家',cloud.get('station')),row('远站玩家','12'),row('旧记录','无成绩'),{nickname:'无记录'}]});
  assert.ok(words.includes('远站玩家')&&words.includes('12 站')&&words.includes('已通车 1 站'));
  assert.equal(words.filter(x=>x==='虚拟搭子').length,6);assert.equal(words.filter(x=>x==='好友').length,1);
  assert.equal(game.view().rankCanvas,shared);assert.ok(words.includes('本站玩家'));
  assert.ok(photos.includes('头像-本站玩家')&&photos.includes('头像-远站玩家'));assert.deepEqual(forbidden,[]);
  console.log(system+' profile passed capsule, ad outcomes, 30-second resume and open-data cloud fixture ranking.');
}
