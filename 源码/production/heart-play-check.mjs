import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {colors} from '../src/core.mjs';
import {growthView} from '../src/growth-model.mjs';
import {surface,media} from './game-surface.mjs';

const key='snapshot-v1',copy=structuredClone,ids=n=>Array.from({length:n},(_,i)=>i+1);
const old=JSON.parse(readFileSync(new URL('fixtures/release-saves.json',import.meta.url)))
  .profiles.find(row=>row.version==='3.5.0').snapshot;
const clock=Date.now;
let previews=0,cards=0;
function launch(disk,height=667){
  const g=surface({height,kind:'wechat',overrides:{
    get:k=>copy(disk.get(k)??null),
    set(k,v){disk.set(k,copy(v));return true;}
  }});
  const c=g.host.canvas.getContext('2d'),draw=c.drawImage.bind(c),text=c.fillText.bind(c);
  const images=new Set(),labels=[];
  c.drawImage=(image,...rest)=>{images.add(image);return draw(image,...rest);};
  c.fillText=(word,...rest)=>{labels.push(String(word));return text(word,...rest);};
  function frame(ms=20){images.clear();labels.length=0;g.tick(ms);}
  function press(action,value){
    const box=g.target(action,value),v=g.view();
    const tag=[action,value,v.panel?.name,v.panel?.friend,height].join('/');
    assert.ok(box,'未找到可点击区域 '+tag);
    const {x,y,w,h}=box;
    assert.ok(x>=0&&x+w<=375&&y>=0&&y+h<=v.stage.h,tag+' 触控区超出屏幕');
    g.point(x+w/2,y+h/2,'down');
    g.point(x+w/2,y+h/2,'up');
  }
  frame(1700);
  assert.equal(g.view().screen,'home');
  assert.equal(g.view().saveBlocked,false);
  return {...g,frame,press,images,labels};
}
function friend(g,i){
  g.press('friend',i);
  const {panel}=g.view();
  assert.deepEqual([panel.name,panel.tab,panel.friend],['growth',0,i]);
}
function card(g,i){
  const partner=growthView(g.view().profile).partners[i];
  g.press('giftOpen',i);
  g.frame(500);
  assert.equal(g.view().panel.gift,true);
  assert.ok(g.labels.some(s=>s.includes(partner.keepsake)),partner.name+'的纪念卡');
  assert.ok(!g.target('heartClaim')&&!g.target('friendWear'));
  g.press('giftClose');
  assert.equal(g.view().panel.gift,false);
  cards++;
}
function openCar(g,i){
  g.press('friendCar',i);
  const {panel:p}=g.view();
  assert.deepEqual([p.name,p.carPage,p.friend,p.cap,p.dir],['growth',true,i,4,'right']);
}
function closeCar(g){
  g.press('close');
  const p=g.view().panel;
  assert.equal(p.name,'growth');
  assert.ok(!p.carPage&&!p.gift&&!p.receipt);
}
function compare(g,color){
  for(const cap of [4,6,2]){
    for(const dir of ['right','down','left','up']){
      g.frame();
      const p=g.view().panel;
      assert.deepEqual([p.cap,p.dir],[cap,dir]);
      const sprite='vehicles/'+cap+'-'+(dir==='left'?'right':dir)+'-'+color+'.webp';
      assert.ok(g.images.has(media.get(sprite)),'预览未使用对应的车辆 '+sprite);
      g.press('compareDir');
      previews++;
    }
    g.press('compareSeats');
  }
}
function legacy(){
  // 原版 3.5.0 微信客户端第 30 站未完成实盘，直接加载，未提前植入任何好感记录。
  const disk=new Map([[key,copy(old)]]);
  let g=launch(disk);
  const expected=copy(g.view().profile);
  assert.equal(g.view().heartReady,13);
  assert.ok(!expected.hearts);
  g.press('growth');
  friend(g,0);
  assert.ok(!g.target('giftOpen'));
  openCar(g,0);
  assert.ok(!g.target('heartClaim')&&!g.target('friendWear'),'三心可预览，不能领满心车');
  closeCar(g);
  g.press('heartClaim','red');
  assert.deepEqual(g.view().panel.receipt,{ok:true,from:1,to:3,count:3,reward:20,skin:false});
  expected.tickets+=20;expected.supplies.undo++;expected.supplies.shuffle++;
  expected.hearts={claimed:{red:3},worn:{}};
  assert.deepEqual(g.view().profile,expected);
  assert.ok(!g.target('friendWear')&&!g.target('heartClaim'));
  g.press('close');g.press('close');
  g.visibility(true);g=launch(disk,812);
  assert.equal(g.view().heartReady,10);
  assert.deepEqual(g.view().profile,expected);
  assert.deepEqual(g.view().savedRun,old.run);
  assert.deepEqual(disk.get(key+'-original'),old);
  g.press('growth');
  assert.ok(!g.target('heartClaim','red'));
}
function full(){
  // 在同一局面的副本中补足 200 站和 101 题，并保留四周周章与手动穿戴的低档荣誉。
  const snapshot=copy(old);
  Object.assign(snapshot.progress,{
    cleared:ids(200),stars:{},next:200,oneHand:ids(101),
    skins:{unlocked:['sakura','oak','candy','lotus','lights','crown'],
      equippedByColor:{red:'sakura',blue:'oak',yellow:'candy',green:'lotus',purple:'lights',all:'crown'}},
    growth:{weeks:{'2026-12-14':['s1','s2','s3'],'2026-12-21':['h1','h2','h3'],
      '2026-12-28':['s1','s2','s3'],'2027-01-04':['h69','h70','h71']},honorOn:true,tier:1}
  });
  return snapshot;
}
function collectAll(){
  const disk=new Map([[key,full()]]);
  let g=launch(disk),left=25;
  const expected=copy(g.view().profile);
  function verify(){
    const v=g.view(),snapshot=disk.get(key);
    assert.equal(v.heartReady,left);
    assert.deepEqual(v.profile,expected);
    assert.deepEqual(v.friends,expected.hearts?.worn??{});
    assert.equal(v.honor,1,'伙伴车不应切换手动选择的荣誉车衣');
    assert.deepEqual(v.savedRun,old.run);
    assert.deepEqual(snapshot,disk.get(key+'-backup'));
    assert.deepEqual(snapshot.run,old.run);
    assert.deepEqual(snapshot.progress,expected);
    assert.deepEqual(disk.get(key+'-growth').progress.growth,expected.growth);
    if(expected.hearts){
      assert.deepEqual(disk.get(key+'-hearts'),disk.get(key+'-hearts-backup'));
      assert.deepEqual(disk.get(key+'-hearts').progress.hearts,expected.hearts);
    }
  }
  verify();
  for(const i of [2,3,0,4,1]){
    const color=colors[i];
    g.press('growth');friend(g,i);
    const before=copy(disk);
    card(g,i);openCar(g,i);
    assert.ok(!g.target('friendWear'),'未领取不能穿戴');
    compare(g,color);
    if(i!==3)closeCar(g); // 水豚直接从专属车详情领取，其余伙伴从主卡片领取。
    assert.deepEqual(disk,before,'领前预览和看纪念卡不能写档');
    g.press('heartClaim',color);
    assert.deepEqual(g.view().panel.receipt,{ok:true,from:1,to:5,count:5,reward:20,skin:true});
    g.frame(550);
    for(const label of ['车票 ×20','撤回券 ×1','洗牌券 ×1','磁铁券 ×1','泊位券 ×1']){
      assert.ok(g.labels.includes(label),'五心回执少了 '+label);
    }
    assert.ok(!g.target('heartClaim'));
    left-=5;expected.tickets+=20;
    for(const k of ['undo','shuffle','magnet','bay'])expected.supplies[k]++;
    expected.hearts??={claimed:{},worn:{}};
    expected.hearts.claimed[color]=5;
    verify();
    openCar(g,i);
    for(const on of [true,false,true]){
      g.press('friendWear',color);
      if(on)expected.hearts.worn[color]=true;
      else delete expected.hearts.worn[color];
      verify();
    }
    closeCar(g);
    assert.ok(!g.target('heartClaim',color));
    const claimed=copy(disk);
    card(g,i);
    g.press('close');g.visibility(true);
    g=launch(disk,i%2?667:812);
    verify();
    assert.deepEqual(disk,claimed,'重启或再看纪念卡不得重复发奖');
  }
  g.press('shop','dock');g.press('shopTab','skins');
  g.press('skinColor','red');
  // 恢复原先同一款时不能错误地把它当成卸下。
  g.press('skinEquip','sakura');
  delete expected.hearts.worn.red;verify();
  g.press('skinColor','blue');g.press('previewSkin','trail-blue');
  g.press('skinEquip','trail-blue');
  delete expected.hearts.worn.blue;
  expected.skins.equippedByColor.blue='trail-blue';verify();
  g.press('close');g.press('skinColor','purple');
  openCar(g,4);g.press('close');
  assert.equal(g.view().panel.name,'shop','从装扮页预览后只需返回一次');
  assert.equal(g.view().panel.color,'purple');
  g.press('close');g.visibility(true);
  g=launch(disk);verify();
  g.press('play');
  assert.deepEqual(g.view().state,old.run.state);
  assert.deepEqual(g.view().friends,{yellow:true,green:true,purple:true});
  assert.equal(g.view().honor,1);
}
function capacity(){
  for(const item of ['tickets','magnet']){
    const snapshot=full();
    if(item==='tickets')snapshot.progress.tickets=9999981;
    else snapshot.progress.supplies.magnet=10000;
    const disk=new Map([[key,snapshot]]),g=launch(disk);
    g.press('growth');
    const before=copy(disk);
    g.press('heartClaim','red');
    assert.match(g.view().toast,/已满/);
    assert.ok(!g.view().panel.receipt&&g.target('heartClaim','red'));
    assert.equal(g.view().heartReady,25);
    assert.deepEqual(disk,before,'容量不足保留完整奖励，不消耗领取次数');
    if(item==='tickets'){
      g.press('close');g.press('shop','dock');g.press('shopTab','supplies');
      g.press('exchange','undo');
      const balance=g.view().profile.tickets;
      assert.ok(balance<9999981);
      g.press('close');g.press('growth');g.press('heartClaim','red');
      assert.equal(g.view().panel.receipt.count,5);
      assert.equal(g.view().profile.tickets,balance+20);
      assert.equal(g.view().heartReady,20);
    }
  }
}
try{
  Date.now=()=>Date.parse('2027-01-04T12:00:00+08:00');
  legacy();collectAll();capacity();
}finally{Date.now=clock;}
console.log('伙伴实玩通过：旧档补领、五色 25 心、'+cards+' 次纪念卡、'+previews+' 次方向与座位预览、独立穿脱、切回普通车、满仓保留、重启续玩。');
