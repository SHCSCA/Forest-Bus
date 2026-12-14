import assert from 'node:assert/strict';
import {surface,deck} from './game-surface.mjs';

const main='snapshot-v1',backup=main+'-backup',legacy={schema:3,progress:{
  next:12,cleared:Array.from({length:11},(_,i)=>i+1),tickets:325,
  skins:{unlocked:['candy'],equippedByColor:{yellow:'candy'}},oneHand:[1,19,69]
},preferences:{reduce:true,haptics:false},audio:{music:false}};
const copy=structuredClone,errors=[],showError=console.error;
console.error=(label,event)=>errors.push(event?.event);
try{
  for(const kind of ['web','wechat']){
    let unreadable=true,full=false;
    const data=new Map([[main,copy(legacy)]]),writes=[];
    const overrides={
      readSaveKey(k){if(unreadable)throw Error('IO');return copy(data.get(k)??null);},
      set(k,v){writes.push(k);if(full)return false;data.set(k,copy(v));return true;}
    };
    const g=surface({kind,overrides});
    g.tick(1800);g.photo('存档-读取保护');
    assert.equal(g.view().saveStatus,'read');assert.ok(!g.target('play'));
    g.tap('retryStorage');assert.equal(writes.length,0);
    assert.deepEqual(data.get(main),legacy);
    unreadable=false;g.tap('retryStorage');g.tick(510);
    assert.equal(g.view().profile.next,12);assert.equal(g.view().profile.tickets,325);
    assert.equal(g.view().profile.skins.equippedByColor.yellow,'candy');
    assert.deepEqual(g.view().profile.oneHand,[1,19,69]);
    assert.equal(g.view().prefs.reduce,true);assert.equal(g.view().audio.music,false);
    g.tap('play');g.tick(500);
    if(g.view().panel?.name==='mechanic')g.tap('mechanicOK');
    const before=copy(data.get(main));full=true;
    g.tap('car',deck[11].route[0]);g.tick(3500);
    assert.equal(g.view().saveStatus,'failed');
    assert.deepEqual(data.get(main),before);assert.deepEqual(data.get(backup),before);
    assert.ok(!g.target('car'));g.photo('存档-写入保护');
    full=false;g.tap('retryStorage');g.tick(500);
    assert.equal(data.get(main).run.state.moves,1);
    assert.deepEqual(data.get(main),data.get(backup));
    const state=copy(data.get(main).run.state);
    data.get(main).progress.tickets=0;
    const h=surface({kind,overrides});h.tick(1750);
    assert.equal(h.view().saveStatus,'recovered');h.photo('存档-备份恢复');
    assert.equal(h.view().profile.tickets,325);
    h.tap('play');assert.deepEqual(h.view().state,state);
    const n=writes.length;
    data.get(main).schema=4;
    const next=surface({kind,overrides});next.tick(1900);next.photo('存档-版本保护');
    assert.equal(next.view().saveStatus,'future');
    assert.ok(!next.target('play'));next.tap('retryStorage');
    next.visibility(true);assert.equal(writes.length,n);
    assert.equal(data.get(main).schema,4);
  }
}finally{console.error=showError;}
assert.ok(errors.includes('save.read')&&errors.includes('save.write'));
assert.deepEqual(errors.filter(e=>!['save.read','save.write'].includes(e)),[]);
console.log('网页及微信的读取异常、原局重试、主档损坏恢复、较新版本保护界面通过。');
