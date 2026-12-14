import assert from 'node:assert/strict';
import {createCanvas,surface} from './game-surface.mjs';
import {homeDockLayout} from '../src/board-layout.mjs';
import {flowerBoat} from '../src/flower-boat.mjs';

const list=n=>Array.from({length:n},(_,i)=>i+1);
let interactions=0,reminders=0;

function checkBox(b,stage){
  assert.ok(b&&b.y>=stage.capBottom&&b.y+b.h<homeDockLayout(stage).playY&&b.x>=0&&b.x+b.w<=375);
  assert.ok(b.w>=76&&b.h>=52,'小船缩小后仍应保留足够的触控范围');
}

// 单独渲染透明图层，使用随船移动的命中框取样，水纹和背景亮度不能代替提示闪动。
function sample(g){
  const v=g.view(),c=createCanvas(375,Math.ceil(v.stage.h)).getContext('2d');
  return (t,full=false)=>{
    c.clearRect(0,0,375,v.stage.h);
    const hitboxes=[];
    flowerBoat(c,{...v,t:v.t+t,homeTime:t,hitboxes},v.homeProjection);
    const b=hitboxes.find(h=>h.action==='boat');
    checkBox(b,v.stage);
    if(full)return Buffer.from(c.getImageData(0,0,375,v.stage.h).data);
    const cx=Math.round(b.x+b.w/2);
    if(t===0){
      // 按船身实像测尺寸，触控区加大也不能把画面上的船放大。
      const hull=c.getImageData(cx-94,Math.round(b.y+b.h)-30,188,30).data;
      let widest=0;
      for(let y=0;y<30;y++){
        let n=0;
        for(let x=0;x<188;x++)if(hull[(y*188+x)*4+3]>195)n++;
        widest=Math.max(widest,n);
      }
      assert.ok(widest>24&&widest<=82,'船身应小于屏宽的四分之一，实测 '+widest);
    }
    // 领完后触控框上缘下移 17 像素，继续取船篷上方的同一片区域。
    const data=c.getImageData(cx-10,Math.round(b.y)+(v.heartReady?4:-13),20,19).data;
    let alpha=0;
    for(let i=3;i<data.length;i+=4)alpha+=data[i]/255;
    return alpha;
  };
}

function touch(g,mark){
  const b=g.target('boat'),x=b.x+b.w/2,y=mark?b.y+14:b.y+b.h-15;
  assert.ok(g.point(x,y,'down'));g.tick(45);assert.ok(g.point(x,y,'up'));
  assert.equal(g.view().panel?.name,'growth');
  assert.equal(g.view().panel.friend,b.value,'应直接打开船上伙伴的领奖页');
  assert.ok(g.target('heartClaim')&&!g.target('boat'));
  reminders++;
}

function checkGift(options,pink,reduce){
  const profile=pink?{cleared:list(200),next:200,activeWorld:2,
    builtLandmarks:{world1:list(10),world2:list(10)},hearts:{claimed:{red:5,blue:3,green:3}}}:
    {cleared:list(5),next:6,hearts:{claimed:{red:2}}};
  const g=surface({...options,profile});g.tick(1960);
  assert.equal(g.view().profile.activeWorld,pink?2:1);
  assert.equal(g.view().heartReady,2);assert.ok(g.target('boat',1));
  const visible=sample(g);
  for(const start of [0,30000]){
    const levels=Array.from({length:12},(_,i)=>visible(start+i*200));
    const low=Math.min(...levels),high=Math.max(...levels);
    assert.ok(low>80,'有礼物时提示不应完全消失');
    if(reduce)assert.equal(low,high,'减少动态时提示应静止');
    else assert.ok(high-low>40,'提示应持续明暗变化');
  }
  const before=structuredClone(g.view().profile);
  touch(g,true);g.tap('close');g.tick(220);
  assert.deepEqual(g.view().profile,before,'只看提示不应自动发奖');
  touch(g,false);g.tap('heartClaim','blue');assert.equal(g.view().panel.receipt.count,2);
  g.tap('close');g.tap('close');g.tick(650);
  assert.equal(g.view().heartReady,0);
  const hidden=sample(g);
  for(const t of [0,600,9000])assert.ok(hidden(t)<10,'最后一份奖励领取后应移除提示');
}

for(const [width,height,top,bottom] of [[320,568,20,568],[375,667,0,667],[390,844,47,810],[430,932,54,898]]){
  for(const reduce of [true,false]){
    const options={kind:'wechat',width,height,viewport:{safeArea:{top,bottom},menu:{left:width-98,top:top+4,bottom:top+36,right:width-12}},
      preferences:{reduce,dialectPromptSeen:true}};
    for(const pink of [false,true])checkGift(options,pink,reduce);
    const g=surface({...options,profile:{cleared:list(200),next:200,activeWorld:2,
        builtLandmarks:{world1:list(10),world2:list(10)},hearts:{claimed:{red:5,blue:5,green:3}}}});
    g.tick(1960);
    const {stage}=g.view(),draw=sample(g);
    assert.equal(draw(20,true).equals(draw(1500,true)),reduce);
    g.tick(30);
    const before=structuredClone(g.view().profile);
    for(let j=0;j<6;j++){
      const i=j%5,b=g.target('boat',i);
      checkBox(b,stage);
      const x=b.x+b.w/2,y=b.y+b.h/2;
      assert.ok(g.point(x,y,'down'));g.tick(45);assert.ok(g.point(x,y,'up'));
      g.tick(200);assert.ok(!g.view().panel);interactions++;
      assert.deepEqual(before,g.view().profile);
    }
    g.tap('homeZoom');g.tick(900);assert.ok(!g.target('boat'));
    g.tap('homeZoom');g.tick(900);assert.ok(g.target('boat',1));
  }
}
const g=surface({profile:{cleared:list(5),next:6,hearts:{claimed:{red:2}}}});
g.tick(1800);
assert.ok(g.target('boat',1));
const box=g.target('boat'),x=box.x+box.w/2,y=box.y+box.h/2;
g.point(x,y,'down');g.point(x+110,y,'move');g.point(x+110,y,'up');
assert.equal(g.view().panel,null);
g.tap('boat',1);
assert.equal(g.view().panel.friend,1);assert.ok(!g.target('boat'));
g.tap('heartClaim','blue');assert.equal(g.view().panel.receipt.to,2);
g.tap('close');g.tap('close');
assert.equal(g.view().heartReady,0);
g.tap('boat',1);assert.ok(g.target('boat',2));
// 多个伙伴待领时，返回后自动切到下一位，点提示无需再切一次。
const both=surface({profile:{cleared:list(5),next:6}});
both.tick(1800);touch(both,true);both.tap('heartClaim','red');
both.tap('close');both.tap('close');both.tick(660);
assert.ok(both.target('boat',1));
assert.ok(sample(both)(600)>40);
touch(both,true);assert.ok(both.target('heartClaim','blue'));
console.log('花船 4 种尺寸 × 2 个场景 × 2 种动态设置，'+interactions+' 次伙伴互动、'+reminders+' 次提示及船体点击、缩放与拖动、旧档补领和待领切换通过。');
