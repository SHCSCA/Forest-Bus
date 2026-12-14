import assert from 'node:assert/strict';
import {surface,deck,debounce} from './game-surface.mjs';
import {intoPlace} from '../src/traffic-motion.mjs';
import {makeStage} from '../src/layout.mjs';
import {launchBloom} from '../src/collector-trail.mjs';
import {createCanvas} from './game-surface.mjs';
import {colors} from '../src/core.mjs';

const stage=makeStage(),level=deck[27].level;
for(const cap of [2,4,6])for(const slot of [0,1,2,3,4])for(const pace of [1,1.25]){
  const car=level.vehicles.find(v=>v.cap===cap);
  const run=reduce=>intoPlace(level,car,slot,'out',77,stage,reduce,pace);
  const full=run(false),quiet=run(true);
  const classic=(quiet.end-quiet.releaseAt)/.67;
  assert.ok(Math.abs(full.end-full.releaseAt-1.2*classic)<1e-8);
  assert.ok(Math.abs(full.readyAt-77-.52*(classic+full.releaseAt-77))<1e-8);
  assert.deepEqual(full.point(full.end,stage),quiet.point(quiet.end,stage));
}
const c=createCanvas(96,96).getContext('2d');
function burst(color,tier,pair,age=164){
  c.clearRect(0,0,96,96);launchBloom(c,48,48,age,color,tier,pair);
  return Buffer.from(c.getImageData(0,0,96,96).data.buffer);
}
const blank=burst(null,0,false);
for(const key of colors){
  const alone=burst(key,0,false),honor=burst(key,2,false),triple=burst(key,2,true);
  assert.ok(!blank.equals(alone)&&!alone.equals(honor)&&!honor.equals(triple));
  assert.ok(!triple.equals(burst(key,2,true,260)));
  assert.ok(blank.equals(burst(key,2,true,420)));
}
for(const reduced of [true,false]){
  const g=surface({kind:'wechat',width:320,height:568,preferences:{reduce:reduced}});
  g.tick(1900);g.tap('shop','dock');g.tap('shopTab','skins');await debounce();g.tick(400);
  const initial=structuredClone(g.view().profile),disk=structuredClone(g.memory);
  for(const color of colors){
    g.tap('skinColor',color);g.tap('previewSkin','night-'+color);g.tick(400);
    assert.equal(Boolean(g.target('trialLayer','honor')),!reduced);
    if(!reduced){
      for(const tier of [1,2,3,0,1,2]){
        g.tap('trialLayer','honor');g.tick(200);assert.equal(g.view().panel.trialTier,tier);
      }
      g.tap('trialLayer','pair');g.tick(200);assert.equal(g.view().panel.trialJoint,true);
      g.tap('drive');g.tick(300);assert.equal(g.view().honor,2);
      assert.equal(g.view().profile.skins.equippedByColor.all,'crown');
      g.tap('car',g.view().hand.choices[0]);
      g.until(()=>g.view().panel?.name==='handDone',10000);g.tap('endDrive');g.tick(350);
      assert.equal(g.view().panel.trialTier,2);
    }
    g.tap('close');
    assert.deepEqual(g.view().profile,initial);assert.deepEqual(g.memory,disk);
  }
}
console.log('30 种离站时序、五色起步特效、未解锁试搭与免费试驾无写入通过。');
