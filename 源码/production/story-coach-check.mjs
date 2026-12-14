// node production/story-coach-check.mjs
// Exercise the four independent character bodies on decoded WebP / game PNG
// files, followed by real shop trials on an in-memory, offline game surface.
import assert from 'node:assert/strict';
import path from 'node:path';
import {createRequire} from 'node:module';
import {area,bayPos,parkSize} from '../src/board-layout.mjs';
import {vehicle} from '../src/core.mjs';
import {makeStage} from '../src/layout.mjs';
import {badgeMark,label,oval,rect,skin} from '../src/paint-kit.mjs';
import {bus,coachDoorAtBay} from '../src/paint-sprites.mjs';
import {nativeMediaPath} from '../src/release-config.mjs';
import {coachTrip,findSkin,vehicleArtwork} from '../src/skins.mjs';
import {createCanvas,deck,media,root,surface} from './game-surface.mjs';

const require=createRequire(import.meta.url);
const paths=[...(require.resolve.paths('@napi-rs/canvas')||[]),process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES].filter(Boolean);
const {loadImage}=require(require.resolve('@napi-rs/canvas',{paths}));
const directions={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
const colors=['red','blue','green','purple'],caps=[2,4,6],dirs=Object.keys(directions);
const original=(color,cap,dir)=>'vehicles/'+cap+'-'+(dir==='left'?'right':dir)+'-'+color+'.webp';
const actor=color=>'cast/'+color+'-stand.webp';
const crestKey='vehicles/story/joint.webp';
const keys=new Set([crestKey]);
for(const color of colors){
  const design=findSkin('night-'+color);
  assert.equal(design?.story,true,color+' missing story coach');
  assert.equal(design.color,color);
  keys.add(actor(color));
  for(const cap of caps)for(const dir of dirs){
    const view=directions[dir][0]?'side':dir;
    const suffix=cap===4&&view==='side'?'':'-'+cap+'-'+view;
    const key=vehicleArtwork(design,cap,dir);
    assert.equal(key,'vehicles/story/'+color+suffix+'.webp');
    keys.add(key);keys.add(original(color,cap,dir));
  }
}
assert.equal(keys.size,4*(9+9+1)+1);
const wx=new Map();
for(const key of keys){
  assert.ok(media.get(key)?.width,'WebP '+key);
  const file=nativeMediaPath(key);
  assert.ok(file.endsWith('.png'),file);
  wx.set(key,await loadImage(path.join(root,'production','wechat-art',file)));
}
const banks={WebP:k=>media.get(k),PNG:k=>wx.get(k)??media.get(k)};
const stats={bodies:0,logical:0,raster:0,plates:0,compact:0,crowns:0,animated:0,eyes:0,clearance:Infinity,blinks:0,bays:0,trips:0,passengers:0};
const joint={plates:0,compact:0,crowns:0,eyes:0,clearance:Infinity,blinks:0,
  minPixels:Infinity,minLeaf:Infinity,minPetals:Infinity};
const pixels=256,center=pixels/2,ctx=createCanvas(pixels,pixels).getContext('2d');
const draw=ctx.drawImage.bind(ctx),cache=new WeakMap();
let body,seats,opening,labels,crestArt,crestX;
const text=ctx.fillText.bind(ctx);
ctx.fillText=(value,...rest)=>{labels.push(String(value));text(value,...rest);};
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
  if(img===crestArt){
    const m=ctx.getTransform(),[x,,w]=args.slice(-4);
    crestX=m.a*(x+w*.5)+m.e;
  }
  draw(img,...args);
};
let rider;
function render(load,car,size,options,x=0){
  body=null;opening=null;seats=0;labels=[];rider=load(actor(car.color));
  crestArt=load(crestKey);crestX=undefined;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,pixels,pixels);
  ctx.setTransform(2,0,0,2,center,center);
  bus(ctx,load,car,x,0,size.w,size.h,options);
  const dir=options.rot??car.dir;
  const id=typeof options.equipped==='string'?options.equipped:options.equipped?.[car.color];
  const key=id?vehicleArtwork(findSkin(id),car.cap,dir):original(car.color,car.cap,dir);
  assert.equal(Number.isFinite(crestX),options.equipped?.all==='crown',key+' unexpected or missing crest artwork');
  if(!options.plain&&!options.exclusive&&options.load===undefined)
    assert.deepEqual(labels,[String(car.cap)],key+' wrong seat count');
  assert.equal(body?.img,load(key),'Incorrect or missing body asset '+key);
  assert.equal(body.mirrored,dir==='left',key+' incorrect body orientation '+dir);
  return {data:Buffer.from(ctx.getImageData(0,0,pixels,pixels).data.buffer),edges:body.edges,seats,opening,crestX};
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
// Independent 2x reference for the narrowed 32-unit plate.
const plateCanvas=createCanvas(pixels,pixels).getContext('2d');
function compactEnds({cap,color},cy,lit){
  const c=plateCanvas,ink=skin[color].line;
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,pixels,pixels);
  c.setTransform(2,0,0,2,center,cy);
  rect(c,-16,-7.5,32,15,7,lit?'#ffe391':'#fffbed','#412e22',1.1);
  oval(c,-10.75,0,3.6,3.6,ink);
  badgeMark(c,color,-10.75,0,2.6,'#fffdf4');
  rect(c,6,-6.3,9,12.6,4,ink);
  label(c,cap,10.5,.35,10.5,'#fffdf6',{align:'center',bold:true});
  return c.getImageData(0,0,pixels,pixels).data;
}
function comparePlate(a,b,car,{w,h},{crown,lit},tag,count=stats){
  const [dx,dy]=directions[car.dir],compact=dx!==0&&car.cap!==6;
  const shift=-dx*(compact?21:20),cy=center-h+15.4,cx=center+shift-1.1;
  const offset=(x,y)=>4*(y*pixels+x);
  // The six-seat original is rendered at the same absolute plate position
  // because a blit after rasterization changes four antialiased corner pixels.
  const baseShift=compact?0:shift;
  const ends=compact&&compactEnds(car,cy,lit);
  let signPixels=0;
  const half=compact?12:11;
  for(let y=-half;y<=half;y++)for(let x=-30;x<=30;x++){
    const i=offset(center+x,Math.round(cy+y));
    const reference=compact&&(x< -14||x>11)?ends:a;
    if(reference===ends&&reference[i+3]!==255)continue;
    signPixels++;
    for(let k=0;k<4;k++)if(reference[i+4*baseShift+k]!==b[i+4*shift+k])
      assert.fail(tag+' '+(x< -14?'badge':x>11?'number':'arrow')+' '+[x,y,k,reference[i+4*baseShift+k],b[i+4*shift+k]]);
  }
  assert.ok(signPixels>=61*23,tag+' incomplete sign '+signPixels);
  if(compact)count.compact++;
  function span(distance){
    let dark=0;
    for(let side=-10;side<=10;side++){
      const x=Math.floor(cx+dx*distance-dy*side),y=Math.floor(cy+dy*distance+dx*side);
      if(b[offset(x,y)]<90)dark++;
    }
    return dark;
  }
  assert.ok(span(2)>=span(-6)+6,tag+' arrowhead points elsewhere');
  count.plates++;
  if(car.cap!==6||!crown)return;
  // Compare the metal, highlight and jewel on the crown. Edges and drop
  // shadows blend with the underlying paint and are intentionally excluded.
  const x0=Math.round(center+(dx?baseShift-62:w-22)),y0=Math.round(center-h+(dx?32:66));
  const crownShift=dx?62-dx*82-baseShift:0;
  const metal=crown>=5?[0xffcf52,0xfff3a4,0xee7043]:[0xf0b348,0xfff3a4,0xa6653c];
  let solid=0;
  for(let y=y0-22;y<=y0-2;y++)for(let x=x0-16;x<=x0+16;x++){
    const i=offset(x,y),rgb=(a[i]<<16)|(a[i+1]<<8)|a[i+2];
    if(!metal.includes(rgb))continue;
    solid++;
    for(let k=0;k<4;k++)if(a[i+k]!==b[i+4*crownShift+k])assert.fail(tag+' crown '+[x+crownShift,y]);
  }
  assert.ok(solid>90,tag+' crown missing '+solid);
  count.crowns++;
}

// Measured eye centres on the independent WebP masters, side then front.
// A full blink must change both eyes even while the plate and crown are on.
const eyePoints={
 red:[
  [[319,247,240,100,289,89],[437,247,357,100,406,89],[432,295,345,122,399,111]],
  [[252,344,92,220,167,220],[284,396,105,270,187,270],[285,427,104,305,184,305]]],
 blue:[
  [[295,235,205,89,256,77],[425,246,327,91,384,82],[410,296,310,104,369,95]],
  [[267,346,95,209,178,209],[290,398,106,261,190,261],[294,427,106,292,189,292]]],
 green:[
  [[295,234,200,79,266,61],[429,237,326,83,396,63],[407,292,300,91,373,73]],
  [[271,353,91,199,184,197],[300,411,101,252,200,250],[297,430,102,284,197,282]]],
 purple:[
  [[303,238,216,93,271,81],[423,246,327,96,387,84],[415,293,317,111,379,98]],
  [[273,346,95,209,183,209],[304,398,107,259,198,258],[303,426,107,294,196,294]]]
};
function checkEyes({color,cap,dir},painted,styled,staticData,blink,tag,count=stats){
  if(dir==='up')return;
  const [w,h,lx,ly,rx,ry]=eyePoints[color][dir==='down'?1:0][cap/2-1];
  const [l,t,r,b]=painted.edges;
  for(const [x,y] of [[lx,ly],[rx,ry]]){
    const cx=center+2*(l+(r-l)*(dir==='left'?1-x/w:x/w)),cy=center+2*(t+(b-t)*y/h);
    let distance=Infinity,changed=0;
    for(let j=Math.floor(cy)-10;j<=Math.ceil(cy)+10;j++)for(let i=Math.floor(cx)-10;i<=Math.ceil(cx)+10;i++){
      const p=4*(j*pixels+i),d=Math.hypot(i+.5-cx,j+.5-cy)/2;
      for(let k=0;k<4;k++)if(painted.data[p+k]!==styled.data[p+k]){
        distance=Math.min(distance,d);break;
      }
      if(blink&&d<=1.6&&Math.abs(staticData[p]-styled.data[p])>35)changed++;
    }
    assert.ok(distance>=2,tag+' sign or crown too close to eye '+[x,y,distance]);
    if(blink){
      assert.ok(changed>1,tag+' no visible blink '+[x,y]);
      count.blinks++;
    }
    count.clearance=Math.min(distance,count.clearance);
    count.eyes++;
  }
}

// Confirm the crest actually rendered. Merely comparing an unchanged
// direction sign cannot detect a dropped "all" slot.
function checkCrest(before,{data:after,crestX},tag){
  let changed=0,left=0,right=0,petals=0;
  for(let i=0;i<before.length;i+=4){
    if(before[i+3]!==after[i+3])assert.fail(tag+' joint badge altered silhouette at '+i);
    if(Math.max(Math.abs(before[i]-after[i]),Math.abs(before[i+1]-after[i+1]),Math.abs(before[i+2]-after[i+2]))<30)continue;
    changed++;
    // The illustrated badge has olive leaves and pink flowers. Compare
    // changed pixels only, accounting for WebP and palette PNG shading.
    const r=after[i],g=after[i+1],b=after[i+2];
    if(g>r-6&&g>b+25&&g>80){
      if((i>>2)%pixels+.5<crestX)left++;else right++;
    }
    if(r>g+26&&b>g+1&&r>=155)petals++;
  }
  assert.ok(changed>=80&&left>=5&&right>=5&&petals>=12,tag+' missing badge '+[changed,left,right,petals]);
  joint.minPixels=Math.min(joint.minPixels,changed);
  joint.minLeaf=Math.min(joint.minLeaf,left,right);
  joint.minPetals=Math.min(joint.minPetals,petals);
}

const times=[undefined,0,370,1040,1260,2650,4160];
function boardCases(format,load,color){
  const equipped='night-'+color;
  for(const [height,station] of [[667,200],[667,28],[812,33]]){
    const grid=area(deck[station-1].level,makeStage({width:375,height,dpr:2}));
    for(const cap of caps)for(const dir of dirs){
      const car={color,cap,dir},size=parkSize(grid,car);
      const tag=[format,color,height,station,cap,dir].join('/');
      const bare=render(load,car,size,{plain:true});
      let first,active,moving=false;
      for(const [index,shineAt] of times.entries()){
        const frame=tag+'/'+shineAt;
        const painted=render(load,car,size,{plain:true,shineAt,equipped});
        compareBody(bare,painted,frame);
        assert.ok(!bare.data.equals(painted.data),frame+' missing skin');
        first??=painted.data;
        for(let i=3;i<first.length;i+=4)if(painted.data[i]!==first[i])
          assert.fail(frame+' animated alpha changed at '+i);
        if(shineAt!==undefined){
          active??=painted.data;
          if(!active.equals(painted.data))moving=true;
        }
        const opts={shineAt,crown:[0,3,5][index%3],lit:index===3};
        const base=render(load,car,size,opts,cap===6?-directions[dir][0]*10:0);
        const styled=render(load,car,size,{...opts,equipped});
        comparePlate(base.data,styled.data,car,size,opts,frame);
        checkEyes(car,painted,styled,first,shineAt===2650,frame);
        const dual=render(load,car,size,{...opts,equipped:{all:'crown',[color]:equipped}});
        const badgeFrame=frame+'/joint';
        checkCrest(styled.data,dual,badgeFrame);
        comparePlate(base.data,dual.data,car,size,opts,badgeFrame,joint);
        checkEyes(car,painted,dual,first,shineAt===2650,badgeFrame,joint);
      }
      assert.ok(moving,tag+' entirely static');
      stats.animated++;
      const start={rot:dir,exclusive:true,load:0,shineAt:1530};
      compareBody(render(load,car,size,start),render(load,car,size,{...start,equipped}),tag+'/in');
    }
  }
  for(const cap of caps){
    const car={cap,dir:'right',color},size={w:58,h:54};
    for(const stretch of [1,.87,1.06])for(let n=0;n<=cap;n++){
      const opts={rot:'right',load:n,stretch,exclusive:true,seatLight:n>0,doorOpen:n===cap?0:.91,shineAt:370+n*138};
      const a=render(load,car,size,opts),b=render(load,car,size,{...opts,equipped});
      const tag=[format,color,cap,'bay',n,stretch].join('/');
      compareBody(a,b,tag);
      assert.equal(b.seats,n,tag+' seated riders');
      const door=coachDoorAtBay(ctx,load,car,{x:0,y:0},equipped,stretch);
      assert.ok(door.x>b.edges[0]&&door.x<b.edges[2]&&door.y>9&&door.y<b.edges[3]+9,tag+' door');
      if(n<cap)assert.ok(b.opening&&Math.hypot(door.x-b.opening.x,door.y-b.opening.y)<.001,tag+' boarding destination misses door');
      stats.bays++;
    }
  }
}

// Exercise the same preview, dispatch, boarding, departure and return actions
// as the player. Trial cars can be in garages, so resolve them via vehicle().
function trials(format,load,color){
  const id='night-'+color,design=findSkin(id),height=format==='PNG'?667:812;
  const g=surface({height,overrides:{initialSkin:id,load}});
  g.tick(2100);g.tick(230);
  assert.equal(g.view().panel?.name,'skinPreview',id+' preview');
  assert.equal(g.view().panel.cap,4,id+' initial coach');
  const c=g.host.canvas.getContext('2d'),drawImage=c.drawImage.bind(c),passenger=load(actor(color));
  let side,bay,seen=[],heads=0;
  c.drawImage=(img,...args)=>{
    if(bay){
      const {e:x,f:y}=c.getTransform();
      if(img===passenger&&args.length===8&&Math.abs(x-bay.x)<2&&Math.abs(y-bay.y-9)<4)heads++;
      if(img===side)seen.push({x,y});
    }
    drawImage(img,...args);
  };
  function tick(ms){seen=[];heads=0;g.tick(ms);}
  for(const cap of [4,6,2]){
    const tag=[format,id,cap,'drive'].join('/');
    assert.equal(g.view().panel.cap,cap,tag);
    const before=structuredClone(g.view().profile);
    const saved=structuredClone(g.memory.get('snapshot-v1'));
    const [station,key]=coachTrip(design,cap);
    g.tap('drive');
    const {level,hand,stage,profile,practice}=g.view();
    assert.ok(practice,tag);
    assert.equal(level.id,station,tag);
    assert.equal(hand?.design.id,id,tag);
    assert.deepEqual(hand.choices,[key],tag);
    assert.equal(profile.skins.equippedByColor[color],id);
    const car=vehicle(level,key);
    assert.deepEqual([car?.color,car?.cap],[color,cap],tag+' wrong trial vehicle');
    side=load(vehicleArtwork(design,cap,'right'));
    bay=bayPos(0,stage);
    tick(60);
    g.tap('car',key,'down');g.tap('car',key,'up');
    const moving=kind=>g.view().visual.transit.find(v=>v.kind===kind&&v.id===key);
    const incoming=moving('in');
    assert.ok(incoming,tag+' dispatch');
    tick(Math.ceil(incoming.end-g.view().t)+1);
    const parked=()=>g.view().visual.bays[0];
    assert.equal(parked()?.id,key,tag+' missed bay');
    assert.equal(parked()?.load,0);
    assert.ok(seen.some(p=>Math.abs(p.x-bay.x)<1&&Math.abs(p.y-bay.y-9)<2),tag+' missing side');
    for(let n=1;n<=cap;n++){
      for(let i=0;i<12&&parked()?.load<n;i++)tick(48);
      assert.equal(parked()?.load,n,tag+' boarding');
      assert.equal(heads,n,tag+' visible passengers');
      stats.passengers++;
    }
    tick(Math.ceil(parked().leaveAt-g.view().t)+2);
    const out=moving('out');
    assert.ok(out,tag+' no departure');
    assert.equal(parked(),null);
    tick(Math.floor((out.end-g.view().t)*.52));
    const p=out.point(g.view().t,stage);
    assert.ok(seen.some(b=>Math.hypot(b.x-p.x,b.y-p.y)<2),tag+' moving skin');
    const opts={rot:'right',load:cap,exclusive:true,shineAt:g.view().t};
    const a=render(load,car,out,opts),b=render(load,car,out,{...opts,equipped:id});
    compareBody(a,b,tag+'/out');
    assert.equal(b.seats,cap,tag+' lost passengers');
    tick(Math.ceil(out.end-g.view().t)+1);
    g.until(()=>g.view().panel?.name==='handDone');
    g.tick(240);g.tap('endDrive');g.tick(210);
    const {panel}=g.view();
    assert.deepEqual([panel.name,panel.id,panel.cap],['skinPreview',id,cap],tag+' return');
    assert.deepEqual(g.view().profile,before,tag+' modified player profile');
    const after=g.memory.get('snapshot-v1');
    assert.deepEqual(after?.progress,saved?.progress,tag+' modified progress');
    assert.deepEqual(after?.run,saved?.run,tag+' modified saved game');
    stats.trips++;
    g.tap('compareSeats');
  }
}
for(const [format,load] of Object.entries(banks))for(const color of colors){
  boardCases(format,load,color);
  trials(format,load,color);
}
assert.deepEqual([stats.plates,stats.compact,stats.crowns,stats.bays,stats.trips,stats.passengers],[2016,672,384,360,24,96]);
assert.deepEqual([stats.bodies,stats.animated,stats.eyes,stats.blinks],[2688,288,3024,432]);
assert.deepEqual([joint.plates,joint.compact,joint.crowns,joint.eyes,joint.blinks],[2016,672,384,3024,432]);
console.log('story',JSON.stringify({...stats,joint}));
