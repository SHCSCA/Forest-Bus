// node production/bunny-size-check.mjs
// Test the actual night-yellow slot in both asset sets. No generated screenshots,
// fixture vehicles or hitbox substitutions. Glow/trail effects live outside bus().
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
import {area,bayPos,parkSize} from '../src/board-layout.mjs';
import {dispatch,footprint,initial,legal} from '../src/core.mjs';
import {makeStage} from '../src/layout.mjs';
import {label,oval,rect} from '../src/paint-kit.mjs';
import {bus,coachDoorAtBay} from '../src/paint-sprites.mjs';
import {yard} from '../src/paint-yard.mjs';
import {nativeMediaPath,releaseConfig} from '../src/release-config.mjs';
import {findSkin,vehicleArtwork} from '../src/skins.mjs';
import {createCanvas,deck,media,root,surface} from './game-surface.mjs';

const id='night-yellow',design=findSkin(id);
assert.equal(design?.color,'yellow');
assert.equal(design.bunny,true,'night-yellow must use the independent lop-eared artwork');
assert.equal(design.artwork,'vehicles/bunny/lop.webp');
const caps=[2,4,6],directions={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
const dirs=Object.keys(directions),times=[undefined,0,370,1040,1260,2270,4160];
const screens=[{height:667,level:200},{height:812,level:33}];
const require=createRequire(import.meta.url);
const paths=[...(require.resolve.paths('@napi-rs/canvas')||[]),process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES].filter(Boolean);
const {loadImage}=require(require.resolve('@napi-rs/canvas',{paths}));
const original=(cap,dir)=>'vehicles/'+cap+'-'+(dir==='left'?'right':dir)+'-yellow.webp';
const art=(cap,dir)=>vehicleArtwork(design,cap,dir);
const keys=new Set(['cast/yellow-stand.webp']);
for(const cap of caps)for(const dir of dirs){
  const view=directions[dir][0]?'side':dir;
  const suffix=cap===4&&view==='side'?'':'-'+cap+'-'+view;
  assert.equal(art(cap,dir),'vehicles/bunny/lop'+suffix+'.webp');
  keys.add(original(cap,dir));keys.add(art(cap,dir));
}
assert.equal(keys.size,19);
const wx=new Map();
for(const key of keys){
  assert.ok(media.get(key)?.width,'WebP '+key);
  const file=nativeMediaPath(key);
  assert.ok(file.endsWith('.png'),file);
  wx.set(key,await loadImage(path.join(root,'production','wechat-art',file)));
}
const banks={WebP:k=>media.get(k),PNG:k=>wx.get(k)??media.get(k)};
const stats={bodies:0,logical:0,raster:0,plates:0,compact:0,crowns:0,eyes:0,clearance:Infinity,blinks:0,waves:0,lights:0,bays:0,touches:0,trips:0};
const pixels=256,center=pixels/2,ctx=createCanvas(pixels,pixels).getContext('2d');
const draw=ctx.drawImage.bind(ctx),cache=new WeakMap();
let body,seats,opening;
const rectangle=ctx.rect.bind(ctx);
ctx.rect=(x,y,w,h)=>{
  const m=ctx.getTransform();
  // The final clipping rectangle when boarding is the sliding door. Measure
  // its lower centre separately from the passenger animation's destination.
  opening={x:(m.a*(x+w*.5)+m.e-center)/2,y:9+(m.d*(y+h)+m.f-center)/2};
  rectangle(x,y,w,h);
};
function bounds(data,w,h){
  let l=w,t=h,r=0,b=0;
  for(let p=3;p<data.length;p+=4)if(data[p]>=128){
    const i=p>>2,x=i%w,y=Math.floor(i/w);
    l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);
  }
  assert.ok(l<r&&t<b,'No opaque body');
  return [l,t,r,b];
}
// Derive geometry from the decoded, non-transparent pixels of the actual
// drawImage source. This deliberately does not use coachBox() or its trim data.
function sourceBounds(img,sx,sy,sw,sh){
  const key=[sx,sy,sw,sh].join(',');
  if(!cache.has(img))cache.set(img,new Map());
  const frames=cache.get(img);
  if(!frames.has(key)){
    const c=createCanvas(sw,sh).getContext('2d');
    c.drawImage(img,sx,sy,sw,sh,0,0,sw,sh);
    const [l,t,r,b]=bounds(c.getImageData(0,0,sw,sh).data,sw,sh);
    frames.set(key,[l/sw,t/sh,r/sw,b/sh]);
  }
  return frames.get(key);
}
ctx.drawImage=(img,...args)=>{
  if(!body){
    const [x,y,w,h]=args.slice(-4);
    const crop=args.length===8?args.slice(0,4):[0,0,img.width,img.height];
    const [l,t,r,b]=sourceBounds(img,...crop),m=ctx.getTransform();
    const X=u=>(m.a*(x+u*w)+m.e-center)/2,Y=v=>(m.d*(y+v*h)+m.f-center)/2;
    body={img,mirrored:m.a<0,edges:[Math.min(X(l),X(r)),Y(t),Math.max(X(l),X(r)),Y(b)]};
  }
  if(img===rider&&args.length===8)seats++;
  draw(img,...args);
};
let rider;
function render(load,car,size,options){
  body=null;opening=null;seats=0;rider=load('cast/yellow-stand.webp');
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,pixels,pixels);
  ctx.setTransform(2,0,0,2,center,center);
  bus(ctx,load,car,0,0,size.w,size.h,options);
  const dir=options.rot??car.dir;
  const key=(options.equipped?art:original)(car.cap,dir);
  assert.equal(body?.img,load(key),'Incorrect or missing body asset '+key);
  assert.equal(body.mirrored,dir==='left',key+' incorrect body orientation '+dir);
  return {data:Buffer.from(ctx.getImageData(0,0,pixels,pixels).data.buffer),edges:body.edges,seats,opening};
}
const delta=(a,b)=>Math.max(...a.map((value,i)=>Math.abs(value-b[i])));
function compareBody(base,paint,tag){
  const geometric=delta(base.edges,paint.edges);
  assert.ok(geometric<.001,tag+' logical '+JSON.stringify([base.edges,paint.edges]));
  const a=bounds(base.data,pixels,pixels),b=bounds(paint.data,pixels,pixels);
  const raster=delta(a,b);
  assert.ok(raster<=1,tag+' 2x edge '+JSON.stringify([a,b]));
  stats.logical=Math.max(stats.logical,geometric);
  stats.raster=Math.max(stats.raster,raster);
  stats.bodies++;
}
// Independent 2x reference for the narrowed 32-unit plate. Render the two
// ear marks explicitly so a generic dot in their place cannot pass.
const plateCanvas=createCanvas(pixels,pixels).getContext('2d');
function compactEnds(cap,cy,lit){
  const c=plateCanvas,ink='#8d5a10';
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,pixels,pixels);
  c.setTransform(2,0,0,2,center,cy);
  rect(c,-16,-7.5,32,15,7,lit?'#ffe391':'#fffbed','#412e22',1.1);
  oval(c,-10.75,0,3.6,3.6,ink);
  for(const sign of [-1,1])oval(c,-10.75+sign*2.6*.43,0,2.6*.26,2.6,'#fffdf4');
  rect(c,6,-6.3,9,12.6,4,ink);
  label(c,cap,10.5,.35,10.5,'#fffdf6',{align:'center',bold:true});
  return c.getImageData(0,0,pixels,pixels).data;
}
function comparePlate(a,b,car,{w,h},{crown,lit},tag){
  const [dx,dy]=directions[car.dir],compact=dx!==0&&car.cap!==6;
  const shift=-dx*(compact?21:16),cy=center-h+15.4,cx=center+shift-1.1;
  const offset=(x,y)=>4*(y*pixels+x);
  // Compare the original arrow after translation. For short horizontal
  // vehicles the ears and number have their own backing and inset.
  const ends=compact&&compactEnds(car.cap,cy,lit);
  let signPixels=0;
  const half=compact?12:11;
  for(let y=-half;y<=half;y++)for(let x=-30;x<=30;x++){
    const i=offset(center+x,Math.round(cy+y));
    const reference=compact&&(x< -14||x>11)?ends:a;
    if(reference===ends&&reference[i+3]!==255)continue;
    signPixels++;
    for(let k=0;k<4;k++)if(reference[i+k]!==b[i+4*shift+k])
      assert.fail(tag+' '+(x< -14?'ears':x>11?'number':'arrow')+' '+[x,y,k,reference[i+k],b[i+4*shift+k]]);
  }
  assert.ok(signPixels>=61*23,tag+' incomplete sign '+signPixels);
  if(compact)stats.compact++;
  function span(distance){
    let dark=0;
    for(let side=-10;side<=10;side++){
      const x=Math.floor(cx+dx*distance-dy*side),y=Math.floor(cy+dy*distance+dx*side);
      if(b[offset(x,y)]<90)dark++;
    }
    return dark;
  }
  assert.ok(span(2)>=span(-6)+6,tag+' arrowhead points elsewhere');
  stats.plates++;
  if(car.cap!==6||!crown)return;
  // Compare the metal, highlight and jewel on the crown. Edges and drop
  // shadows blend with the underlying paint and are intentionally excluded.
  const x0=Math.round(center+(dx?-62:w-22)),y0=Math.round(center-h+(dx?32:66));
  const crownShift=dx?62-dx*78:0;
  const metal=crown>=5?[0xffcf52,0xfff3a4,0xee7043]:[0xf0b348,0xfff3a4,0xa6653c];
  let solid=0;
  for(let y=y0-22;y<=y0-2;y++)for(let x=x0-16;x<=x0+16;x++){
    const i=offset(x,y),rgb=(a[i]<<16)|(a[i+1]<<8)|a[i+2];
    if(!metal.includes(rgb))continue;
    solid++;
    for(let k=0;k<4;k++)if(a[i+k]!==b[i+4*crownShift+k])assert.fail(tag+' crown '+[x+crownShift,y]);
  }
  assert.ok(solid>90,tag+' crown missing '+solid);
  stats.crowns++;
}
// Reproject both eyes from the original illustration, then compare the
// plated sprite with the exact same pose without any plate or crown.
const eyeAnchors=[
  [297,233,199,90,252,80],[430,242,328,89,385,82],[402,290,319,106,365,98]
];
function clearEyes(base,decorated,car,tag){
  const [l,t,r,b]=base.edges,[w,h,x1,y1,x2,y2]=eyeAnchors[car.cap/2-1];
  for(const [x,y] of [[x1,y1],[x2,y2]]){
    const cx=center+2*(l+(r-l)*(car.dir==='left'?1-x/w:x/w)),cy=center+2*(t+(b-t)*y/h);
    let distance=Infinity;
    for(let j=Math.floor(cy)-12;j<=Math.ceil(cy)+12;j++)for(let i=Math.floor(cx)-12;i<=Math.ceil(cx)+12;i++){
      const p=4*(j*pixels+i);
      for(let k=0;k<4;k++)if(base.data[p+k]!==decorated.data[p+k]){
        distance=Math.min(distance,Math.hypot(i+.5-cx,j+.5-cy)/2);break;
      }
    }
    assert.ok(distance>=2,tag+' plate/crown over eye '+[x,y,distance]);
    stats.clearance=Math.min(distance,stats.clearance);
    stats.eyes++;
  }
}
// Sample separate regions of the finished image. A glittering star on its
// own must not count as two blinking eyes or a waving paw.
function changed(a,b,car,u,v,r=.041){
  const [left,top,right,bottom]=a.edges;
  const x0=center+2*(left+(right-left)*(car.dir==='left'?1-u:u)),y0=center+2*(top+(bottom-top)*v);
  const radius=Math.ceil(2*r*(bottom-top));
  let count=0;
  for(let y=Math.floor(y0)-radius;y<=Math.floor(y0)+radius;y++){
    for(let x=Math.floor(x0)-radius;x<=Math.floor(x0)+radius;x++){
      const k=4*(y*pixels+x);
      if(Math.max(...[0,1,2].map(ch=>Math.abs(a.data[k+ch]-b.data[k+ch])))>30)count++;
    }
  }
  return count;
}
function animation(load,car,size,tag,frames){
  const {cap,dir}=car,i=cap/2-1;
  for(const {data} of frames)for(let k=3;k<data.length;k+=4){
    if(data[k]!==frames[0].data[k])assert.fail(tag+' animated alpha changed at '+k);
  }
  if(dir==='up'){
    assert.ok(changed(frames[2],frames[3],car,.5,[.75,.76,.80][i],.12)>1,tag+' static tail light');
    stats.lights++;
    return;
  }
  // Match the star pulse exactly on either side of a blink to isolate it.
  const opts={plain:true,equipped:id,shineAt:1040+2000*Math.PI/4.9};
  const open=render(load,car,size,opts),closed=frames[times.indexOf(1040)];
  const front=dir==='down';
  const eyes=front?[[.35,.66,.60],[.36,.64,.65],[.36,.64,.68]][i]:
    [[.67,.85,.36],[.76,.90,.35],[.79,.91,.35]][i];
  for(const x of eyes.slice(0,2))assert.ok(changed(open,closed,car,x,eyes[2],.058)>1,tag+' eye '+x);
  stats.blinks++;
  const happy=render(load,car,size,{...opts,seatLight:true});
  const x=front?.38:[.72,.77,.78][i],y=front?[.75,.79,.80][i]:.56;
  assert.ok(changed(open,happy,car,x,y,.063)>1,tag+' paw');
  stats.waves++;
}
assert.deepEqual([deck[199].level.rows,deck[199].level.cols],[7,6]);
for(const [format,load] of Object.entries(banks))for(const {height,level} of [...screens,{height:667,level:28}]){
  const stage=makeStage({width:375,height,dpr:2}),grid=area(deck[level-1].level,stage);
  for(const cap of caps)for(const dir of dirs){
    const car={cap,dir,color:'yellow'},size=parkSize(grid,car);
    const tag=[format,height,level,cap,dir].join('/');
    const bare=render(load,car,size,{plain:true});
    const frames=[];
    for(const [index,shineAt] of times.entries()){
      const frame=tag+'/'+shineAt;
      const painted=render(load,car,size,{plain:true,shineAt,equipped:id});
      compareBody(bare,painted,frame);
      assert.ok(!bare.data.equals(painted.data),frame+' absent skin');
      frames.push(painted);
      const crown=[0,3,5][index%3],opts={shineAt,crown,lit:index===3};
      const a=render(load,car,size,opts),b=render(load,car,size,{...opts,equipped:id});
      comparePlate(a.data,b.data,car,size,opts,frame);
      if(directions[dir][0])clearEyes(painted,b,car,frame);
    }
    animation(load,car,size,tag,frames);
    // The real approach begins in the parking grid at the same size. The
    // canopy/plate disappear and the windows become available for passengers.
    const incoming={rot:dir,exclusive:true,load:0,shineAt:1530};
    compareBody(render(load,car,size,incoming),render(load,car,size,{...incoming,equipped:id}),tag+'/in');
  }
  for(const cap of caps){
    const car={cap,dir:'right',color:'yellow'},size={w:58,h:54};
    for(const stretch of [1,.87,1.06])for(let n=0;n<=cap;n++){
      const opts={rot:'right',load:n,stretch,exclusive:true,seatLight:n>0,doorOpen:n===cap?0:.91,shineAt:370+n*138};
      const a=render(load,car,size,opts),b=render(load,car,size,{...opts,equipped:id});
      const tag=[format,height,cap,'bay',n,stretch].join('/');
      compareBody(a,b,tag);
      assert.equal(b.seats,n,tag+' seated riders');
      const door=coachDoorAtBay(ctx,load,car,{x:0,y:0},id,stretch);
      assert.ok(door.x>0&&door.x<b.edges[2]&&door.y>9&&door.y<b.edges[3]+9,tag+' door');
      if(n<cap)assert.ok(b.opening&&Math.hypot(door.x-b.opening.x,door.y-b.opening.y)<.001,tag+' boarding destination misses door');
      stats.bays++;
    }
  }
}

// Choose real opening moves where this car can board all riders immediately.
// The first two-seat left/up moves also exercise vehicles in garages.
function playable(cap,dir){
  for(const {level} of deck){
    if(level.id<9)continue;
    const state=initial(level);
    const car=legal(level,state).find(v=>v.color==='yellow'&&v.cap===cap&&v.dir===dir&&!v.blind&&
      dispatch(level,state,v.id).events.some(event=>event.type==='leave'&&event.car===v.id));
    if(car)return {level,car};
  }
  assert.fail('Missing playable route '+[cap,dir]);
}
const board=createCanvas(375,812).getContext('2d');
function play(height,load,cap,dir){
  const {level,car}=playable(cap,dir);
  const tag=[level.id,car.id,cap,dir,height].join('/');
  const profile={next:level.id,skins:{unlocked:[id],equippedByColor:{yellow:id}}};
  const g=surface({height,profile,overrides:{load}});
  g.tick(2100);g.tap('play');
  if(g.view().panel?.name==='story')g.tap('skip');
  if(g.view().panel?.name==='mechanic')g.tap('mechanicOK');
  g.tick(60);
  const view=g.view(),{stage}=view;
  assert.equal(view.level.id,level.id,tag);
  assert.equal(view.profile.skins.equippedByColor.yellow,id);
  const areaBox=area(level,stage);
  const expected=footprint(car).map(([x,y])=>({
    x:areaBox.x+x*areaBox.w,y:areaBox.y+y*areaBox.h,w:areaBox.w,h:areaBox.h,action:'car',value:car.id
  }));
  for(const equippedByColor of [{},{yellow:id}]){
    const hitboxes=[];
    yard(board,load,{...view,hitboxes,profile:{...view.profile,skins:{equippedByColor}}});
    assert.deepEqual(hitboxes.filter(b=>b.action==='car'&&b.value===car.id),expected,tag+' hit area');
  }
  assert.deepEqual(g.target('car',car.id),expected[0]);
  const before=structuredClone(g.view().state);
  for(const box of expected){
    // A point inside a corner must preview the target. Sliding the press
    // outside the car must cancel it, without consuming the move.
    const x=box.x+.4,y=box.y+.4;
    g.point(x,y,'down');g.tick(releaseConfig.timing.preview+5);
    assert.equal(g.view().preview?.car.id,car.id,tag+' corner');
    const outside=Math.min(...expected.map(v=>v.x))-.4;
    g.point(outside,y,'move');assert.equal(g.view().preview,null,tag+' slid off');
    g.point(outside,y,'up');
    assert.deepEqual(g.view().state,before,tag+' cancel');
    stats.touches++;
  }
  const c=g.host.canvas.getContext('2d'),drawImage=c.drawImage.bind(c);
  const bay=bayPos(0,stage),side=load(art(cap,'right')),passenger=load('cast/yellow-stand.webp');
  let seen=[],heads=0;
  c.drawImage=(img,...args)=>{
    const {e:x,f:y}=c.getTransform();
    if(img===passenger&&args.length===8&&Math.abs(x-bay.x)<2&&Math.abs(y-bay.y-9)<4)heads++;
    if(img===side)seen.push({x,y});
    drawImage(img,...args);
  };
  function tick(ms){seen=[];heads=0;g.tick(ms);}
  const tail=expected.at(-1),x=tail.x+tail.w-.4,y=tail.y+tail.h-.4;
  g.point(x,y,'down');g.point(x,y,'up');
  const moving=kind=>g.view().visual.transit.find(v=>v.kind===kind&&v.id===car.id);
  const incoming=moving('in');
  assert.ok(incoming,tag+' tap did not dispatch');
  assert.equal(g.view().state.moves,before.moves+1);
  tick(Math.ceil(incoming.end-g.view().t)+1);
  const parked=()=>g.view().visual.bays[0];
  assert.equal(parked()?.id,car.id,tag+' missed bay');
  assert.equal(parked()?.load,0);
  assert.ok(seen.some(p=>Math.abs(p.x-bay.x)<1&&Math.abs(p.y-bay.y-9)<2),tag+' side view missing');
  for(let n=1;n<=cap;n++){
    for(let i=0;i<12&&parked()?.load<n;i++)tick(48);
    assert.equal(parked()?.load,n,tag+' boarding');
    assert.equal(heads,n,tag+' visible passengers');
  }
  tick(Math.ceil(parked().leaveAt-g.view().t)+2);
  const out=moving('out');
  assert.ok(out,tag+' no departure');
  assert.equal(parked(),null);
  tick(Math.floor((out.end-g.view().t)*.52));
  const p=out.point(g.view().t,stage);
  assert.ok(seen.some(b=>Math.hypot(b.x-p.x,b.y-p.y)<2),tag+' missing skin on moving bus');
  const opts={rot:'right',load:cap,exclusive:true,shineAt:g.view().t};
  const a=render(load,car,out,opts),b=render(load,car,out,{...opts,equipped:id});
  compareBody(a,b,tag+'/out');
  assert.equal(b.seats,cap,tag+' lost passengers');
  tick(Math.ceil(out.end-g.view().t)+1);
  assert.ok(!moving('out'),tag+' stuck after departure');
  stats.trips++;
}
for(const [i,{height}] of screens.entries())for(const cap of caps)for(const dir of dirs)
  play(height,i?banks.PNG:banks.WebP,cap,dir);
assert.equal(stats.trips,24);
console.log('night-yellow',JSON.stringify(stats));
