'use strict';
const {rigs}=require("./rig.js");


const cycle={
  red:[['stand',1900],['ticket',2650],['unfold',950],['sit',2500],['unfold',760]],
  blue:[['stand',2100],['phone',2900],['sip',3000]],
  yellow:[['stand',2200],['perk',2350],['juggle',2300]],
  green:[['stand',2400],['tea',2500],['nod',2200]],
  purple:[['stand',2300],['blink',2100],['yawn',2900]]
};
const heightRatio={sit:.76,unfold:.81,juggle:.84,nod:.96};
const socialPose={red:'ticket',blue:'stand',yellow:'perk',green:'tea',purple:'blink'};
const fullTurn=Math.PI*2;
const limit=n=>Math.min(1,Math.max(0,n));
const mix=(a,b,u)=>a+(b-a)*u;
function smoothStep(a,b,value) {
  const q=limit((value-a)/(b-a));return q*q*(3-2*q);
}
function envelope(value,enter,hold,end) {
  return smoothStep(0,enter,value)*(1-smoothStep(hold,end,value));
}
function socialBeat(count,tapped,elapsed,clock) {
  if(count<2)return null;
  let lead,at;
  if(tapped>=0&&elapsed>=0&&elapsed<2400){
    lead=tapped;at=elapsed;
  }else{
    const round=Math.floor(clock/8000);at=clock-round*8000-650;
    if(at<0||at>2400)return null;
    lead=round%(count-1);
  }
  const reply=lead===count-1?lead-1:lead+1;
  return {lead,reply,at,
    offer:envelope(at,340,1020,1520),
    accept:envelope(at-720,410,2000,2400),
    flight:smoothStep(580,1200,at)};
}
function socialRole(beat,index) {
  if(!beat||(index!==beat.lead&&index!==beat.reply))return null;
  const leading=index===beat.lead,other=leading?beat.reply:beat.lead;
  return {side:Math.sign(other-index),weight:envelope(beat.at,280,1920,2400),
    gesture:leading?beat.offer:beat.accept,reply:!leading,
    nod:leading?envelope(beat.at-200,200,580,1000):envelope(beat.at-1030,220,570,1050)};
}
function clockFrame(color,clock,seed) {
  const steps=cycle[color],period=steps.reduce((sum,s)=>sum+s[1],0);
  let at=(Math.max(0,clock)*(1+(seed%5)*.022)+seed*1789)%period;
  for(let i=0;i<steps.length;i++){
    const [pose,length]=steps[i];
    if(at<length){
      const fade=pose==='unfold'?340:460;
      return {from:pose,to:steps[(i+1)%steps.length][0],u:smoothStep(length-fade,length,at),phase:at/length,
        nextPhase:0};
    }
    at-=length;
  }
  return {from:'stand',to:'stand',u:0,phase:0,nextPhase:0};
}
function motion(color,pose,phase,t,role) {
  // 头、腕和肩独立计时，枢轴位移按角色站高计算。
  const breath=Math.sin(t*.0026),step=envelope(phase,.27,.64,.94);
  const flick=Math.sin(phase*fullTurn*2)*step;
  const m={head:breath*.035,hand:Math.sin(t*.0032+.8)*.045,handX:0,handY:0,headX:0,headY:0,paper:0,lean:0};
  if(color==='blue'){
    if(pose==='phone'){m.head+=.30*step;m.headX=.015*step;m.headY=.017*step;m.hand=-.29*step+.115*flick;m.handY=-.020*step;}
    if(pose==='sip'){m.hand=.15*(1-step)-.115*step;m.handX=.009*(1-step);m.handY=.045*(1-step)-.015*step;m.head=.16*step-.055*(1-step);m.headY=.018*step;}
    if(pose==='stand'){m.head-=.17*step;m.hand+=.18*step;m.lean=-.038*step;}
  }else if(color==='red'){
    if(pose==='stand'){m.head-=.14*step;m.hand=.09*flick;}
    if(pose==='ticket'){m.head+=.20*step;m.hand-=.28*step;m.handX=.016*step;m.handY=-.015*step;}
    if(pose==='unfold'){m.head+=.16*step;m.hand=.17*step;m.lean=.055*step;}
    if(pose==='sit'){m.head+=.26*step;m.hand=.23*step+.075*flick;m.headY=.01*step;}
  }else if(color==='yellow'){
    if(pose==='stand'){m.head-=.19*step;m.hand-=.09*step;}
    if(pose==='perk'){m.head+=.11*flick;m.hand=.25*(1-step)-.16*step;m.handY=.033*(1-step);}
    if(pose==='juggle'){m.head-=.20*step;m.hand=-.41*step;m.paper=Math.sin(phase*fullTurn);m.lean=-.038*flick;}
  }else if(color==='green'){
    if(pose==='stand'){m.head-=.09*step;m.hand+=.10*flick;}
    if(pose==='tea'){m.hand=-.09*step;m.handY=-.026*step;m.head+=.22*step;}
    if(pose==='nod'){m.head+=.26*step+.11*flick;m.headY=.023*step;m.lean=.028*step;}
  }else{
    if(pose==='stand'){m.head-=.15*step;m.hand+=.12*flick;}
    if(pose==='blink'){m.hand=.18*flick-.14*step;m.head+=.15*step;}
    if(pose==='yawn'){m.head-=.12*step;m.hand=.075*(1-step)-.045*step;m.headY=-.026*step;}
  }
  if(role){
    m.head+=role.nod*(role.reply?.24:.15);
    m.hand-=role.gesture*(color==='blue'?.35:.25);
    m.handX+=role.gesture*.043;m.handY-=role.gesture*.034;
    m.lean+=role.weight*.045;
  }
  return m;
}
function sourcePose(media,color,pose,phase,t,role) {
  const key=color+'-'+pose,spec=rigs[key],height=heightRatio[pose]??1;
  if(!spec)return null;
  const atlas=media('cast/rig-'+key+'.webp');
  if(!atlas?.width)return null;
  return {atlas,spec,height,joints:motion(color,pose,phase,t,role)};
}
function layerInfo(frame,row,height) {
  const [name,sx,sy,sw,sh,x,y,ax,ay]=row;
  const scale=height*frame.height/frame.spec[1],j=frame.joints;
  let px=(ax-frame.spec[0]/2)*scale,py=(ay-frame.spec[1])*scale;
  let angle=0;
  if(name==='head'){angle=j.head;px+=height*j.headX;py+=height*j.headY;}
  if(name==='hand'){angle=j.hand;px+=height*j.handX;py+=height*j.handY;}
  if(name==='paper'){angle=j.paper*.16;px+=height*.026*j.paper;py-=height*.057*j.paper;}
  return {sx,sy,sw,sh,px,py,dx:(x-ax)*scale,dy:(y-ay)*scale,w:sw*scale,h:sh*scale,angle};
}
// 身体、脸和手在各自的关节锚点错拍换图，避免整只角色重影。
function drawJoint(c,name,one,two,u,height) {
  const r1=one?.spec.slice(2).find(r=>r[0]===name),r2=two?.spec.slice(2).find(r=>r[0]===name);
  if(!r1&&!r2)return;
  const a=r1?layerInfo(one,r1,height):null,b=r2?layerInfo(two,r2,height):null;
  const threshold={base:.49,head:.54,hand:.45,paper:.5}[name];
  const second=!a||!!b&&u>=threshold;
  const tex=second?two:one,source=second?b:a,left=a??b,right=b??a;
  const scl=!a?smoothStep(.30,.96,u):!b?1-smoothStep(.04,.70,u):1;
  if(scl<=.01)return;
  c.save();
  c.translate(mix(left.px,right.px,u),mix(left.py,right.py,u));
  c.rotate(mix(left.angle,right.angle,u));
  const ww=mix(left.w,right.w,u),hh=mix(left.h,right.h,u);
  c.drawImage(tex.atlas,source.sx,source.sy,source.sw,source.sh,source.dx*ww/source.w*scl,source.dy*hh/source.h*scl,ww*scl,hh*scl);
  c.restore();
}
function castFrame(color,clock,seed,role,reduce) {
  const frame=reduce?{from:'stand',to:'stand',u:0,phase:.30,nextPhase:.30}:clockFrame(color,clock,seed);
  if(role&&role.weight>0){
    const nearest=frame.u<.5?frame.from:frame.to;
    return {from:nearest,to:socialPose[color],u:role.weight,phase:frame.u<.5?frame.phase:frame.nextPhase,
      nextPhase:role.gesture*.65};
  }
  return frame;
}
function drawCast(c,media,model) {
  const {color,x,y,h,clock,seed,role,reduce}=model;
  const f=castFrame(color,clock,seed,role,reduce),time=reduce?0:clock+seed*521;
  const one=sourcePose(media,color,f.from,f.phase,time,reduce?null:role);
  const two=f.u>0?sourcePose(media,color,f.to,f.nextPhase,time,reduce?null:role):one;
  const a=one??two,b=two??a;
  if(!a)return false;
  const u=one?f.u:1;
  c.save();c.translate(x,y);
  const turn=!reduce&&role?.side<0?smoothStep(0,.70,role.weight):0;
  const facing=turn<.5?1:-1;
  // 侧身时压缩一帧，衔接快速转身。
  const profile=1-.63*Math.sin(Math.PI*turn);
  c.scale(facing*profile,1);
  if(!reduce)c.rotate(mix(a.joints.lean,b.joints.lean,u)+.007*Math.sin(time*.0032));
  for(const part of ['base','head','hand','paper'])drawJoint(c,part,a,b,u,h);
  c.restore();
  return true;
}

module.exports={socialBeat,socialRole,castFrame,drawCast};
