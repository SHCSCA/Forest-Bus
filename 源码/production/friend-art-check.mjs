// Offline test of the equipped companion coach, including opaque playfields.
// Run from 源码 with node production/friend-art-check.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
import {area,parkSize} from '../src/board-layout.mjs';
import {colors,directions} from '../src/core.mjs';
import {makeStage} from '../src/layout.mjs';
import {bus,coachDoorAtBay} from '../src/paint-sprites.mjs';
import {friendLivery} from '../src/friend-livery.mjs';
import {nativeMediaPath} from '../src/release-config.mjs';
import {findSkin,vehicleArtwork} from '../src/skins.mjs';
import {createCanvas,media,deck,root} from './game-surface.mjs';

const require=createRequire(import.meta.url);
const paths=[...(require.resolve.paths('@napi-rs/canvas')||[]),process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES].filter(Boolean);
const {loadImage}=require(require.resolve('@napi-rs/canvas',{paths}));
const crest='vehicles/story/joint.webp';
const source=({cap,dir,color})=>'vehicles/'+cap+'-'+(dir==='left'?'right':dir)+'-'+color+'.webp';
const story=({cap,dir,color})=>vehicleArtwork(findSkin('night-'+color),cap,dir);
const actor=color=>'cast/'+color+'-stand.webp';
const cars=[],wx=new Map(),keys=new Set([crest]);
for(const color of colors)for(const cap of [2,4,6])for(const dir of Object.keys(directions)){
  const car={color,cap,dir};
  cars.push(car);keys.add(source(car));keys.add(story(car));keys.add(actor(color));
}
for(const key of keys){
  const file=nativeMediaPath(key);
  assert.ok(media.get(key)?.width&&file.endsWith('.png'),key);
  wx.set(key,await loadImage(path.join(root,'production','wechat-art',file)));
}
const stats={masks:0,bodies:0,plates:0,crowns:0,eyes:0,blinks:0,boardings:0,doorEyes:0,passengers:0,coverage:1,clearance:Infinity};
const N=256,M=N/2,c=createCanvas(N,N).getContext('2d'),draw=c.drawImage.bind(c),text=c.fillText.bind(c);
let body,rider,heads,digits,medal,joint,opening,windows;
const clip=c.rect.bind(c);
c.rect=(x,y,w,h)=>{
  const m=c.getTransform();
  opening={x:(m.a*(x+w/2)+m.e-M)/2,y:(m.d*(y+h)+m.f-M)/2+9};
  clip(x,y,w,h);
};
c.drawImage=(img,...a)=>{
  if(!body){
    const [x,y,w,h]=a.slice(-4),m=c.getTransform();
    body={img,x:x*m.a+m.e,y:y*m.d+m.f,w:w*m.a,h:h*m.d};
  }
  if(img===rider&&a.length===8){
    const [x,y,w,h]=a.slice(-4),m=c.getTransform();
    windows.push([x*m.a+m.e,y*m.d+m.f,w*m.a,h*m.d]);heads++;
  }
  if(img===medal)joint++;
  draw(img,...a);
};
c.fillText=(s,...a)=>{digits.push(String(s));text(s,...a);};
function render(load,car,size,opts,offset=0){
  body=null;opening=null;windows=[];rider=load(actor(car.color));medal=load(crest);heads=joint=0;digits=[];
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,N,N);c.setTransform(2,0,0,2,M,M);
  bus(c,load,car,offset,0,size.w,size.h,opts);
  assert.equal(body.img,load(!opts.friend&&opts.equipped&&!String(opts.equipped).startsWith('trail-')?story(car):source(car)));
  assert.equal(body.w<0,car.dir==='left');
  assert.equal(joint,0,'联名不再遮挡伙伴专属车');
  if(!opts.plain&&opts.load===undefined)assert.deepEqual(digits,[String(car.cap)]);
  return {body,data:Buffer.from(c.getImageData(0,0,N,N).data.buffer),heads,opening,windows};
}
function compare(base,paint,tag,checkCoverage=false){
  for(const k of ['x','y','w','h'])assert.equal(base.body[k],paint.body[k],tag+' changed '+k);
  const a=base.data,b=paint.data;
  let painted=0,total=0;
  for(let i=0;i<a.length;i+=4){
    if(a[i+3]!==b[i+3])assert.fail(tag+' changed alpha at '+i);
    if(a[i+3]<128)continue;
    total++;
    if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>48)painted++;
  }
  if(checkCoverage){
    stats.coverage=Math.min(stats.coverage,painted/total);
    assert.ok(painted>total*.25,tag+' insufficient paint '+painted+'/'+total);
  }
  stats.bodies++;
}
// source-atop protects transparent previews. On a painted board it cannot
// protect the silhouette, so verify against a second, fully opaque surface.
function mask(img,car,tag){
  const w=img.width,h=img.height,ctx=createCanvas(w,h).getContext('2d');
  ctx.drawImage(img,0,0);
  const a=ctx.getImageData(0,0,w,h).data;
  ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);ctx.translate(w*.5,h*.5);
  for(const t of [undefined,831,1450,2970])for(const sign of [false,true])friendLivery(ctx,car,car.dir,w,h,t,sign);
  const b=ctx.getImageData(0,0,w,h).data;
  for(let i=0;i<a.length;i+=4)if(a[i+3]<128&&Math.max(b[i],b[i+1],b[i+2])>4)
    assert.fail(tag+' decoration outside original on opaque background at '+[(i/4)%w,Math.floor(i/4/w)]);
  stats.masks++;
}
const pixel=(x,y)=>4*(Math.floor(y)*N+Math.floor(x));
function plate(ref,actual,car,size,tag){
  const [dx,dy]=directions[car.dir];
  const x=M-dx*(car.cap===6?20:21),y=M-size.h+15.4;
  // The independent story coach has the same compact plate. Check the
  // complete centre, direction, colour glyph and the visible seat count.
  for(let j=-10;j<=10;j++)for(let k=-29;k<=29;k++){
    if(Math.hypot(Math.max(0,Math.abs(k+.5)-18),j+.1)>13)continue;
    const p=pixel(x+k,y+j);
    for(let z=0;z<4;z++)if(ref[p+z]!==actual[p+z])assert.fail(tag+' plate changed at '+[k,j]);
  }
  function width(d){
    let n=0;
    for(let s=-10;s<=10;s++)if(actual[pixel(x-1.1+dx*d-dy*s,y+dy*d+dx*s)]<90)n++;
    return n;
  }
  assert.ok(width(2)>=width(-6)+6,tag+' arrow facing wrong way');
  stats.plates++;
  if(car.cap===6){
    const u=M+(dx?-dx*82:size.w-22),v=M-size.h+(dx?32:66);
    let gold=0;
    for(let j=-22;j<=-2;j++)for(let k=-16;k<=16;k++){
      const p=pixel(u+k,v+j),rgb=actual[p]*65536+actual[p+1]*256+actual[p+2];
      if(rgb===0xffcf52||rgb===0xfff3a4||rgb===0xee7043)gold++;
    }
    assert.ok(gold>=90,tag+' missing five-win crown');
    stats.crowns++;
  }
}
// The five partners have different eyes. Check both pupils at the densest
// grid with the plate, joint trail, top streak crown and honour trim on.
// 头像移至车腰中心，逐车型从新位置核对瞳孔和眨眼，不能再遮住上层车窗。
const side=[[160,118,79,88,27,25],[175,96,88,70,29,26],[273,165,138,136,33,30]];
function eyes({color,cap,dir},base,styled,closed,tag){
  const [w,h,x,y,fw,fh]=dir==='up'?[1,1,.5,.766,.42,.19]:
    dir==='down'?[1,1,.5,.695,.46,.22]:side[cap/2-1];
  const ox=fw*.5*(color==='green'?.5:color==='purple'?.41:.42);
  const oy=fh*.49*(color==='yellow'?.195:color==='purple'?.11:.085);
  const box=base.body;
  for(const s of [-1,1]){
    const a=box.x+box.w*(x+s*ox)/w,b=box.y+box.h*(y+oy)/h;
    let nearest=Infinity,blink=0;
    for(let j=Math.floor(b)-9;j<=b+9;j++)for(let k=Math.floor(a)-9;k<=a+9;k++){
      const p=pixel(k,j),d=Math.hypot(k+.5-a,j+.5-b)/2;
      if(closed&&d<1.6&&Math.abs(styled[p]-closed[p])>38)blink++;
      for(let q=0;q<4;q++)if(base.data[p+q]!==styled[p+q])nearest=Math.min(d,nearest);
    }
    if(!closed){
      assert.ok(nearest>=1.15,tag+' sliding door or lamp obscured eye '+[s,nearest]);
      stats.doorEyes++;continue;
    }
    stats.clearance=Math.min(stats.clearance,nearest);
    assert.ok(nearest>=2,tag+' eye obscured '+[s,nearest]);
    assert.ok(blink>=2,tag+' eye animation missing '+[s,blink]);
    stats.eyes++;stats.blinks++;
  }
}
const grids=[[200,667],[28,667],[33,812]].map(([n,height])=>[n,area(deck[n-1].level,makeStage({width:375,height,dpr:2}))]);
for(const [format,bank] of [['WebP',media],['PNG',wx]])for(const car of cars){
  const {cap,color,dir}=car;
  const load=k=>bank.get(k);
  const name=[format,color,cap,dir].join('/'),id='night-'+color;
  const equipped={all:'crown',[color]:id};
  if(dir!=='left')mask(load(source(car)),car,name);
  const blink=({red:3770,blue:2870,yellow:2270,green:4270,purple:3270})[color];
  for(const [n,grid] of grids){
    const size=parkSize(grid,car),tag=name+'/'+n;
    const bare=render(load,car,size,{plain:true});
    const base=render(load,car,size,{plain:true,friend:true,equipped:id});
    compare(bare,base,tag,true);
    const opts={friend:true,equipped,honor:3,crown:5,lit:n===28};
    const styled=render(load,car,size,opts);
    const ref=render(load,car,size,{...opts,friend:false},color==='yellow'&&cap===6?-directions[dir][0]*2:0);
    plate(ref.data,styled.data,car,size,tag);
    const closed=render(load,car,size,{...opts,shineAt:blink});
    eyes(car,base,styled.data,closed.data,tag);
    const active=render(load,car,size,{plain:true,friend:true,shineAt:815});
    compare(bare,active,tag);
    assert.ok(!active.data.equals(base.data),tag+' missing motion');
    const still=render(load,car,size,{plain:true,friend:true});
    assert.ok(still.data.equals(base.data),tag+' unstable static mode or leaked previous skin');
    const restored=render(load,car,size,{...opts,friend:false},color==='yellow'&&cap===6?-directions[dir][0]*2:0);
    assert.ok(restored.data.equals(ref.data),tag+' failed to restore equipped skin');
  }
  if(dir!=='right')continue;
  for(const stretch of [1,.87,1.06])for(let loadCount=0;loadCount<=cap;loadCount++){
    const size={w:58,h:54};
    const opts={load:loadCount,stretch,doorOpen:loadCount===cap?0:.85,seatLight:true,exclusive:true,shineAt:210+52*loadCount};
    const a=render(load,car,size,{...opts,equipped:'trail-'+color});
    const b=render(load,car,size,{...opts,friend:true,equipped,honor:3});
    compare(a,b,name+'/bay');
    assert.equal(b.heads,loadCount,name+' rider count');
    if(loadCount===0){
      const rest=render(load,car,size,{...opts,friend:true,doorOpen:0});
      eyes(car,rest,b.data,null,name+'/bay/'+stretch);
    }
    if(loadCount===cap){
      const baseline=render(load,car,size,{...opts,friend:true});
      for(const [x,y,w,h] of baseline.windows){
        for(let j=Math.round(y+.12*h);j<y+.84*h;j++)for(let k=Math.round(x+.15*w);k<x+w*.85;k++){
          const p=pixel(k,j);
          for(let channel=0;channel<3;channel++)if(baseline.data[p+channel]!==b.data[p+channel])
            assert.fail(name+' overlays obscured passenger '+[x,y,w,h,k,j,stretch]);
        }
        stats.passengers++;
      }
    }
    if(loadCount<cap){
      const door=coachDoorAtBay(c,load,car,{x:0,y:0},equipped,stretch,true);
      assert.ok(b.opening&&Math.hypot(door.x-b.opening.x,door.y-b.opening.y)<.001,name+' door target');
    }
    stats.boardings++;
  }
}
console.log('Companion vehicle checks passed',stats);
