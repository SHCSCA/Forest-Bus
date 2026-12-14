import assert from 'node:assert/strict';
import {surface,createCanvas,debounce} from './game-surface.mjs';
import {homeHud} from '../src/home-hud.mjs';
import {homeSubBarY} from '../src/board-layout.mjs';
import {solve} from '../src/generator.mjs';

const clock=Date.now,midnight=Date.parse('2026-12-14T16:00:00Z');
let now=midnight-1000,taps=0;
const ids=n=>Array.from({length:n},(_,i)=>i+1);
const screens=[
  [320,568,{safeArea:{top:20,bottom:568},menu:{left:224,top:26,right:312,bottom:58}}],
  [375,667,{}],
  [390,844,{safeArea:{top:47,bottom:810},menu:{left:296,top:51,right:382,bottom:83}}],
  [430,932,{safeArea:{top:59,bottom:898},menu:{left:335,top:63,right:422,bottom:95}}]
];

async function open([width,height,viewport],profile,cache){
  const g=surface({width,height,viewport,profile,kind:'wechat',overrides:cache?{cacheCanvas:createCanvas}:{}});
  g.tick(1900);await debounce();g.tick(1000);g.tick(4800);
  assert.equal(g.view().screen,'home');
  return g;
}
function touch(g,action,u=.5,v=.5){
  const b=g.target(action,'side');
  const x=b.x+b.w*u,y=b.y+b.h*v;
  assert.ok(g.point(x,y,'down'));
  assert.equal(g.view().press?.action,action);
  assert.ok(g.point(x,y,'up'));
  g.tick(260);taps++;
}
function entries(g){
  const s=g.view().stage,top=homeSubBarY(s);
  const [map,daily,hand,club,growth]=['map','daily','handBook','gameClub','growth'].map(a=>g.target(a,'side'));
  assert.ok(map.y+map.h<daily.y&&daily.y+daily.h<hand.y);
  for(const b of [daily,hand]){
    assert.equal(b.w,60);assert.equal(b.h,62);
    assert.ok(b.x>=0&&b.x+b.w<=66&&b.y>top+26&&b.y+b.h<=top+226.01,'不要遮住中央画面');
    assert.ok(b.y*s.scale>(s.menu?.bottom||0)&&b.y+b.h<s.h-s.bottom);
  }
  assert.ok(growth.y>club.y+club.h&&growth.x>=313&&growth.x+growth.w<=375);
}
async function checkScreen(screen,cache){
  const g=await open(screen,cache?{days:['2026-12-14'],oneHand:[1,2,3]}:{},cache);
  const initial=structuredClone(g.view().profile);
  assert.equal(g.view().heartReady,cache?1:0);
  entries(g);
  g.photo(screen[0]+'-'+(cache?'已完成':'新玩家'));
  // 图案、标题、底部状态及左右边缘都用真实 down/up，不能穿透到车站场景。
  for(const action of ['daily','handBook']){
    for(const [x,y] of [[.5,.21],[.5,.58],[.5,.88],[.04,.5],[.96,.5]]){
      touch(g,action,x,y);
      assert.equal(g.view().panel?.name,action==='daily'?'dailyIntro':'handBook');
      if(action==='daily'){
        assert.ok(g.target('dailyStart'));
        assert.equal(g.view().timer,null,'看说明时不能消耗倒计时');
      }else assert.ok(g.target('handStart',1));
      g.tap('close');g.tick(250);
      assert.equal(g.view().screen,'home');
      assert.equal(g.view().panel,null);
      assert.deepEqual(g.view().profile,initial);
    }
  }
  touch(g,'growth');
  assert.equal(g.view().panel.name,'growth');
  g.tap('close');g.tick(250);
  assert.deepEqual(g.view().profile,initial);
}
async function checkCache(){
  const g=await open(screens[1],{},false);
  const base=g.view(),direct=createCanvas(375,667).getContext('2d'),cached=createCanvas(375,667).getContext('2d');
  const texts=[];
  const draw=direct.fillText.bind(direct);
  direct.fillText=(t,...args)=>{texts.push(t);draw(t,...args);};
  let allocations=0,redraws=0;
  function cacheCanvas(w,h){
    allocations++;
    const sheet=createCanvas(w,h),ctx=sheet.getContext('2d'),clear=ctx.clearRect.bind(ctx);
    ctx.clearRect=(...args)=>{redraws++;clear(...args);};
    return sheet;
  }
  const profile=structuredClone(base.profile);
  function render(ticketStatus,handStatus,ready){
    texts.length=0;
    const a={...base,profile,heartReady:ready,hitboxes:[]},b={...a,cacheCanvas,hitboxes:[]};
    direct.clearRect(0,0,375,667);cached.clearRect(0,0,375,667);
    homeHud(direct,a,1);homeHud(cached,b,1);
    assert.ok(texts.includes(ticketStatus)&&texts.includes(handStatus),'首页文案与本地进度不符');
    const start=texts.indexOf('成长簿');
    assert.ok(start>=0);
    assert.equal(texts[start+1]===String(ready),ready>0,'可领取数量角标显示不符');
    assert.deepEqual(b.hitboxes,a.hitboxes);
    const pixels=c=>Buffer.from(c.getImageData(0,0,375,300).data);
    assert.ok(pixels(cached).equals(pixels(direct)),'缓存有裁切或状态未刷新');
  }
  render('首通20票起','答题集车皮',0);
  render('首通20票起','答题集车皮',0);
  assert.equal(redraws,1,'静止时应复用缓存');
  profile.days.push('2026-12-14');
  render('今日已完成','答题集车皮',0);
  profile.oneHand=ids(13);
  render('今日已完成','13/101 题',0);
  profile.oneHand=ids(101);
  render('今日已完成','全部答对',0);
  render('今日已完成','全部答对',25);
  render('今日已完成','全部答对',0);
  now=midnight;
  render('首通20票起','全部答对',0);
  assert.equal(allocations,1);
  assert.equal(redraws,7);
}
async function checkJourney(){
  now=midnight-1000;
  const g=await open(screens[1],{},true);
  for(let round=0;round<2;round++){
    touch(g,'daily');g.tap('dailyStart');
    assert.equal(g.view().timer.remaining,180000);
    const tickets=g.view().profile.tickets;
    for(const step of solve(g.view().level).route){
      g.tap('car',typeof step==='string'?step:step.id);g.tick(4200);
    }
    g.until(()=>g.view().panel?.name==='win');g.tick(260);
    const earned=g.view().profile.tickets-tickets;
    assert.ok(round?earned===0:earned>=20);
    assert.deepEqual(g.view().profile.days,['2026-12-14']);
    g.tap('home');g.tick(260);
  }
  touch(g,'handBook');g.tap('handStart',1);g.tap('car',g.view().hand.answer);
  g.tick(16000);g.tick(260);g.tap('close');g.tap('close');g.tick(260);
  assert.deepEqual(g.view().profile.oneHand,[1]);
  assert.equal(g.view().heartReady,1);
  const pixels=()=>Buffer.from(g.host.canvas.getContext('2d').getImageData(12,g.target('daily').y+46,48,12).data);
  const before=pixels();
  now=midnight;g.tick(1500);
  assert.ok(!before.equals(pixels()),'跨北京时间午夜后应刷新每日入口');
}
try{
  Date.now=()=>now;
  for(const screen of screens)for(const cache of [false,true])await checkScreen(screen,cache);
  await checkCache();
  await checkJourney();
}finally{Date.now=clock;}
console.log('四种首页尺寸直绘与缓存、'+taps+' 次整卡点击、首次和重复发车、答题进度、换日和成长簿角标验证通过。');
