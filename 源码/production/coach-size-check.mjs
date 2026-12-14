// Run with an optional screenshot directory. Compare the body alone, excluding
// the shadow, roof sign, badge, crown, keys and cabin passengers.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import {createCanvas,deck,media,root,surface} from './game-surface.mjs';
import {bus,coachDoorAtBay} from '../src/paint-sprites.mjs';
import {road} from '../src/paint-yard.mjs';
import {busSkins,vehicleArtwork} from '../src/skins.mjs';
import {nativeMediaPath} from '../src/release-config.mjs';
import {area,parkSize} from '../src/board-layout.mjs';
import {makeStage} from '../src/layout.mjs';
import {render} from '../src/paint.mjs';

const req=createRequire(import.meta.url);
const paths=[...req.resolve.paths('@napi-rs/canvas'),process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES].filter(Boolean);
const {loadImage}=req(req.resolve('@napi-rs/canvas',{paths}));
const skins=busSkins.filter(s=>s.color),native=new Map(),output=process.argv[2];
const slots=series=>Object.fromEntries(skins.filter(s=>s.series===series).map(s=>[s.color,s.id]));
const equipped=slots('dessert');
const dirs=['left','right','up','down'],caps=[2,4,6];
for(const series of ['dessert','trail','night'])assert.equal(Object.keys(slots(series)).length,5);
for(const skin of skins.filter(s=>s.artwork))for(const cap of caps)for(const dir of dirs.slice(1)){
  for(const k of [vehicleArtwork(skin,cap,dir),'vehicles/'+cap+'-'+dir+'-'+skin.color+'.webp'])
    native.set(k,await loadImage(path.join(root,'production','wechat-art',nativeMediaPath(k))));
}

const limits=new Map();
function visible(image){
  if(limits.has(image))return limits.get(image);
  const {width:w,height:h}=image,c=createCanvas(w,h).getContext('2d');
  c.drawImage(image,0,0);
  const {data}=c.getImageData(0,0,w,h);
  let l=w,t=h,r=0,b=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[4*(y*w+x)+3]>=128){
    l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);
  }
  assert.ok(r>l&&b>t);
  const bounds=[l/w,t/h,r/w,b/h];
  limits.set(image,bounds);return bounds;
}

const c=createCanvas(160,160).getContext('2d');
const raster=createCanvas(256,256).getContext('2d');
let bounds,picture,maxRasterError=0,seated=0;
c.drawImage=(img,x,y,w,h,...rest)=>{
  if(bounds&&img!==picture&&rest.length)seated++;
  if(bounds||rest.length)return;
  const [l,t,r,b]=visible(img),m=c.getTransform();
  const x1=m.a*(x+l*w)+m.e,x2=m.a*(x+r*w)+m.e;
  bounds=[Math.min(x1,x2),m.d*(y+t*h)+m.f,Math.max(x1,x2),m.d*(y+b*h)+m.f];
  // Check the raster as well. Sampling an antialiased outline may round to
  // either side of one pixel even when the geometric edges agree.
  raster.setTransform(1,0,0,1,0,0);raster.clearRect(0,0,256,256);
  raster.setTransform(2*m.a,2*m.b,2*m.c,2*m.d,128+2*m.e,128+2*m.f);
  raster.drawImage(img,x,y,w,h);
  const pixels=raster.getImageData(0,0,256,256).data;
  let left=256,top=256,right=0,bottom=0;
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]>=128){
    const px=(i>>2)&255,py=i>>10;
    left=Math.min(left,px);top=Math.min(top,py);right=Math.max(right,px);bottom=Math.max(bottom,py);
  }
  bounds.pixels=[left,top,right,bottom];
  picture=img;
};
function body(load,car,size,opts){
  bounds=null;picture=null;seated=0;
  bus(c,load,car,0,0,size.w,size.h,opts);
  assert.ok(bounds);
  return bounds;
}
// Check the finished composite in addition to measuring drawImage bounds:
// vector paint must be visible, but never touch the silhouette or the glazing.
const composite=createCanvas(256,256).getContext('2d');
function pixels(load,car,{w,h},options,offset=0){
  composite.setTransform(1,0,0,1,0,0);composite.clearRect(0,0,256,256);
  composite.setTransform(2,0,0,2,128+offset,128);
  bus(composite,load,car,0,0,w,h,options);
  return composite.getImageData(0,0,256,256).data;
}
const glass={
  2:{side:[[24,51,114,70]],up:[[24,85,76,105]],down:[[24,79,89,100]]},
  4:{side:[[15,39,149,53]],up:[[21,88,90,107]],down:[[23,84,99,110]]},
  6:{side:[[22,53,245,70],[24,97,243,115]],up:[[40,123,126,149],[40,185,124,210]],
    down:[[33,105,135,130],[33,162,134,190]]}
};
let silhouettes=0,arrows=0,minCoverage=1;
function checkLivery(load,car,size,id){
  const {dir,cap,color}=car,atlas=dir==='left'?'right':dir;
  const sprite=load('vehicles/'+cap+'-'+atlas+'-'+color+'.webp');
  const scale=2*Math.min(size.w/sprite.width,size.h/sprite.height);
  const windows=glass[cap][atlas==='right'?'side':dir];
  const orig=pixels(load,car,size,{plain:true});
  const painted=pixels(load,car,size,{plain:true,equipped:id});
  let solid=0,paint=0;
  for(let p=0;p<orig.length;p+=4){
    if(orig[p+3]!==painted[p+3])assert.fail('Changed alpha at '+[id,dir,cap,p,orig[p+3],painted[p+3]]);
    if(orig[p+3]>=128)solid++;
    if(orig[p]===painted[p]&&orig[p+1]===painted[p+1]&&orig[p+2]===painted[p+2])continue;
    const x=sprite.width/2+(((p>>2)&255)+.5-128)*(dir==='left'?-1:1)/scale;
    const y=sprite.height/2+((p>>10)+.5-128)/scale;
    if(windows.some(([l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b))assert.fail('Glazing overpainted '+[id,dir,cap,x,y]);
    paint++;
  }
  const ratio=paint/solid;
  assert.ok(ratio>.05,'Too little painted detail '+[id,cap,dir,ratio]);
  minCoverage=Math.min(minCoverage,ratio);
  silhouettes++;
}
function checkArrow(load,car,size,id){
  const [dx,dy]={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}[car.dir];
  const shift=id.startsWith('night-')?-dx*(car.cap===6?(id==='night-yellow'?16:20):21):0;
  // Render the two numbers at the same device position to avoid font hinting
  // differences at the translated right edge of six-seat signs.
  const refShift=car.cap===6?shift:0;
  const base=pixels(load,car,size,{},refShift),styled=pixels(load,car,size,{equipped:id,crown:5});
  const cy=128-size.h+15.4,cx=128-1.1+shift;
  // Compact signs have closer route and capacity badges. Compare the full
  // arrow between them. bunny-size-check also checks both badges.
  const [left,right]=shift&&car.cap!==6?[-14,11]:[-30,30];
  for(let y=-11;y<=11;y++)for(let x=left;x<=right;x++){
    const i=4*(Math.round(cy+y)*256+128+x);
    for(let ch=0;ch<4;ch++)if(base[i+ch+4*refShift]!==styled[i+ch+4*shift])assert.fail('Obscured plate '+[id,car.dir,car.cap,x,y]);
  }
  // Read the shaft and arrowhead from rendered pixels in the expected direction.
  function span(d){
    let n=0;
    for(let a=-10;a<=10;a++){
      const x=Math.floor(cx+dx*d-dy*a),y=Math.floor(cy+dy*d+dx*a);
      if(styled[4*(y*256+x)]<90)n++;
    }
    return n;
  }
  assert.ok(span(2)>=span(-6)+6,'Wrong arrowhead '+[id,car.dir,car.cap,span(2),span(-6)]);
  arrows++;
}
const long=area(deck[32].level,makeStage({width:375,height:812,dpr:2}));
const short=area(deck[199].level,makeStage({width:375,height:667,dpr:1}));
let maxError=0,checked=0;
for(const bank of [media,native]){
  const load=k=>bank.get(k)??media.get(k);
  for(const {color,id,artwork,series} of skins)for(const cap of caps)for(const dir of dirs){
    const car={color,cap,dir},equipped=id;
    for(const grid of [short,long]){
      const size=parkSize(grid,car),before=body(load,car,size,{}),original=picture;
      const after=body(load,car,size,{equipped,crown:5});
      if(artwork)assert.notEqual(original,picture);else assert.equal(original,picture);
      compare(before,after);
      checkArrow(load,car,size,id);
      if(!artwork){
        checkLivery(load,car,size,id);
        load.cacheCanvas=createCanvas;
        try{checkLivery(load,car,size,id);checkArrow(load,car,size,id);}
        finally{delete load.cacheCanvas;}
      }
      compare(before,body(load,car,size,{equipped,exclusive:true,load:0}));
      if(bank===native&&grid===long&&cap===6&&dir==='right'&&['red','yellow'].includes(color))
        console.log(series,color,'6-seat width × height',after[2]-after[0],after[3]-after[1]);
    }
    if(dir==='right')for(const stretch of [1,.87])for(const count of [0,cap]){
      const opts={stretch,exclusive:true,load:count,doorOpen:count?0:1},size={w:58,h:54};
      compare(body(load,car,size,opts),body(load,car,size,{...opts,equipped}));
      assert.equal(seated,count,'Rendered passenger count '+id);
      const door=coachDoorAtBay(c,load,car,{x:0,y:0},equipped,stretch);
      assert.ok(door.x>0&&door.x<bounds[2]&&door.y>9&&door.y<bounds[3]+9);
    }
  }
}
function compare(before,after){
  const error=Math.max(...before.map((n,i)=>Math.abs(n-after[i])));
  assert.ok(error<.001,JSON.stringify({before,after}));
  maxRasterError=Math.max(maxRasterError,...before.pixels.map((v,i)=>Math.abs(v-after.pixels[i])));
  maxError=Math.max(error,maxError);checked++;
}
console.log('Car body comparisons',checked,'maximum logical edge error',maxError,'max raster edge delta @2x',maxRasterError);
console.log('Rendered plate directions',arrows,'identical livery outlines',silhouettes,'minimum paint coverage',minCoverage);
assert.ok(maxRasterError<=1,'Rendered body edge moved by over one physical pixel at 2x');
assert.deepEqual([checked,arrows,silhouettes],[1800,960,480]);
{
  const game=surface({profile:{next:33}});game.tick(2100);game.tap('play');game.tick(50);
  for(const hand of [null,{id:1}]){
    const view={...game.view(),hand,hitboxes:[]},labels=[];
    composite.fillText=value=>labels.push(value);
    road(composite,k=>media.get(k),view);
    assert.deepEqual(view.hitboxes.filter(b=>b.action==='openbay').map(b=>b.value),hand?[]:[3,4]);
    assert.equal(labels.filter(v=>v==='限三泊位').length,hand?2:0);
    assert.equal(labels.filter(v=>v==='扩展泊位').length,hand?0:2);
  }
}

if(output){
  const load=k=>native.get(k)??media.get(k);
  const columns=['原车','奶油日常','奶油童话'];
  const colors=Object.keys(equipped);
  for(const dir of dirs){
    const pitch=['left','right'].includes(dir)?88:141;
    const w=792,h=pitch*5+60,canvas=createCanvas(w*2,h*2),g=canvas.getContext('2d');
    g.scale(2,2);g.fillStyle='#f9efdc';g.fillRect(0,0,w,h);
    g.textAlign='center';g.fillStyle='#49372a';g.font='bold 18px "Microsoft YaHei",sans-serif';
    for(const [i,name] of columns.entries())g.fillText(name,132+i*264,35);
    for(const [j,color] of colors.entries())for(const [i,series] of ['', 'trail','night'].entries()){
      g.fillStyle=j%2?'#f5e5ca':'#efdcbb';g.fillRect(i*264+4,j*pitch+49,256,pitch-3);
      const id=slots(series)[color];
      for(const [n,cap] of caps.entries()){
        const car={color,cap,dir},x=264*i+[41,116,202][n],y=pitch*j+48+pitch*.5;
        const img=load('vehicles/'+cap+'-'+(dir==='left'?'right':dir)+'-'+color+'.webp');
        const scale=Math.min((cap===6?96:68)/img.width,116/img.height);
        bus(g,load,car,x,y,img.width*scale,img.height*scale,{equipped:id,plain:true});
      }
    }
    fs.writeFileSync(path.join(output,'livery-'+dir+'.png'),canvas.toBuffer('image/png'));
  }
  for(const [station,height] of [[33,812],[33,667],[174,667],[200,667]]){
    const game=surface({width:375,height,profile:{next:station,streak:5,
      cleared:Array.from({length:station-1},(_,i)=>i+1),skins:{unlocked:busSkins.map(s=>s.id),equippedByColor:equipped}}});
    game.tick(2100);game.tap('play');
    if(game.view().panel?.name==='story')game.tap('skip');
    if(game.view().panel?.name==='mechanic')game.tap('mechanicOK');
    game.tick(3100);
    const view=game.view();
    assert.equal(view.level.id,station);
    assert.equal(view.streak,5);
    const shot=(suffix,slots=equipped)=>{
      const canvas=createCanvas(750,height*2),ctx=canvas.getContext('2d');
      ctx.scale(2,2);
      const profile={...view.profile,skins:{...view.profile.skins,equippedByColor:slots}};
      render(ctx,{...view,profile},load);
      fs.writeFileSync(path.join(output,station+'-'+height+'-'+suffix+'.png'),canvas.toBuffer('image/png'));
    };
    if(station===33){
      shot('original',{});
      shot('mixed',{green:equipped.green,yellow:equipped.yellow,purple:equipped.purple});
      for(const series of ['trail','night'])shot(series,slots(series));
      const rowH=40+Math.ceil(view.stage.dock-view.stage.yardTop)-5;
      const sheet=createCanvas(1500,rowH*4),g=sheet.getContext('2d');
      g.scale(2,2);g.fillStyle='#fff5df';g.fillRect(0,0,750,rowH*2);
      const variants=[['原车',{}],['奶油甜品屋',equipped],['奶油日常',slots('trail')],['奶油童话',slots('night')]];
      for(const [i,[title,equippedByColor]] of variants.entries()){
        const profile={...view.profile,skins:{...view.profile.skins,equippedByColor}};
        g.save();g.translate((i%2)*375,Math.floor(i/2)*rowH);
        g.fillStyle='#4c3424';g.font='bold 17px "Microsoft YaHei",sans-serif';g.fillText(title,19,26);
        g.beginPath();g.rect(0,40,375,rowH-40);g.clip();
        g.translate(0,40-view.stage.yardTop);
        render(g,{...view,profile},load);g.restore();
      }
      fs.writeFileSync(path.join(output,'33-'+height+'-size-and-direction.png'),sheet.toBuffer('image/png'));
      game.tap('car','1');game.tick(410);
      assert.equal(game.view().visual.bump.other,'2');
      Object.assign(view,game.view());shot('blocked',{green:equipped.green,yellow:equipped.yellow,purple:equipped.purple});
    }else{
      shot('mechanics');
      for(const series of ['trail','night'])shot(series,slots(series));
    }
  }
}
