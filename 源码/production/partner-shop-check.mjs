import assert from 'node:assert/strict';
import {colors} from '../src/core.mjs';
import {growthView} from '../src/growth-model.mjs';
import {busSkins} from '../src/skins.mjs';
import {surface,createCanvas,debounce} from './game-surface.mjs';

const key='snapshot-v1',ids=n=>Array.from({length:n},(_,i)=>i+1);
const cars=['枫糖野餐车','云朵咖啡车','蜂蜜邮差车','柚香温泉车','月光书屋车'];
const screens=[
  {width:320,height:568,viewport:{safeArea:{top:20,bottom:568},menu:{left:224,top:26,right:312,bottom:58}}},
  {width:375,height:667},
  {width:390,height:844,viewport:{safeArea:{top:47,bottom:810},menu:{left:296,top:51,right:382,bottom:83}}}
];
async function shop(screen,options){
  const g=surface({...screen,...options,kind:'wechat',overrides:{cacheCanvas:createCanvas}});
  const c=g.host.canvas.getContext('2d'),labels=[],fill=c.fillText.bind(c);
  c.fillText=(s,...args)=>{labels.push(String(s));fill(s,...args);};
  function frame(){labels.length=0;g.tick(360);}
  function press(action,value){
    const b=g.target(action,value),s=g.view().stage;
    const title=[screen.width,action,value,g.view().panel?.name].join(' ');
    assert.ok(b,'未找到 '+title);
    assert.ok(b.x>=0&&b.x+b.w<=375.01&&b.y>=0&&b.y+b.h<=s.h-s.bottom+.01,'安全区 '+title);
    g.tap(action,value,'down');g.tap(action,value,'up');frame();
  }
  g.tick(1800);await debounce();g.tick(1000);g.tick(4800);
  press('shop','dock');press('shopTab','skins');await debounce();frame();
  return {...g,press,labels};
}

function checkList(g,index){
  const {profile,panel,stage}=g.view(),color=colors[index];
  assert.deepEqual([panel.name,panel.tab,panel.color||'red'],['shop','skins',color]);
  const body=busSkins.filter(s=>s.color===color);
  const ordinary=busSkins.filter(s=>s.color&&profile.skins.unlocked.includes(s.id));
  const partners=growthView(profile).partners,partner=partners[index];
  const total=ordinary.filter(d=>d.color===color).length+Number(partner.skinOwned);
  const caption=g.labels.join('|').replaceAll(' ','');
  assert.ok(g.labels.includes(cars[index]),'本色列表缺少伙伴车名 '+cars[index]);
  for(const design of body)assert.ok(g.labels.includes(design.name),'本色列表缺少 '+design.name);
  assert.ok(caption.includes('已收集'+total+'/4'),caption);
  assert.ok(caption.includes('常规'+ordinary.length+'/15'),caption);
  assert.ok(caption.includes('伙伴'+partners.filter(p=>p.skinOwned).length+'/5'),caption);
  if(partner.level<5)assert.ok(caption.includes('好感'+partner.level+'/5心'),caption);
  assert.equal(partners[3].value,ordinary.length,'伙伴与联名不得计入水豚的常规车皮任务');
  const rows=[...body.map(d=>g.target('previewSkin',d.id)),g.target('friendCar',index)];
  assert.equal(rows.length,4);
  for(const box of rows){
    assert.ok(box&&box.w>200&&box.h>=44,'应可点整行预览');
    assert.ok(box.y+box.h<=stage.dock+.01,'末行与底部入口重叠');
  }
  rows.sort((a,b)=>a.y-b.y);
  for(let i=1;i<rows.length;i++)assert.ok(rows[i-1].y+rows[i-1].h<=rows[i].y,'相邻车皮重叠');
  for(const link of [g.target('previewSkin','crown'),g.target('growth',3)]){
    assert.ok(link&&link.y>=rows.at(-1).y+rows.at(-1).h,'联名和荣誉应独立显示');
    assert.ok(link.y+link.h<=stage.h-stage.bottom+.01);
  }
  assert.equal(!!g.target('friendWear',color),partner.skinOwned);
  assert.equal(!!g.target('heartClaim',color),partner.level===5&&!partner.skinOwned);
}

const early={next:12,tickets:276,cleared:ids(11),stars:Object.fromEntries(ids(11).map(n=>[n,n===1?3:1])),
  skins:{unlocked:['trail-red'],equippedByColor:{red:'trail-red'}},hearts:{claimed:{red:2},worn:{}}};
for(const screen of screens){
  const g=await shop(screen,{profile:structuredClone(early)});
  assert.equal(growthView(g.view().profile).partners[0].level,2);
  const old=structuredClone(g.view().profile);
  for(const [i,color] of colors.entries()){
    g.press('skinColor',color);
    checkList(g,i);
    g.press('friendCar',i);
    assert.equal(g.view().panel.friend,i);
    assert.ok(g.labels.includes(cars[i]));
    assert.ok(!g.target('friendWear')&&!g.target('heartClaim'));
    g.press('compareSeats');g.press('compareDir');
    g.press('close');checkList(g,i);
    g.press('friendCar',i);
    assert.ok(g.labels.includes('去看'+growthView(old).partners[i].name+'的好感进度'));
    // 顶部「伙伴」页签与底部按钮共用 growthTab 0，按底部坐标点按才能验证真实引导。
    for(const phase of ['down','up'])g.point(187.5,g.view().stage.dock+23,phase);
    g.tick(360);
    const p=g.view().panel;
    assert.deepEqual([p.name,p.friend,p.tab,p.carPage],['growth',i,0,false]);
    assert.ok(g.labels.includes(cars[i])&&g.target('friendCar',i));
    g.press('close');checkList(g,i);
  }
  g.press('previewSkin','crown');g.press('close');checkList(g,4);
  g.press('growth',3);assert.equal(g.view().panel.tab,3);
  g.press('close');checkList(g,4);
  g.press('close');g.press('growth');
  for(const i of [0,4]){
    g.press('friend',i);g.press('friendCar',i);
    assert.ok(g.view().panel.carPage&&g.labels.includes(cars[i]));
    g.press('close');
    const p=g.view().panel;
    assert.equal(p.name,'growth');
    assert.ok(!p.carPage&&p.friend===i&&g.target('friendCar',i),'从成长簿打开时应返回原伙伴页');
  }
  g.press('close');assert.equal(g.view().panel,null);
  assert.deepEqual(g.view().profile,old,'切换颜色、预览和返回均不改进度');
}

const profile={next:200,cleared:ids(200),oneHand:ids(101),tickets:276,hearts:{claimed:{red:2},worn:{}},
  skins:{unlocked:busSkins.map(d=>d.id),equippedByColor:{...Object.fromEntries(colors.map(c=>[c,'trail-'+c])),all:'crown'}}};
// 从商店补领同样遵守库存限制，任何一种券放不下都必须保留整批奖励。
const blocked=await shop(screens[1],{profile:{...structuredClone(profile),supplies:{magnet:10000}}});
const prior=structuredClone(blocked.view().profile);
blocked.press('heartClaim','red');
assert.deepEqual(blocked.view().profile,prior);
assert.match(blocked.view().toast,/已满/);
assert.ok(blocked.target('heartClaim','red')&&!blocked.target('friendWear','red'));
const g=await shop(screens[0],{profile});
for(const [i,color] of colors.entries()){
  g.press('skinColor',color);checkList(g,i);
  const expected=structuredClone(g.view().profile);
  g.press('heartClaim',color);
  assert.deepEqual([g.view().panel.friend,g.view().panel.receipt.skin],[i,true]);
  if(i===0){g.press('friendCar',i);assert.ok(g.target('friendWear',color));}
  g.press('close');
  expected.hearts.claimed[color]=5;
  if(i!==0){expected.tickets+=20;expected.supplies.undo++;}
  for(const item of ['shuffle','magnet','bay'])expected.supplies[item]++;
  assert.deepEqual(g.view().profile,expected,'只补发未领取的心级奖励');
  assert.deepEqual(g.memory.get(key),g.memory.get(key+'-backup'));
  assert.deepEqual(g.memory.get(key).progress,expected);
  checkList(g,i);
  for(const on of [true,false,true]){
    g.press('friendWear',color);
    if(on)expected.hearts.worn[color]=true;else delete expected.hearts.worn[color];
    assert.deepEqual(g.view().profile,expected,'穿脱伙伴车不覆盖普通车或其他颜色');
    checkList(g,i);
  }
}
const snapshot=structuredClone(g.memory.get(key));
assert.deepEqual(snapshot,g.memory.get(key+'-backup'));
assert.deepEqual(g.memory.get(key+'-hearts'),g.memory.get(key+'-hearts-backup'));
assert.deepEqual(g.memory.get(key+'-hearts').progress.hearts,snapshot.progress.hearts);
g.press('close');assert.equal(g.view().panel,null);
const reloaded=await shop(screens[2],{snapshot});
assert.deepEqual(reloaded.view().profile,snapshot.progress);
for(const [i,color] of colors.entries()){
  reloaded.press('skinColor',color);checkList(reloaded,i);
  assert.equal(reloaded.view().friends[color],true);
  reloaded.press('skinEquip','trail-'+color);
  assert.ok(!reloaded.view().friends[color]);
  assert.equal(reloaded.view().profile.skins.equippedByColor[color],'trail-'+color);
}
const final=reloaded.view().profile;
assert.deepEqual(final.hearts.worn,{});
assert.deepEqual(final.hearts.claimed,snapshot.progress.hearts.claimed);
assert.deepEqual(final.supplies,snapshot.progress.supplies);
assert.equal(final.tickets,snapshot.progress.tickets);
assert.equal(final.skins.equippedByColor.all,'crown');
console.log('三种屏幕、五色四款卡片、双入口、2 心预览、五心补领、穿脱还原和重启通过。');
