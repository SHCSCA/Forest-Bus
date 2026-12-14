// Run from the project root with node production/crest-tail-check.mjs.
// 联名改为行驶尾迹。静止车的动效、车窗、方向牌与皇冠必须完全不变。
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {area,parkPos,parkSize} from '../src/board-layout.mjs';
import {makeStage} from '../src/layout.mjs';
import {bus} from '../src/paint-sprites.mjs';
import {jointWake} from '../src/joint-crest.mjs';
import {nativeMediaPath} from '../src/release-config.mjs';
import {findSkin,vehicleArtwork} from '../src/skins.mjs';

const require=createRequire(import.meta.url);
const paths=[...(require.resolve.paths('@napi-rs/canvas')||[]),process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES].filter(Boolean);
const root=fileURLToPath(new URL('..',import.meta.url));
const deck=['levels','pilot','line23'].flatMap(name=>JSON.parse(fs.readFileSync(path.join(root,'production',name+'.json'),'utf8')));
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths}));
const colors=['red','blue','yellow','green','purple'],seats=[2,4,6];
const crest='vehicles/story/joint.webp',wx=new Map(),media=new Map();
const keys=[crest,...colors.flatMap(color=>seats.map(cap=>vehicleArtwork(findSkin('night-'+color),cap,'up')))];
for(const key of keys){
  media.set(key,await loadImage(path.join(root,'assets',key)));
  wx.set(key,await loadImage(path.join(root,'production','wechat-art',nativeMediaPath(key))));
}
const banks={WebP:key=>media.get(key),PNG:key=>wx.get(key)};
const w=144,h=224,c=createCanvas(w,h).getContext('2d');
const draw=c.drawImage.bind(c);
let badge;
c.drawImage=(image,...args)=>{
  if(image===media.get(crest)||image===wx.get(crest))badge=true;
  draw(image,...args);
};
function frame(load,car,size,plain,time,joint){
  const {dpr,ox,oy}=size;
  const equipped={[car.color]:'night-'+car.color};
  if(joint)equipped.all='crown';
  badge=false;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
  c.setTransform(dpr,0,0,dpr,w*.5+ox,h*.5+oy);
  bus(c,load,car,0,0,size.w,size.h,{equipped,plain,shineAt:time,crown:plain?0:5,honor:size.honor});
  assert.equal(badge,false,'联名花徽不再贴在车身上');
  return c.getImageData(0,0,w,h).data;
}
const phases=[0,151,321,494,680,801,960,1121,1280,1496,1750,2080,2530,2992];
const metrics={frames:0,overlap:0,occluded:0,changed:0,minLight:[Infinity,Infinity]};
const diff=(a,b,i)=>Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
for(const [bank,load] of Object.entries(banks))for(const [height,station] of [[667,200],[667,28],[812,33]]){
  const level=deck[station-1].level;
  for(const dpr of [1,2]){
    const stage=makeStage({width:375,height,dpr}),grid=area(level,stage);
    for(const color of colors)for(const cap of seats){
      const car={color,dir:'up',cap},bounds=parkSize(grid,car);
      for(const [index,time] of phases.entries()){
        // Vary actual board positions to exercise fractional pixel alignment.
        const point=parkPos(level,{...car,x:index%level.cols,y:index%(level.rows-(cap===6?1:0))},stage);
        const size={...bounds,dpr,ox:index?point.x*dpr%1:0,oy:index?point.y*dpr%1:0,honor:index%4};
        const off=frame(load,car,size,true,undefined,false);
        const plain=frame(load,car,size,true,time,false);
        const marked=frame(load,car,size,true,time,true);
        const parked=frame(load,car,size,false,time,false);
        const parkedMark=frame(load,car,size,false,time,true);
        let overlap=0,occluded=0,visible=0,light=0,sign=0;
        for(let i=0;i<plain.length;i+=4){
          if(off[i+3]!==plain[i+3]||plain[i+3]!==marked[i+3]||parked[i+3]!==parkedMark[i+3])
            assert.fail('Crest changed alpha '+[bank,station,color,cap,time,i]);
          const motion=diff(off,plain,i),mark=diff(plain,marked,i),plate=diff(plain,parked,i);
          if(motion&&mark)overlap++;
          if(mark&&plate)occluded++;
          if(mark||diff(parked,parkedMark,i))visible++;
          if(motion>=30)light++;
          if(plate)sign++;
        }
        const tag=[bank,station,color,cap,time,dpr].join('/');
        assert.equal(overlap,0,tag+' crest overlaps rear animation');
        assert.equal(occluded,0,tag+' crest overlaps sign or crown');
        assert.equal(visible,0,tag+' unexpectedly changed the stationary bus');
        assert.ok(sign>=250*dpr*dpr,tag+' missing plate');
        assert.ok(light>0,tag+' missing rear animation');
        metrics.frames++;
        metrics.changed+=visible;
        metrics.minLight[dpr-1]=Math.min(metrics.minLight[dpr-1],light);
        metrics.overlap+=overlap;
        metrics.occluded+=occluded;
      }
    }
  }
}
assert.equal(metrics.frames,2520);
// 两条线的瞬时轨迹都必须落在车尾，检查所有行驶方向及减少动态。
function trail(dx,dy,age,options){
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
  const path=t=>({x:w/2+(t-age)*dx*.24,y:h/2+(t-age)*dy*.24,dx:dx*.24,dy:dy*.24});
  jointWake(c,path,age,0,45,options);
  const pixels=c.getImageData(0,0,w,h).data;
  let count=0;
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]){
    const x=(i>>2)%w-w/2,y=Math.floor((i>>2)/w)-h/2;
    assert.ok(x*dx+y*dy<0,'花叶越过了车身中心');
    count++;
  }
  return {count,pixels};
}
for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const early=trail(dx,dy,280),late=trail(dx,dy,380),sakura=trail(dx,dy,380,{pink:true});
  assert.ok(early.count>12&&late.count>12&&sakura.count>12,'缺少花叶轨迹');
  assert.notDeepEqual(early.pixels,late.pixels);
  assert.notDeepEqual(late.pixels,sakura.pixels);
  assert.equal(trail(dx,dy,280,{reduce:true}).count,0);
  assert.equal(trail(dx,dy,0).count,0);
}
assert.equal(trail(0,0,320).count,0);
console.log('双站花叶尾迹',JSON.stringify(metrics));
