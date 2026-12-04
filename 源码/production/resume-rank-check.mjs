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
const first=launch(disk);
assert.equal(first.authorizations(),0);
first.tap('play');
for(const id of cases[1].route.slice(0,2)){first.tap('car',id);first.tick(5000);}
assert.equal(first.game.view().state.moves,2);assert.equal(first.game.view().state.status,'playing');
const before=structuredClone(first.game.view().state);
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
const host=wechatHost(wx,{});
assert.equal(requested,0);host.ranks(true,info);assert.equal(requested,1);
assert.equal(messages.at(-1).permission,'available');permission=false;host.ranks(true,info);
assert.equal(messages.at(-1).permission,'denied');assert.equal(requested,1);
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

