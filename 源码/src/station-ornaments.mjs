// Each anchor is a point in the 1376 × 768 final painting. A standing item uses
// its base as its anchor so foreground animals can pass behind it.
import {beginInkPath} from './vista-path.mjs';
const ratio=1260/768, inset=(1376*ratio-2240)/2, ink='#765a46';
const anchors=[
  [[3,234,365],[17,234,365],[6,764,554],[11,764,554],[8,488,565],[9,763,277],
   [10,1258,298],[14,802,544],[23,1278,163],[26,859,154],[25,551,136]],
  [[4,777,540],[24,1057,562],[25,73,223]]
];
export const stationOrnaments=anchors.map(rows=>rows.map(([id,x,y])=>({id,x:x*ratio-inset,y:y*ratio,ornament:true})));
function path(c,d,fill=null,stroke=ink,weight=1.25){
  beginInkPath(c,d);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=weight;c.stroke();}
}
function oval(c,x,y,rx,ry,fill){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=fill;c.fill();
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'rgba(255,229,177,0)');oval(c,x,y,r,r,g);
}
function garden(c){
  oval(c,1,1,30,5,'#6f716333');
  path(c,'M-29 -7 L-12 -13 L28 -9 L28 -1 L12 4 L-27 0 Z','#bd8c63');
  path(c,'M-29 -7 L-12 -13 L28 -9 L11 -4 Z','#705f43');
  for(let i=0;i<13;i++){
    const x=-23+(i*17)%48,y=-12-(i*5)%11;
    c.beginPath();c.moveTo(x,-5);c.quadraticCurveTo(x-2,y+4,x+1,y);c.strokeStyle='#71805a';c.lineWidth=1.2;c.stroke();
    for(let j=0;j<4;j++)oval(c,x+1+1.9*Math.cos(j*1.57),y+1.6*Math.sin(j*1.57),1.9,1.7,['#e8aa8f','#dec3e5','#f7dda4'][i%3]);
    oval(c,x+1,y,1,1,'#ae8956');
  }
}
function hammock(c,t){
  oval(c,1,2,37,4,'#6f71632b');
  path(c,'M-32 1 L-29 -38 M32 0 L29 -42',null,ink,3.5);
  c.save();c.translate(0,Math.sin(t*.9)*.85);
  path(c,'M-29 -33 Q2 -5 29 -37 Q9 -2 -5 -8 Q-17 -12 -29 -33Z','#e7be98');
  path(c,'M-26 -30 Q-2 -3 24 -29 M-20 -24 Q-1 -7 17 -24',null,'#a86d69',1.5);c.restore();
}
function newspaper(c){
  oval(c,0,1,22,4,'#7e745b40');
  path(c,'M-17 0 L-14 -37 L14 -40 L19 -2 M12 -37 L23 0',null,ink,2.6);
  path(c,'M-15 -35 L14 -38 L14 -10 L-15 -7 Z','#a48660');
  path(c,'M-11 -30 L0 -31 L1 -14 L-11 -13 Z','#f9e8c8');
  path(c,'M3 -32 L11 -33 L12 -17 L3 -16 Z','#dec493');
  path(c,'M-9 -27 l7 -.7 M-9 -22 l7 -.7 M-9 -20 l6 -.5 M4 -28 l5 -.5 M4 -24 l5 -.5',null,'#998b73',.9);
  oval(c,-7,-37,1.5,4,'#edcf9d');oval(c,-3,-37,1.5,4,'#edcf9d');
}
function mailbox(c){
  oval(c,0,1,13,3,'#7a725b40');
  path(c,'M-3 1 L-3 -25 L2 -26 L2 1Z','#a88764');
  path(c,'M-12 -20 L-13 -36 Q-13 -47 -3 -47 L9 -44 Q14 -43 14 -32 L14 -24Z','#a45f50');
  path(c,'M-12 -35 Q-11 -46 -3 -45 Q3 -44 3 -37 L3 -22',null,'#e8b192');
  path(c,'M-9 -36 l9 1 M7 -29 l4 -1',null,'#5b5448',1.5);
}
function lantern(c){
  oval(c,1,1,13,3,'#694d5140');
  path(c,'M-5 0 L-4 -4 L-2 -5 L-2 -48 L2 -48 L2 -5 L5 -3 L6 0Z','#887864');
  glow(c,0,-57,16,'rgba(255,203,122,.42)');
  path(c,'M-6 -50 L-8 -64 L7 -64 L5 -50Z','#ffe4a5');
  path(c,'M-10 -64 L-3 -69 L0 -73 L3 -69 L9 -64Z','#8d8074');
  path(c,'M-1 -62 L0 -51 M-5 -49 L5 -49',null,'#b59365',1);
}
function telescope(c){
  oval(c,2,1,22,4,'#6e515333');
  path(c,'M0 -24 L-15 1 M0 -24 L2 3 M0 -24 L16 -1',null,'#a47758',2.6);
  path(c,'M-14 -19 L-17 -24 L14 -45 L20 -37Z','#bca680');
  path(c,'M9 -42 L14 -46 L21 -38 L16 -35Z','#8096a5');
  path(c,'M-19 -21 L-15 -17 M-3 -29 L1 -24',null,ink,2);
}
function trimLights(c,t){
  path(c,'M-55 -11 Q-38 -3 -29 0 Q-4 10 5 9 Q28 17 49 20',null,'#90704e',1.4);
  for(const [i,[x,y]] of [[-47,-7],[-32,-1],[-14,5],[4,9],[22,14],[42,19]].entries()){
    glow(c,x,y+2,7,'rgba(255,214,122,'+(.32+.16*Math.sin(t*1.1+i))+')');
    oval(c,x,y+2,2.1,2.8,'#ffdf91');
  }
}
function bunting(c,t){
  path(c,'M-76 2 Q-36 21 -4 14 Q35 11 77 -10',null,'#947b58',1.4);
  for(const [i,[x,y]] of [[-61,7],[-43,12],[-25,14],[-5,14],[16,11],[36,4],[56,-4]].entries()){
    c.save();c.translate(x,y);c.rotate(.05*Math.sin(t*1.4+i));
    path(c,'M-4.5 0 L4.5 0 L.8 10Z',['#ce987a','#a8bc98','#e6c57e','#b9a4ba'][i%4],'#9e8467',.7);c.restore();
  }
}
function carpet(c){
  path(c,'M-25 -2 L-5 -14 L27 -4 L6 9Z','#b4735f','#88654e',1);
  path(c,'M-19 -2 L-4 -11 L21 -4 L5 5Z',null,'#e5ca87',1);
  path(c,'M17 -10 Q17 -19 21 -19 Q26 -18 26 -11 L28 -9 L16 -8Z','#c9a155');
  oval(c,22,-8,2,1.4,'#947348');
}
function towerClock(c,t){
  const pulse=.28+.09*Math.sin(t*.8);
  glow(c,0,0,18,'rgba(255,212,126,'+pulse+')');
  c.save();c.scale(.72,1);c.beginPath();c.arc(0,0,12.6,0,Math.PI*2);c.strokeStyle='#d4ac66';c.lineWidth=1;c.stroke();c.restore();
  path(c,'M0 .5 L-4 -4 M0 .5 L2 -8',null,'#c0984d',1.35);oval(c,0,0,1.6,1.6,'#f3db91');
}
function vane(c,t){
  path(c,'M0 0 L0 -22 M-5 -4 L5 -5',null,ink,1.65);
  c.save();c.translate(0,-19);c.scale(.88+.12*Math.cos(t*.58),1);
  path(c,'M-14 0 L-8 -4 L-8 -1 L6 -1 L11 -5 L14 -4 L12 0 L14 2 L10 4 L6 1 L-8 1 L-8 4Z','#bd9861');
  c.restore();
}
function pinwheel(c,t){
  path(c,'M0 0 L0 -16',null,ink,1.5);c.save();c.translate(0,-16);c.rotate(t*.48);
  for(const color of ['#b08673','#d6b577','#9cb295','#bc9ca5']){
    path(c,'M0 0 Q2 -6 9 -9 L7 -2Z',color,'#8e7964',.65);c.rotate(Math.PI/2);
  }
  oval(c,0,0,1.6,1.6,'#e8cf9a');c.restore();
}
function blossom(c,t){
  for(const [i,[x,y,r]] of [[-22,-9,14],[7,-23,15],[22,3,13],[-7,9,16]].entries()){
    glow(c,x,y,r,'rgba(255,214,200,'+(.31+.07*Math.sin(t*.7+i))+')');
    for(let j=0;j<5;j++)oval(c,x+Math.cos(j*1.257)*2.6,y+Math.sin(j*1.257)*2.2,2.6,1.8,'#e8c6c1');
    oval(c,x,y,1.35,1.15,'#ddba7e');
  }
}
function parcelHut(c){
  oval(c,3,1,34,7,'#6a543242');
  path(c,'M-26 -8 L-25 -52 L8 -49 L8 3 Z','#d3a675');
  path(c,'M8 3 L29 -8 L29 -53 L8 -48 Z','#b2865a');
  for(const x of [-21,-14,-7,0])path(c,`M${x} -45 L${x} -8`,null,'#a57957',.6);
  path(c,'M-29 -50 L-11 -72 L25 -68 L32 -53 L9 -41 Z','#a46852');
  path(c,'M-29 -50 L-11 -72 L10 -43 Z','#b97961');
  path(c,'M-17 -43 L4 -40 L4 -25 L-17 -28 Z','#f9e5b1');
  path(c,'M-16 -24 L5 -22 L2 -18 L-20 -20 Z','#a67753');
  path(c,'M-13 -38 L0 -37 L0 -32 L-13 -34 Z M-11 -38 L-7 -34 L-2 -37',null,'#8c694d',.8);
  path(c,'M12 -2 L12 -14 L28 -18 L34 -13 L35 -2 L20 3 Z','#e6c58f');
  path(c,'M12 -14 L20 -9 L35 -13 M20 -9 L20 3 M18 -16 L26 -10',null,'#9b714c',.85);
}
function phoneCabin(c){
  oval(c,1,2,22,6,'#6a543247');
  path(c,'M-17 -4 L-17 -61 L15 -57 L15 2 Z','#b68261');
  path(c,'M15 2 L24 -7 L24 -60 L15 -55 Z','#98664f');
  path(c,'M-18 -57 L-21 -63 L-3 -73 L18 -68 L25 -60 L16 -54 Z','#bc8272');
  path(c,'M-14 -50 L8 -47 L8 -16 L-14 -19 Z','#d6c7ac');
  path(c,'M-13 -49 L-9 -48 L-9 -20 L-13 -20 Z','#f4e8cb');
  path(c,'M-10 -36 Q-9 -43 -3 -41 Q0 -39 -2 -37 L-4 -38 Q-7 -38 -7 -35 L-5 -34 L-6 -31 Q-9 -31 -10 -36 Z','#786261',null);
  path(c,'M-16 -17 L12 -13 M-3 -49 L-3 -16 M-15 -8 L12 -4',null,'#815943',.9);
  oval(c,11,-13,1.5,1.2,'#e8cb9b');
}
function creekSwing(c,t){
  oval(c,1,2,30,6,'#64764a34');
  path(c,'M-30 1 L-24 -52 L-20 -55 L-25 0 M27 -2 L21 -52 L25 -52 L32 0','#ac8055');
  path(c,'M-27 -55 L23 -61 L27 -56 L-22 -48Z','#bf9867');
  path(c,'M-24 -51 L24 -58',null,'#e9c699',1.1);
  const offset=Math.sin(t*.77)*1.7;
  path(c,`M-12 -53 L${-15+offset} -10 M11 -56 L${13+offset} -13`,null,'#75563d',1.1);
  c.translate(offset,0);path(c,'M-17 -12 L8 -15 L17 -10 L-10 -7 Z','#be9871');
  path(c,'M-17 -12 L-10 -7 L17 -10 L16 -7 L-11 -3 L-17 -8 Z','#9f7652');
}
function groundPost(c){
  oval(c,0,2,16,3.6,'#72583842');
  path(c,'M-5 1 L-3 -45 L2 -46 L4 1 Z M-9 0 L6 -3 L10 0 L-3 4Z','#bc9368');
  path(c,'M-2 -42 L1 -3',null,'#e1bc88',.75);
}
function groundTrim(c,t,paint){
  c.save();c.translate(-20,0);groundPost(c);c.restore();
  c.save();c.translate(20,-3);groundPost(c);c.restore();
  c.save();c.translate(2,-46);c.scale(.79,.79);paint(c,t);c.restore();
}
function tabletopTrain(c){
  oval(c,0,0,30,5,'#6f58453d');
  path(c,'M-29 -7 L-7 -17 L30 -10 L11 0 Z','#ba8a60');
  path(c,'M-19 -10 L-19 -23 L10 -20 L23 -23 L25 -12 L2 -7Z','#997857');
  path(c,'M-17 -23 L-17 -35 L-2 -34 L-2 -20 Z','#bc8766');
  path(c,'M-19 -34 L-15 -39 L0 -37 L2 -33Z','#8b6250');
  path(c,'M10 -21 L10 -30 L14 -30 L15 -21Z','#ba9262');
  for(const x of [-11,2,16]){oval(c,x,-9,4.2,3.6,'#735b46');oval(c,x,-9,1.55,1.55,'#e4bd82');}
  glow(c,22,-21,8,'rgba(255,198,113,.58)');oval(c,22,-20,2.5,1.8,'#fff2bf');
}
const drawById={3:garden,4:lantern,6:newspaper,8:trimLights,9:bunting,10:towerClock,11:mailbox,14:carpet,
  17:hammock,18:parcelHut,20:phoneCabin,21:creekSwing,23:vane,24:telescope,25:blossom,26:pinwheel};
const drawAtGround={8:(c,t)=>groundTrim(c,t,trimLights),9:(c,t)=>groundTrim(c,t,bunting),
  10(c,t){groundPost(c);c.translate(0,-43);c.scale(.8,.8);towerClock(c,t);},
  23(c,t){groundPost(c);c.translate(0,-46);vane(c,t);},
  26(c,t){groundPost(c);c.translate(0,-40);pinwheel(c,t);},28:tabletopTrain};
export function drawStationOrnament(c,entry,time){
  c.save();c.translate(entry.x,entry.y);c.scale(ratio,ratio);
  c.lineJoin='round';c.lineCap='round';(entry.temporary?drawAtGround:drawById)[entry.id](c,time/1000);c.restore();
}
