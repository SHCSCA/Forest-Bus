import {activeCars,directions,passenger,vehicle} from './core.mjs';
import {releaseConfig} from './release-config.mjs';
import {clamp} from './layout.mjs';
import {area,bayPos,gatePoint,keyPoint,parkPos,queuePos} from './board-layout.mjs';
import {arrow,label,line,oval,rect} from './paint-kit.mjs';

const center={align:'center',bold:true};
function outline(c,p,rx,ry,color){
  c.beginPath();c.ellipse(p.x,p.y,rx,ry,0,0,Math.PI*2);c.lineWidth=2.4;c.strokeStyle=color;c.stroke();
}
function bubble(c,p,txt,stage){
  const w=Math.max(87,Math.min(221,txt.length*12+20)),x=clamp(p.x-w/2,9,366-w),y=clamp(p.y-57,stage.yardTop-12,stage.dock-49);
  rect(c,x,y,w,24,9,'#fff5d9','#825d38',1.25);label(c,txt,x+w/2,y+12,11.5,'#4d3726',center);
}
function carGlow(c,v,car,point,color){
  const a=area(v.level,v.stage),[dx,dy]=directions[car.dir];
  outline(c,point,a.w*(car.cap===6&&dx?1.01:.51),a.h*(car.cap===6&&dy?1.01:.52),color);
}
function chainArc(c,key,locked,time,reduce,stars=false){
  const x0=key.x,y0=key.y,x2=locked.x,y2=locked.y;
  const dx=x2-x0,dy=y2-y0,bend=Math.min(53,24+Math.hypot(dx,dy)*.15),middleX=(x0+x2)/2;
  const vertical=Math.abs(dy)>Math.abs(dx);
  const x1=middleX+(vertical?(middleX<187.5?bend:-bend):0);
  const y1=(y0+y2)/2-(vertical?0:bend);
  c.save();c.setLineDash([5,6]);c.lineDashOffset=reduce?0:-time/28;
  c.lineCap='round';c.lineWidth=4;c.strokeStyle='#77461f';
  c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(x1,y1,x2,y2);c.stroke();
  c.lineWidth=2;c.strokeStyle='#ffcf64';c.stroke();
  if(stars&&!reduce)for(let i=0;i<3;i++){
    const u=(time*.00135+i*.29)%1,other=1-u;
    const x=other*other*x0+2*u*other*x1+u*u*x2,y=other*other*y0+2*u*other*y1+u*u*y2;
    oval(c,x,y,2.9-i*.55,2.9-i*.55,'#fff3a3');
  }
  c.restore();
}
function spotlight(c,v,step,alpha){
  const car=parkPos(v.level,step.car,v.stage),q=queuePos(v.level,0,0,v.stage),ticket={x:q.x,y:v.stage.ticketY};
  const a=area(v.level,v.stage),holes=[[car.x,car.y,a.w*.73,a.h*.72],[ticket.x,ticket.y,28,20]];
  c.save();c.globalAlpha=alpha;
  c.beginPath();c.rect(0,0,375,v.stage.h);
  for(const [x,y,rx,ry] of holes){c.moveTo(x+rx,y);c.ellipse(x,y,rx,ry,0,0,Math.PI*2);}
  c.fillStyle='rgba(28,22,16,.52)';c.fill('evenodd');
  for(const [x,y,rx,ry] of holes){
    c.save();c.translate(x,y);c.scale(rx,ry);
    const edge=c.createRadialGradient(0,0,.72,0,0,1);edge.addColorStop(0,'rgba(28,22,16,0)');edge.addColorStop(1,'rgba(28,22,16,.52)');
    oval(c,0,0,1,1,edge);c.restore();
  }
  c.setLineDash([5,6]);c.lineDashOffset=v.reduce?0:-v.t/48;
  c.strokeStyle='#ffe49a';c.lineWidth=2.4;c.beginPath();c.moveTo(ticket.x+17,ticket.y+7);
  c.quadraticCurveTo(163,ticket.y+5,car.x,car.y-16);c.stroke();c.setLineDash([]);
  const y=car.y+8+(v.reduce?0:3*Math.sin(2*Math.PI*v.t/releaseConfig.timing.paw));
  oval(c,car.x,y,8,6,'#71462f');oval(c,car.x,y-1,6,4,'#ffdc9f');
  for(let i=0;i<3;i++){oval(c,car.x+(i-1)*5,y-8+(i===1?-2:0),2.8,3.6,'#ffe2aa');}
  bubble(c,car,step.text,v.stage);c.restore();
}
export function drawTutorialLayer(c,v){
  const step=v.guide,fade=v.visual.spotFade;
  if(fade&&!v.reduce&&v.t-fade.at<releaseConfig.timing.spotFade){spotlight(c,v,fade.guide,1-(v.t-fade.at)/releaseConfig.timing.spotFade);return;}
  if(!step){
    if(v.level.id>3&&v.state.moves<2&&v.level.cue&&!v.visual.mechanicHint&&
       !v.visual.transit.some(clip=>clip.kind==='out')&&!v.visual.unlockedKeys?.size){
      label(c,v.level.cue,187.5,v.stage.yardTop+6,9,'#59442e',{...center,max:338});
    }
    return;
  }
  if(step.kind==='spot'){spotlight(c,v,step,1);return;}
  const p=parkPos(v.level,step.car,v.stage),a=area(v.level,v.stage),[dx,dy]=directions[step.car.dir];
  c.save();const pulse=v.reduce?1:.83+.17*Math.cos(v.t/175);
  if(step.kind==='arrow'){
    for(let i=0;i<3;i++){
      const n=13+i*8+(v.reduce?0:(v.t/65)%8);
      arrow(c,p.x+dx*n,p.y+dy*n,step.car.dir,4,'#4fa86e');
    }
    if(step.other&&(v.reduce||v.t-v.hudStarted<960&&Math.floor((v.t-v.hudStarted)/240)%2===0)){
      const other=parkPos(v.level,step.other,v.stage),[ex,ey]=directions[step.other.dir];
      label(c,'×',other.x+ex*17,other.y+ey*15,22,'#aa332c',center);
    }
  }else{
    c.globalAlpha=pulse;outline(c,p,a.w*.48,a.h*.47,step.kind==='next'?'#e2a83a':'#68aa78');
    if(step.kind==='borrow'){const bay=bayPos(0,v.stage);c.setLineDash([5,4]);rect(c,bay.x-28,bay.y-26,56,54,7,null,'#62a778',2);c.setLineDash([]);}
  }
  bubble(c,p,step.text,v.stage);c.restore();
}
export function drawMechanicHint(c,v){
  const h=v.visual.mechanicHint;
  if(!h||v.t>=h.until)return;
  const k=h.mechanic.kind,age=v.t-h.at,board=activeCars(v.level,v.state),a=area(v.level,v.stage);
  c.save();c.globalAlpha=v.reduce?1:.65+.35*Math.cos(age*Math.PI*4/h.mechanic.duration);
  if(k==='keys'){
    for(const locked of board){
      if(!locked.lockKey||v.visual.unlockedKeys?.has(locked.lockKey))continue;
      const key=board.find(car=>car.keyId===locked.lockKey);
      if(!key)continue;
      const from=parkPos(v.level,key,v.stage),to=parkPos(v.level,locked,v.stage);
      if(age<1800)chainArc(c,keyPoint(v.level,key,v.stage),to,age,v.reduce);
      carGlow(c,v,key,from,'#38c172');carGlow(c,v,locked,to,'#f6c445');
    }
  }else if(k==='dual'){
    for(const x of [90,277]){
      const y=v.stage.road-110+(v.reduce?0:2*Math.sin(age/145));
      oval(c,x,y,11,10,'#fff0c6');outline(c,{x,y},11,10,'#957240');
      arrow(c,x,y,'down',8,'#306948');
    }
  }else if(k==='pair'||k==='vip'){
    const i=v.visual.queues[0].findIndex(id=>{const p=passenger(v.level,id);return k==='pair'?p.pair!==undefined:p.vip;});
    if(i>=0&&i<8){const p=queuePos(v.level,0,i,v.stage);outline(c,{x:p.x+(k==='pair'?22:0),y:v.stage.ticketY},k==='pair'?42:21,12,'#c68b1c');}
  }else if(k==='garage'){
    const g=v.level.garages[0];if(g){const x=a.x+(g.x+.5)*a.w,y=a.y+(g.y+.5)*a.h;c.setLineDash([4,4]);rect(c,x-a.w*.47,y-a.h*.47,a.w*.94,a.h*.94,5,null,'#599666',2);}
  }else{
    const car=board.find(car=>k==='gate'?car.gate!==undefined:k==='double'?car.cap===6:car.blind);
    if(car){const p=k==='gate'?gatePoint(v.level,car,v.stage):parkPos(v.level,car,v.stage);
      outline(c,p,k==='gate'?14:a.w*(car.cap===6&&directions[car.dir][0]?1:.53),k==='gate'?9:a.h*(car.cap===6&&directions[car.dir][1]?1:.55),'#61a66a');}
  }
  c.restore();
}
export function drawPreview(c,v){
  const s=v.preview;if(!s)return;
  const start=parkPos(v.level,s.car,v.stage),a=area(v.level,v.stage);
  if(s.blocked?.cause==='lock'){
    const key=vehicle(v.level,s.blocked.keyCar);
    if(key){
      const from=parkPos(v.level,key,v.stage),age=s.age??0;
      chainArc(c,keyPoint(v.level,key,v.stage),start,age,v.reduce,true);
      c.save();c.globalAlpha=v.reduce?1:.76+.24*Math.cos(age*.009);
      carGlow(c,v,key,from,'#f6c445');carGlow(c,v,s.car,start,'#f6c445');c.restore();
    }
    bubble(c,start,key?'需先发走钥匙车。':'等金钥匙飞到锁芯。',v.stage);
    return;
  }
  c.save();c.lineWidth=3;c.strokeStyle=s.blocked?'#c36159ca':'#55b873c9';c.setLineDash([7,6]);c.lineDashOffset=v.reduce?0:-v.t/38;
  c.beginPath();c.moveTo(start.x,start.y);
  let end;
  if(s.blocked){
    end=s.blocked.cause==='gate'?gatePoint(v.level,s.car,v.stage):{x:a.x+(s.blocked.x+.5)*a.w,y:a.y+(s.blocked.y+.5)*a.h};
    c.lineTo(end.x,end.y);
  }else{
    for(let i=1;i<=64;i++){const p=s.path.sample(i/64);c.lineTo(p.x,p.y);}
    end=bayPos(s.slot,v.stage);
  }
  c.stroke();c.setLineDash([]);
  if(s.blocked?.cause==='gate')outline(c,end,14,9,'#cf7369');
  else{
    const other=s.blocked&&vehicle(v.level,s.blocked.id),p=other?parkPos(v.level,other,v.stage):end;
    const w=other?a.w*(other.cap===6&&directions[other.dir][0]?1.9:.91):56,h=other?a.h*(other.cap===6&&directions[other.dir][1]?1.9:.91):55;
    rect(c,p.x-w/2,p.y-h/2,w,h,7,null,s.blocked?'#c97568':'#5bb777',2.5);
    if(other){oval(c,p.x,p.y+5,7,7,'#ae352c','#fff6de',1);label(c,'×',p.x,p.y+5,13,'#fff8e8',center);}
  }
  c.restore();
}
