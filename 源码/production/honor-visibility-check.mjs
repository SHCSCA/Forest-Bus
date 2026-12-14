import assert from 'node:assert/strict';
import {createCanvas,deck,media} from './game-surface.mjs';
import {bus} from '../src/paint-sprites.mjs';
import {busSkins} from '../src/skins.mjs';
import {parkSize,area} from '../src/board-layout.mjs';
import {makeStage} from '../src/layout.mjs';

const canvas=createCanvas(228,228),c=canvas.getContext('2d'),load=k=>media.get(k);
let frames=0;
for(const height of [667,812])for(const stop of [28,200])for(const cap of [2,4,6]){
  const grid=area(deck[stop-1].level,makeStage({width:375,height,dpr:2}));
  for(const dir of ['up','down','left','right'])for(const color of ['red','blue','yellow','green','purple']){
    const car={color,cap,dir},{w,h}=parkSize(grid,car);
    for(const d of [null,...busSkins.filter(s=>s.color===color)]){
      const info=[height,stop,cap,dir,color,d?.id].join('/');
      function draw(honor){
        c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,228,228);
        c.setTransform(2,0,0,2,114,114);
        bus(c,load,car,0,0,w,h,{equipped:{[color]:d?.id,all:'crown'},shineAt:1250,honor});
        return c.getImageData(0,0,228,228).data;
      }
      const a=draw(0);
      for(const tier of [1,2,3]){
        const b=draw(tier);
        let changed=0,outline=0;
        for(let i=3;i<b.length;i+=4){
          if(Math.abs(a[i]-b[i])>1)outline++;
          if(Math.abs(a[i-1]-b[i-1])+Math.abs(a[i-2]-b[i-2])+Math.abs(a[i-3]-b[i-3])>=14)changed++;
        }
        assert.equal(outline,0,'荣誉车衣越出车体 '+info);
        assert.ok(changed>0,'荣誉车衣被完全遮挡 '+info);
        frames++;
      }
    }
  }
}
console.log(frames+' 组原车、常见、稀有、典藏与联名章叠穿，四向三档均可见且轮廓不变。');
