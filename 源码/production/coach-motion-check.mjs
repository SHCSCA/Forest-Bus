import assert from 'node:assert/strict';
import {surface,media,createCanvas} from './game-surface.mjs';
import {busSkins,vehicleArtwork} from '../src/skins.mjs';
import {drawSkinArtwork} from '../src/paint-pages.mjs';
import {bus} from '../src/paint-sprites.mjs';
import {paradeTrail} from '../src/coach-parade.mjs';
import {vehicle} from '../src/core.mjs';

const load=k=>media.get(k),coaches=busSkins.filter(v=>v.color);
const c=createCanvas(285,130).getContext('2d');
function render(draw){
  c.clearRect(0,0,285,130);draw();
  return c.getImageData(0,0,285,130).data;
}
let plates=0,departures=0;
// 商店小图直接绘制实局车，不能用旧立绘或只动背景来代替。
const paintImage=c.drawImage.bind(c),drawn=[];
c.drawImage=(img,...args)=>{
  const transform=c.getTransform();
  const [x,y]=args.slice(-4);
  drawn.push([img,transform.b*x+transform.d*y+transform.f]);
  paintImage(img,...args);
};
for(const d of busSkins.filter(s=>s.series==='dessert'||s.id==='crown')){
  const sprite=load(d.color?vehicleArtwork(d,4,'right'):'vehicles/story/green.webp');
  assert.ok(sprite);
  function thumb(t){
    drawn.length=0;
    const frame=render(()=>drawSkinArtwork(c,load,d,0,0,88,78,t));
    assert.ok(!drawn.some(([img])=>img===load('vehicles/story/joint.webp')),'旧联名章已从预览移除');
    const entry=drawn.find(([img])=>img===sprite);
    assert.ok(entry,d.name+' 小图缺少实局素材');
    return [frame,entry[1]];
  }
  assert.deepEqual(thumb(),thumb());
  const [a,top]=thumb(150),[b,other]=thumb(1030);
  assert.notDeepEqual(a,b);
  assert.notEqual(top,other,d.name+' 小图主体静止');
}
c.drawImage=paintImage;
for(const d of coaches){
  const art=t=>render(()=>drawSkinArtwork(c,load,d,0,0,285,130,t));
  assert.deepEqual(art(),art(),'减少动态时试穿图必须静止');
  assert.notDeepEqual(art(200),art(830),d.name+' 没有动画');
  for(const cap of [2,4,6])for(const dir of ['up','down','left','right']){
    const car={color:d.color,cap,dir},w=dir==='up'||dir==='down'?50:82;
    const sample=(id,time)=>render(()=>bus(c,load,car,142,65,w,56,{equipped:id,shineAt:time}));
    const bare=sample(),first=sample(d.id),next=sample(d.id,2340);
    for(let i=3;i<next.length;i+=4)if(next[i]!==first[i])assert.fail('动画改变车身轮廓 '+d.id+dir+cap);
    const shifted=d.story&&['left','right'].includes(dir);
    const half=shifted&&cap!==6?12:15,center=142+(shifted?(cap===6?(d.bunny?8:10):10.5)*(dir==='left'?1:-1):0);
    for(let y=39;y<=49;y++)for(let x=Math.ceil(center-half);x<center+half;x++){
      const i=4*(y*285+x);
      const reference=shifted?first:bare;
      if(next[i]!==reference[i]||next[i+1]!==reference[i+1]||next[i+2]!==reference[i+2])assert.fail('动画遮盖了方向牌 '+d.id);
    }
    plates++;
  }
  const g=surface({kind:'web',overrides:{initialSkin:d.id}});
  g.tick(1900);g.tick(400);
  assert.equal(g.view().panel.id,d.id);g.tap('drive');g.tick(300);
  g.tap('car',g.view().hand.choices[0]);
  g.until(()=>g.view().visual.transit.some(m=>m.kind==='out'),9000);
  const {stage,visual,level}=g.view(),clip=visual.transit.find(m=>m.kind==='out');
  const car=vehicle(level,clip.id);
  const trail=u=>render(()=>{
    c.save();c.translate(0,18-stage.road);
    paradeTrail(c,d,clip,car,stage,clip.begin+u*(clip.end-clip.begin));c.restore();
  });
  const mid=trail(.55);
  assert.ok(mid.some(x=>x>0),d.name+' 缺少发车特效');
  assert.notDeepEqual(mid,trail(.66));
  departures++;
}
assert.deepEqual([plates,departures],[180,15]);
console.log('15 款试穿、减少动态、实局发车尾迹及 180 组动画轮廓和方向牌检查通过。');
