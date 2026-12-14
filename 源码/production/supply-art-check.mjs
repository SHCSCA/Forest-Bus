import assert from 'node:assert/strict';
import {surface,createCanvas} from './game-surface.mjs';
import {supplyIcon} from '../src/supply-art.mjs';
import {inventoryCount} from '../src/station.mjs';

const goods=[['undo',120,2],['shuffle',200,1],['magnet',280,1],['bay',280,1]];
const screens=[
  {width:320,height:568,viewport:{safeArea:{top:20,bottom:568},menu:{left:224,top:26,right:312,bottom:58}}},
  {width:375,height:667},
  {width:390,height:844,viewport:{safeArea:{top:47,bottom:810},menu:{left:296,top:51,right:382,bottom:83}}},
  {width:430,height:932,viewport:{safeArea:{top:59,bottom:898},menu:{left:335,top:63,right:422,bottom:95}}}
];
for(const size of [25,27,55,60,90,120]){
  const ctx=createCanvas(size+16,size+16).getContext('2d'),center=(size+16)/2;
  const images=new Set();
  for(const [key] of goods){
    ctx.clearRect(0,0,size+16,size+16);
    supplyIcon(ctx,key,center,center,size);
    const data=ctx.getImageData(0,0,size+16,size+16).data;
    let painted=0;
    for(let j=3;j<data.length;j+=4){
      if(!data[j])continue;
      const x=(j-3)/4%(size+16),y=Math.floor((j-3)/4/(size+16));
      assert.ok(x>=8&&x<size+8&&y>=8&&y<size+8,key+' 图案越界 '+size);
      painted++;
    }
    assert.ok(painted>size*size*.25,key+' 图案过小');
    images.add(Buffer.from(data).toString('base64'));
  }
  assert.equal(images.size,4);
}
for(const screen of screens){
  const g=surface({...screen,kind:'wechat',profile:{tickets:1000}});
  g.tick(1850);g.tap('shop');g.tap('shopTab','supplies');
  const p=g.view().profile,stage=g.view().stage;
  let y=0;
  for(const [key,cost,cap] of goods){
    const box=g.target('exchange',key);
    assert.ok(box.y>y&&box.x+box.w<=375&&box.y+box.h<stage.h-stage.bottom&&box.h>=34);
    y=box.y+box.h;
    for(let n=0;n<cap;n++){
      const old=inventoryCount(p,key),money=p.tickets;
      g.tap('exchange',key);
      assert.equal(inventoryCount(p,key),old+1);
      assert.equal(p.tickets,money-cost);
    }
    assert.ok(!g.target('exchange',key));
    const after=structuredClone(p);
    g.point(box.x+box.w/2,box.y+box.h/2);
    assert.deepEqual(p,after);
  }
  assert.equal(p.tickets,0);
  assert.deepEqual(g.memory.get('snapshot-v1'),g.memory.get('snapshot-v1-backup'));
  const poor=surface({...screen,kind:'wechat',profile:{tickets:119}});
  poor.tick(1850);poor.tap('shop');poor.tap('shopTab','supplies');
  const before=structuredClone(poor.memory);
  for(const [key] of goods)poor.tap('exchange',key);
  assert.deepEqual(poor.memory,before);
}
console.log('调度补给 4 图标 × 6 尺寸、4 种屏幕、票价/库存/限兑/余额不足保护均通过。');
