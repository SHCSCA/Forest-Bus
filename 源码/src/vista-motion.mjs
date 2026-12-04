import {drawPerformers} from './vista-performers.mjs';
import {drawAmbientSurfaces,drawContactEchoes,drawMovingChimes,drawRailWash} from './vista-light.mjs';

// All anchors are registered to the approved 2240 × 1260 paintings. The viewer
// applies the same world transform to the painting, wardrobe and moving cast.
const TAU = Math.PI * 2;
const tile = 112;
const fxAtlas = 'worlds/fx/vista.webp';

function stamp(c, atlas, col, row, x, y, w, h, {opacity=1, angle=0, anchor=.5}={}) {
  if (!atlas || opacity <= .005) return;
  c.save();
  c.globalAlpha *= opacity;
  c.translate(x, y);
  if (angle) c.rotate(angle);
  c.drawImage(atlas, col*tile, row*tile, tile, tile, -w/2, -h*anchor, w, h);
  c.restore();
}

function ellipse(c, x, y, rx, ry, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
}

function light(c,x,y,r,stops) {
  const grad=c.createRadialGradient(x,y,0,x,y,r);
  for(const [at,color] of stops) grad.addColorStop(at,color);
  c.fillStyle=grad;
  c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}

function star(c,x,y,r,color) {
  c.fillStyle=color;
  c.beginPath();c.moveTo(x,y-r);c.quadraticCurveTo(x+.15*r,y-.12*r,x+.74*r,y);
  c.quadraticCurveTo(x+.13*r,y+.13*r,x,y+r);c.quadraticCurveTo(x-.14*r,y+.13*r,x-.74*r,y);
  c.quadraticCurveTo(x-.12*r,y-.13*r,x,y-r);c.fill();
}

function trail(c, x, y, midX, midY, endX, endY) {
  c.beginPath();
  c.moveTo(x,y);
  c.quadraticCurveTo(midX,midY,endX,endY);
  c.stroke();
}

const clampMotion=value=>Math.max(0,Math.min(1,value));
function smoothMotion(lo,hi,n){const u=clampMotion((n-lo)/(hi-lo));return u*u*(3-2*u);}
function motionFrame(options){return options.performanceFrame??options.state?.performanceFrame??{actors:[],cues:[]};}
const transportClocks=new WeakMap();
function transportFor(options){
  const state=options.state;
  if(!state)return null;
  if(!transportClocks.has(state))transportClocks.set(state,{});
  return transportClocks.get(state);
}
function boatTarget(seconds,options) {
  const cue=motionFrame(options).cues.find(q=>q.type==='boat');
  const amount=options.reduce?0:cue?.amount??0;
  const travel=transportFor(options);
  let navigationTime=seconds;
  if(travel&&!options.reduce){
    const elapsed=seconds-(travel.boatRead??seconds);
    if(travel.boatTime===undefined || elapsed<0)travel.boatTime=seconds;
    else if(elapsed>0)travel.boatTime+=elapsed*(1-.12*(amount+(travel.boatAmount??amount))/2);
    travel.boatRead=seconds;travel.boatAmount=amount;navigationTime=travel.boatTime;
  }
  const phase = ((navigationTime+20.1) % 26) / 26;
  const comingBack = phase >= .5;
  // Stay high until the hull clears the reeds, then bend into the open bay.
  const u=.5-.5*Math.cos(phase*TAU);
  return {x:1664+416*u,y:939+95*smoothMotion(.13,.94,u)+u*Math.sin(seconds*1.25)*1.4,
    visible:true,phase,comingBack,amount};
}
function hull(c){
  c.beginPath();c.moveTo(-30,-1.5);c.bezierCurveTo(-18,1,12,2.5,32,-3.4);
  c.quadraticCurveTo(26,7,14,8.7);c.quadraticCurveTo(-17,11,-26,5.7);c.closePath();
}
function canopy(c){
  c.beginPath();c.moveTo(-19,-10);c.quadraticCurveTo(-15,-23,-4,-22);
  c.quadraticCurveTo(6,-22,10,-14);c.lineTo(16,-12);
  c.quadraticCurveTo(0,-16,-19,-10);c.closePath();
}
export function drawLakeFerry(c,seconds,options){
  const {x,y,phase,comingBack,amount}=boatTarget(seconds,options);
  c.save();
  c.translate(x,y);
  c.lineCap = 'round';
  const lamp=.45+.45*amount;
  const glow=c.createRadialGradient(0,0,0,0,0,1);
  glow.addColorStop(0,'rgba(255,217,131,'+lamp*.54+')');glow.addColorStop(.63,'rgba(246,207,131,'+lamp*.19+')');glow.addColorStop(1,'rgba(246,206,132,0)');
  c.save();c.translate(12,12);c.scale(33,6);c.fillStyle=glow;c.beginPath();c.arc(0,0,1,0,TAU);c.fill();c.restore();
  if(!options.reduce&&amount>0){
    for(let i=0;i<2;i++){
      const t=(seconds*.61+i*.5)%1;
      c.strokeStyle='rgba(250,241,181,'+(.68*amount*(1-t))+')';c.lineWidth=1.5;c.beginPath();c.ellipse(0,7,30+25*t,8+9*t,0,0,TAU);c.stroke();
    }
    c.rotate(.035*amount*Math.sin(seconds*4.3));
  }
  // A little double-ended ferry reverses at each bank. Only the wake changes
  // sides, so the hull neither disappears edge-on nor snaps around at a turn.
  c.save();
  c.scale(comingBack?-1:1,1);
  c.globalAlpha *= Math.min(1,Math.abs(Math.sin(phase*TAU))*2.2);
  c.lineWidth = 1.65;
  c.strokeStyle = 'rgba(247,254,231,.69)';
  trail(c,-17,7,-37,5,-54,10+Math.sin(seconds*.8)*1.3);
  trail(c,-17,10,-33,10,-44,14);
  c.restore();
  ellipse(c,2,9.4,29,4.3,'rgba(63,111,110,.26)');
  c.save();c.translate(0,14);c.scale(1,-.5);
  c.fillStyle='rgba(111,91,76,.21)';hull(c);c.fill();
  c.fillStyle='rgba(211,194,155,.14)';canopy(c);c.fill();
  c.restore();
  c.lineWidth = 1.7;
  c.lineJoin = 'round';
  c.strokeStyle = '#705742';
  c.fillStyle = '#b78357';
  hull(c);c.fill();c.stroke();
  c.strokeStyle='#edc690'; c.lineWidth=1.5;
  trail(c,-24,2,3,6.2,27,-1);
  c.strokeStyle='#725b43'; c.lineWidth=2;
  for (const post of [-14,8]) {c.beginPath();c.moveTo(post,-1);c.lineTo(post,-13);c.stroke();}
  c.fillStyle='#ecdfb9'; c.strokeStyle='#957a56'; c.lineWidth=1.25;
  canopy(c);c.fill();c.stroke();
  c.strokeStyle='#b99f7c';c.lineWidth=.9;
  trail(c,-12,-12,-10,-19,-5,-21);
  c.strokeStyle='#735940';c.lineWidth=1.2;
  trail(c,17,-2,17,-10,20,-11);
  light(c,20,-8,9+amount*5,[[0,'rgba(255,230,151,'+lamp+')'],[.42,'rgba(255,211,128,'+lamp*.55+')'],[1,'rgba(255,210,122,0)']]);
  ellipse(c,20,-8,2.3,3.2,'#f6ce82');
  c.restore();
}

// Measured against the right-hand railway in the final Sakura painting.
const railPoints = [[2140,196],[2080,211],[2025,233],[1988,256],[1966,282],
  [1952,317],[1952,351],[1947,380],[1929,412],[1894,442],[1825,477],[1757,502],[1667,534]];
const rail = [];
for (let i=0; i<railPoints.length-1; i++) {
  const a=railPoints[Math.max(0,i-1)], b=railPoints[i], d=railPoints[Math.min(railPoints.length-1,i+2)], next=railPoints[i+1];
  for (let step=0; step<=10; step++) {
    if (i && step===0) continue;
    const t=step/10;
    const axes=[0,1].map(k=>.5*(2*b[k]+(-a[k]+next[k])*t+(2*a[k]-5*b[k]+4*next[k]-d[k])*t*t+(-a[k]+3*b[k]-3*next[k]+d[k])*t*t*t));
    const prev=rail[rail.length-1];
    rail.push({x:axes[0],y:axes[1],distance:prev?prev.distance+Math.hypot(axes[0]-prev.x,axes[1]-prev.y):0});
  }
}

function trainTarget(seconds,options){
  const run=12,period=19;
  const cue=motionFrame(options).cues.find(q=>q.type==='train');
  const travel=transportFor(options);
  let origin=travel?.trainStart??-1.6;
  const timeSince=(t)=>((t-origin)%period+period)%period;
  const requestMs=cue?.manual?Math.round(cue.startMs):null;
  if(!options.reduce && requestMs!==null && travel && travel.trainRequest!==requestMs){
    const requested=requestMs/1000;
    // When an engine is already passing, keep waving to that same one. During
    // its offstage interval, call the next departure from the far end.
    if(timeSince(requested)>=run){origin=requested;travel.trainStart=origin;}
    travel.trainRequest=requestMs;
  }
  const age=options.reduce||options.locateTrain?run*.46:timeSince(seconds);
  const u=clampMotion(age/run),alpha=age<run?smoothMotion(0,.65,age)*(1-smoothMotion(run-.68,run,age)):0;
  const dist=u*rail[rail.length-1].distance;
  let i=1;
  while(i<rail.length-1 && rail[i].distance<dist) i++;
  const a=rail[i-1], b=rail[i];
  const t=(dist-a.distance)/(b.distance-a.distance);
  const x=a.x+(b.x-a.x)*t, y=a.y+(b.y-a.y)*t;
  // A side-on painted engine keeps some horizontal profile on the far bend.
  const pitch=Math.max(-.86,Math.min(-.09,Math.atan2(-(b.y-a.y),-(b.x-a.x))));
  return {x,y,pitch,size:.59+.41*u,visible:alpha>.015,alpha,amount:cue?.amount??0};
}

// The pointer handler calls this for the moving boat and locomotive so their
// hit targets and the pictures are sampled from the exact same timeline.
export function getMovingTargets(worldId,timeMs,options={}){
  const s=options.reduce?0:Math.max(0,timeMs)/1000;
  return {boat:worldId===1?boatTarget(s,options):null,train:worldId===2?trainTarget(s,options):null};
}

function train(c, atlas, seconds, options) {
  const {x,y,pitch,size,amount,visible,alpha}=trainTarget(seconds,options);
  if(!visible)return;
  const gold=options.selected?.has(28);
  drawRailWash(c,x,y,pitch,size,seconds,Math.max(amount,gold ? .72 : .25),alpha);
  // Transform the skin and its lights with the same registration as the base engine.
  const sx=131*size/tile, sy=82*size/tile;
  function local(px,py){
    const dx=(px-56)*sx,dy=(py-112*.64)*sy;
    return [x+dx*Math.cos(pitch)-dy*Math.sin(pitch),y+dx*Math.sin(pitch)+dy*Math.cos(pitch)];
  }
  const [headX,headY]=local(6,54), [stackX,stackY]=local(15,38);
  for(let j=0;j<2;j++) {
    const p=(seconds*.83+j*.5)%1;
    stamp(c,atlas,(Math.floor(seconds*12)+j)%6,0,stackX+(4+36*p)*size,stackY-(4+38*p)*size,
      (16+23*p)*size,(19+26*p)*size,{opacity:alpha*.62*(1-p)});
    if(gold){
      c.save();c.globalAlpha*=alpha*(1-p);
      star(c,stackX+(6+47*p)*size,stackY-(5+42*p)*size,3.0*size,'#ffe4a0');
      star(c,stackX+(8+37*p)*size,stackY-(9+33*p)*size,1.7*size,'#fff5d6');c.restore();
    }
  }
  stamp(c,atlas,4,3,x,y,131*size,82*size,{angle:pitch,anchor:.64,opacity:alpha});
  {
    c.save();c.globalAlpha*=alpha;c.translate(x,y);c.rotate(pitch);c.scale(sx,sy);c.translate(-56,-112*.64);
    const beam=c.createLinearGradient(6,54,-38,54);
    beam.addColorStop(0,'rgba(255,225,140,.84)');beam.addColorStop(.55,'rgba(252,215,132,.35)');beam.addColorStop(1,'rgba(251,214,140,0)');
    c.save();c.globalAlpha*=gold?1:.58+.23*amount;c.fillStyle=beam;c.beginPath();c.moveTo(7,52.5);c.lineTo(-39,42);c.quadraticCurveTo(-44,54,-39,63);c.lineTo(7,56);c.closePath();c.fill();c.restore();
    if(gold){for(const [left,right] of [[47,75],[77,105]]) {
      c.fillStyle='#dca854';c.fillRect(left,56.5,right-left,2.15);c.fillStyle='#ffe6a1';c.fillRect(left,56.5,right-left,.86);
      c.fillStyle='#c29250';c.fillRect(left,63.4,right-left,.8);star(c,(left+right)/2,60.5,2.7,'#ffe6ab');
    }
    c.fillStyle='#e6ba6c';c.fillRect(9,62.5,33,1.7);}c.restore();
  }
  stamp(c,atlas,0,4,headX,headY,(gold?38:24)*size,(gold?33:22)*size,{opacity:alpha*(gold ? .85 : .57)});
}

function sky(c, atlas, worldId, seconds, effects) {
  // Keep clouds, rays and aurora inside exposed sky. The roofs, wisteria,
  // trestle and foreground tree silhouettes stay as painted in the master.
  c.save();
  c.beginPath();
  const areas=worldId===1 ? [
    [[0,0],[592,0],[475,132],[484,225],[397,352],[229,383],[0,309]],
    [[1722,0],[2240,0],[2240,242],[2038,246],[1930,324],[1605,321],[1621,188]],
  ] : [
    [[0,0],[2240,0],[2240,139],[1993,152],[1695,285],[1543,270],[1440,212],[1264,118],[1061,113],[940,204],[671,229],[512,301],[357,253],[196,156],[0,158]]
  ];
  for(const area of areas) {
    c.moveTo(...area[0]);for(const point of area.slice(1))c.lineTo(...point);c.closePath();
  }
  c.clip();
  function cloud(left,right,start,velocity,y,w,h,strength){
    const span=right-left,x=left+(((start-left+velocity*seconds)%span)+span)%span;
    const opacity=strength*smoothMotion(left,left+w*.5,x)*(1-smoothMotion(right-w*.5,right,x));
    stamp(c,atlas,0,3,x,y,w,h,{opacity});
  }
  cloud(worldId===1?-130:520,worldId===1?740:1530,worldId===1?215:826,3.5,120,252,75,worldId===1?.12:.067);
  cloud(1480,2380,1982,4.25,96,219,64,.095);
  if(worldId===1) {
    stamp(c,atlas,4,4,189,0,245,302,{anchor:0,opacity:(effects.includes('sunrays')?1:.48)*(.145+.045*Math.cos(seconds*.43))});
    if(effects.includes('aurora'))stamp(c,atlas,3,4,1750,105,790,127,{opacity:.13});
  } else {
    if(effects.includes('aurora'))stamp(c,atlas,3,4,1456,89+4*Math.sin(seconds/26),865,160,{opacity:.12+.03*Math.cos(seconds*.37)});
    if(effects.includes('sunrays'))stamp(c,atlas,4,4,560,0,220,285,{anchor:0,opacity:.14});
  }
  c.restore();
  if (worldId===2) {
    stamp(c,atlas,0,4,534,140,150,150,{opacity:.14+.055*Math.sin(seconds*.75)});
    const stars=[[188,98],[466,44],[731,115],[1249,48],[1557,102],[1782,77]];
    for(const [i,[x,y]] of stars.entries()) {
      c.save();c.globalAlpha*=.40+.24*Math.sin(seconds*.85+i*1.44);
      star(c,x,y,2.5+i%3,'#fff2c9');c.restore();
    }
  }
}

const water = {
  1:{pools:[[445,908],[508,888]],ripples:[[1520,1103],[1900,1002],[2100,1064]]},
  2:{pools:[[210,630],[287,615]],ripples:[[625,728],[1245,1100],[1755,1151]]}
};

function waterLife(c, atlas, worldId, realSeconds, options) {
  const seconds=Math.floor(realSeconds*12)/12;
  const {pools,ripples}=water[worldId];
  const frame=Math.floor(seconds*12)%6;
  if(worldId===2) {
    // Three water lights have dedicated draw calls, independent of the railway.
    // Keep them alongside the painted flowers instead of duplicating their outlines.
    const lilies=[[735,1031],[1048,1127],[1461,1042]];
    for(const [i,[x,y]] of lilies.entries()) {
      const bob=Math.sin(seconds*1.44+i);
      stamp(c,atlas,5,3,x,y+1.35*bob,24+i*1.9,19+i*1.5,{angle:.035*bob,opacity:.86});
      c.save();c.lineWidth=1.1;c.strokeStyle='rgba(255,227,176,'+(.31+.08*bob)+')';
      trail(c,x-14,y+8,x+1,y+12.5,x+14,y+7);c.restore();
    }
  } else {
    stamp(c,atlas,frame,2,141,913,70,42,{opacity:.45});
  }
  for(const [i,[x,y]] of pools.entries()) {
    const p=(seconds*.21+.29+i*.37)%1;
    stamp(c,atlas,(frame+i)%6,0,x+Math.sin(TAU*p)*6,y-p*53,70+35*p,58+43*p,{opacity:.44*Math.sin(p*Math.PI),anchor:.72});
  }
  for(const [i,[x,y]] of ripples.entries())
    stamp(c,atlas,(frame+i)%6,1,x+2*Math.cos(seconds+i),y,121+i*10,47,{opacity:options.effects.includes('water')?.39:.23});
  if(worldId===1) drawLakeFerry(c,realSeconds,options);
}

export const bridgeLampPosts=[[563,950,false],[986,807,true]];
export const verandaChimes=[[1621,715],[1748,777],[1876,833]];
export function bridgeLampAngle(seconds,flip){return Math.PI/60*Math.sin(TAU*seconds/(flip?4.3:4.05)+(flip?.8:0));}
function bridgeLamp(c, ax,ay,flip, seconds,boost=0) {
  c.save();c.translate(ax,ay);c.scale(flip?-1:1,1);c.lineJoin='round';c.lineCap='round';
  // Registered to the pillar finial. The bent iron bracket holds the lamp out
  // from the wooden parapet, with a faint warm pool spreading onto the post.
  c.strokeStyle='#754f49';c.lineWidth=2.1;
  c.beginPath();c.moveTo(0,6);c.quadraticCurveTo(-5,0,-13,3);c.quadraticCurveTo(-19,4,-17,10);c.stroke();
  c.strokeStyle='#e4b481';c.lineWidth=.9;trail(c,-1,5,-7,1.5,-13,3.5);
  c.translate(-17,9);c.rotate(bridgeLampAngle(seconds,flip));
  const pulse=.84+.16*Math.cos(seconds*1.4+(flip?1.7:0));
  light(c,0,15,28+20*boost,[[0,'rgba(255,211,142,'+(.48+.39*boost)+')'],[.45,'rgba(255,195,113,'+(.24*pulse+.22*boost)+')'],[1,'rgba(255,185,108,0)']]);
  c.strokeStyle='#80624c';c.lineWidth=1.1;
  const paper=c.createLinearGradient(-8,0,8,0);
  paper.addColorStop(0,'#d19061');paper.addColorStop(.32,'#ffda95');paper.addColorStop(.52,'#ffebae');paper.addColorStop(1,'#da9c67');
  c.fillStyle=paper;c.beginPath();c.moveTo(-4,4);c.bezierCurveTo(-10,6,-9,20,-5,24);
  c.quadraticCurveTo(0,27,5,24);c.bezierCurveTo(10,18,9,8,4,4);c.quadraticCurveTo(0,2,-4,4);
  c.closePath();c.fill();c.stroke();
  if(boost>0)light(c,0,14,7.1,[[0,'rgba(255,251,210,'+(.88*boost)+')'],[1,'rgba(255,242,176,0)']]);
  c.strokeStyle='rgba(142,97,61,.56)';c.lineWidth=.78;
  for(const y of [8.8,14.6,20.4])trail(c,-6.7,y,.3,y+2.1,6.8,y-.2);
  ellipse(c,0,3.8,4.9,1.35,'#83604b');ellipse(c,0,24.7,4.55,1.3,'#87654b');
  c.strokeStyle='#a7755c';c.lineWidth=1.25;trail(c,0,25,1,27.7,0,31.8);c.restore();
}

function fixtures(c, atlas, worldId, seconds, options) {
  if(worldId!==2) return;
  // Align the glow with actual hanging paper lamps. The existing final art
  // supplies their edges, so lighting the paper creates no duplicate fixture.
  const paperLanterns=[[979,544,41],[1294,694,42],[1519,610,39]];
  const stars=options.selected?.has(13),chimeGlow=options.selected?.has(12);
  for(const [i,[x,y,d]] of paperLanterns.entries()) {
    const pulse=options.effects.includes('lanterns')?.31+.15*Math.cos(seconds*1.4+i):.17;
    stamp(c,atlas,0,4,x,y,d*1.6,d*1.6,{opacity:pulse});
    if(stars) {
      const breathing=.5+.5*Math.cos(seconds*1.2+i);
      light(c,x,y,d*1.54,[[0,'rgba(255,228,151,.48)'],[.35,'rgba(255,211,116,.32)'],[.62,'rgba(254,184,99,'+(.09+breathing*.07)+')'],[1,'rgba(252,180,92,0)']]);
    }
  }
  if(stars) {
    for(const [x,y,flip] of bridgeLampPosts)bridgeLamp(c,x,y,flip,seconds,flip?(motionFrame(options).cues.find(q=>q.type==='lantern')?.amount||0):0);
  }
  // These are the glass bells already painted below the eaves. Their aligned
  // highlights and paper slips animate without adding a second freestanding row.
  const pendants=verandaChimes;
  for(const [i,[x,y]] of pendants.entries()) {
    const swing=Math.sin(seconds*1.6+i*1.42);
    stamp(c,atlas,3,3,x,y-8,15.3,40,{anchor:.04,angle:.051*swing,opacity:.35});
    if(chimeGlow) {
      light(c,x,y,30,[[0,'rgba(223,255,226,.78)'],[.22,'rgba(164,247,222,.46)'],[.55,'rgba(151,243,222,.22)'],[1,'rgba(149,227,221,0)']]);
      c.save();c.lineWidth=1.55;c.strokeStyle='rgba(196,253,231,.86)';
      trail(c,x-4,y+1,x-5,y-3,x-2,y-6);c.restore();
    }
  }
  if(chimeGlow&&!options.reduce) {
    for(let j=0;j<4;j++) {
      const [bx,by]=pendants[j%3],phi=seconds*(.72+j*.067)+j*1.92;
      const x=bx+Math.cos(phi)*(18+j*3),y=by+11+Math.sin(phi*1.16)*(14+j*2);
      light(c,x,y,7.6,[[0,'rgba(238,255,196,.92)'],[.26,'rgba(203,254,181,.8)'],[1,'rgba(151,248,202,0)']]);
      ellipse(c,x,y,1.35,1.35,'#f7ffbc');
    }
  }
  train(c,atlas,seconds,options);
}

export function drawSakuraGroundDecor(c,media,time,selected,{bridge,station,deck,rail,reduce,early,locateTrain}){
  const seconds=time/1000;
  if(selected.has(13)){
    if(bridge)for(const [x,y,flip] of bridgeLampPosts)bridgeLamp(c,x,y,flip,seconds);
    if(station){
      const [x,y]=station===1?[1278,682]:[1294,694];
      light(c,x,y,36,[[0,'rgba(255,225,139,.62)'],[1,'rgba(255,218,139,0)']]);
    }
    if(early.has(13)){
      bridgeLamp(c,1261,626,true,seconds);
      c.save();c.translate(1440,820);c.strokeStyle='#7a6250';c.lineWidth=4;
      c.beginPath();c.moveTo(0,0);c.lineTo(0,-43);c.stroke();c.restore();
      bridgeLamp(c,1440,778,false,seconds);
    }
  }
  if(selected.has(12)){
    const chimes=early.has(12)?[[1172,637],[1311,672]]:deck===1?[[1618,710],[1748,744],[1876,778]]:verandaChimes;
    for(const [x,y] of chimes){
      c.save();c.beginPath();c.moveTo(x,y-24);c.lineTo(x,y+5);c.strokeStyle='#f0cec6';c.lineWidth=1.5;c.stroke();
      light(c,x,y,28,[[0,'rgba(223,255,226,.74)'],[1,'rgba(151,243,222,0)']]);
      ellipse(c,x,y,5.3,6.4,'#aed9bd');ellipse(c,x,y+12,2.1,7,'#e6af8f');c.restore();
      if(!reduce)ellipse(c,x+15*Math.cos(seconds*.73+x),y+8+10*Math.sin(seconds*1.1+x),1.5,1.5,'#f4ffb2');
    }
  }
  if(rail&&selected.has(28))train(c,media(fxAtlas),seconds,{selected,reduce,locateTrain});
}

function driftingLeaves(c, atlas, worldId, seconds, effects) {
  const wisps=effects.includes('fireflies'),petals=effects.includes('petals');
  for(let i=0;i<5;i++) {
    const x=((2300+i*475-seconds*(5+i))%2300+2300)%2300-30;
    const y=((i*217+seconds*(6+i))%926)+65;
    const flicker=.5+.5*Math.cos(i*2.4+seconds*1.5);
    if(wisps && i%2===0)
      stamp(c,atlas,2,4,x,y,16,16,{opacity:.15+.58*flicker});
    else
      stamp(c,atlas,petals||worldId===2?1:5,4,x+4*Math.sin(i+seconds*.7),y,8+i%3,8+i%3,{opacity:(petals?1:.55)*(.16+.42*flicker),angle:i+seconds*.53});
  }
}

export function drawSceneMotion(c, media, worldId, timeMs, options={}) {
  const atlas=media(fxAtlas);
  const time=options.reduce?0:Math.max(0,timeMs);
  const seconds=time/1000;
  const frame=motionFrame(options);
  if(options.phase==='back') {
    sky(c,atlas,worldId,seconds,options.effects);
    drawAmbientSurfaces(c,worldId,seconds,options,frame.cues);
    waterLife(c,atlas,worldId,seconds,options);
    fixtures(c,atlas,worldId,seconds,options);
    if(worldId===2)drawMovingChimes(c,media,seconds,options,frame.cues);
  } else if(options.phase==='front') {
    drawPerformers(c,media,worldId,frame.actors,time,options);
    drawContactEchoes(c,worldId,seconds,options,frame);
    if(!options.reduce) driftingLeaves(c,atlas,worldId,seconds,options.effects);
  }
}
