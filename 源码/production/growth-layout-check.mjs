import assert from 'node:assert/strict';
import {growthView} from '../src/growth-model.mjs';
import {render} from '../src/paint.mjs';
import {surface,createCanvas,debounce} from './game-surface.mjs';

const screens=[
  {width:320,height:568,viewport:{safeArea:{top:20,bottom:568},menu:{left:224,top:26,right:312,bottom:58}}},
  {width:375,height:667},
  {width:390,height:844,viewport:{safeArea:{top:47,bottom:810},menu:{left:296,top:51,right:382,bottom:83}}},
  {width:430,height:932,viewport:{safeArea:{top:59,bottom:898},menu:{left:335,top:63,right:422,bottom:95}}}
];
const ids=n=>Array.from({length:n},(_,i)=>i+1);
function history(n){
  const weeks=Object.fromEntries(ids(n).map(i=>[
    new Date(Date.UTC(2026,11,14)-(i-1)*604800000).toISOString().slice(0,10),
    i%2?['s1','s2','s3']:['h69','h70','h71']
  ]));
  return {weeks,honorOn:true};
}
// 中档只有猫头鹰满心，可检出切换后沿用了别的伙伴的礼物或状态。
const cases=[
  {name:'初见',hearts:[0,0,0,0,0],pages:0,tier:0,worn:0,profile:{}},
  {name:'途中',hearts:[3,3,3,4,5],pages:3,tier:2,worn:1,profile:{
    cleared:ids(51),oneHand:[...ids(16),...ids(33).map(i=>i+68)],tickets:45,growth:{...history(4),tier:1}
  }},
  {name:'满心',hearts:[5,5,5,5,5],pages:5,tier:3,worn:3,profile:{
    cleared:ids(200),oneHand:ids(101),tickets:123,growth:history(12),
    skins:{unlocked:['candy','crown'],equippedByColor:{yellow:'candy',all:'crown'}}
  }}
];

const ctx=createCanvas(375,950).getContext('2d'),texts=[],print=ctx.fillText.bind(ctx);
ctx.fillText=(value,...args)=>{texts.push(String(value));return print(value,...args);};
let taps=0,gifts=0,colors=0;
async function exercise(screen,entry){
  const title=screen.width+'×'+screen.height+' '+entry.name+' ';
  const g=surface({...screen,kind:'wechat',profile:structuredClone(entry.profile)});
  // 首页首次缩放提示会自行记一次偏好，等它结束后再开始监测。
  g.tick(1800);await debounce();g.tick(1000);g.tick(4800);
  assert.equal(g.view().screen,'home');
  const disk=structuredClone(g.memory),profile=structuredClone(g.view().profile),model=growthView(profile);
  assert.deepEqual(model.partners.map(a=>a.level),entry.hearts);
  assert.equal(model.milestones.filter(a=>a.done).length,entry.pages);
  assert.equal(model.honorLevel,entry.tier);
  assert.equal(model.wornTier,entry.worn);
  const save=g.host.set,writes=[];
  g.host.set=function(key,value){writes.push(key);return save.call(this,key,value);};
  function unchanged(){
    assert.deepEqual(writes,[],title+'查看成长簿不应写入存档');
    assert.deepEqual(g.view().profile,profile,title+'奖励、好感、收藏及穿戴应保持不变');
    assert.deepEqual(g.memory,disk,title+'主备、进度和历史应保持不变');
  }
  function bounds(b){
    const s=g.view().stage,{scale,menu,safeArea}=s;
    const x=b.x*scale+s.x,y=b.y*scale+s.y,x2=x+b.w*scale,y2=y+b.h*scale;
    const tag=title+b.action+' '+b.value;
    assert.ok(x>=0&&x2<=screen.width+.01&&y>=(safeArea?.top||0)-.01&&y2<=screen.height-s.bottom*scale+.01&&x2>x&&y2>y,tag+' 超出安全区');
    if(menu)assert.ok(x2<=menu.left||x>=menu.right||y>=menu.bottom||y2<=menu.top,tag+' 与微信胶囊重叠');
  }
  function boxes(){
    texts.length=0;
    const hits=render(ctx,g.view(),g.host.load);
    hits.forEach(bounds);
    return hits;
  }
  function press(b){
    assert.ok(b,title+'缺少可点区域');
    bounds(b);
    const {x,y,w,h,action,value}=b,cx=x+w/2,cy=y+h/2;
    assert.equal(g.point(cx,cy,'down'),true,title+action);
    const hit=g.view().press;
    assert.deepEqual([hit?.action,hit?.value,hit?.x,hit?.y],[action,value,x,y],title+'点击中心被别的控件拦截');
    assert.equal(g.point(cx,cy,'up'),true,title+action);
    g.tick(510);taps++;
    unchanged();
  }
  function tap(action,value){
    const box=g.target(action,value);
    assert.ok(box,title+'缺少入口 '+action+' '+(value??''));
    press(box);
  }
  function page(tab){
    const p=g.view().panel;
    assert.equal(p?.name,'growth');
    assert.equal(p.tab,tab);
    for(let i=0;i<4;i++)assert.ok(g.target('growthTab',i),title+'缺少页签 '+i);
    return boxes();
  }
  tap('growth');
  page(0);
  for(const i of [1,2,3,4,0]){
    const a=model.partners[i];
    // 大图和小头像共用 friend，分别按真实绘制位置测试，不能重复点到同一块。
    const portraits=page(0).filter(b=>b.action==='friend'&&b.value===i);
    assert.equal(portraits.length,1);
    press(portraits[0]);
    assert.equal(g.view().panel.friend,i);
    const current=page(0).filter(b=>b.action==='friend'&&b.value===i).sort((a,b)=>b.w-a.w);
    assert.ok(current.length===2&&current[0].w>current[1].w,title+'缺少伙伴大图或头像热区');
    assert.ok(texts.some(t=>t.includes(a.name)),title+a.name);
    const reply=!!g.view().panel.reply,calls=g.trace.filter(e=>e.kind==='call').length;
    press(current[0]);
    assert.equal(g.view().panel.friend,i);
    assert.equal(g.view().panel.reply,!reply,title+a.name+'未回应');
    const voices=g.trace.filter(e=>e.kind==='call');
    assert.ok(voices.length>calls&&voices.at(-1).key.startsWith(a.color),title+a.name+'未回应对应叫声');
    const full=entry.hearts[i]===5;
    const entries=page(0).filter(b=>b.action==='giftOpen').sort((x,y)=>x.y-y.y);
    assert.equal(entries.length,full?1:0,title+a.name+'满心纪念入口不符');
    const claim=g.target('heartClaim',a.color);
    assert.equal(!!claim,a.claimable>0,title+'领奖条件与心数不符');
    const car=g.target('friendCar',i);
    assert.ok(car&&car.y+car.h<=g.view().stage.dock,title+'需保留独立专属车入口');
    assert.ok(texts.includes(a.keepsake),title+'伙伴礼物不符');
    if(full)assert.ok(entries[0].y+entries[0].h<=claim.y&&car.x+car.w<=entries[0].x,'纪念卡、专属车和领奖按钮不可重叠');
    for(const [index,box] of entries.entries()){
      assert.equal(box.value,i);
      press(box);gifts++;
      assert.equal(g.view().panel.gift,true);
      const card=page(0);
      assert.ok(!card.some(b=>b.action==='friend'||b.action==='giftOpen'),'纪念卡不能穿透到背面的伙伴页');
      assert.ok(texts.some(t=>t.includes(a.keepsake)),title+'未显示对应纪念品 '+a.keepsake);
      if(!index&&entry.name==='满心')g.photo(screen.width+'-纪念卡-'+a.color);
      assert.ok(g.target('giftClose'));
      tap(index?'close':'giftClose');page(0);
      assert.equal(g.view().panel.gift,false);
      assert.equal(g.view().panel.friend,i);
      assert.equal(g.target('giftClose'),undefined);
    }
  }
  if(entry.name==='满心')g.photo(screen.width+'-伙伴');
  tap('growthTab',1);page(1);
  assert.ok(texts.includes(model.weekly.name));
  if(entry.name==='满心')g.photo(screen.width+'-周主题');
  tap('growthTab',2);page(2);
  assert.equal(g.view().panel.stop,Math.max(0,entry.pages-1));
  for(let i=0;i<5;i++){
    tap('growthStop',i);page(2);
    assert.equal(g.view().panel.stop,i);
    assert.ok(texts.includes(model.milestones[i].name));
  }
  if(entry.name==='满心')g.photo(screen.width+'-纪念册');
  tap('growthTab',3);page(3);
  assert.equal(g.view().panel.tier,entry.worn||1);
  const chirps=g.trace.filter(e=>e.kind==='call').length;
  for(const tier of [1,2,3]){
    tap('honorTier',tier);page(3);
    assert.equal(g.view().panel.tier,tier);
    assert.ok(texts.includes(model.honors[tier-1].name));
    assert.equal(Boolean(g.target('honorWear')),tier<=entry.tier);
    for(const i of [1,2,3,4,0]){
      tap('friend',i);colors++;
      assert.equal(g.view().panel.friend,i);
      assert.equal(g.view().panel.tier,tier);
      assert.equal(g.view().honor,entry.worn);
    }
  }
  assert.equal(g.trace.filter(e=>e.kind==='call').length,chirps,'荣誉试色不应触发伙伴互动');
  if(entry.name==='满心')g.photo(screen.width+'-荣誉车衣');
  tap('growthTab',0);page(0);
  tap('close');
  assert.equal(g.view().panel,null);
  assert.ok(g.target('growth'));
  await debounce();
  unchanged();
}
for(const screen of screens)for(const entry of cases)await exercise(screen,entry);
assert.equal(gifts,screens.length*6);
assert.equal(colors,screens.length*cases.length*3*5);
console.log('成长簿 '+screens.length+' 种屏幕 × '+cases.length+' 档进度，'+taps+' 次触控、'+gifts+' 次满心纪念、'+colors+' 次荣誉切色，存档零写入。');
