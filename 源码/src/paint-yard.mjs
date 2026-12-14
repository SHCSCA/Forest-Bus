import {drawGate,drawImpact,drawVip} from './event-paint.mjs';
import {releaseConfig} from './release-config.mjs';
import {coachConfig} from './coach-config.mjs';
import {activeCars,directions,footprint,inspection,passenger,vehicle} from './core.mjs';
import {clamp,width} from './layout.mjs';
import {easeOutBack,smooth} from './effects.mjs';
import {socialBeat,socialRole} from './actors.mjs';
import {castNotes,inventoryCount} from './station.mjs';
import {jointWake} from './joint-crest.mjs';
import {honorTrail} from './honor.mjs';
import {hasWorn,vehicleSkin,wearing} from './skins.mjs';
import {creamPuff,sugarHeart} from './coach-effects.mjs';
import {liverySpark} from './coach-livery.mjs';
import {paradeTrail,boardingSpark} from './coach-parade.mjs';
import {launchBloom} from './collector-trail.mjs';
import {speech,skin,line,pressScale,themePaper,oval,contain,warm,arrow,label,art,pictogram,themeRoad,rect,badgeMark,round} from './paint-kit.mjs';
import {area,parkPos,parkSize,keyPoint,queuePos,bayPos} from './board-layout.mjs';
import {bus,coachDoorAtBay,liveActor,riderSeed,exchangeTicket,replyLine,actor,drawKeyToken} from './paint-sprites.mjs';

function lotusUmbrella(c,x,y,size,tilt=0){
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(size,size);
  line(c,.6,-1,-1,10,'#496d51',1.3);
  c.beginPath();c.moveTo(-12,1);c.quadraticCurveTo(-8,-6,.5,-6);
  c.quadraticCurveTo(10,-5,12,1);c.quadraticCurveTo(6,3,.8,-.8);
  c.quadraticCurveTo(-5,2,-12,1);c.closePath();c.fillStyle='#87b878';c.fill();
  c.strokeStyle='#456d4d';c.lineWidth=1.05;c.stroke();
  line(c,.6,-3.5,-7,.2,'#c7dfa3',.8);line(c,.6,-3.5,7,.4,'#c7dfa3',.8);
  c.restore();
}

function petals(c,x,y,size,tilt,light=false){
  c.save();c.translate(x,y);c.rotate(tilt);
  c.beginPath();c.moveTo(-size,0);c.quadraticCurveTo(-size*.25,-size*.86,size*.88,-size*.35);
  c.quadraticCurveTo(size*.65,-size*.13,size,0);c.quadraticCurveTo(size*.02,size*.85,-size,0);
  c.fillStyle=light?'#ffd8d7':'#ee9bb4';c.fill();c.restore();
}

function ripples(c,top,h,t,reduce){
  for(let i=0;i<6;i++){
    const x=(i*97+31)%371,y=top+8+(i*35)%Math.max(10,h-14),u=reduce?.5:((t+i*389)%1560)/1560;
    c.save();c.globalAlpha=.58*(1-u);c.beginPath();
    c.ellipse(x,y,2+13*u,1+3*u,0,0,Math.PI*2);c.strokeStyle='#e2f7e3';c.lineWidth=1;c.stroke();c.restore();
  }
}

function yardWeather(c,level,stage,t,reduce){
  const top=stage.yardTop,h=stage.dock-top;
  if(level.id<101||h<20)return;
  const rain=level.id>=151;
  c.save();c.beginPath();c.rect(0,top,width,h);c.clip();
  c.globalAlpha=rain?.45:.59;
  for(let i=0;i<(reduce?8:22);i++){
    const phase=reduce?0:t*(rain?.078:.025),x0=(i*79+17)%width;
    const y=top+((i*87+phase)%h),x=(x0+(y-top)*(rain?-.27:.18)+width)%width;
    if(rain)line(c,x,y,x-2.7,y+8.7,i%3===0?'#7c9c9e':'#edfbfa',i%3===0?1.27:.85);
    else petals(c,x,y,2.8+(i%3),i+phase*.018,i%3===0);
  }
  c.globalAlpha=1;
  if(rain){
    ripples(c,top+4,h-13,t,reduce);
    for(const [i,x] of [5,11,width-9,width-3].entries()){
      const y=top+h*.23+(i*43)%(h*.60),glow=reduce?.47:.24+.40*(.5+.5*Math.sin(t*.004+i*1.8));
      c.globalAlpha=glow;oval(c,x,y,4,4,'#fff18c66');oval(c,x,y,1.4,1.45,'#fff6a9');
    }
  }
  c.restore();
}

function forestRail(c,y) {
  c.fillStyle='#63523c24';c.fillRect(0,y+6,width,6);
  c.fillStyle='#89633f';c.fillRect(0,y,375,5);
  c.fillStyle='#d6af72';c.fillRect(0,y,375,1.6);
  for(const x of [7,54,104,151,229,275,322,368]){
    rect(c,x-1,y-4,4,19,1.8,'#986a40');
  }
}
export function ticket(c,key,x,y,{head=false,clock=false,together=false,bonus=false}={}) {
  const col=skin[key];
  rect(c,x-13,y-8,26,16,4,head?'#fff5d7':'#f8ebd3',head?col.line:'#8f6a45',head?1.6:.75);
  rect(c,x-9,y-5,18,10,2.4,col.base);
  badgeMark(c,key,x,y,3.1,key==='yellow'?warm:'#fff6df');
  if(together){
    oval(c,x+11,y-7,5.9,5.9,'#805932');
    label(c,'双',x+11,y-7,7.5,'#fff0bc',{align:'center',bold:true});
  }
  if(bonus)pictogram(c,'crown',x-9,y-10,'#a46a23',6);
  if(clock){
    oval(c,x+11,y-12,5.5,5.5,'#ad3932');
    line(c,x+11,y-14.4,x+11,y-11.7,'#fff3d5',1);line(c,x+11,y-11.7,x+13,y-11.7,'#fff3d5',1);
  }
}

export function crowd(c,media,view) {
  const {level,visual,t,reduce,stage}=view;
  const rain=level.id>=151;
  const lanes=visual.queues,queued=lanes.flat(),base=stage.road-84;
  const extra=Math.min(45,Math.max(queued.length-8,0));
  if(extra) {
    // 后排队伍变长时，把候车地面延伸到围栏后。
    const floor=c.createLinearGradient(0,base-35,0,base+14);
    floor.addColorStop(0,'#ceb89200');floor.addColorStop(.34,'#cdb48bb5');floor.addColorStop(1,'#d8c098');
    c.fillStyle=floor;c.fillRect(0,base-35,width,49);
    c.save();
    for(let j=extra-1;j>=0;j--) {
      const row=Math.floor(j/15),i=j%15;
      const x=6+26*(row%2?14-i:i)+(row%2)*6+Math.sin(i*1.72)*1.6;
      const y=base+7-row*11+Math.sin(i*.47)*2.5;
      const p=passenger(level,queued[8+j]);
      c.globalAlpha=.94-row*.12;
      oval(c,x+1,y,5.6-row,.95,'#58463762');
      actor(c,media,p.color,x,y,29-row*3,'stand',row%2===1,reduce?0:Math.sin(t*.002+j));
      if(rain&&i%3===row%3)lotusUmbrella(c,x-2,y-29+row*3,.62,row%2?.14:-.13);
    }
    c.restore();
  }
  forestRail(c,stage.road-73);
  if(level.dual) {
    for(let side=0;side<2;side++) {
      const x=16+side*187,y=stage.road-97;
      rect(c,x,y,156,14,4,visual.prefer===side?'#3d664b':'#625b43c4');
      label(c,(side===0?'左队':'右队')+(visual.prefer===side?' · 优先检票':''),x+78,y+7,9.5,'#fff6e3',{bold:true,align:'center'});
      view.hitboxes.push({x,y:y-8,w:160,h:23,action:'side',value:side});
    }
  } else if(queued.length) {
    rect(c,13,base-5,38,14,4,'#fff2d3','#82583a');
    label(c,'队首',32,base+2,9.5,warm,{bold:true,align:'center'});
  }
  for(let side=0;side<lanes.length;side++) {
    const front=lanes[side].slice(0,level.dual?4:8);
    const reaction=view.riderReaction;
    const tapped=reaction?front.indexOf(reaction.id):-1;
    const since=front.length?Math.min(...front.map(id=>visual.riderSince?.get(id)??t)):t;
    const showExchange=tapped>=0||(!reduce&&!reaction&&(!level.dual||visual.prefer===side));
    const beat=showExchange?socialBeat(front.length,tapped,reaction?t-reaction.at:-1,Math.max(0,t-since)):null;
    const cast=[];
    front.forEach((id,index)=>{
      const p=passenger(level,id);
      const {x,y}=reduce?queuePos(level,side,index,stage):view.queuePoint(id,side,index);
      const vip=p.vip&&view.state.moves-(view.state.appeared[id]??view.state.moves)<=5;
      const tall=(index>=6&&!level.dual?46:52)+(index===0?2:0);
      const model={x,y,h:tall,color:p.color,clock:Math.max(0,t-(visual.riderSince?.get(id)??t)),
        seed:riderSeed(id),role:socialRole(beat,index),reduce};
      cast.push(model);
      oval(c,x,y+.7,tall*.19,tall*.047,'#49351f39');
      liveActor(c,media,model);
      if(rain)lotusUmbrella(c,x+(index%2?3:-3),y-tall+2,1,index%2?.16:-.12);
      ticket(c,p.color,x,stage.ticketY,{head:index===0,clock:vip,together:p.pair!==undefined,bonus:id===view.streakRider});
      if(p.pair!==undefined&&passenger(level,lanes[side][index+1])?.pair===p.pair){
        const next=queuePos(level,side,index+1,stage);
        if(index+1<(level.dual?4:8))line(c,x+14,stage.ticketY+5,next.x-14,stage.ticketY+5,'#ae7735',2);
      }
      view.hitboxes.push({x:x-19,y:y-tall,w:38,h:tall+2,action:'rider',value:id});
    });
    if(beat)exchangeTicket(c,cast[beat.lead],cast[beat.reply],beat,reduce);
    if(tapped>=0){
      const responding=beat&&beat.at>=1120&&beat.at<2290;
      const speaker=cast[responding?beat.reply:tapped];
      speech(c,speaker.x,stage.road-112,responding?replyLine[speaker.color]:castNotes[speaker.color].tap,responding?96:148);
    }
  }
  if(view.waiting>6&&view.waiting<9.5&&queued.length&&!level.dual&&!view.riderReaction) {
    const p=passenger(level,queued[0]);
    speech(c,129,base-10,castNotes[p.color].tap,154);
  }
}
function berthStretch(parked,t,reduce) {
  const u=clamp((t-(parked?.boarded??-Infinity))/120);
  return reduce?1:u<.56?.87+.19*smooth(u/.56):1.06-.06*smooth((u-.56)/.44);
}

export function road(c,media,view) {
  const {level,visual,state,stage,t,reduce}=view;
  const equipped=view.profile?.skins?.equippedByColor;
  const dy=stage.road;
  const rain=level.id>=151;
  c.fillStyle=rain?'#637f7f':level.id>=101?'#848078':themeRoad[level.theme];c.fillRect(0,dy,width,100);
  c.fillStyle='#e9cc9b';c.fillRect(0,dy,width,4);c.fillStyle='#a38660';c.fillRect(0,dy+4,width,1.5);
  for(let x=-10;x<400;x+=46)line(c,x,dy+88,x+23,dy+88,'#eee5b6a1',1.6);
  if(rain)ripples(c,dy+4,94,t,reduce);
  for(let slot=0;slot<5;slot++) {
    const {x,y}=bayPos(slot,stage),open=slot<state.bays.length;
    const last=open&&view.lastBay===slot;
    rect(c,x-32,y-36,64,66,7,open?'#D8C7A8':'#A89578','#8A7254',1.2);
    if(!open){
      c.save();c.setLineDash?.([4,3]);rect(c,x-28,y-32,56,58,5,null,'#ded1b5',.95);c.restore();
      if(view.hand){
        line(c,x-8,y-10,x+8,y-10,'#70523d',3);
        label(c,'限三泊位',x,y+7,10,'#513725',{align:'center',bold:true});
        continue;
      }
    }
    if(last){
      c.save();c.setLineDash?.([5,3]);
      c.globalAlpha=reduce?.95:.71+.24*Math.sin(t*.011);
      rect(c,x-31,y-35,62,64,7,null,'#ffd076',2.2);
      c.restore();
    }
    if(open&&visual.waveCount){
      const light=reduce?0:Math.sin(t*.007+slot)*15;
      const g=c.createLinearGradient(x-29,y+29,x+29,y+29);
      g.addColorStop(0,'#e6b79200');g.addColorStop(.5,'#f9d267');g.addColorStop(1,'#e6b79200');
      line(c,x-27,y+27,x+27,y+27,g,2.1);
      if(!reduce)oval(c,x+light,y+27,10,3,'#ffde9c70');
    }
    if(!open) {
      const size=pressScale(view.hitboxes,'openbay',slot);
      const img=art(c,media,'props/lock.webp');
      if(!contain(c,img,x-15*size,y-22*size,30*size,34*size))pictogram(c,'lock',x,y-4,'#ffdf9f',9);
      const supply=view.practice?0:inventoryCount(view.profile,'bay');
      label(c,supply?'泊位券 ×'+supply:'扩展泊位',x,y+18,9,'#483522',{align:'center',bold:true});
      view.hitboxes.push({x:x-32,y:y-36,w:64,h:66,action:'openbay',value:slot});
    } else if(!visual.bays[slot]) {
      label(c,last?'最后一格':slot+1,x,y+6,last?10:13,'#644c32',{align:'center',bold:true});
    }
    const openAt=visual.unlockAt[slot];
    if(!reduce&&openAt!==undefined&&t-openAt<560){
      const u=clamp((t-openAt)/560);
      c.save();c.globalAlpha=1-u;
      const img=art(c,media,'props/lock.webp');
      c.translate(x,y-25*u);c.rotate(Math.sin(u*12)*.15);
      contain(c,img,-17,-18,34,36);
      c.restore();
      c.save();c.globalAlpha=1-u;c.strokeStyle='#ffda7d';c.lineWidth=2;
      c.beginPath();c.ellipse(x,y+17,4+u*35,3+u*15,0,0,Math.PI*2);c.stroke();c.restore();
    }
    const parked=visual.bays[slot];
    if(parked) {
      const car=vehicle(level,parked.id);
      const friend=view.friends?.[car.color],style=friend?null:vehicleSkin(equipped,car.color);
      const arrived=t-(parked.landed??-Infinity);
      const boarded=t-(parked.boarded??-Infinity);
      const settle=coachConfig.stop[car.cap];
      const closing=parked.closeAt===undefined?0:reduce?1:smooth((t-parked.closeAt)/Math.max(1,parked.leaveAt-parked.closeAt));
      const opened=reduce?1:smooth(arrived/(car.cap===6?106:78));
      const crown=car.blind&&!visual.revealed.has(car.id)?0:view.streak;
      if(style?.color&&!reduce&&arrived<settle){
        const u=clamp(arrived/settle);
        c.save();c.globalAlpha=(1-u)*.81;
        if(style.artwork)creamPuff(c,x-18-u*5,y+19-u*5,2.3+2.6*u);
        else liverySpark(c,style,x-18-u*5,y+19-u*5,3+3*u);
        c.restore();
      }
      const landing=!reduce&&arrived<settle?.085*Math.sin(Math.PI*clamp(arrived/settle)):0;
      const stretch=berthStretch(parked,t,reduce)-landing;
      bus(c,media,car,x,y+9,58,54,{rot:'right',load:parked.load,doorOpen:opened*(1-closing),
        seatLight:!reduce&&(boarded<150||closing>0),exclusive:true,
        stretch,crown,shineAt:reduce?undefined:t,equipped,friend});
      if(style?.color&&!reduce)boardingSpark(c,style,x,y+9,boarded);
      if(style?.color&&!reduce&&boarded<150){
        const door=coachDoorAtBay(c,media,car,{x,y},equipped,stretch);
        const u=clamp(boarded/150);
        c.save();c.globalAlpha=(1-u)*.86;
        if(style.artwork)sugarHeart(c,door.x+5*u,door.y-9-9*u,2.3+u);
        else liverySpark(c,style,door.x+5*u,door.y-9-9*u,3.2+u);
        starGlint(c,door.x-3-u*4,door.y-5-6*u,2.2,'#ffdb7a');
        c.restore();
      }
    }
  }
}
// 泊位人数绘在乘客和粒子上方。
export function bayMeters(c,{visual,level,stage}){
  for(const [slot,parked] of visual.bays.entries()){
    if(!parked)continue;
    const car=vehicle(level,parked.id),{x,y}=bayPos(slot,stage);
    const full=parked.load===car.cap;
    c.save();c.translate(x,y-34);
    rect(c,-26,-9,52,18,7,'#55574a','#f8e9c7',1.1);
    if(parked.load)rect(c,-25,-8,50*parked.load/car.cap,16,6,full?'#E7B04A':'#4E8E5F');
    const counter=parked.load+'/'+car.cap;
    c.font='700 12px "PingFang SC", "Noto Sans CJK SC", sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
    c.strokeStyle='#564b35';c.lineWidth=2.2;c.strokeText(counter,0,.4);
    c.fillStyle='#fffdf1';c.fillText(counter,0,.4);
    c.restore();
  }
}
function drawYardBase(c,level,stage,a,route) {
  const rain=route===2,cherry=route===1;
  c.fillStyle=rain?'#a3b5aa':cherry?'#d9bab1':themePaper[level.theme];c.fillRect(0,stage.yardTop,width,stage.dock-stage.yardTop);
  c.fillStyle='#46362630';c.fillRect(0,stage.yardTop,width,3);
  rect(c,a.x-5,a.y-5,a.w*level.cols+10,a.h*level.rows+10,12,rain?'#e1e1c6':cherry?'#f7dfcb':'#f3e4c6','#a1825f',1);
  for(let j=0;j<level.rows;j++)for(let i=0;i<level.cols;i++) {
    const x=a.x+a.w*i,y=a.y+a.h*j,b=(i+j)%2;
    const tile=rain?(b?'#ccd0b9':'#dbe1cc'):cherry?(b?'#e4cbbf':'#eed8c8'):(b?'#ddcdb1':'#e6d8bf');
    rect(c,x+1,y+1,a.w-2,a.h-2,4,tile,'#a990733b',.7);
    if((i*7+j*9)%4===0){line(c,x+9,y+6,x+18,y+7,'#f9efd7',.7);line(c,x+a.w-16,y+a.h-12,x+a.w-9,y+a.h-13,'#ccb5977a',.65);}
  }
}

const yardLayers=new WeakMap();
function drawCachedYardBase(c,view,a,route) {
  const {cacheCanvas,level,stage,visual,t,reduce}=view;
  // Keep the vector path during the short board shake, when the pixel alignment shifts.
  if(!cacheCanvas||(!reduce&&visual.shakeAt!==undefined&&t-visual.shakeAt<120))return false;
  let cache=yardLayers.get(c);
  if(!cache||cache.factory!==cacheCanvas){
    cache={factory:cacheCanvas};
    yardLayers.set(c,cache);
  }
  if(cache.failed)return false;
  try {
    if(stage!==cache.stage||level.cols!==cache.cols||level.rows!==cache.rows||level.theme!==cache.theme||route!==cache.route){
      const density=stage.dpr*stage.scale,ox=stage.x*stage.dpr,oy=stage.y*stage.dpr;
      if(!(density>0&&stage.dock>stage.yardTop))return false;
      const left=Math.floor(ox),top=Math.floor(oy+stage.yardTop*density);
      const bottom=Math.max(stage.dock,a.y+a.h*level.rows+6);
      const w=Math.ceil(ox+width*density)-left,h=Math.ceil(oy+bottom*density)-top;
      const sheet=cache.sheet??cacheCanvas(w,h);
      const ink=sheet!==c.canvas&&sheet?.getContext('2d');
      if(!ink||ink===c){cache.failed=true;return false;}
      if(sheet.width!==w)sheet.width=w;
      if(sheet.height!==h)sheet.height=h;
      ink.setTransform(1,0,0,1,0,0);
      ink.clearRect(0,0,w,h);
      // Rasterize at the same device-pixel origin and density as the main canvas.
      ink.setTransform(density,0,0,density,ox-left,oy-top);
      drawYardBase(ink,level,stage,a,route);
      Object.assign(cache,{sheet,stage,route,theme:level.theme,cols:level.cols,rows:level.rows,
        x:(left-ox)/density,y:(top-oy)/density,w:w/density,h:h/density});
    }
    c.drawImage(cache.sheet,cache.x,cache.y,cache.w,cache.h);
    return true;
  }catch{
    cache.failed=true;
    cache.sheet=null;
    return false;
  }
}

export function yard(c,media,view) {
  const {level,visual,state,t,reduce,stage,hitboxes}=view;
  const route=level.id>=151?2:level.id>=101?1:0,a=area(level,stage);
  if(!drawCachedYardBase(c,view,a,route))drawYardBase(c,level,stage,a,route);
  const board=activeCars(level,state),gates={...state,gates:visual.gates};
  const unlocked=id=>visual.unlockedKeys?.has(id)??state.unlockedKeys?.includes(id);
  yardWeather(c,level,stage,t,reduce);
  for(let i=0;i<level.garages.length;i++) {
    const g=level.garages[i],x=a.x+(g.x+.5)*a.w,y=a.y+(g.y+.5)*a.h;
    if(!contain(c,art(c,media,'scenes/garage.webp'),x-a.w*.46,y-a.h*.56,a.w*.92,a.h*.9))
      rect(c,x-a.w*.42,y-a.h*.43,a.w*.84,a.h*.78,9,'#996a40',warm,1);
  }
  for(const car of board) {
    if(!visual.visible.has(car.id))continue;
    const p=parkPos(level,car,stage),{w,h}=parkSize(a,car);
    const hidden=car.blind&&!visual.revealed.has(car.id), lit=visual.flash?.ids.includes(car.id)&&t<visual.flash.until;
    const bump=visual.bump?.id===car.id&&!reduce?clamp((t-visual.bump.at)/220):1;
    const shove=bump<1?Math.sin(bump*Math.PI*2)*(1-bump)*8:0;
    const [dx,dy]=directions[car.dir];
    const curtainAge=t-(visual.revealAt.get(car.id)??-10_000);
    const curtain=!reduce&&curtainAge<360?clamp(curtainAge/360):undefined;
    const garageAge=t-(visual.garageAt.get(car.id)??-10_000);
    const garage=!reduce&&garageAge<250?smooth(garageAge/250):undefined;
    if(lit){
      const frontX=p.x+dx*w*.25,frontY=p.y+dy*h*.22;
      c.save();c.globalAlpha=reduce?.30:clamp((visual.flash.until-t)/560)*.67;
      const glow=c.createLinearGradient(frontX,frontY,frontX+dx*61,frontY+dy*61);
      glow.addColorStop(0,'#ffe293');glow.addColorStop(1,'#ffd36700');
      c.fillStyle=glow;
      c.beginPath();c.moveTo(frontX-dy*5,frontY-dx*5);c.lineTo(frontX+dx*30-dy*12,frontY+dy*30-dx*12);
      c.lineTo(frontX+dx*57-dy*16,frontY+dy*57-dx*16);c.lineTo(frontX+dx*57+dy*16,frontY+dy*57+dx*16);
      c.lineTo(frontX+dy*5,frontY+dx*5);c.fill();c.restore();
    }
    const scale=pressScale(hitboxes,'car',car.id)*(curtain===undefined?1:.97+.10*Math.sin(curtain*Math.PI));
    if(garage!==undefined){
      c.save();c.beginPath();c.rect(p.x-w*.5,p.y-h*.51,w,h*1.04);c.clip();
    }
    const chainId=car.lockKey&&!unlocked(car.lockKey)?car.lockKey:undefined;
    const keyId=car.keyId&&!unlocked(car.keyId)?car.keyId:undefined;
    const hint=visual.chainHint;
    const heldLock=view.preview?.car.id===car.id&&view.preview.blocked?.cause==='lock';
    const shake=reduce?1:hint?.car===car.id&&t<hint.until?clamp((t-hint.at)/260):heldLock?clamp((view.preview.age??0)/260):1;
    const chainRattle=Math.sin(shake*Math.PI*10)*(1-shake)*.24;
    bus(c,media,car,p.x+dx*shove,p.y+dy*shove,w,h,{lit,hidden,scale,curtain,garage,crown:view.streak,shineAt:reduce?undefined:t,
      equipped:view.profile?.skins?.equippedByColor,friend:view.friends?.[car.color],chainId,keyId,chainRattle});
    if(garage!==undefined)c.restore();
    if(view.clue?.id===car.id){
      c.save();
      c.globalAlpha=reduce?1:.84+.16*Math.sin(t*.009);
      rect(c,p.x-w*.46,p.y-h*.45,w*.92,h*.9,8,null,'#4b5435',4);
      rect(c,p.x-w*.46,p.y-h*.45,w*.92,h*.9,8,null,'#ffe49a',2);
      c.restore();
    }
    if(car.gate!==undefined) {
      drawGate(c,view,car);
    }
    if(view.magnetPick&&!inspection(level,gates,car,board))continue;
    for(const [x,y] of footprint(car))
      hitboxes.push({x:a.x+x*a.w,y:a.y+y*a.h,w:a.w,h:a.h,action:'car',value:car.id});
  }
  for(let i=0;i<level.garages.length;i++){
    const g=level.garages[i],n=Math.max(0,g.stock.length-visual.stock[i]);
    const x=a.x+(g.x+1)*a.w-9,y=a.y+(g.y+1)*a.h-8;
    rect(c,x-8,y-6.8,16,13.6,4,'#4f3523','#fff5de',1);
    label(c,n,x,y+.35,10.5,'#fff9df',{align:'center',bold:true});
  }
}
function ticketChip(c,x,y,scale=1) {
  c.save();c.translate(x,y);c.scale(scale,scale);
  rect(c,-6,-3.6,12,7.2,1.5,'#f5d58d','#9e6b37',.75);
  oval(c,-4,0,1.25,1.25,'#ad8655');line(c,1,-1.5,3.5,-1.5,'#bb8e50',.75);
  c.restore();
}
export function comic(c,sheet,cell,x,y,w,h=w,variant) {
  if(!sheet?.width)return;
  let sx=(cell%4)*128,sy=Math.floor(cell/4)*128,size=128;
  if(variant!==undefined){
    size=64;sx+=(variant%2)*64;sy+=Math.floor(variant/2)*64;
  }
  c.drawImage(sheet,sx,sy,size,size,x-w/2,y-h/2,w,h);
}
function rainbowBand(c,sheet,a,b,height) {
  if(!sheet?.width)return;
  const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
  if(length<1.5)return;
  c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx));
  c.drawImage(sheet,3*128+2,128+28,124,68,0,-height,length,height*1.15);c.restore();
}
function rainbowTrail(c,sheet,p,t,stage) {
  if(p.flight){
    const flight=p.flight,tip=Math.min(t,flight.end);
    const tail=Math.max(flight.begin,t-420),fade=1-clamp((t-flight.end)/420);
    let a=flight.point(tail,stage);
    for(let i=1;i<=7;i++){
      const b=flight.point(tail+(tip-tail)*i/7,stage);
      c.globalAlpha=fade*(.12+.10*i);
      rainbowBand(c,sheet,a,b,7);a=b;
    }
  }else{
    const u=clamp((t-p.at)/(p.end-p.at));
    c.globalAlpha=(1-u)*.90;
    if(p.to)rainbowBand(c,sheet,p,p.to,Math.min(32,10+Math.abs(p.to.x-p.x)*.13));
  }
}
function dust(c,sheet,p,t) {
  const u=clamp((t-p.at)/(p.end-p.at));
  let x=p.x+p.dx*u,y=p.y+p.dy*u+p.gravity*u*u;
  if(p.kind==='reward'){
    const v=1-u;
    x=v*v*p.x+2*u*v*(p.x+39)+u*u*p.to.x;
    y=v*v*p.y+2*u*v*(p.to.y-57)+u*u*p.to.y;
  }else if(p.kind==='confetti'){
    const outward=1-(1-u)*(1-u);
    x=p.x+p.dx*outward+3*Math.sin(u*7+p.a);
    y=p.y+p.dy*outward+p.gravity*u*u;
  }else if(p.kind==='petal') {
    x=p.x+53*u+13*Math.sin(5*u+p.a);y=p.y+194*u;
  }else if(p.kind==='weather'){
    x=p.x+26*u;y=p.y+54*u+5*Math.sin(p.a+u*8);
  }
  c.save();c.translate(x,y);
  c.globalAlpha=p.kind==='reward'?1:clamp((1-u)*3);
  if(p.kind==='punch'||p.kind==='reward'){
    c.rotate(-.25+u*(p.kind==='reward'?3.4:.7));
    if(sheet)comic(c,sheet,2,0,0,18);
    else ticketChip(c,0,0,1.3);
  }else if(p.kind==='music'){
    c.rotate(.26*Math.sin(u*4+p.a));comic(c,sheet,3,0,0,16);
  }else if(p.kind==='confetti'){
    c.rotate(p.a+u*4.7);c.scale(.68+.32*Math.cos(u*5+p.a),1);
    comic(c,sheet,6,0,0,12+p.i%3,15+p.i%4,p.i%4);
  }else if(p.kind==='petal'){
    c.rotate(p.a+u*3);oval(c,0,0,3.7,1.9,p.color);
  }else if(p.kind==='weather'){
    c.rotate(p.a+u*3);c.globalAlpha=(p.scene===4?.63:.37)*Math.sin(u*Math.PI);
    if(p.scene===4)oval(c,0,0,1.6,1.6,'#ffeda1');
    else if(p.scene===3)oval(c,0,0,3.3,1.6,'#df9049');
    else oval(c,0,0,p.scene===1?2.5:1.1,1.5,p.color);
  }else{
    c.rotate(p.a*.31+u*3.7);
    const size=p.kind==='unseal'?14+p.i%3*2:12;
    comic(c,sheet,4,0,0,size);
  }
  c.restore();
}
function blockFeedback(c,media,view) {
  const {level,stage,visual,t,reduce}=view,bump=visual.bump;
  if(!bump||t-bump.at>700)return;
  const offender=vehicle(level,bump.id),obstacle=vehicle(level,bump.other);
  if(!offender)return;
  if(bump.cell?.cause==='gate'){drawImpact(c,view,offender);return;}
  if(!obstacle||!activeCars(level,view.state).some(car=>car.id===obstacle.id))return;
  const a=area(level,stage),start=parkPos(level,offender,stage),p=parkPos(level,obstacle,stage);
  const [dx,dy]=directions[offender.dir];
  const cell=bump.cell?.x!==undefined?{x:a.x+(bump.cell.x+.5)*a.w,y:a.y+(bump.cell.y+.5)*a.h}:p;
  const nose={x:start.x+dx*14,y:start.y+dy*14};
  const head={x:cell.x-dx*11,y:cell.y-dy*11};
  const age=t-bump.at;
  c.save();c.globalAlpha=1-clamp((age-530)/170);
  if(bump.cell.cause==='vehicle'){
    c.setLineDash?.([4,4]);c.lineDashOffset=reduce?0:-age/23;
    line(c,nose.x,nose.y,head.x,head.y,'#a23835',2);
    c.setLineDash?.([]);arrow(c,head.x,head.y,offender.dir,5,'#ad332d');
  }
  if(!reduce&&age<220){
    const sheet=art(c,media,'props/vfx-sheet.webp');
    const contact=bump.cell.cause==='vehicle'?head:{x:nose.x+dx*7,y:nose.y+dy*7};
    const u=clamp(age/220),pop=easeOutBack((age+7)/82);
    c.save();c.globalAlpha=1-smooth((u-.68)/.32);
    for(const delay of [0,.21]){
      const k=clamp((u-delay)/(1-delay));
      if(!k)continue;
      const r=5+32*k;
      c.beginPath();c.ellipse(contact.x,contact.y+7,r,r*.45,0,0,Math.PI*2);
      c.lineWidth=2.4-1.3*k;c.strokeStyle=delay?'#e58a55':'#ad4639';c.stroke();
    }
    comic(c,sheet,0,contact.x,contact.y-2,36*pop);
    comic(c,sheet,1,contact.x+15,contact.y-16-10*Math.sin(u*Math.PI),22*pop);
    c.restore();
  }
  if(reduce||age>=160) {
    const along=obstacle.dir==='right'||obstacle.dir==='left';
    const w=a.w*(obstacle.cap===6&&along?1.9:.90);
    const h=a.h*(obstacle.cap===6&&!along?1.9:.90);
    rect(c,p.x-w/2,p.y-h/2,w,h,7,null,'#b83731',2.4);
    oval(c,p.x,p.y+5,7,7,'#ae352c','#fff6de',1);
    for(const sign of [-1,1])line(c,p.x-3,p.y+5+sign*3,p.x+3,p.y+5-sign*3,'#fff8e8',2);
  }
  c.restore();
  if(bump.closeup&&!reduce&&age<440){
    const x=clamp(nose.x-61,9,244),y=clamp(nose.y-107,stage.yardTop+5,stage.dock-73);
    c.save();c.globalAlpha=Math.min(1,(440-age)/125,age/60);
    rect(c,x,y,122,62,9,'#fff2d6','#8b4c35',1.6);
    const equipped=view.profile?.skins?.equippedByColor;
    bus(c,media,offender,x+33,y+28,43,31,{plain:true,hidden:offender.blind&&!visual.revealed.has(offender.id),crown:view.streak,shineAt:view.reduce?undefined:t,equipped,friend:view.friends?.[offender.color]});
    bus(c,media,obstacle,x+86,y+28,43,31,{plain:true,hidden:obstacle.blind&&!visual.revealed.has(obstacle.id),crown:view.streak,shineAt:view.reduce?undefined:t,equipped,friend:view.friends?.[obstacle.color]});
    label(c,'!',x+61,y+27,17,'#a73927',{align:'center',bold:true});
    label(c,'出口被挡住',x+61,y+51,9,warm,{align:'center',bold:true});c.restore();
  }
}

function starGlint(c,x,y,size,color){
  c.beginPath();c.moveTo(x-size,y);c.quadraticCurveTo(x,y-size*.14,x,y-size);
  c.quadraticCurveTo(x+size*.14,y,x+size,y);c.quadraticCurveTo(x,y+size*.14,x,y+size);
  c.quadraticCurveTo(x-size*.14,y,x-size,y);c.fillStyle=color;c.fill();
}

function chainEffects(c,{t,visual,level,stage,reduce}){
  const hint=visual.chainHint;
  if(hint&&t<hint.until){
    const source=vehicle(level,hint.car),carrier=vehicle(level,hint.keyCar);
    if(source&&carrier){
      const a=parkPos(level,source,stage),b=keyPoint(level,carrier,stage);
      const [dx,dy]=[b.x-a.x,b.y-a.y],len=Math.hypot(dx,dy)||1;
      const ax=a.x+14*dx/len,ay=a.y+14*dy/len,bx=b.x-11*dx/len,by=b.y-11*dy/len;
      c.save();c.globalAlpha=reduce?.95:.96-.28*clamp((t-hint.at)/260);
      c.setLineDash?.([4,4]);c.lineDashOffset=reduce?0:-(t-hint.at)/20;
      line(c,ax,ay,bx,by,'#774e23',3.2);line(c,ax,ay,bx,by,'#ffc36d',1.65);
      c.setLineDash?.([]);c.beginPath();c.ellipse(b.x,b.y,12.5,7.5,0,0,Math.PI*2);
      c.strokeStyle='#f9bd64';c.lineWidth=1.6;c.stroke();c.restore();
    }
  }
  if(reduce)return;
  for(const f of visual.keyFlights??[]){
    if(t<f.at||t>=f.until+35)continue;
    const {from:a,to:b}=f;
    const point=u=>{
      const arch=Math.min(80,33+Math.hypot(b.x-a.x,b.y-a.y)*.16);
      return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u-4*arch*u*(1-u)};
    };
    const u=clamp((t-f.at)/(f.until-f.at)),p=point(u);
    for(let i=3;i>=1;i--){
      if(u<i*.038)continue;
      const tail=point(u-i*.038);
      oval(c,tail.x,tail.y,4.9-i*.56,4.2-i*.61,'#ffe7a0a9');
    }
    oval(c,p.x,p.y,13,8,'#ffda6b65');drawKeyToken(c,f.keyId,p.x,p.y,1.10,Math.sin(u*Math.PI*3)*.85-.25);
    if(u===1)starGlint(c,p.x,p.y,10,'#fff1a7bb');
  }
  const impact=visual.chainBreak;
  if(impact&&t>=impact.at&&t-impact.at<250){
    const u=(t-impact.at)/250,{x,y}=impact;
    c.save();c.globalAlpha=1-u;
    starGlint(c,x,y,16-8*u,'#fff0b1');
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3,px=x+Math.cos(angle)*(5+28*u),py=y+Math.sin(angle)*(5+18*u);
      starGlint(c,px,py,4.1*(1-u)+.8,'#ffd275');
      if(i%2===0){
        c.save();c.translate(px,py);c.rotate(angle+u*5);
        c.beginPath();c.ellipse(0,0,3.75,1.5,0,0,Math.PI*2);c.strokeStyle='#956f48';c.lineWidth=1.3;c.stroke();c.restore();
      }
    }
    for(const side of [-1,1]){
      c.save();c.translate(x+side*(4+32*u),y-13*Math.sin(u*Math.PI)+8*u*u);c.rotate(side*(.25+u*2.2));
      rect(c,-3,-3,6,5.5,1.1,'#c38a40','#754b25',.9);
      line(c,-1.9,-1.8,1.6,-1.8,'#f9d18b',.9);c.restore();
    }
    c.restore();
  }
}

export function motion(c,media,view) {
  const {t,visual,level,reduce,stage}=view;
  const equipped=view.profile?.skins?.equippedByColor;
  const effects=reduce?[]:visual.particles.filter(p=>t>=p.at&&t<p.end);
  const sheet=art(c,media,'props/vfx-sheet.webp');
  const pair=wearing(equipped,'crown');
  const reserve=hasWorn(equipped)?5:0;
  let trailLimit=Math.min(15-reserve,60-reserve-effects.length);
  c.save();
  for(const p of effects)if(p.kind==='rainbow')rainbowTrail(c,sheet,p,t,stage);
  c.restore();
  const wakes=reduce?null:visual.wakes;
  const trails=wakes?.length?wakes.concat(visual.transit):visual.transit;
  // 先画所有特效再画全部车身，连发时后一辆车的光带不会盖住前车乘客。
  for(const clip of trails) {
    const v=vehicle(level,clip.id);
    const friend=view.friends?.[v.color],style=friend?null:vehicleSkin(equipped,v.color);
    if(!reduce&&clip.kind!=='lift') {
      const magic=style?.color&&(style.series==='night'||clip.kind==='out');
      const honor=clip.kind==='out'&&view.honor;
      if(t>=clip.end){
        const elapsed=t-clip.end;
        if(elapsed<210&&style?.story){
          c.save();c.translate(elapsed*.34,0);c.globalAlpha*=(1-elapsed/210)**2;
          paradeTrail(c,style,clip,v,stage,clip.end,{tier:honor,pair,pink:level.id>=101,quiet:visual.transit.length>1});
          c.restore();
        }
        continue;
      }
      const {x,y,u,dx,dy}=clip.point(t,stage);
      if(clip.kind==='out'&&(style?.story||honor||pair)){
        const origin=bayPos(clip.slot,stage);
        launchBloom(c,origin.x,origin.y,t-(clip.releaseAt??clip.begin),style?.story?v.color:null,honor,pair);
      }
      // 典藏始终绘制自己的尾迹。多车连发时只减少散光，保留荣誉和联名的识别图案。
      if(style?.story){
        paradeTrail(c,style,clip,v,stage,t,{tier:honor,pair,pink:level.id>=101,quiet:visual.transit.length>2||trailLimit<4});
        trailLimit=Math.max(0,trailLimit-4);
      }else if(honor){
        const amount=Math.min(Math.max(1,trailLimit),pair||magic?3:5);
        honorTrail(c,at=>clip.point(at,stage),t,clip.begin,clip.w,honor,{joint:!!(pair||magic),amount});
        trailLimit-=amount;
      }
      if(pair&&!style?.story){
        // 联名只在行驶中出现。用历史轨迹绘制，之后再盖上车身，不遮挡窗户或车头。
        const amount=Math.max(1,Math.min(trailLimit,honor?3:5));
        jointWake(c,at=>clip.point(at,stage),t,clip.begin,clip.w,{pink:level.id>=101,amount});
        trailLimit-=amount;
      }else if(magic&&!style?.story)paradeTrail(c,style,clip,v,stage,t);
      const cloudCount=pair||magic||honor?0:Math.max(0,Math.min(trailLimit,v.cap===6?5:3));
      trailLimit-=cloudCount;
      const age=t-clip.begin,tail=coachConfig.tail[v.cap];
      const fade=style&&clip.kind==='out'?1-smooth((age-tail*.5)/(tail*.5)):1-smooth((u-.70)/.30);
      for(let i=cloudCount;i>=1;i--){
        const lag=(i-1)*39+9,particleAge=age-lag;
        if(particleAge<0||fade<=0)continue;
        const p=clip.point(t-lag,stage),speed=Math.hypot(p.dx,p.dy)||1;
        const tail=(v.cap===6?21:16)+i*2;
        const sx=p.x-p.dx*tail/speed,sy=p.y-p.dy*tail/speed+10;
        const size=(v.cap===6?19+i*3:15+i*3)*(.6+.4*smooth(particleAge/88));
        c.save();c.globalAlpha=fade*(.96-i*.085);
        comic(c,sheet,5,sx,sy,size,size*.80);
        c.restore();
      }
      if(clip.kind==='out'&&v.cap===6&&t>=clip.begin+releaseConfig.timing.latch&&u<.52) {
        const f=1-(u/.52);
        c.save();c.globalAlpha=f*.7;
        for(const side of [-1,1]){
          const norm=Math.hypot(dx,dy)||1;
          const fx=dx/norm,fy=dy/norm;
          line(c,x-fx*24+side*fy*14,y-fy*24-side*fx*14,x-fx*54+side*fy*14,y-fy*54-side*fx*14,'#ffedb0',1.8);
        }
        c.restore();
      }
    }
  }
  for(const clip of visual.transit){
    const {x,y,rot,u,lean}=clip.point(t,stage),v=vehicle(level,clip.id);
    const friend=view.friends?.[v.color];
    if(clip.kind==='lift'&&!reduce){
      const balloon=art(c,media,'props/balloon.webp');
      contain(c,balloon,x-23,y-82,46,66);
      line(c,x,y-18,x,y-7,'#8b6745',1.5);
    }
    const near=clip.kind==='out'?1-smooth(u/.26):smooth((u-.70)/.30);
    const brake=clip.kind==='in'&&!reduce&&u>.81?1-.10*Math.sin(Math.PI*(u-.81)/.19):1;
    const charging=clip.kind==='out'&&v.cap===6&&t-clip.begin<releaseConfig.timing.flash&&!reduce;
    if(charging)rect(c,x-32,y-26,64,52,11,'#fff9e3bb','#fffdf3',3);
    const carriesKey=!visual.unlockedKeys?.has(v.keyId)&&visual.keyFlights?.some(f=>f.keyId===v.keyId&&t<f.at);
    const docked=near>.74,load=clip.kind==='out'?v.cap:0;
    const from=clip.kind==='out'?0:1-smooth(u/.20),size=parkSize(area(level,stage),v);
    const w=clip.w+(size.w-clip.w)*from+(58-clip.w)*near,h=clip.h+(size.h-clip.h)*from+(54-clip.h)*near;
    bus(c,media,v,x,y+9*near,w,h,
      {rot:docked?'right':rot,load,exclusive:true,scale:charging?1.06:1,lean:reduce||docked?0:lean,
        stretch:brake,seatLight:!reduce&&charging,crown:v.blind&&!visual.revealed.has(v.id)?0:view.streak,
        shineAt:reduce?undefined:t,equipped,friend,keyId:carriesKey?v.keyId:undefined});
  }
  if(!reduce)for(const rider of visual.crossing) {
    const u=clamp((t-rider.at)/(rider.end-rider.at)), {x,y}=rider.from;
    const coach=vehicle(level,rider.car);
    const door=coachDoorAtBay(c,media,coach,bayPos(rider.slot,stage),equipped,
      berthStretch(visual.bays[rider.slot],t,reduce),view.friends?.[coach.color]);
    const stride=clamp(u/.77), walk=smooth(stride), enter=smooth((u-.77)/.23);
    const feetX=x+(door.x-x)*walk+(rider.pair!==undefined?(rider.pairIndex?1:-1)*6*Math.sin(u*Math.PI):0);
    const feetY=y+(door.y-19-y)*walk+19*enter;
    if(u>.57)oval(c,door.x,door.y+2,9,3.7,'#f7d88b9e');
    c.save();c.globalAlpha=1-enter*.91;
    oval(c,feetX,feetY+1,8.5*(1-enter*.55),2.8,'#352b224d');
    const pose='walk';
    const step=3.25*Math.abs(Math.sin(stride*Math.PI*3));
    actor(c,media,rider.color,feetX,feetY-step,47-20*enter,pose,door.x<x);
    if(level.id>=151&&enter<.36)lotusUmbrella(c,feetX-2,feetY-step-44,1,-.15);
    c.restore();
  }
  for(const p of effects)if(p.kind!=='rainbow')dust(c,sheet,p,t);
  const relay=visual.relay;
  if(visual.waveCount||relay&&t<relay.until) {
    const active=relay&&t<relay.until,grand=active&&relay.slots.length>=3;
    const center=stage.road+9,scale=!reduce&&active?.78+.22*easeOutBack((t-relay.at)/165):1;
    c.save();c.translate(187.5,center);c.scale(scale,scale);
    rect(c,-70,-9,140,18,5,grand?'#355f49':'#315940',grand?'#f7cd71':'#ffdda2',grand?1.8:1);
    const text=active?relay.slots.length+' 车接力'+(grand&&relay.wave?' · 一路绿波':''):'一路绿波 ×'+visual.waveCount;
    label(c,text,0,0,grand?12.4:11,'#fff6e0',{align:'center',bold:true});
    if(grand){comic(c,sheet,4,-61,0,15);comic(c,sheet,4,61,0,15);}
    c.restore();
  }
  chainEffects(c,view);
  blockFeedback(c,media,view);drawVip(c,view);
}

