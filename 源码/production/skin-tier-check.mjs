import assert from 'node:assert/strict';
import {busSkins,findSkin,skinRequirement,skinStatus,vehicleSkin,wearing} from '../src/skins.mjs';
import {normalizeProfile} from '../src/save-profile.mjs';
import {applySaveEvent} from '../src/save-economy.mjs';
import {createSaveSession} from '../src/save-session.mjs';

const colors=['red','blue','yellow','green','purple'];
const range=(n,first=1)=>Array.from({length:n},(_,i)=>i+first);
const own=(p,id)=>p.skins.unlocked.includes(id);
const change=(p,id,mode='equip')=>applySaveEvent(p,{kind:'skin',id,mode});
const solve=(p,id)=>applySaveEvent(p,{kind:'oneHand',id});
const label=(p,id)=>skinRequirement(p,findSkin(id));
const win=(p,id)=>assert.equal(applySaveEvent(p,{kind:'win',id,uses:0}).ok,true);

assert.equal(new Set(busSkins.map(d=>d.id)).size,16);
for(const color of colors){
  const list=busSkins.filter(d=>d.color===color);
  assert.equal(list.length,3);
  assert.deepEqual(list.map(d=>d.rarity).sort(),['常见','稀有','典藏'].sort());
  for(const d of list){
    assert.ok(d.collection&&d.driver&&d.tint&&d.name&&d.requirement);
    assert.equal(!!d.artwork,d.series==='dessert'||d.series==='night');
    assert.equal(vehicleSkin(d.id,color),d);
    assert.equal(vehicleSkin(d.id,color==='blue'?'red':'blue'),null);
  }
}
assert.deepEqual(busSkins.filter(d=>!d.color).map(d=>d.id),['crown']);

// Elect either color via the existing shop transaction, or defer the choice until both unlock.
for(const pick of ['trail-red','trail-blue',null]){
  let p=normalizeProfile();
  for(const n of range(4))win(p,n);
  for(const id of ['trail-red','trail-blue'])assert.equal(change(p,id,'buy').ok,false);
  win(p,5);
  p=normalizeProfile(p);
  assert.deepEqual(p.skins,{unlocked:['default'],equippedByColor:{}});
  for(const id of ['trail-red','trail-blue']){
    assert.equal(skinStatus(p,id).choice,true);
    assert.match(label(p,id),/红蓝任选/);
  }
  if(pick){
    const tickets=p.tickets;
    assert.ok(change(p,pick).ok);
    assert.equal(p.tickets,tickets);
    assert.ok(wearing(p.skins.equippedByColor,pick));
    assert.equal(label(p,pick),'已穿戴');
    assert.ok(change(p,pick,'remove').ok);
    p=normalizeProfile(p);
    const other=pick==='trail-red'?'trail-blue':'trail-red';
    assert.equal(change(p,other).ok,false);
    assert.equal(change(p,other,'buy').ok,false);
    assert.match(label(p,other),/5\/20/);
    assert.ok(change(p,pick).ok);
  }
  for(const n of range(56,6)){
    win(p,n);
    assert.equal(own(p,'trail-yellow'),n>=10);
    assert.equal(own(p,'trail-green'),n>=11);
    assert.equal(own(p,'trail-purple'),n>=61);
    for(const id of ['trail-red','trail-blue'])assert.equal(own(p,id),n>=20||id===pick);
  }
  assert.deepEqual(p.skins.equippedByColor,pick?{[findSkin(pick).color]:pick}:{});
}

const invalid=[0,-1,102,1.5,NaN,Infinity,'1',true,null,{}];
const clean=normalizeProfile({oneHand:[...invalid,69,68,69,101,101,1]});
assert.deepEqual(clean.oneHand,[1,68,69,101]);
assert.match(label(clean,'night-red'),/进阶2\/3.*入门2\/5/);
const before=structuredClone(clean);
for(const id of invalid)assert.equal(solve(clean,id).ok,false);
assert.deepEqual(clean,before);
assert.equal(solve(clean,69).duplicate,true);
assert.deepEqual(clean,before);

// Store all 101 distinct IDs in reverse order. Replays cannot advance milestones or pay twice.
const disk=new Map();
const host={get:k=>structuredClone(disk.get(k)),set:(k,v)=>{disk.set(k,structuredClone(v));return true;}};
let saves=createSaveSession(host);
const payouts={3:'night-red',5:'lotus',8:'night-blue',15:'night-yellow',24:'night-green',33:'night-purple'};
for(const [i,id] of range(101).reverse().entries()){
  const item=payouts[i+1],event={kind:'oneHand',id};
  const result=saves.act(event);
  assert.ok(result.ok);
  assert.deepEqual(result.unlocked,item?[item]:[]);
  const repeat=saves.act(event);
  assert.ok(repeat.duplicate);
  assert.deepEqual(repeat.unlocked,[]);
  saves=createSaveSession(host);
  assert.equal(saves.disk.progress.oneHand.length,i+1);
}
const all=saves.disk.progress;
assert.deepEqual(all.oneHand,range(101));
assert.deepEqual(all.skins.unlocked,['default',...Object.values(payouts)]);
assert.deepEqual(all.skins.equippedByColor,{});
assert.deepEqual([all.tickets,all.adWatchTotal,all.next,all.cleared.length],[0,0,1,0]);
const easy=normalizeProfile({oneHand:[1,2,3,4]});
assert.deepEqual(solve(easy,68).unlocked,['night-red']);
for(const id of [69,70,71])assert.deepEqual(solve(easy,id).unlocked,[]);
assert.deepEqual(easy.skins.unlocked,['default','night-red']);

// Old entitlements, prices and automatic rewards survive. The badge has its own slot.
const previous={unlocked:['sakura','oak','candy','lotus','lights','crown'],
  equippedByColor:{red:'sakura',blue:'oak',yellow:'candy',green:'lotus',purple:'lights',all:'crown'}};
const veteran=normalizeProfile({skins:previous,cleared:range(200),oneHand:range(101),tickets:87});
assert.deepEqual(veteran.skins.equippedByColor,previous.equippedByColor);
assert.equal(veteran.skins.unlocked.length,17);
assert.ok(change(veteran,'trail-red').ok);
assert.ok(change(veteran,'night-red').ok);
assert.ok(change(veteran,'trail-red','remove').ok);
assert.deepEqual(normalizeProfile(veteran).skins.equippedByColor,{...previous.equippedByColor,red:'night-red'});
assert.ok(change(veteran,'crown','remove').ok);
assert.equal(vehicleSkin(veteran.skins.equippedByColor,'red').id,'night-red');
assert.equal(veteran.tickets,87);
const buyer=normalizeProfile({tickets:880});
for(const [id,price] of [['lights',360],['candy',520]]){
  const start=buyer.tickets;
  assert.equal(change(buyer,id).ok,false);
  assert.ok(change(buyer,id,'buy').ok);
  assert.ok(change(buyer,id,'buy').ok);
  assert.equal(start-buyer.tickets,price);
}
const viewer=normalizeProfile();
for(const n of range(15)){
  applySaveEvent(viewer,{kind:'adWatch'});
  for(const [id,threshold] of [['lotus',5],['candy',10],['crown',15]])assert.equal(own(viewer,id),n>=threshold);
}
for(const [id,n] of [['sakura',60],['lights',100],['oak',160],['crown',200]]){
  assert.equal(own(normalizeProfile({cleared:range(n-1)}),id),false);
  assert.ok(own(normalizeProfile({cleared:range(n)}),id));
}
assert.ok(own(normalizeProfile({cleared:[100],stars:{100:1}}),'sakura'));
console.log('15 款车皮与联名徽章、红蓝二选一、通关补发、101 题去重与重启、旧兑换及同色替换通过。');
