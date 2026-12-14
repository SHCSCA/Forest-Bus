import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {surface} from './game-surface.mjs';
import {createFeedbackEntry} from '../src/wechat-services.mjs';
import {applySaveEvent} from '../src/save-economy.mjs';
import {normalizeProfile} from '../src/save-profile.mjs';

const html=readFileSync(new URL('站长信箱-回执助手.html',import.meta.url),'utf8');
const receipt=runInNewContext('('+html.match(/function receipt\(ticket\)\{[^}]+\}/)[0]+')');
assert.equal(receipt(100000),'430733');
assert.equal(receipt(999999),'948660');
const at=Date.now();
const full=normalizeProfile({slips:[100000,456789,999999]});
const reward={kind:'receipt',at,code:receipt(100000)};
assert.equal(applySaveEvent(full,reward).full,true);
assert.equal(full.slips[0],100000);
assert.ok(applySaveEvent(full,{kind:'energy',mode:'spend',at}).ok);
assert.equal(applySaveEvent(full,{kind:'energy',mode:'thanks',at}).ok,false);
assert.ok(applySaveEvent(full,reward).ok);
assert.equal(full.energy.count,5);
assert.equal(applySaveEvent(full,reward).duplicate,true);
assert.deepEqual(normalizeProfile({slips:[100000,100000,-100000]}).slips,[]);
assert.equal(createFeedbackEntry({}),undefined);

let visible=false,button,created=0;
const feedbackButton=createFeedbackEntry({createFeedbackButton(options){
  created++;visible=true;button={...options,show(){assert.ok(!visible);visible=true;},hide(){visible=false;}};
  return button;
}});
function enter(g){
  g.tick(2100);g.tap('settings');g.tick(240);g.photo('settings-'+g.view().stage.h);
  g.tap('suggestions');g.tick(240);
  assert.equal(g.view().panel.name,'suggestions');
}
function type(g,code){
  for(const n of code)g.tap('digit',n);
  g.tap('claimReceipt');g.tick(230);
}
const g=surface({kind:'wechat',height:812,profile:{energy:{count:1,updatedAt:at}},
  preferences:{reduce:true},overrides:{feedbackButton,recommend:{preload(){}}}});
enter(g);
const tickets=[...g.view().profile.slips];
assert.equal(new Set(tickets).size,3);
g.photo('suggestions');
assert.ok(visible);
const b=g.target('sendIdea');
assert.equal(button.style.left,b.x);
assert.equal(button.style.top,b.y);
assert.equal(button.style.width,b.w);
g.tap('sendIdea');g.visibility(true);assert.ok(!visible);
g.visibility(false);g.tick(240);assert.ok(visible);
assert.equal(g.view().profile.energy.count,1);
assert.equal(created,1);
g.tick(2600);g.tap('enterReceipt');g.tick(240);assert.ok(!visible);
g.tap('digit','1');g.tap('digit','del');assert.equal(g.view().panel.code,'');
assert.ok(!g.target('claimReceipt'));
type(g,'000000');assert.match(g.view().panel.error,/不符/);
g.tap('close');g.tick(240);g.tap('enterReceipt');g.tick(240);
g.photo('receipt');
type(g,receipt(tickets[0]));
assert.equal(g.view().panel.name,'suggestions');
assert.equal(g.view().profile.energy.count,2);
g.tap('close');g.tick(240);assert.ok(!visible);
const r=surface({kind:'wechat',height:667,snapshot:g.memory.get('snapshot-v1'),overrides:{feedbackButton}});
enter(r);assert.equal(r.view().profile.slips[0],-tickets[0]);
assert.notEqual(button.style.top,b.y);
r.tap('enterReceipt');type(r,receipt(tickets[0]));
assert.match(r.view().panel.error,/已兑换/);r.tap('close');r.tick(240);
for(const n of tickets.slice(1)){r.tap('enterReceipt');type(r,receipt(n));}
assert.equal(r.view().profile.energy.count,4);
assert.deepEqual(r.view().profile.slips,tickets.map(n=>-n));
assert.ok(!r.target('enterReceipt')&&r.target('sendIdea'));
r.tap('close');r.tick(240);assert.ok(!visible);
const web=surface();enter(web);assert.ok(!web.target('enterReceipt')&&!web.target('sendIdea'));
assert.deepEqual(web.view().profile.slips,[]);
console.log('PASS feedback overlay, return, unsupported, receipts, wrong, duplicate, full, reload + three cups, offline preview');
