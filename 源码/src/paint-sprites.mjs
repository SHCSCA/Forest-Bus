import {chapters,directions} from './core.mjs';
import {clamp,width} from './layout.mjs';
import {smooth} from './effects.mjs';
import {drawCast,socialBeat,socialRole} from './actors.mjs';
import {castNotes} from './station.mjs';
import {vehicleSkin,vehicleArtwork,wearing} from './skins.mjs';
import {coachEntrance,drawCoachCabin} from './coach-cabin.mjs';
import {coachBox,coachCabin} from './coach-geometry.mjs';
import {sugarHeart} from './coach-effects.mjs';
import {drawLivery} from './coach-livery.mjs';
import {bunnyFace} from './bunny.mjs';
import {storyFace} from './story-motion.mjs';
import {jointCrest} from './joint-crest.mjs';
import {honorPaint} from './honor.mjs';
import {friendLivery} from './friend-livery.mjs';
import {speech,skin,line,oval,paper,contain,themeAtmosphere,warm,label,art,rect,badgeMark,cover} from './paint-kit.mjs';

export function headline(c,chapter,media,y=0,h=240) {
  c.fillStyle=themeAtmosphere[chapters.indexOf(chapter)];c.fillRect(0,y,width,h);
  cover(c,art(c,media,'scenes/'+chapter.look+'.webp'),0,y,width,h);
}
export function actor(c,media,color,x,feet,h,pose='stand',flip=false,movement=0,tilt=0) {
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
export function riderSeed(id) {
  if(Number.isFinite(Number(id)))return Number(id)+1;
  let n=0;
  for(const letter of String(id))n=(n*31+letter.charCodeAt(0))%197;
  return n;
}
export function liveActor(c,media,model) {
  if(!drawCast(c,media,model))actor(c,media,model.color,model.x,model.y,model.h);
}
export const replyLine={red:'票收好啦。',blue:'收到，给你留座。',yellow:'好！我记着。',green:'嗯，接住了。',purple:'我醒着呢。'};
export function exchangeTicket(c,from,to,beat,reduce) {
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
export function homeActorLayers(view,spots) {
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
export function drawKeyToken(c,keyId,x,y,size=1,rotation=-.3) {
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

function coachPlate(c,car,dir,h,lit,hidden=false,offset=0) {
  const ink=hidden?warm:skin[car.color].line,[dx,dy]=directions[dir];
  const compact=offset!==0&&car.cap!==6;
  c.save();c.translate(offset,-h*.5+7.7);
  rect(c,hidden?-9:compact?-16:-19,-7.5,hidden?28:compact?32:38,15,7,lit?'#ffe391':'#fffbed','#412e22',1.1);
  if(!hidden){
    const x=compact?-10.75:-12.8,r=compact?3.6:5.15;
    oval(c,x,0,r,r,ink);
    badgeMark(c,car.color,x,0,compact?2.6:3.5,'#fffdf4');
  }
  rect(c,compact?6:7,-6.3,compact?9:11,12.6,compact?4:5,ink);
  label(c,hidden?'?':car.cap,compact?10.5:12.5,.35,10.5,'#fffdf6',{align:'center',bold:true});
  c.translate(-.55,0);c.rotate(Math.atan2(dy,dx));
  c.beginPath();c.moveTo(-5.9,-1.7);c.lineTo(0,-1.7);c.lineTo(0,-5.05);
  c.lineTo(6.08,0);c.lineTo(0,5.05);c.lineTo(0,1.7);c.lineTo(-5.9,1.7);c.closePath();
  c.lineJoin='round';c.lineWidth=.55;c.fillStyle=c.strokeStyle='#271d16';c.fill();c.stroke();c.restore();
}

function matchingCoach(c,media,car,design,dir) {
  const key=vehicleArtwork(design,car.cap,dir);
  return key?art(c,media,key):null;
}

export function coachDoorAtBay(c,media,car,bay,equipped,stretch=1,friend=false) {
  const design=friend?null:vehicleSkin(equipped,car.color),original=friend||design?.color&&!design.artwork;
  const img=original?art(c,media,'vehicles/'+car.cap+'-right-'+car.color+'.webp'):matchingCoach(c,media,car,design,'right');
  if(!img?.width||!img.height)return {x:bay.x+12,y:bay.y+1};
  const h=58*img.height/img.width;
  const box=original?{x:-29,y:-h*.5,w:58,h}:coachBox(img,car,'right',58,54,design?.story);
  const door=coachEntrance(box,car.color,car.cap,original,design?.story);
  return {x:bay.x+((original||design?.story)?door.x:-door.x)*(1+.28*(1-stretch)),y:bay.y+9+54*.22*(1-stretch)+door.y*stretch};
}

function lockChain(c,shown,shownH,keyId,rattle){
  const [,glint,edge]=keyMetal[keyId]??keyMetal[1];
  const spread=clamp(shown*.34,10,23),low=shownH<40?8:clamp(shownH*.10,5,7);
  c.save();c.translate(0,low);c.rotate(rattle);
  if(shownH<40)c.scale(.87,.79);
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

export function bus(c,media,car,x,y,w,h,{hidden=false,rot,scale=1,stretch=1,lean=0,lit=false,load,doorOpen=0,seatLight=false,exclusive=false,curtain,garage,plain=false,crown=0,shineAt,equipped,honor=0,friend=false,keyId,chainId,chainRattle=0}={}) {
  const dir=rot||car.dir, atlasDir=dir==='left'?'right':dir;
  c.save();c.translate(x,y);c.rotate(lean);c.scale(scale,scale);
  if(garage!==undefined)c.translate(0,-(1-garage)*h*.55);
  c.translate(0,h*.22*(1-stretch));c.scale(1.0+.28*(1-stretch),stretch);
  const plate=load===undefined&&!exclusive&&!plain;
  if(hidden) {
    cloth(c,media,car,w,h,dir);
    if(chainId)lockChain(c,w,h,chainId,chainRattle);
    if(plate)coachPlate(c,car,dir,h,lit,true);
    else label(c,'?',0,-1,Math.min(15,h*.43),'#654225',{align:'center',bold:true});
    c.restore();return;
  }
  const design=friend?null:vehicleSkin(equipped,car.color),coach=matchingCoach(c,media,car,design,dir);
  const custom=Boolean(coach?.width&&coach.height);
  const vertical=dir==='up'||dir==='down';
  // 短屏横车把方向牌靠车尾放，给车头的双眼留白。箭头路径、字号和车身坐标不变。
  const rear=plate&&(friend||custom&&design.story)&&!vertical?-directions[dir][0]:0;
  const inset=rear&&!design?.bunny?10:8;
  const sprite=custom?coach:art(c,media,'vehicles/'+car.cap+'-'+atlasDir+'-'+car.color+'.webp');
  const box=custom?coachBox(coach,car,dir,w,h,design.story):null;
  oval(c,0,h*.29,w*.40,h*.12,'#261d1a36');
  let shown=w*.7,shownH=h;
  c.save();
  if(custom&&!design.story?dir==='right':dir==='left')c.scale(-1,1);
  if(box){
    c.drawImage(coach,box.x,box.y,box.w,box.h);
    shown=box.w;shownH=box.h;
    // 停靠时仅在空车的侧窗里点亮糖心，载客后让出乘客窗口。
    if(design.bunny){
      if(shineAt!==undefined)bunnyFace(c,box,car.cap,dir,shineAt,seatLight,Number(car.id)||0);
    }else if(design.story){
      if(shineAt!==undefined)storyFace(c,box,car,dir,shineAt,seatLight);
    }else if(!vertical&&!load){
      const time=shineAt===undefined?0:shineAt*.004+(Number(car.id)||0);
      const rows=coachCabin(car.color,car.cap).rows;
      const [a,b,u,v,...seats]=rows[rows.length-1];
      c.save();c.globalCompositeOperation='source-atop';
      c.beginPath();c.rect(box.x+a*shown,box.y+b*shownH,u*shown,v*shownH);c.clip();
      seats.forEach((sx,i)=>{
        const pulse=Math.sin(time-i*1.54);
        const cx=box.x+sx*shown,cy=box.y+(b+v*(.49-.066*pulse))*shownH;
        sugarHeart(c,cx,cy,v*shownH*(.29+.07*pulse));
      });
      c.restore();
    }
    if(!vertical&&load!==undefined)drawCoachCabin(c,media,coach,box,car.color,car.cap,load,doorOpen,seatLight,false,design.story);
  }else if(contain(c,sprite,-w/2,-h/2,w,h)) {
    shown=Math.min(w,h*sprite.width/sprite.height);
    shownH=Math.min(h,w*sprite.height/sprite.width);
    if(friend||design?.color&&!design.artwork){
      const phase=shineAt===undefined?0:shineAt*.001+(Number(car.id)||0)*.317;
      if(friend)friendLivery(c,car,dir,shown,shownH,shineAt,plate);
      else drawLivery(c,design,car.cap,dir,shown,shownH,phase,plate);
      if(!vertical&&load!==undefined)drawCoachCabin(c,media,sprite,{x:-shown*.5,y:-shownH*.5,w:shown,h:shownH},
        car.color,car.cap,load,doorOpen,seatLight,true);
    }
  }else {
    rect(c,-w*.40,-h*.44,w*.8,h*.88,8,skin[car.color].base,warm,1.3);
    rect(c,-w*.29,-h*.30,w*.58,h*.28,3,'#6b8491');
  }
  c.restore();
  if(honor)honorPaint(c,car,dir,shown,shownH,honor,shineAt);
  if(wearing(equipped,'crown')){
    const dx=(friend||design?.story)&&!vertical?-directions[dir][0]*shown*(friend?.16:.09):0;
    const down=dir==='down',tall=car.cap===6;
    let size,y;
    if(friend&&!vertical&&tall&&load!==undefined){
      size=shownH*.061;y=.004;
    }else if(friend&&down){
      size=Math.min(shown*.129,shownH*.073);
      y=shownH<42?.043:-.085;
    }else if(dir==='up'&&(friend||design?.story)){
      // 单层车贴后窗，双层车贴下层后窗，避开顶牌、蝴蝶结和尾灯。
      size=shownH*(car.cap===2?.065:.071);
      // 最密的七排棋盘只有约 33 像素高。随车高连续下移，避免贴住固定高度的顶牌。
      const tight=clamp((38-shownH)/5);
      y=tall?.107:car.cap===2?.035+.032*tight:.056+.016*tight;
    }else{
      size=vertical?Math.min(shown*.171,shownH*(down&&!tall?.092:.119)):Math.min(shown*.095,shownH*.138);
      y=down?(tall?-.168:.366):vertical?(tall?.09:.122):.221;
    }
    c.save();c.globalCompositeOperation='source-atop';
    jointCrest(c,media,dx,shownH*y,size,shineAt);
    c.restore();
  }
  if(car.cap===6&&crown>=3&&(curtain===undefined||curtain>=1)){
    const x=plate?(vertical?w*.5-11:rear?rear*(31+inset):-31):-16.5;
    const y=!plate?Math.max(-16,5-shownH*.42):vertical&&chainId?h*.5-3:(vertical?33:16)-h*.5;
    roofCrown(c,x,y,crown,shineAt);
  }
  if(chainId)lockChain(c,shown,shownH,chainId,chainRattle);
  if(keyId){
    const bob=shineAt===undefined?0:Math.sin(shineAt*.006+keyId)*.95;
    const keyX=w*.5-11,keyY=h*.5-7+bob;
    oval(c,keyX,keyY,10,5.8,keyId===1?'#8d5a26e8':'#355b67e8');
    drawKeyToken(c,keyId,keyX,keyY,.86,-.31+bob*.21);
  }
  if(curtain!==undefined&&curtain<1) {
    c.save();c.globalAlpha=1-curtain*.98;
    c.translate(curtain*w*.11,-h*curtain*.66);c.rotate(curtain*.48);
    c.scale(1+curtain*.13,1-curtain*.52);
    cloth(c,media,car,w,h,dir);c.restore();
  }
  if(plate)coachPlate(c,car,dir,h,lit,false,rear*(car.cap===6?inset:10.5));
  c.restore();
}
