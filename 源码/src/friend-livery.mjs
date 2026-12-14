import {line,oval,rect,round} from './paint-kit.mjs';
import {mascot} from './coach-livery.mjs';
import {keepsakeIcon} from './keepsake.mjs';
import {colors} from './core.mjs';

// 在原车的坐标里分别避开玻璃、上下客门与车灯。侧面朝右，左行由 bus 镜像。
// 画布、蓬顶、腰板、轮心和轮径、伙伴探头的位置
const side=[
  [160,118,21,9,115,38,10,75,136,26,39,119,103,13.5,128.5,60.5,37,39],
  [175,96,10,5,153,28,7,58,151,26,39,138,82,12,103,69,42,35],
  [273,165,15,12,236,34,9,121,222,29,60,220,146,18,225,61,68,62]
];
const up=[[101,160,11,9,79,70],[110,175,11,7,89,73],[165,295,21,13,124,96]];
const down=[[115,160,19,9,75,65],[121,175,15,7,91,72],[165,257,25,13,115,81]];
const milk='#fff9de',ice='#fff',gold='#ffcf54';
const palette=[
  ['#9c2548','#f03943','#ff9081','#ffdcb5'],
  ['#23418b','#2784ee','#75e7ff','#d3faff'],
  ['#bc511e','#ffab0a','#ffdd4f','#fff3bc'],
  ['#146054','#1eb77d','#8fe795','#ddf7af'],
  ['#432770','#8151cb','#da9efa','#ffd8ee']
];
function blend(c,y,h,...a){
  const g=c.createLinearGradient(0,y,0,y+h);
  a.forEach((f,i)=>g.addColorStop(i/(a.length-1),f));return g;
}
function trace(c,f,w){
  c.strokeStyle=f;c.lineWidth=w;c.stroke();
}
function twinkle(c,x,y,r){
  c.beginPath();c.moveTo(x,y-r);
  for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]])c.quadraticCurveTo(x,y,x+a*r*.88,y+b*r);
  c.fillStyle=ice;c.fill();
}
// 每款车有自己的图案和浮动节奏。轮毂、侧围和车顶缝边沿用同一组图案。
function tile(c,i,x,y,r,t){
  const [ink]=palette[i];
  c.save();c.translate(x,y);c.scale(r,r);
  if(i===0){
    c.rotate(.14*Math.sin(t));
    c.beginPath();c.moveTo(0,.9);c.bezierCurveTo(-2,-.43,-.7,-1.35,0,-.57);
    c.bezierCurveTo(.7,-1.35,2,-.43,0,.9);
    c.fillStyle='#ff3459';c.fill();trace(c,milk,.15);
    oval(c,-.44,-.37,.2,.13,ice);
  }else if(i===1){
    c.rotate(.55+.18*Math.sin(t));
    oval(c,0,0,.71,.99,'#aa5c35');trace(c,milk,.14);
    c.beginPath();c.moveTo(0,-.83);c.bezierCurveTo(-.7,-.39,.6,.2,-.08,.86);trace(c,'#632c27',.17);
    oval(c,-.41,-.26,.09,.26,'#ffcc8b');
  }else if(i===2){
    c.rotate(-.15+.1*Math.sin(t));
    rect(c,-1,-.73,2,1.46,.18,milk,ink,.1);
    for(const s of [-1,1])line(c,0,.14,s*.96,-.57,ink,.09);
    oval(c,0,.07,.29,.29,'#fa5d59');
  }else if(i===3){
    c.rotate(.26*Math.sin(t*2));oval(c,0,0,1,1,'#ffab1d');trace(c,milk,.17);
    for(let j=0;j<6;j++){
      c.rotate(Math.PI/3);line(c,0,0,.83,0,milk,.105);
      oval(c,.39,.24,.13,.1,gold);
    }
    oval(c,.36,-.94,.47,.23,'#419553');trace(c,'#175e33',.08);
    line(c,.19,-.95,.54,-1.02,'#c4f6a9',.08);
  }else{
    c.rotate(.18*Math.sin(t));c.beginPath();c.arc(0,0,.94,-1.41,.65,true);
    c.bezierCurveTo(-.42,.74,-.78,-.6,.15,-.93);
    c.fillStyle=gold;c.fill();trace(c,milk,.12);twinkle(c,.55,-.2,.59);
  }
  c.restore();
}
// 车顶缎带在车牌露出的那一端收拢。烘焙香气、蒸汽、信封小翅膀随主题起伏。
function ribbon(c,i,x,y,r,t){
  const [ink,main,,light]=palette[i],s=Math.sin(t*3);
  c.save();c.translate(x,y);c.scale(r,r);
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    c.rotate(i===2?s*.12:0);
    const wing=i===2;
    c.beginPath();c.moveTo(.42,-.13);
    c.quadraticCurveTo(1.39,-.3,2.06,-.72);
    c.quadraticCurveTo(2.06,-.22,1.68,-.09);
    c.quadraticCurveTo(1.73,.2,1.4,.27);
    c.quadraticCurveTo(1.21,.55,.54,.47);
    if(!wing){
      c.lineTo(.39,.59);c.quadraticCurveTo(.25,-1.02,1.56,-.63);
    }
    c.closePath();c.fillStyle=blend(c,-.61,1.2,ice,wing?milk:light,wing?gold:main);
    c.fill();trace(c,ink,.089);
    line(c,.76,.09,1.49,-.14,wing?gold:milk,.108);
    c.restore();
    twinkle(c,d*2.39,-.08+.23*s*d,.34+.08*s);
    if(i===1||i===3){
      const rising=(t*.73+(d>0?.5:0))%1;
      c.save();c.globalAlpha*=1-rising;
      c.beginPath();c.moveTo(d*1.21,-.49-rising*.29);
      c.quadraticCurveTo(d*(1.02+.24*s),-.72-rising*.29,d*1.31,-.98-rising*.29);
      trace(c,ice,.18);c.restore();
    }
  }
  oval(c,0,.04,1.08,1.08,ink);
  oval(c,0,-.04,1.03,1.03,blend(c,-1,2,ice,gold,'#eb8232'));
  oval(c,0,-.07,.84,.84,main);
  tile(c,i,0,-.072,.727,t);c.restore();
}
function fabric(c,i,x,y,w,h,t,roof){
  const [ink,main,mid,light]=palette[i],r=roof?Math.min(h*.49,w*.29):h*.23;
  c.save();c.translate(x,y);
  round(c,0,0,w,h,r);c.clip();
  c.fillStyle=blend(c,0,h,roof?light:mid,roof?mid:main,main,ink);c.fillRect(0,0,w,h);
  const n=Math.round(w/Math.min(h*.65,24)),d=w/n;
  if(i===0){
    c.fillStyle='#fff0d94e';
    for(let j=0;j<n;j++)c.fillRect(d*(j+.07),0,d*.49,h);
    c.fillStyle='#ffeddf4e';
    for(let y=d*.26;y<h;y+=d)c.fillRect(0,y,w,d*.48);
  }else if(i===1||i===3){
    for(let j=0;j<n;j++){
      const a=1+.15*Math.sin(t*1.7+j*1.8),x=d*(j+.5);
      if(i===1){
        oval(c,x,h*.84,d*.68,d*.38*a,'#cdfaff');
        oval(c,x-d*.21,h*.77,d*.39,d*.45*a,ice);
      }else{
        oval(c,x,h*.42,d*.37,d*.37,'#cbffbd65');trace(c,'#e5ffcee0',1);
        oval(c,x-d*.15,h*.29,d*.09,d*.07,ice);
      }
    }
  }else if(i===2){
    for(let j=0;j<n;j++){
      line(c,d*(j+.19),h*.81,d*(j+.5),h*.81,milk,d*.29);
      line(c,d*(j+.22),h*.82,d*(j+.47),h*.64,j%2?'#ff6356':'#3f98d6',d*.16);
    }
  }else{
    for(let j=0;j<n;j++){
      const a=(t*.2+j*.36)%1;
      line(c,d*j,h*(1-a),d*(j+.55),h*(.9-a),'#ffcef48a',1.3);
      twinkle(c,d*(j+.55),h*(.9-a),d*.23);
    }
  }
  const s=Math.min(h*.13,6);
  if(roof){
    for(let j=0;j<n;j++){
      const x=d*j,f=j%2?light:main;
      oval(c,x+d*.5,h-s*1.6,d*.50,s*1.17,ink);
      oval(c,x+d*.5,h-s*1.81,d*.50,s*1.17,f);
      rect(c,x,h-s*2.95,d,s*1.21,0,f);
      oval(c,x+d*.33,h-s*1.97,d*.11,s*.33,ice);
    }
  }
  line(c,r,h*.064,w-r,h*.064,milk,s*.62);
  rect(c,1.55,1.55,w-3.1,h-3.1,r-1.5,null,'#fff2cc9e',1.5);
  c.restore();rect(c,x,y,w,h,r,null,ink,1.75);
}
function friend(c,color,x,y,w,h,t){
  const [ink,,,light]=palette[colors.indexOf(color)];
  c.save();c.translate(x,y);c.scale(w/50,h/50);
  oval(c,0,8,24.6,16.2,ink);
  mascot(c,color,0,0,50,49,t);
  for(const d of [-1,1]){
    oval(c,12*d,18,6.9,5.5,blend(c,13,11,ice,light));trace(c,'#653541',1.5);
    for(const a of [-1,1])line(c,12*d+a*1.7,19,12*d+a*1.8,22,'#ce9480',1);
  }
  c.restore();
}

export function friendLivery(c,car,dir,shown,shownH,shineAt,plate=false){
  const i=colors.indexOf(car.color),j=car.cap/2-1,isUp=dir==='up',end=isUp||dir==='down';
  const [ink,main]=palette[i];
  const [w,h,x,y,rw,rh,bx,by,bw,bh,l,r,cy,cr,fx,fy,fw,fh]=(isUp?up:end?down:side)[j];
  const t=shineAt===undefined?0:shineAt*.001+(Number(car.id)||0)*.35;
  const wave=Math.sin(t*2.9),sway=Math.cos(t*2.1);
  c.save();c.translate(-shown*.5,-shownH*.5);c.scale(shown/w,shownH/h);
  c.globalCompositeOperation='source-atop';c.lineCap=c.lineJoin='round';
  fabric(c,i,x,y,rw,rh,t,true);
  if(end){
    const z=w*.5,sz=Math.min(rh*.83,rw*.67);
    if(!plate)keepsakeIcon(c,i,z,y+rh*.427,sz);
    const a=isUp?.695:j===2?.764:.674;
    fabric(c,i,w*.114,h*a,w*.772,h*(isUp?.178:.131),t,false);
    for(const d of [-1,1]){
      const cx=z+d*rw*.355;
      tile(c,i,cx,y+rh*.45+wave*d*1.9,w*.07,t);
      const X=z+w*d*(isUp?.34:.27),Y=h*(isUp?.8:.824);
      oval(c,X,Y,w*.079,w*.086,ink);
      oval(c,X,Y,w*.064,w*.071,isUp?'#ff6353':gold);
      oval(c,X,Y-w*.019,w*.048,w*.042,isUp?'#ffcaaa':milk);
      twinkle(c,X,Y,w*(.026+.014*sway));
    }
    friend(c,car.color,z,h*(isUp?.755:.676),w*(isUp?.52:.57),h*(isUp?.239:.29),t);
  }else{
    fabric(c,i,bx,by,bw,bh,t,false);
    if(j===2)fabric(c,i,12,75,191,14,t,false);
    const pos=j===0?79:j===1?65:167;
    keepsakeIcon(c,i,pos,by+bh*.48,bh*1.18);
    if(plate)ribbon(c,i,x+rw*(j===0?.745:.812),y+rh*.428,rh*(j===0?.245:.3),t);
    else{
      ribbon(c,i,x+rw*.5,y+rh*.424,rh*.383,t);
      for(const d of [-1,1]){
        const u=x+rw*(.5+d*.348);
        tile(c,i,u,y+rh*.397+1.4*wave*d,rh*.205,t+d);
      }
    }
    for(const X of [l,r]){
      oval(c,X,cy,cr,cr,'#43262c');
      oval(c,X,cy,cr*.78,cr*.78,blend(c,cy-cr,2*cr,milk,gold,ink));
      oval(c,X,cy,cr*.63,cr*.63,main);
      tile(c,i,X,cy,cr*.485,t);
    }
    friend(c,car.color,fx,fy,fw,fh,t);
    twinkle(c,fx-fw*.48,fy+fh*.24,fw*(.075+.028*wave));
  }
  c.restore();
}
