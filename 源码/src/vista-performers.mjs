import {rigs} from './rig.mjs';
import {beginInkPath} from './vista-path.mjs';
// The 182-pixel standing height and the joints below register to the shipped character atlases.
const HEIGHT=182, TAU=Math.PI*2;
const bodies={
  red:{pose:'ticket',width:95,hip:138,knee:156,ankle:171,
    legs:[[57,57,57,69],[47,47,46,55]],seam:[55,53,52,62],shoulder:[64,70],
    sleeve:'#bd7053',hem:'#9d593e',paw:'#735648',shadow:'rgba(92,64,67,.22)'},
  blue:{pose:'stand',width:76,hip:102,knee:139,ankle:163,
    legs:[[48,46,42,53],[23,20,18,24]],seam:[42,33,30,32],shoulder:[57,61],
    sleeve:'#dec29f',hem:'#bda47f',paw:'#525867',shadow:'rgba(63,64,80,.22)'},
  yellow:{pose:'stand',width:48,hip:106,knee:140,ankle:164,
    legs:[[28,25,24,32],[18,15,13,20]],seam:[30,23,21,24],shoulder:[31,69],
    sleeve:'#e1b447',hem:'#c59b41',paw:'#e6bc6d',shadow:'rgba(99,77,56,.22)'}
};
// The contour of the near half of each painted head, indexed by scanline. At the brow the
// centre line sits between the ears; at the snout it passes through the tip of the nose.
const faces={
  red:{axis:[[0,29],[18,30],[28,41],[36,47],[42,53],[45,54],[49,48],[56,40]],
    width:.65,neck:47,bodyAxis:54,eyes:[[34,38,6.3,2.8],[49,37.5,2.3,2.7]],
    lid:'#c47852',ink:'#533b31',blink:4.87,phase:1.16},
  blue:{axis:[[0,27],[7,28],[13,35],[17,41],[21,43],[25,42],[33,37],[49,29]],
    width:.70,neck:39,bodyAxis:38,eyes:[[28.5,14.5,2.5,3.1]],
    lid:'#5c5664',ink:'#332f39',blink:5.73,phase:3.08},
  yellow:{axis:[[0,24],[17,24],[28,24],[34,28],[39,32],[44,35],[48,35],[54,29],[65,25]],
    width:.65,neck:56,bodyAxis:25,eyes:[[21.5,40,3.7,3.3],[33.4,39.7,1.5,2.6]],
    lid:'#deb365',ink:'#705031',blink:4.37,phase:2.24}
};
const stamps=new Map();
const plates=new Map();
const clamp01=n=>Math.max(0,Math.min(1,n||0));
const lerp=(a,b,q)=>a+(b-a)*q;
const ease=q=>q*q*(3-2*q);
const cycle=q=>((q%TAU)+TAU)%TAU;

function newLayer(w,h,options){
  return options.view?.cacheCanvas?.(w,h);
}
function ellipse(g,x,y,w,h,fill,edge=null,lw=1){
  g.beginPath();g.ellipse(x,y,w,h,0,0,TAU);g.fillStyle=fill;g.fill();
  if(edge){g.strokeStyle=edge;g.lineWidth=lw;g.stroke();}
}
function path(g,d,fill,stroke=null,lw=1){
  beginInkPath(g,d);
  if(fill){g.fillStyle=fill;g.fill();}
  if(stroke){g.lineWidth=lw;g.strokeStyle=stroke;g.stroke();}
}
function blinkFor(a,time){
  if(a.still||a.sip>.5)return 0;
  const f=faces[a.color],p=(time/1000+f.phase)%f.blink;
  if(p>=.25)return 0;
  return p<.095?ease(p/.095):1-ease((p-.095)/.155);
}
function drawLids(g,color,closed){
  if(closed<.03)return;
  const f=faces[color];
  g.save();g.lineCap='round';
  for(const [x,y,rx,ry] of f.eyes){
    g.save();g.beginPath();g.ellipse(x,y,rx,ry,-.04,0,TAU);g.clip();
    const lid=y-ry+1.36*ry*closed,lower=y+ry-.64*ry*closed;
    g.fillStyle=f.lid;g.fillRect(x-rx-1,y-ry-1,rx*2+2,lid-y+ry+1);
    g.fillRect(x-rx-1,lower,rx*2+2,y+ry+1-lower);
    g.beginPath();g.moveTo(x-rx,lid-.5);g.quadraticCurveTo(x,lid+1.4,x+rx,lid-.5);
    g.lineWidth=1;g.strokeStyle=f.ink;g.stroke();g.restore();
  }
  g.restore();
}
function meridian(f,y){
  let k=1;
  while(k<f.axis.length-1&&y>f.axis[k][0])k++;
  const [y0,x0]=f.axis[k-1],[y1,x1]=f.axis[k];
  return lerp(x0,x1,clamp01((y-y0)/(y1-y0)));
}
// Roll each painted horizontal cross-section towards the viewer. The far cheek first
// foreshortens, then the hidden cheek emerges behind it. Each half retains one solid contour.
function turnPortrait(g,img,originX,originY,b,head,a,weight,sx=1,sy=1){
  const f=faces[a.color],hw=b.width*.5,clipL=-originX,clipR=img.width/sx-originX;
  const bottom=img.height/sy-originY;
  const headTop=Math.max(0,-originY);
  for(let y=headTop;y<Math.min(HEIGHT,bottom);y+=2){
    const h=Math.min(2,bottom-y),headRow=y<f.neck;
    const axis=headRow?head[5]+meridian(f,y):f.bodyAxis;
    const dest=lerp(hw,axis,weight);
    const retained=headRow?lerp(f.width,1,weight):lerp(1.06,1,weight);
    const revealed=(headRow?f.width:1.06)*(1-weight);
    const mirror=(lo,hi,scale)=>strip(lo,hi,scale,true);
    function strip(lo,hi,scale,flip=false){
      if(scale<.002||hi<=lo)return;
      let left=lo-axis,right=hi-axis;
      if(flip){left=axis-hi;right=axis-lo;}
      const toX=dest+left*scale,w=(right-left)*scale;
      if(flip){
        g.save();g.translate(toX+w,y);g.scale(-1,1);
        g.drawImage(img,(originX+lo)*sx,(originY+y)*sy,(hi-lo)*sx,h*sy,0,0,w,h);g.restore();
      }else g.drawImage(img,(originX+lo)*sx,(originY+y)*sy,(hi-lo)*sx,h*sy,toX,y,w,h);
    }
    if(headRow){
      mirror(clipL,axis,revealed);
      strip(axis,clipR,weight);strip(clipL,axis,retained);
    }else{
      mirror(axis,clipR,revealed);
      strip(clipL,axis,weight);strip(axis,clipR,retained);
    }
  }
  // At the instant the muzzle faces the viewer, the left and right cheek share a single nose.
  if(weight<.65){
    g.save();g.globalAlpha*=1-ease(weight/.65);g.translate(lerp(hw,head[5]+meridian(f,a.color==='red'?43:a.color==='blue'?20:47),weight),0);
    if(a.color==='red')path(g,'M-3.3 42 Q0 40.5 3.3 42 Q2.7 44.4 0 45 Q-2.5 44.5 -3.3 42Z','#4e352c');
    else if(a.color==='blue'){
      ellipse(g,0,24.5,9.4,6.2,'#dcb890');
      path(g,'M-5 25 Q-1 28 0 25 Q1 28 5 25',null,'#795d4c',.8);
      path(g,'M-3.6 19 Q0 17.1 3.6 19 Q4 21.2 0 22.8 Q-3.7 21 -3.6 19Z','#49362f');
    }else path(g,'M-2.4 46 Q0 45.2 2.4 46 Q1.8 48 0 48.4 Q-1.8 48 -2.4 46Z','#bd8c62');
    g.restore();
  }
}
function makePlate(media,color,options){
  const b=bodies[color],key=color+'-'+b.pose,atlas=media('cast/rig-'+key+'.webp');
  if(!atlas?.width)return null;
  if(plates.get(color)?.atlas===atlas)return plates.get(color);
  const rig=rigs[key];if(!rig)return null;
  const [w,h]=rig,base=rig.find(row=>row[0]==='base'),head=rig.find(row=>row[0]==='head');
  const original=newLayer(w,h,options),gc=original?.getContext('2d');
  if(!gc)return null;
  function paste(g,row){const [,sx,sy,sw,sh,x,y]=row;g.drawImage(atlas,sx,sy,sw,sh,x,y,sw,sh);}
  paste(gc,base);
  const torso=newLayer(w,h,options),tc=torso?.getContext('2d');
  if(!tc)return null;
  // Restore the few texels under the old rigid cup / clipboard using the original knit.
  if(color==='blue'){
    tc.save();beginInkPath(tc,'M45 49 Q66 49 71 75 L68 95 Q60 105 49 102 L47 85 Z');tc.clip();
    tc.drawImage(original,29,54,22,44,45,53,28,51);tc.restore();
  }else if(color==='yellow'){
    path(tc,'M27 64 Q40 62 43 76 L40 97 L29 104 L22 94Z','#c29a42','#926931',.7);
    path(tc,'M26 71 L38 69 L39 90 L27 93Z','#777e65','#6d5944',1.1);
    path(tc,'M28 70 L36 69','#e2d8a4','#c5b992',1.2);
  }
  tc.drawImage(original,0,0,w,b.hip+4,0,0,w,b.hip+4);
  if(color==='red'){
    // Keep the scalloped coat hem and its actual painted silhouette over the hip pivots.
    tc.drawImage(original,0,b.hip,w,10,0,b.hip,w,10);
  }
  const legs=b.legs.map((leg,i)=>{
    const tile=newLayer(w,h,options),g=tile?.getContext('2d');
    if(!g)return null;
    const [a,k,z,f]=b.seam;
    const border=`M${a} ${b.hip-4} L${k} ${b.knee} L${z} ${b.ankle} L${f} ${h+2}`;
    beginInkPath(g,border+(i===0?` L${w+4} ${h+2} L${w+4} ${b.hip-4}Z`:` L-2 ${h+2} L-2 ${b.hip-4}Z`));g.clip();
    // Coat corners, satchel and the sweater hem belong to the torso even when a knee lifts.
    const pants=color==='red'?'M41 137 L62 137 L65 162 L77 179 L75 184 L39 184 L38 167Z':
      color==='blue'?'M9 100 L66 100 L63 140 L56 160 L72 175 L68 184 L8 184 L7 151Z':
      'M11 104 L42 104 L37 141 L32 162 L43 175 L41 184 L4 184 L4 153Z';
    beginInkPath(g,pants);g.clip();
    g.drawImage(original,0,0);return tile;
  });
  if(legs.some(tile=>!tile))return null;
  const extra=color==='blue'?'blue-sip':null;
  const expression=extra?rigs[extra]:null;
  const row={atlas,torso,head,legs,expression:expression?.find(part=>part[0]==='head'),
    expressionAtlas:extra?media('cast/rig-'+extra+'.webp'):null};
  plates.set(color,row);return row;
}

function localHand(a){
  const act=a.pose||'idle',r=clamp01(a.reach),w=clamp01(a.walk),beat=clamp01(a.beat);
  const phase=a.stride||0, swing=Math.sin(phase);
  let x=.155-.111*w*swing,y=-.455+.030*w*Math.cos(phase);
  const targets={bell:[.37,-.77],chime:[.37,-.77],lantern:[.38,-.74],firefly:[.38,-.74],
    wave:[.33,-.83],watch:[.189,-.632],cup:[.39,-.49],idle:[.15,-.45]};
  const target=act==='chime'||act==='cup' ? a.contactOffset||targets[act] : targets[act]||targets.idle;
  x=lerp(x,target[0],r);y=lerp(y,target[1],r);
  if(act==='wave'){x+=.046*Math.sin(beat*TAU*2.5)*r;y+=.017*Math.cos(beat*TAU*2.5)*r;}
  if(act==='watch'){y-=.018*Math.sin(beat*Math.PI)*r;}
  if(a.carry || a.sip){
    const lift=clamp01(a.sip),carry=clamp01(a.carry);
    // The original bear muzzle is right of center, and the cup lip sits just above his paw.
    x=lerp(x,.148,lift);y=lerp(y,-.792,lift);
    x=lerp(x,.198,(1-r)*(1-lift)*carry);y=lerp(y,-.548,(1-r)*(1-lift)*carry);
  }
  return {x:x*HEIGHT,y:(1+y)*HEIGHT};
}
export function performerHand(actor){
  const p=localHand(actor),s=actor.h/HEIGHT,side=actor.face===-1?-1:1;
  return {x:actor.x+side*p.x*s,y:actor.y+(p.y-HEIGHT)*s};
}
function footStep(stride,index,walk,strideRatio,spanRatio){
  const phase=cycle(stride+index*Math.PI)/TAU;
  const stance=phase<.5,u=stance?phase*2:(phase-.5)*2;
  // Match ground speed during support and roll off the toe at the ends of a short walking stride.
  const amp=spanRatio*HEIGHT/4,ratio=(strideRatio??spanRatio)/spanRatio;
  const sweep=Math.min(1,Math.max(-1,(1-2*u)*ratio));
  const offset=stance?amp*sweep:-amp*Math.cos(Math.PI*u);
  const lift=stance?0:Math.sin(Math.PI*u)**1.4;
  const roll=stance?.11*Math.max(0,(u-.74)/.26):.11*Math.cos(Math.PI*u)+.09*Math.sin(TAU*u);
  return {dx:offset*walk,lift:lift*walk,roll:roll*walk};
}
function limbJoint(ax,ay,bx,by,one,two,bend){
  const dx=bx-ax,dy=by-ay,len=Math.max(.01,Math.hypot(dx,dy));
  const d=Math.max(.1,Math.min(one+two-.05,Math.max(Math.abs(one-two)+.05,len)));
  const mid=(one*one-two*two+d*d)/(2*d),alt=Math.sqrt(Math.max(0,one*one-mid*mid));
  return {x:ax+dx/len*mid+bend*dy/len*alt,y:ay+dy/len*mid-bend*dx/len*alt};
}
function connectStrip(g,sheet,sourceA,sourceB,a,b,top,bottom){
  const [ax,ay]=sourceA,[bx,by]=sourceB;
  const sourceAngle=Math.atan2(by-ay,bx-ax),newAngle=Math.atan2(b.y-a.y,b.x-a.x);
  const stretch=Math.hypot(b.x-a.x,b.y-a.y)/Math.max(1,Math.hypot(bx-ax,by-ay));
  g.save();g.translate(a.x,a.y);g.rotate(newAngle-sourceAngle);g.rotate(sourceAngle);
  g.scale(stretch,1);g.rotate(-sourceAngle);g.translate(-ax,-ay);
  g.drawImage(sheet,0,top,sheet.width,bottom-top,0,top,sheet.width,bottom-top);
  g.restore();
}
function drawSteps(g,b,layers,shift,bob,a){
  const stride=a.stride||0,walk=clamp01(a.walk),reach=clamp01(a.reach);
  for(let i=0;i<2;i++){
    const [hx,kx,ax]=b.legs[i],step=footStep(stride,i,walk,a.strideRatio,a.color==='blue'?.52:.54),sole=b.ankle;
    const hip={x:hx+shift,y:b.hip+bob},heel={x:ax+step.dx,y:sole-step.lift*(a.color==='yellow'?14:11)};
    const spring=a.color==='yellow'&&a.pose==='chime'?reach*3.5:0;
    heel.y-=spring;
    const thigh=Math.hypot(kx-hx,b.knee-b.hip),shin=Math.hypot(ax-kx,sole-b.knee);
    const knee=limbJoint(hip.x,hip.y,heel.x,heel.y,thigh,shin,1);
    // The neutral registered cut aligns at rest, without bent knees where the original coat joins.
    knee.x=lerp(kx,knee.x,walk*.86+Math.min(1,Math.max(0,-bob/18))*.12);
    knee.y=lerp(b.knee,knee.y,walk*.86+Math.min(1,Math.max(0,-bob/18))*.12);
    const sheet=layers.legs[i];
    connectStrip(g,sheet,[hx,b.hip],[kx,b.knee],hip,knee,b.hip-3,b.knee+2);
    connectStrip(g,sheet,[kx,b.knee],[ax,sole],knee,heel,b.knee-2,sole+1.8);
    g.save();g.translate(heel.x,heel.y);g.rotate(step.roll+spring*.037);
    g.drawImage(sheet,0,sole-1,sheet.width,HEIGHT-sole+1,-ax,-1,sheet.width,HEIGHT-sole+1);g.restore();
  }
}
function armLine(g,shoulder,elbow,wrist,style,width){
  g.strokeStyle=style;g.lineWidth=width;g.beginPath();g.moveTo(shoulder.x,shoulder.y);
  g.quadraticCurveTo(lerp(shoulder.x,elbow.x,.72),lerp(shoulder.y,elbow.y,.72),elbow.x,elbow.y);
  g.quadraticCurveTo(lerp(elbow.x,wrist.x,.65),lerp(elbow.y,wrist.y,.69),wrist.x,wrist.y);
  g.stroke();
}
function drawCup(g,p,own,sip,carry){
  if(carry<=.03 && sip<=.01)return;
  // The body of the vessel sits at the target's near edge, clear of the grasping paw.
  g.save();g.translate(p.x+1.8,p.y-5.4);g.rotate(-.28*sip);
  if(own){
    path(g,'M-4 -7 Q0 -8.4 4 -7 L4.8 5 Q4.8 8 -3.6 7 L-4.7 5Z','#718e8b','#515e62',1.1);
    path(g,'M-4 -8 L3.8 -8 L4.3 -5.4 L-4.5 -5.2Z','#d5bf99','#766b59',.7);
    path(g,'M-3.2 2 L3.8 2',null,'#b6c9b5',1.15);
  }else{
    path(g,'M-5 -4 Q0 -5.4 5 -4 L4.3 3.3 Q.2 6.2 -3.9 3.4Z','#f6e5c7','#7a5947',1);
    path(g,'M4.8 -3.2 Q9 -4.3 8 -.7 Q7.8 2.2 4.4 2.3',null,'#88674f',1.1);
    ellipse(g,0,-4.1,4.7,1.1,'#966c50','#795b4e',.6);
  }
  g.restore();
}
function drawHand(g,b,a,shoulder,centerX,hand){
  const reach=clamp01(a.reach),sip=clamp01(a.sip),pose=a.pose||'idle';
  const wrist={x:centerX+hand.x,y:hand.y},side=a.color;
  const d=Math.hypot(wrist.x-shoulder.x,wrist.y-shoulder.y);
  const upper=Math.max(25,d*.54),lower=Math.max(23,d*.49);
  const elbow=limbJoint(shoulder.x,shoulder.y,wrist.x,wrist.y,upper,lower,-1);
  const thick=side==='blue'?12.3:side==='yellow'?8.6:9.9;
  const direction=Math.atan2(wrist.y-elbow.y,wrist.x-elbow.x);
  if(['bell','chime','lantern','firefly'].includes(pose)){
    wrist.x-=reach*5.4*Math.cos(direction);wrist.y-=reach*5.4*Math.sin(direction);
  }
  const cuff={x:wrist.x-4.5*Math.cos(direction),y:wrist.y-4.5*Math.sin(direction)};
  g.lineCap='round';g.lineJoin='round';
  armLine(g,shoulder,elbow,cuff,'#6e5144',thick+1.6);
  armLine(g,shoulder,elbow,cuff,b.sleeve,thick);
  // A sleeve is lit along its outer seam and creased at the bend, like the painted other arm.
  const normal=(a,b)=>{const l=Math.max(1,Math.hypot(b.x-a.x,b.y-a.y));return {x:-(b.y-a.y)/l,y:(b.x-a.x)/l};};
  function fold(a,b,u,outer,inner,pigment,lw){
    const n=normal(a,b),x=lerp(a.x,b.x,u),y=lerp(a.y,b.y,u);
    g.beginPath();g.moveTo(x+n.x*outer,y+n.y*outer);
    g.quadraticCurveTo(x+n.x*(outer+inner)*.46-1.1,y+n.y*(outer+inner)*.46+.9,x+n.x*inner,y+n.y*inner);
    g.strokeStyle=pigment;g.lineWidth=lw;g.stroke();
  }
  const light=side==='blue'?'#eddbbf':side==='yellow'?'#eac560':'#d98e6e';
  const stitch=side==='blue'?'#a88e73':side==='yellow'?'#bb903c':'#a66449';
  const normalUpper=normal(shoulder,elbow);
  g.beginPath();g.moveTo(shoulder.x+normalUpper.x*thick*.22,shoulder.y+normalUpper.y*thick*.22);
  g.quadraticCurveTo((shoulder.x+elbow.x)*.5+normalUpper.x*thick*.31,
    (shoulder.y+elbow.y)*.5+normalUpper.y*thick*.31,lerp(shoulder.x,elbow.x,.83)+normalUpper.x*thick*.15,
    lerp(shoulder.y,elbow.y,.83)+normalUpper.y*thick*.15);
  g.strokeStyle=light;g.lineWidth=thick*.20;g.stroke();
  fold(shoulder,elbow,.86,thick*.40,-thick*.08,stitch,.88);
  fold(elbow,cuff,.16,-thick*.39,thick*.12,stitch,.84);
  fold(elbow,cuff,.23,-thick*.27,thick*.04,light,.75);
  if(side==='yellow')for(let j=0;j<5;j++)fold(elbow,cuff,.30+j*.10,thick*.12,-thick*.20,'#d6a943',.67);
  g.save();g.translate(cuff.x,cuff.y);g.rotate(direction);
  path(g,`M-3 ${-thick*.47} l2 .6 l0 ${thick*.82} l-2 .28Z`,b.hem,'#84674e',.52);
  g.restore();
  if(side==='blue' && pose==='firefly' && reach<.60){
    g.save();g.translate(wrist.x-2,wrist.y);g.rotate(-.18-.65*reach);
    path(g,'M-3 -6 L3 -6 Q4 -6 4 -5 L4 4 Q4 5 3 5 L-3 5 Q-4 5-4 4L-4-5Z','#5d6268','#5b4e4b',.8);
    path(g,'M-2.7 -4.5 L2.8 -4.4 L2.8 2.2 L-2.7 2.2Z','#9eb2ac');g.restore();
  }
  drawCup(g,wrist,a.ownCup,sip,clamp01(a.carry));
  g.save();g.translate(wrist.x,wrist.y);g.rotate(direction);
  ellipse(g,0,0,4.6,3.9,b.paw,'#6c5144',.85);
  if(['bell','chime','lantern','firefly','wave'].includes(pose)&&reach>.08){
    const spread=pose==='wave'||pose==='firefly';
    for(let i=0;i<(spread?3:1);i++){
      const y=(i-(spread?1:0))*2.3;
      path(g,`M.8 ${y} q3.2 ${-.8+i*.45} 5 ${-.5+i*.36}`,null,'#755b4f',2.5);
      path(g,`M.8 ${y} q3.2 ${-.8+i*.45} 5 ${-.5+i*.36}`,null,b.paw,1.8);
    }
  }
  g.restore();
  if(pose==='watch' && reach>.07){
    g.save();g.translate(wrist.x+3,wrist.y-3);g.rotate(-.23);
    path(g,'M0 0 Q4 11 -1 13',null,'#ac8657',.9);
    ellipse(g,0,0,4.1,4.3,'#d0ad62','#7b6044',.8);ellipse(g,0,0,3,3.2,'#fff1c6');
    path(g,'M-.1 -1.8 L0 .2 L1.5 1',null,'#765e51',.74);g.restore();
  }
}

function renderActor(g,b,layers,a,clock){
  const color=a.color,phase=a.stride||0,w=clamp01(a.walk),reach=clamp01(a.reach);
  const look=Math.max(-1,Math.min(1,a.look||0)),beat=clamp01(a.beat),sip=clamp01(a.sip);
  const seed={red:.45,blue:2.5,yellow:4.1}[color];
  const breath=Math.sin(clock*.0021+seed),stepBob=-3.8*w*(1-Math.cos(phase*2))*.5;
  const tipToe=color==='yellow'&&a.pose==='chime'?3.5*reach:0;
  const hop=color==='yellow'&&a.pose==='firefly'?Math.sin(beat*Math.PI)**2*reach*8:0;
  const bob=stepBob-tipToe-hop+.85*breath*(1-w);
  const shift=w*(2.7+1.2*Math.sin(phase))+reach*(a.pose==='wave'?1:3);
  const center=b.width/2,tilt=(-.010+ .014*Math.sin(phase))*w+.022*reach;
  drawSteps(g,b,layers,shift,bob,a);
  g.save();g.translate(center+shift,b.hip+bob);g.rotate(tilt);g.translate(-center,-b.hip);
  g.drawImage(layers.torso,0,0);
  const head=layers.head,ax=head[7],ay=head[8];
  const expression=color==='blue'&&sip>.66;
  const alternate=expression&&layers.expressionAtlas&&layers.expression;
  const [,sx,sy,sw,sh,x,y,pivotX,pivotY]=alternate?layers.expression:head;
  const ink=alternate?layers.expressionAtlas:layers.atlas;
  const facingUp=['wave','chime','lantern','firefly','bell'].includes(a.pose);
  const nod=(facingUp?-.165:.13)*reach+.10*sip+.077*(a.nod||0);
  const delayedStep=.043*Math.sin(phase-.77)*w;
  const quiet=a.still,blink=blinkFor(a,clock);
  // The head leads the shoulders into the turn; after a blink it settles back into its pose.
  const glance=quiet?0:1-Math.abs(a.turnFacing??a.face??1);
  const headTilt=.016*breath-.061*glance+.017*blink;
  g.save();g.translate(ax+look*1.5+w*Math.sin(phase-.36),ay-.9*breath-.45*stepBob);
  g.rotate(nod+delayedStep+headTilt+.047*look);
  if(alternate){
    // The drinking atlas originally had a straw across the muzzle. Restore fur beneath its cutout.
    g.save();g.beginPath();g.ellipse(10,-10,15,12,0,0,TAU);g.clip();
    g.drawImage(layers.atlas,head[1],head[2],head[3],head[4],head[5]-ax,head[6]-ay,head[3],head[4]);
    g.restore();
  }
  if(color==='yellow'){
    // The flexible tips lag a few frames behind the forehead.
    const ears=Math.round(sh*.39);
    g.drawImage(ink,sx,sy+ears-1,sw,sh-ears+1,x-pivotX,y+ears-pivotY-1,sw,sh-ears+1);
    g.save();g.translate(x-pivotX+sw*.54,y-pivotY+ears);
    g.rotate(.048*Math.sin(phase-.61)*w+.034*reach*Math.sin(beat*TAU)-.065*glance+.030*blink);
    g.drawImage(ink,sx,sy,sw,ears+1,-sw*.54,-ears,sw,ears+1);
    g.restore();
  }else g.drawImage(ink,sx,sy,sw,sh,x-pivotX,y-pivotY,sw,sh);
  if(!alternate&&blink>.03){
    g.translate(x-pivotX,y-pivotY);drawLids(g,color,blink);
  }
  g.restore();g.restore();
  const [shx,shy]=b.shoulder,dx=shx-center,dy=shy-b.hip;
  const shoulder={x:center+shift+dx*Math.cos(tilt)-dy*Math.sin(tilt),
    y:b.hip+bob+dx*Math.sin(tilt)+dy*Math.cos(tilt)};
  drawHand(g,b,a,shoulder,center,localHand(a));
}

function actorStamp(media,a,time,options){
  const b=bodies[a.color];if(!b)return null;
  const layers=makePlate(media,a.color,options);if(!layers)return null;
  let stamp=stamps.get(a.color);
  if(!stamp || stamp.atlas!==layers.atlas){
    stamp={canvas:newLayer(236,226,options),left:118,base:201,atlas:layers.atlas,key:null};
    if(!stamp.canvas)return null;
    stamps.set(a.color,stamp);
  }
  const moving=a.walk>.01,clock=a.still||options.reduce?0:Math.floor(Math.max(0,time)/(moving?34:50));
  const yaw=a.still||options.reduce?(a.face||1):(a.turnFacing??a.face??1);
  const quant=(x,n=64)=>Math.round((x||0)*n);
  const key=[clock,a.pose,quant(a.walk),quant(cycle(a.stride||0),28),quant(a.reach),quant(a.sip),
    quant(a.carry),a.ownCup,quant(a.look),quant(a.beat),quant(yaw),!!a.still,!!options.reduce,(a.carry||0)>.03].join('|');
  if(key!==stamp.key){
    const g=stamp.canvas.getContext('2d');g.setTransform(1,0,0,1,0,0);
    g.clearRect(0,0,stamp.canvas.width,stamp.canvas.height);
    if(Math.abs(yaw)<.999&&!stamp.profile)stamp.profile=newLayer(stamp.canvas.width,stamp.canvas.height,options);
    const turning=Math.abs(yaw)<.999&&stamp.profile,paint=turning?stamp.profile.getContext('2d'):g;
    if(turning)paint.clearRect(0,0,stamp.profile.width,stamp.profile.height);
    const originX=stamp.left-b.width/2,originY=stamp.base-HEIGHT;
    paint.save();paint.translate(originX,originY);renderActor(paint,b,layers,a,clock*(moving?34:50));paint.restore();
    if(turning){
      g.save();g.translate(originX,originY);
      turnPortrait(g,stamp.profile,originX,originY,b,layers.head,a,Math.abs(yaw));g.restore();
    }
    stamp.key=key;
  }
  return stamp;
}

// Devices without a secondary 2D canvas draw the registered sprite pieces directly.
function drawFallbackRig(c,media,actor,yaw,clock){
  const key=actor.color+'-'+bodies[actor.color].pose,rig=rigs[key],atlas=media('cast/rig-'+key+'.webp');
  if(!rig||!atlas?.width)return;
  const b=bodies[actor.color],head=rig.find(p=>p[0]==='head'),full=media('cast/'+key+'.webp');
  c.translate(-rig[0]/2,-HEIGHT);
  if(Math.abs(yaw)<.999&&full?.width){
    turnPortrait(c,full,0,0,b,head,actor,Math.abs(yaw),full.width/b.width,full.height/HEIGHT);return;
  }
  for(const part of rig.slice(2)){
    const [,sx,sy,sw,sh,x,y]=part;c.drawImage(atlas,sx,sy,sw,sh,x,y,sw,sh);
    if(part[0]==='head'){
      c.save();c.translate(x,y);drawLids(c,actor.color,blinkFor(actor,clock));c.restore();
    }
  }
}

export function drawPerformers(c,media,world,actors,time,options={}){
  // A single composited image per actor reaches the main canvas. All poses share three reusable stamps.
  const project=options.projection;
  const order=actors.slice().sort((a,b)=>a.y-b.y);
  for(const actor of order){
    const {x,y,h,color}=actor;
    options.drawThrough?.(y);
    if(!h||!bodies[color])continue;
    if(project && (project.x(x+h*.65)<0 || project.x(x-h*.65)>project.width))continue;
    const stamp=actorStamp(media,actor,time,options);
    const depth=clamp01(actor.walk),phase=actor.stride||0;
    const landing=depth*(.5+.5*Math.cos(phase*2))**3;
    const shadowWidth=h*(.165+landing*.018);
    ellipse(c,x+h*.018,y+h*.003,shadowWidth,h*.024,bodies[color].shadow);
    ellipse(c,x+Math.sin(phase)*h*.072*depth*(actor.face||1),y,shadowWidth*.55,h*.013,'rgba(80,62,55,'+(.19+.16*landing)+')');
    const yaw=actor.still||options.reduce?(actor.face||1):(actor.turnFacing??actor.face??1);
    c.save();c.translate(x,y);const s=h/HEIGHT;c.scale((yaw<0?-1:1)*s,s);
    if(stamp)c.drawImage(stamp.canvas,-stamp.left,-stamp.base);
    else drawFallbackRig(c,media,actor,yaw,options.reduce?0:time);
    c.restore();
  }
  options.drawThrough?.(Infinity);
}
