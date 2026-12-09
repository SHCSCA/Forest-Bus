'use strict';
const {chapters}=require("./core.js");
const {clamp,width}=require("./layout.js");
const {smooth}=require("./effects.js");
const {drawCast,socialBeat,socialRole}=require("./actors.js");
const {castNotes}=require("./station.js");
const {vehicleSkin,vehicleArtwork,wearing}=require("./skins.js");
const {coachEntrance,drawCoachCabin}=require("./coach-cabin.js");
const {speech,skin,line,oval,paper,contain,themeAtmosphere,warm,arrow,label,art,rect,badgeMark,cover}=require("./paint-kit.js");









function headline(c,chapter,media,y=0,h=240) {
  c.fillStyle=themeAtmosphere[chapters.indexOf(chapter)];c.fillRect(0,y,width,h);
  cover(c,art(c,media,'scenes/'+chapter.look+'.webp'),0,y,width,h);
}
function actor(c,media,color,x,feet,h,pose='stand',flip=false,movement=0,tilt=0) {
  const img=art(c,media,'cast/'+color+'-'+pose+'.webp')||art(c,media,'cast/'+color+'-stand.webp');
  if(!img?.height) {
    oval(c,x,feet-h*.55,h*.28,h*.36,skin[color].base);
    badgeMark(c,color,x,feet-h*.55,h*.11,paper);
    return;
  }
  const w=h*(img.width/img.height);
  c.save();c.translate(x,feet);c.rotate(tilt);
  if(movement)c.scale(1-.015*movement,1+.025*movement);
  if(flip)c.scale(-1,1);
  c.drawImage(img,-w/2,-h,w,h);
  c.restore();
}
function riderSeed(id) {
  if(Number.isFinite(Number(id)))return Number(id)+1;
  let n=0;
  for(const letter of String(id))n=(n*31+letter.charCodeAt(0))%197;
  return n;
}
function liveActor(c,media,model) {
  if(!drawCast(c,media,model))actor(c,media,model.color,model.x,model.y,model.h);
}
const replyLine={red:'票收好啦。',blue:'收到，给你留座。',yellow:'好！我记着。',green:'嗯，接住了。',purple:'我醒着呢。'};
function exchangeTicket(c,from,to,beat,reduce) {
  if(reduce||!beat||beat.at<390||beat.at>1650)return;
  const u=beat.flight,dir=Math.sign(to.x-from.x);
  const a={x:from.x+dir*from.h*.19,y:from.y-from.h*.58};
  const b={x:to.x-dir*to.h*.18,y:to.y-to.h*.56};
  const arc=Math.sin(Math.PI*u);
  const scale=beat.at<560?smooth((beat.at-390)/170):1-smooth((beat.at-1370)/280);
  c.save();c.translate(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u-8*arc);c.rotate(dir*(.12+arc*.36));
  c.scale(scale,scale);rect(c,-5.5,-3.6,11,7.2,1.3,'#fff0ae','#845b32',.8);
  line(c,1.3,-2.2,1.3,2.2,'#a77a50',.8);oval(c,-2,0,1.1,1.1,'#a45e35');c.restore();
}
function homeActorLayers(view,spots) {
  const {t,reduce,riderReaction:reaction}=view;
  const clock=Math.max(0,view.splashAge-1500);
  const tapped=reaction?spots.findIndex(p=>p.color===reaction.color):-1;
  const beat=reduce&&tapped<0?null:socialBeat(spots.length,tapped,reaction?t-reaction.at:-1,clock);
  const cast=spots.map((spot,i)=>{
    const role=socialRole(beat,i);
    return {...spot,h:spot.h??62,seed:i*3,role,clock,reduce};
  });
  const layers=cast.map((member,i)=>({depth:member.y,draw(c,media){
    const {x,y,h,color}=member;
    // The widest rig (the rabbit juggling paper) and its leaning animation
    // fit inside this half-width. Keep all three roles in the social timeline.
    const reach=h*.65+2;
    if(x+reach<0||x-reach>width)return;
    oval(c,x+2,y+.7,h*.184,h*.045,'#5346274f');
    oval(c,x,y,h*.115,h*.027,'#49372049');
    liveActor(c,media,member);
    view.hitboxes.push({x:x-h*.34,y:y-h,w:h*.68,h:h+2,action:'homeRider',value:color});
  }}));
  if(beat)layers.push({depth:Math.max(cast[beat.lead].y,cast[beat.reply].y)+.1,draw(c){
    exchangeTicket(c,cast[beat.lead],cast[beat.reply],beat,reduce);
    if(tapped>=0){
      const isReply=beat.at>=1120&&beat.at<2290;
      const speaker=cast[isReply?beat.reply:beat.lead];
      speech(c,speaker.x,speaker.y-speaker.h-23,isReply?replyLine[speaker.color]:castNotes[speaker.color].tap,isReply?96:145);
    }
  }});
  else if(tapped>=0){
    const speaker=cast[tapped];
    layers.push({depth:speaker.y+.1,draw(c){speech(c,speaker.x,speaker.y-speaker.h-23,castNotes[speaker.color].tap,145);}});
  }
  return layers;
}
function cloth(c,media,car,w,h,dir) {
  const long=car.cap===6,img=art(c,media,'props/'+(long?'cloth-long':'cloth-small')+'.webp');
  if(long&&(dir==='up'||dir==='down')){
    c.save();c.rotate(-Math.PI/2);
    const drawn=contain(c,img,-h*.51,-w*.46,h*1.02,w*.92);
    c.restore();
    if(drawn)return;
  }
  if(contain(c,img,-w*.48,-h*.45,w*.96,h*.90))return;
  rect(c,-w*.45,-h*.41,w*.9,h*.82,9,'#dcca9f','#7b674b',1);
}
function roofCrown(c,x,base,tier,time) {
  const full=tier>=5, size=full?1:.86;
  c.save();c.translate(x,base);c.scale(size,size);
  oval(c,.4,.8,6.9,1.8,'#49301fa6');
  c.lineJoin='round';c.lineWidth=1.55;c.strokeStyle='#684321';
  c.beginPath();c.moveTo(-6.4,-.6);c.lineTo(-9,-8.9);c.lineTo(-4,-6.1);
  c.lineTo(0,-12);c.lineTo(4,-6.1);c.lineTo(9,-8.9);c.lineTo(6.4,-.6);c.closePath();
  c.fillStyle=full?'#ffcf52':'#f0b348';c.fill();c.stroke();
  line(c,-5.5,-2,5.5,-2,'#fff3a4',1.55);
  oval(c,0,-5.25,1.5,2,full?'#ee7043':'#a6653c');
  if(full) {
    const gleam=time===undefined?.56:.15+.85*(.5+.5*Math.cos(time*.0035))**3;
    c.globalAlpha*=gleam;
    c.fillStyle='#fff7c8';c.strokeStyle='#c28a2f';c.lineWidth=.65;
    c.beginPath();c.moveTo(7.2,-15.8);c.quadraticCurveTo(7.8,-11.9,11.1,-11.5);
    c.quadraticCurveTo(8,-10.8,7.2,-7.6);c.quadraticCurveTo(6.5,-10.9,3.3,-11.5);
    c.quadraticCurveTo(6.6,-12,7.2,-15.8);c.closePath();c.fill();c.stroke();
  }
  c.restore();
}

const keyMetal={1:['#ffda66','#ffefab','#84531b'],2:['#c8edf5','#f3fbff','#446c7b']};
function drawKeyToken(c,keyId,x,y,size=1,rotation=-.3) {
  const [metal,glint,edge]=keyMetal[keyId]??keyMetal[1];
  c.save();c.translate(x,y);c.rotate(rotation);c.scale(size,size);
  c.lineCap='round';c.lineJoin='round';
  line(c,-2.6,0,7.4,0,edge,4.2);
  line(c,6.1,0,6.1,3.4,edge,3.3);line(c,2.7,0,2.7,2.4,edge,2.9);
  line(c,-2.6,-.25,7.4,-.25,metal,2.5);
  line(c,6.1,.35,6.1,2.9,metal,1.8);line(c,2.7,.35,2.7,2,metal,1.45);
  c.beginPath();c.arc(-5,0,3.75,0,Math.PI*2);c.lineWidth=3.1;c.strokeStyle=edge;c.stroke();
  c.lineWidth=1.72;c.strokeStyle=metal;c.stroke();
  c.beginPath();c.arc(-5,-.18,3.45,3.75,4.85);c.lineWidth=.7;c.strokeStyle=glint;c.stroke();
  c.restore();
}

function coachPlate(c,car,dir,w,h,vertical,lit) {
  const palette=skin[car.color];
  const x=vertical?w*.34:0,y=vertical?h*.06:h*.33;
  const plateW=vertical?13.5:Math.min(w*.93,43),plateH=vertical?33:12;
  rect(c,x-plateW/2,y-plateH/2,plateW,plateH,4,palette.line,lit?'#ffe282':'#fff8e6',lit?1.6:1);
  badgeMark(c,car.color,vertical?x:x-plateW*.32,vertical?y-9.5:y,vertical?2.8:3.6);
  arrow(c,x,y,dir,vertical?3.35:4.1,paper);
  label(c,car.cap,vertical?x:x+plateW*.31,vertical?y+9.5:y+.25,9.8,paper,{align:'center',bold:true});
}

function coachBox(img,cap,w,h,plate=false,vertical=false) {
  const sidePlate=plate&&vertical;
  const slotH=plate&&!vertical?h*.94-12:h*(sidePlate&&cap===2?.73:.93);
  const widthFactor=sidePlate?.68:plate&&cap===2?.74:.96;
  const scale=Math.min(w*widthFactor/img.width,Math.max(1,slotH)/img.height);
  const cw=img.width*scale,ch=img.height*scale;
  return {x:-cw/2-(sidePlate?w*.13:0),y:-ch/2-(plate&&!vertical?6:0),w:cw,h:ch};
}

function matchingCoach(c,media,car,equipped,dir) {
  const key=vehicleArtwork(vehicleSkin(equipped,car.color),car.cap,dir);
  return key?art(c,media,key):null;
}

function coachDoorAtBay(c,media,car,bay,equipped,stretch=1) {
  const img=matchingCoach(c,media,car,equipped,'right');
  if(!img?.width||!img.height)return {x:bay.x+12,y:bay.y+1};
  const door=coachEntrance(coachBox(img,car.cap,58,54),car.color,car.cap);
  return {x:bay.x-door.x*(1+.28*(1-stretch)),y:bay.y+9+54*.22*(1-stretch)+door.y*stretch};
}

function lockChain(c,shown,shownH,keyId,rattle){
  const [,glint,edge]=keyMetal[keyId]??keyMetal[1];
  const spread=clamp(shown*.34,10,23),low=clamp(shownH*.10,2.5,7);
  c.save();c.translate(0,low);c.rotate(rattle);
  const count=spread>15?7:5;
  for(let i=0;i<count;i++){
    const u=i/(count-1),x=(2*u-1)*spread,y=-3-6*Math.abs(2*u-1);
    c.save();c.translate(x,y);c.rotate(i%2?.37:-.23);
    c.beginPath();c.ellipse(0,0,spread/count+1.35,1.7,0,0,Math.PI*2);c.lineWidth=2.3;c.strokeStyle='#42382f';c.stroke();
    c.lineWidth=.95;c.strokeStyle='#ccc2a4';c.stroke();c.restore();
  }
  c.beginPath();c.arc(0,-4.2,3.1,Math.PI,0);c.lineWidth=3;c.strokeStyle='#583c26';c.stroke();
  c.lineWidth=1.4;c.strokeStyle=glint;c.stroke();
  rect(c,-5.45,-4.6,10.9,8.6,2,glint,edge,1.25);
  oval(c,0,-.9,1.2,1.15,edge);line(c,0,-.9,0,1.3,edge,.9);
  c.restore();
}

function bus(c,media,car,x,y,w,h,{hidden=false,rot,scale=1,stretch=1,lean=0,lit=false,load,doorOpen=0,seatLight=false,exclusive=false,curtain,garage,plain=false,crown=0,shineAt,equipped,keyId,chainId,chainRattle=0}={}) {
  const dir=rot||car.dir, atlasDir=dir==='left'?'right':dir;
  c.save();c.translate(x,y);c.rotate(lean);c.scale(scale,scale);
  if(garage!==undefined)c.translate(0,-(1-garage)*h*.55);
  c.translate(0,h*.22*(1-stretch));c.scale(1.0+.28*(1-stretch),stretch);
  if(hidden) {
    cloth(c,media,car,w,h,dir);
    label(c,'?',0,-1,Math.min(15,h*.43),'#654225',{align:'center',bold:true});
    arrow(c,w*.28,h*.21,dir,4,warm);
    c.restore();return;
  }
  const coach=matchingCoach(c,media,car,equipped,dir);
  const custom=Boolean(coach?.width&&coach.height);
  const number=load===undefined&&!exclusive;
  const customPlate=custom&&number&&!plain;
  const vertical=dir==='up'||dir==='down';
  // Six-seaters still occupy both cells when the painted body is short.
  if(custom&&car.cap===6&&number&&!plain){
    const palette=skin[car.color];
    rect(c,-w*.48,-h*.48,w*.96,h*.96,8,palette.base+'34',palette.line+'9e',1);
  }
  const sprite=custom?coach:art(c,media,'vehicles/'+car.cap+'-'+atlasDir+'-'+car.color+'.webp');
  const box=custom?coachBox(coach,car.cap,w,h,customPlate,vertical):null;
  const pictureTop=box?.y??-h/2;
  if(box)oval(c,box.x+box.w*.5,box.y+box.h,box.w*.44,2,'#261d1a2c');
  else oval(c,0,h*.29,w*.40,h*.12,'#261d1a36');
  let shown=w*.7,shownH=h;
  c.save();
  if(custom?dir==='right':dir==='left')c.scale(-1,1);
  if(box){
    c.drawImage(coach,box.x,box.y,box.w,box.h);
    shown=box.w;shownH=box.h;
    if(!vertical&&load!==undefined)drawCoachCabin(c,media,coach,box,car.color,car.cap,load,doorOpen,seatLight);
  }else if(contain(c,sprite,-w/2,-h/2,w,h)) {
    shown=Math.min(w,h*sprite.width/sprite.height);
    shownH=Math.min(h,w*sprite.height/sprite.width);
  }else {
    rect(c,-w*.40,-h*.44,w*.8,h*.88,8,skin[car.color].base,warm,1.3);
    rect(c,-w*.29,-h*.30,w*.58,h*.28,3,'#6b8491');
  }
  c.restore();
  if(wearing(equipped,'crown')){
    const y=-shownH*.31;
    rect(c,-9,y-2,18,5.4,2,'#f3dfb8','#72543c',.7);
    rect(c,-7.6,y-.9,7.3,3.2,1.2,'#e78fa8');
    rect(c,.3,y-.9,7.3,3.2,1.2,'#68a585');
  }
  const pad=(dir==='up'||dir==='down')?-h*.20:-h*.22;
  const roofY=custom?pictureTop+5:Math.min(-shownH*.40,pad-6.8);
  if(car.cap===6&&crown>=3&&(curtain===undefined||curtain>=1)){
    const roofX=load!==undefined?-16.5:-Math.min(14,shown*.24);
    roofCrown(c,custom?Math.min(16,w*.28):roofX,roofY,crown,shineAt);
  }
  if(chainId)lockChain(c,shown,shownH,chainId,chainRattle);
  if(customPlate)coachPlate(c,car,dir,w,h,vertical,lit);
  else if(!plain&&!custom){
    const tagW=Math.min(exclusive?24:26,Math.max(16,shown));
    const separate=load===undefined&&!exclusive;
    const badge=clamp(h*.18,6,8.8);
    const shift=separate?badge*.68:0;
    rect(c,-tagW/2-shift,pad-4.6,tagW,9.2,2.5,lit?'#fff2a3':'#fff8e9','#63452f',.95);
    badgeMark(c,car.color,-tagW*.24-shift,pad,2.45,skin[car.color].line);
    arrow(c,tagW*.20-shift,pad,dir,Math.min(4.15,tagW*.25),warm);
    if(separate){
      const bx=tagW*.50+badge*.18;
      oval(c,bx+1,pad+1,badge+1.6,badge+1.6,warm);
      oval(c,bx,pad,badge,badge,car.cap===6?'#ffe596':'#fff8e7');
      label(c,car.cap,bx,pad+.25,badge*1.36,warm,{align:'center',bold:true});
    }
  }
  if(keyId){
    const bob=shineAt===undefined?0:Math.sin(shineAt*.006+keyId)*.95;
    const keyX=custom?-Math.min(13,shown*.24):0;
    const keyY=(custom?pictureTop+5:Math.min(-shownH*.37,pad-9.5))+bob;
    oval(c,keyX,keyY,10,5.8,keyId===1?'#8d5a26e8':'#355b67e8');
    drawKeyToken(c,keyId,keyX,keyY,.86,-.31+bob*.21);
  }
  if(curtain!==undefined&&curtain<1) {
    c.save();c.globalAlpha=1-curtain*.98;
    c.translate(curtain*w*.11,-h*curtain*.66);c.rotate(curtain*.48);
    c.scale(1+curtain*.13,1-curtain*.52);
    cloth(c,media,car,w,h,dir);c.restore();
  }
  c.restore();
}

module.exports={headline,actor,riderSeed,liveActor,replyLine,exchangeTicket,homeActorLayers,drawKeyToken,coachDoorAtBay,bus};
