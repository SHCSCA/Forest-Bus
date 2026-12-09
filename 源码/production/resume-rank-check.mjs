import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {rankAnchor,rankBoard} from '../src/rank-model.mjs';
import {wechatHost} from '../src/platform.mjs';
import {createImageCache} from '../src/image-cache.mjs';
import {createSaveSession} from '../src/save-session.mjs';
import {releaseConfig,wechatAssetPath} from '../src/release-config.mjs';
import {storageBytes} from '../src/save-run.mjs';

const require=createRequire(import.meta.url);
const {createCanvas}=require('@napi-rs/canvas');
const root=path.resolve(process.argv[2]||'dist','微信小游戏');
const entry=path.join(root,'game.js'),requireGame=createRequire(entry);
const code=fs.readFileSync(entry,'utf8').replace('modules.game.createGame(modules.platform.wechatHost',
  'globalThis.game=modules.game.createGame(modules.platform.wechatHost');
const cases=JSON.parse(fs.readFileSync(new URL('levels.json',import.meta.url)));
const turn=()=>new Promise(r=>setImmediate(r));
function launch(disk, config={},overrides={}) {
  const canvas=createCanvas(375,806),words=[];
  const ctx=canvas.getContext('2d'),draw=ctx.fillText.bind(ctx);
  ctx.fillText=(s,...args)=>{words.push(String(s));draw(s,...args);};
  let frame,down,up,hide,now=0,authorizations=0;
  const wx={createCanvas:()=>canvas,createImage:()=>({}),getWindowInfo:()=>({windowWidth:375,windowHeight:806,pixelRatio:1}),
    getStorageSync:k=>structuredClone(disk.get(k)),setStorageSync:(k,v)=>disk.set(k,structuredClone(v)),
    onHide:fn=>{hide=fn;},onShow(){},onTouchStart:fn=>{down=fn;},onTouchEnd:fn=>{up=fn;},
    getSetting(){authorizations++;},authorize(){authorizations++;},...overrides};
  const box={wx,GameGlobal:{performance:{now:()=>now},requestAnimationFrame(fn){frame=fn;}},
    require:id=>id==='./settings.js'?config:requireGame(id),setTimeout,clearTimeout,console};
  new vm.Script(code).runInNewContext(box);
  const tick=(ms=20)=>{now+=ms;words.length=0;frame();};
  function tap(action,value) {
    const boxHit=box.game.targets().find(b=>b.action===action&&(value===undefined||b.value===value));
    assert.ok(boxHit,action+' '+value);
    const e={changedTouches:[{identifier:7,clientX:boxHit.x+boxHit.w/2,clientY:boxHit.y+boxHit.h/2}]};
    down(e);up(e);tick();
  }
  tick(1600);
  return {game:box.game,tick,tap,hide:()=>hide(),words,authorizations:()=>authorizations};
}
const disk=new Map([['forest-bus-v3.progress',{next:2,cleared:[1],tickets:37}]]);
const uploads=[];
const single=launch(structuredClone(disk),{},{
  setUserCloudStorage(){uploads.push('unexpected write');},
  getOpenDataContext(){uploads.push('unexpected friend context');}
});
single.tap('rank');
assert.equal(single.game.view().panel.mode,'local');
const personal=single.game.view().panel.board;
assert.equal(personal.station,1);assert.equal(personal.identity.stars,3);
assert.equal(single.words.filter(word=>word==='虚拟搭子').length,7);
for(let station=0;station<=200;station++){
  const board=rankBoard([],{station,maxStop:200},'local');
  const stops=board.rows.filter(row=>!row.self).map(row=>row.station);
  assert.equal(new Set(stops).size,7);
  assert.ok(stops.every(n=>Number.isInteger(n)&&n>=0&&n<=200));
  if(station>0)assert.ok(stops.some(n=>n<station));
  if(station<200)assert.ok(stops.some(n=>n>station));
}
single.tap('close');single.tap('play');
for(const id of cases[1].route){single.tap('car',id);single.tick(5000);}
single.tick(1500);
assert.equal(single.game.view().panel.name,'win');
single.tap('home');single.tap('rank');
assert.equal(single.game.view().panel.board.station,2);
assert.deepEqual(single.game.view().panel.board.rows.filter(row=>!row.self),personal.rows.filter(row=>!row.self));
assert.ok(single.game.view().panel.board.myRank<personal.myRank);
assert.equal(single.authorizations(),0);assert.deepEqual(uploads,[]);
const first=launch(disk,{friendRanking:true},{
  setUserCloudStorage(options){uploads.push(options);}
});
assert.equal(uploads.length,1);
const restoredScore=Object.fromEntries(uploads[0].KVDataList.map(({key,value})=>[key,value]));
assert.equal(restoredScore.station,'1');
assert.equal(restoredScore.stars,'3');
assert.equal(JSON.parse(restoredScore.Station).wxgame.score,1);
first.tick(3000);assert.equal(uploads.length,1,'Home frames must not repeat cold-start reporting');
uploads[0].complete();
assert.equal(first.authorizations(),0);
first.tap('play');
for(const id of cases[1].route.slice(0,2)){first.tap('car',id);first.tick(5000);}
assert.equal(first.game.view().state.moves,2);assert.equal(first.game.view().state.status,'playing');
const before=structuredClone(first.game.view().state);
// A postcard and a challenge opened over an existing main-line save.
const visitDisk=structuredClone(disk),cards=[],packs=[];
let reenter,friendMenu,timeline,menus;
const visit=launch(visitDisk,{},{
  getLaunchOptionsSync:()=>({query:{memory:'200'}}),
  onShow:fn=>{reenter=fn;},
  onShareAppMessage:fn=>{friendMenu=fn;},onShareTimeline:fn=>{timeline=fn;},
  showShareMenu:opts=>{menus=opts.menus;},shareAppMessage:payload=>cards.push(payload),
  loadSubpackage:opts=>{packs.push(opts.name);opts.success();}
});
assert.deepEqual(Array.from(menus),['shareAppMessage','shareTimeline']);
assert.equal(visit.game.view().panel.received,true);
assert.equal(timeline().query,'memory=200');
visit.tap('share');assert.equal(cards.at(-1).query,'memory=200');
await turn();assert.ok(packs.includes('gallery'));
assert.ok(!visit.game.view().profile.memories.includes(200));
visit.tap('play');assert.deepEqual(structuredClone(visit.game.view().state),before);
const target={pk:'1',stop:'2',stars:'3',uses:'0',sec:'666'};
reenter({query:target});visit.tick();
assert.equal(visit.game.view().level.id,2);assert.equal(visit.game.view().practice,true);
for(const id of cases[1].route){visit.tap('car',id);visit.tick(5000);}
visit.tick(1500);
assert.equal(visit.game.view().panel.comparison,'打破了好友纪录');
assert.equal(visit.game.view().profile.tickets,37);
assert.deepEqual(visit.game.view().profile.cleared,[1]);
visit.tap('share');assert.match(cards.at(-1).query,/^pk=1&stop=2&stars=3&uses=0&sec=\d+$/);
assert.equal(friendMenu().query,cards.at(-1).query);
visit.tap('home');visit.tap('play');assert.deepEqual(structuredClone(visit.game.view().state),before);
// The ordinary share shown on the home and rank screens must route just like the title promises.
const clear125=Array.from({length:125},(_,i)=>i+1);
let homeMenu,rankCard;
const sender=launch(new Map([['forest-bus-v3.progress',{next:126,cleared:clear125}]]),{},{
  onShareAppMessage:fn=>{homeMenu=fn;},shareAppMessage:value=>{rankCard=value;}
});
assert.equal(homeMenu().query,'from=station&stop=125');
sender.tap('rank');sender.tap('share');
assert.match(rankCard.title,/第 125 站/);
assert.equal(rankCard.imageUrl,'assets/share/sakura.jpg');
for(const [stop,route] of [[1,'lake'],[100,'lake'],[101,'sakura'],[130,'sakura'],[150,'sakura'],[151,'rain'],[200,'rain']]){
  let getCard;
  launch(new Map(),{},{getLaunchOptionsSync:()=>({query:{from:'station',stop:String(stop)}}),
    onShareAppMessage:fn=>{getCard=fn;}});
  assert.equal(getCard().imageUrl,'assets/share/'+route+'.jpg');
  assert.ok(fs.existsSync(path.join(root,getCard().imageUrl)));
}
const sharedStationQuery=Object.fromEntries(new URLSearchParams(rankCard.query));
const newcomer=launch(new Map(),{},{getLaunchOptionsSync:()=>({query:sharedStationQuery})});
assert.equal(newcomer.game.view().screen,'game');
assert.equal(newcomer.game.view().level.id,125);
assert.equal(newcomer.game.view().practice,true);
assert.equal(newcomer.game.view().profile.next,1);
assert.equal(newcomer.game.view().profile.cleared.length,0);
let posterUi,albumWrites=0;
const photoCanvas=createCanvas(375,806);
photoCanvas.toTempFilePath=opts=>opts.success({tempFilePath:'wxfile://tmp/station.png'});
const posterGame=launch(new Map(),{},{
  createCanvas:()=>photoCanvas,loadSubpackage:opts=>opts.success(),
  showShareImageMenu(opts){posterUi=opts;opts.success();},
  saveImageToPhotosAlbum(){albumWrites++;}
});
posterGame.tap('worldPanel');posterGame.tap('worldPoster');await turn();
assert.equal(posterUi.path,'wxfile://tmp/station.png');assert.equal(albumWrites,0);
assert.equal(posterGame.game.view().panel.name,'world');assert.equal(posterGame.game.view().posterMode,false);
for(const query of [{from:'station'},{from:'station',stop:'201'},{memory:'199'},{...target,stop:'201'},{...target,sec:'NaN'}]){
  assert.equal(launch(new Map(),{},{getLaunchOptionsSync:()=>({query})}).game.view().panel,null);
}
const second=launch(disk);
assert.ok(second.words.includes('继续 · 第 2 站'));
second.tap('play');assert.deepEqual(structuredClone(second.game.view().state),before);
assert.equal(second.game.view().profile.tickets,37);second.hide();
const third=launch(disk);third.tap('play');assert.deepEqual(structuredClone(third.game.view().state),before);
const local=structuredClone(disk.get('forest-bus-v3.snapshot-v1'));
let cloudCalls=0;
const offline=launch(disk,{cloudEnvId:'旧版遗留配置'},{cloud:{
  init(){cloudCalls++;},callFunction(){cloudCalls++;}}});
offline.tap('play');assert.equal(cloudCalls,0);assert.equal(offline.authorizations(),0);
assert.deepEqual(structuredClone(offline.game.view().state),before);
const longRun=structuredClone(local.run);longRun.history=Array(120).fill(longRun.state);
const save=createSaveSession({kind:'web',get:()=>null,set(){return true;}},120);
save.field('run',longRun);
assert.equal(save.disk.run.history.length,releaseConfig.historyLimit);
assert.ok(storageBytes(save.disk.run)<=releaseConfig.runBytes);

const info={station:4,maxStop:120,anchor:{day:'2026-11-28',station:4},selfId:'me'};
for(const n of [0,1,6,7,8,12]) {
  const real=Array.from({length:n},(_,i)=>({id:'f'+i,name:'同玩'+i,station:9+i}));
  const board=rankBoard([...real,{id:'me',station:2,name:'本人'}],info);
  assert.equal(board.rows.length,8);
  assert.equal(board.rows.filter(p=>p.real).length,Math.min(n+1,8));
  assert.equal(board.rows.filter(p=>!p.real).length,Math.max(0,7-n));
  if(n>=8)assert.equal(board.myRank,n+1);
}
const cold=rankBoard([],info),after=rankBoard([],{...info,station:5});
assert.ok(after.myRank<cold.myRank);
assert.deepEqual(after.rows.filter(x=>!x.real).map(p=>[p.id,p.station]),cold.rows.filter(x=>!x.real).map(p=>[p.id,p.station]));
for(const [mode,fragment] of [['denied','可随时开启好友榜'],['failed','暂未载入'],['web','本机试玩']])assert.ok(rankBoard([],info,mode).subtitle.includes(fragment));
const peers=[{id:'me',station:4,name:'me'},{id:'friend',station:5,name:'同分好友'}];
const mixed=rankBoard(peers,info);
assert.ok(mixed.rows.findIndex(p=>p.id==='friend')<mixed.rows.findIndex(p=>!p.real&&p.station===5));
const saved=new Map(),adapter={get:k=>saved.get(k),set:(k,v)=>saved.set(k,v)};
assert.equal(rankAnchor(adapter,4,Date.UTC(2026,8,10,15,50)).station,4);
assert.equal(rankAnchor(adapter,9,Date.UTC(2026,8,10,15,59)).station,4);
assert.equal(rankAnchor(adapter,9,Date.UTC(2026,8,10,16,1)).station,9);

let permission,requested=0;const messages=[];
const wx={createCanvas:()=>({}),getOpenDataContext:()=>({canvas:{},postMessage:m=>messages.push(m)}),
  getSetting:({success})=>success({authSetting:{'scope.WxFriendInteraction':permission}}),
  authorize:({success})=>{requested++;permission=true;success();}};
const host=wechatHost(wx,{},{friendRanking:true});
assert.equal(requested,0);host.ranks(true,info);assert.equal(requested,1);
assert.equal(messages.at(-1).permission,'available');permission=false;host.ranks(true,info);
assert.equal(messages.at(-1).permission,'denied');assert.equal(requested,1);
const writes=[];
const reporter=wechatHost({...wx,setUserCloudStorage:options=>writes.push(options)},{},{friendRanking:true});
for(const station of [5,6,7])reporter.publishRank(station,station*3);
assert.equal(writes.length,1,'Wait for the previous station write before sending a newer score');
writes[0].complete();
assert.equal(writes.length,2);
const latest=Object.fromEntries(writes[1].KVDataList.map(({key,value})=>[key,value]));
assert.equal(latest.station,'7');assert.equal(latest.stars,'21');assert.equal(JSON.parse(latest.Station).wxgame.score,7);
writes[1].fail({errMsg:'模拟排行榜断网'});writes[1].complete();
reporter.publishRank(7,21);assert.equal(writes.length,3,'The next report retries a failed score');
const calls=[];let now=0,finish,fail;
const imageHost=wechatHost({createCanvas:()=>({}),createImage:()=>({width:8,height:8}),
  loadSubpackage:opts=>{calls.push(opts.name);finish=opts.success;fail=opts.fail;}},{performance:{now:()=>now}});
const art=createImageCache(imageHost),photo='album/01.webp',decor='decor/18.webp';
assert.equal(art('scenes/home.webp').src,wechatAssetPath('scenes/home.webp'));assert.deepEqual(calls,[]);
assert.equal(art(photo),null);assert.equal(art(decor),null);assert.deepEqual(calls,['gallery']);
fail(new Error('测试分包断网'));await turn();now+=releaseConfig.imageRetryMs+1;
art(photo);art(decor);finish();await turn();
assert.deepEqual(calls,['gallery','gallery']);assert.equal(art(photo).src,wechatAssetPath(photo));assert.equal(art(decor).src,wechatAssetPath(decor));
console.log('编译包正常入口通过：第 2 站两步后强杀与切后台续玩、历史限长、0 至 12 位好友、同分优先、当日反超、按需授权、图片分包断网重试。');

