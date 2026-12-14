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
  const b=g.target(action);
  assert.ok(b,'找不到按钮 '+action);
  const x=b.x+b.w*u,y=b.y+b.h*v;
  assert.ok(g.point(x,y,'down'));
  assert.equal(g.view().press?.action,action);
  assert.ok(g.point(x,y,'up'));
  g.tick(260);taps++;
}
function entries(g){
  const s=g.view().stage,top=homeSubBarY(s);
  const [map,hub,club,growth]=['map','challengeHub','gameClub','growth'].map(a=>g.target(a,'side'));
  assert.ok(map.y+map.h<hub.y&&hub.y===club.y&&map.x===hub.x);
  assert.ok(!g.target('daily')&&!g.target('handBook'));
  for(const b of [map,hub]){
    assert.equal(b.w,44);assert.equal(b.h,44);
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
  // 整卡响应；任何二级页均可退回挑战页，再回首页，不能穿透车站。
  for(const action of ['daily','handBook','growth']){
    for(const [x,y] of [[.5,.21],[.5,.58],[.5,.88],[.04,.5],[.96,.5]]){
      touch(g,'challengeHub',x,y);
      assert.equal(g.view().panel.name,'challengeHub');
      const rows=['daily','handBook','growth'].map(k=>g.target(k));
      for(const [i,r] of rows.entries()){
        assert.ok(r.h>=88&&r.x>=0&&r.x+r.w<=375&&r.y+r.h<g.view().stage.h-g.view().stage.bottom);
        if(i)assert.ok(r.y>rows[i-1].y+rows[i-1].h);
      }
      if(x===.5&&y===.21&&action==='daily')g.photo(screen[0]+'-挑战-'+(cache?'已完成':'新玩家'));
      touch(g,action,x,y);
      assert.equal(g.view().panel?.name,action==='daily'?'dailyIntro':action);
      if(action==='daily'){
        assert.ok(g.target('dailyStart'));
        assert.equal(g.view().timer,null,'看说明时不能消耗倒计时');
      }else if(action==='handBook'){
        assert.ok(g.target('handStart',1));
        g.tap('handBook',69);g.tick(240);
        assert.ok(g.target('handStart',69));
      }else assert.equal(g.view().panel.tab,1);
      g.tap('close');g.tick(250);
      assert.equal(g.view().panel.name,'challengeHub');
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
  function render(ready){
    texts.length=0;
    const a={...base,profile,heartReady:ready,hitboxes:[]},b={...a,cacheCanvas,hitboxes:[]};
    direct.clearRect(0,0,375,667);cached.clearRect(0,0,375,667);
    homeHud(direct,a,1);homeHud(cached,b,1);
    assert.ok(texts.includes('挑战')&&!texts.includes('每日加急')&&!texts.includes('一步解谜'));
    const start=texts.indexOf('成长簿');
    assert.ok(start>=0);
    assert.equal(texts[start+1]===String(ready),ready>0,'可领取数量角标显示不符');
    assert.deepEqual(b.hitboxes,a.hitboxes);
    const pixels=c=>Buffer.from(c.getImageData(0,0,375,300).data);
    assert.ok(pixels(cached).equals(pixels(direct)),'缓存有裁切或状态未刷新');
  }
  render(0);render(0);
  assert.equal(redraws,1,'静止时应复用缓存');
  profile.days.push('2026-12-14');
  render(0);
  profile.oneHand=ids(13);
  render(0);
  profile.oneHand=ids(101);
  render(0);
  assert.equal(redraws,1,'二级页进度不触发首页重绘');
  render(25);render(0);
  now=midnight;
  render(0);
  assert.equal(allocations,1);
  assert.equal(redraws,3);
}
async function checkJourney(){
  now=midnight-1000;
  const g=await open(screens[1],{},true);
  for(let round=0;round<2;round++){
    touch(g,'challengeHub');touch(g,'daily');g.tap('dailyStart');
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
  touch(g,'challengeHub');touch(g,'handBook');g.tap('handStart',1);g.tap('car',g.view().hand.answer);
  g.tick(16000);g.tick(260);g.tap('close');g.tap('close');g.tick(260);
  assert.deepEqual(g.view().profile.oneHand,[1]);
  assert.equal(g.view().heartReady,1);
  touch(g,'challengeHub');
  const row=g.target('daily');
  const pixels=()=>Buffer.from(g.host.canvas.getContext('2d').getImageData(145,row.y+row.h*.5+12,170,28).data);
  const before=pixels();
  now=midnight;g.tick(1500);
  assert.ok(!before.equals(pixels()),'跨北京时间午夜后应刷新每日入口');
}
async function checkProgress(){
  const expected=[
    [[],false,'再答对 5 道入门题领典藏车皮'],
    [[1,2,3,4,5,69,70],true,'再答对 6 道进阶题领典藏车皮'],
    [ids(101),false,'已集齐五款典藏车皮']
  ];
  for(const [oneHand,advanced,text] of expected){
    const g=await open(screens[2],{oneHand},true);
    const c=g.host.canvas.getContext('2d'),write=c.fillText.bind(c),texts=[];
    c.fillText=(s,...args)=>{texts.push(s);write(s,...args);};
    g.tap('challengeHub');g.tick(250);
    assert.ok(texts.includes(text));
    g.tap('handBook');
    assert.equal(g.view().panel.advanced,advanced);
    g.tap('close');assert.equal(g.view().panel.name,'challengeHub');
    assert.deepEqual(g.view().profile.oneHand,oneHand);
  }
  now=midnight-1000;
  const g=await open(screens[0],{},false);
  g.tap('challengeHub');g.tap('daily');g.tap('dailyStart');g.tick(42250);
  g.tap('pause');g.tick(400);g.tap('pauseHome');
  const c=g.host.canvas.getContext('2d'),write=c.fillText.bind(c),texts=[];
  c.fillText=(s,...args)=>{texts.push(s);write(s,...args);};
  for(const action of ['challengeHub','daily']){
    texts.length=0;g.tap(action);g.tick(1200);
    assert.ok(texts.some(t=>t.includes('继续调度')&&t.includes('02:18')));
    assert.equal(g.view().dailyResume.remaining,137750);
  }
  texts.length=0;now=midnight;g.tick(1200);
  assert.equal(g.view().dailyResume,null);
  assert.ok(texts.some(t=>t.includes('03:00'))&&!texts.some(t=>t.includes('02:18')));
}
try{
  Date.now=()=>now;
  for(const screen of screens)for(const cache of [false,true])await checkScreen(screen,cache);
  await checkCache();
  await checkJourney();
  await checkProgress();
}finally{Date.now=clock;}
console.log('四种首页尺寸直绘与缓存、'+taps+' 次整卡点击、首次和重复发车、答题进度、换日和成长簿角标验证通过。');
