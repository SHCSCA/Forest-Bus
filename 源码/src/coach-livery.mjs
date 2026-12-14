import {rect} from './paint-kit.mjs';
import {logGameError} from './diagnostics.mjs';

const flavors={
 red:[[166,67,55],[236,116,112],[255,214,202]],
 blue:[[55,111,171],[98,164,221],[203,232,251]],
 yellow:[[195,154,62],[242,176,60],[255,230,154]],
 green:[[54,167,78],[108,185,125],[203,234,180]],
 purple:[[125,56,171],[170,124,209],[235,207,247]]
};
const norm=(v)=>Math.min(1,Math.max(0,v));
// 每种颜色至多一张离屏图集。五色全部出现时共约 5.8 MiB，不增加素材包。
// [原画宽、高、图案中心和半径、图集起点、车顶和车腰的安全涂色范围]。
const coords={
 right:{
  2:[160,118,78,88,12.7,337,168,23,11,110,31,9,76,135,21],
  4:[175,96,87,71.5,12.6,459,297,10,5,151,26,6,59,149,20],
  6:[273,165,139,136,15.1,337,0,17,13,231,31,8,122,222,21]
 },
 up:{
  2:[101,160,50.5,127,13,0,297,12,10,77,65,10,114,81,23],
  4:[110,175,55,133,14.4,104,297,11,7,90,71,8,116,94,27],
  6:[165,295,82.5,243,17,0,0,24,13,117,95,10,224,145,37]
 },
 down:{
  2:[115,160,57,116,9.4,217,297,22,10,71,63,14,113,87,24],
  4:[121,175,60,126,9.4,335,297,15,7,91,70,14,116,93,26],
  6:[165,257,82,212,12,168,0,27,14,111,80,21,199,123,29]
 }
};
function motif(c,color,x,y,r){
 c.save();c.translate(x,y);c.scale(r/16,r/16);c.lineJoin='round';c.lineCap='round';
 function ink(fill,stroke,width=1.6){c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
 function oval(x,y,r,s,col,tilt=0,edge=null,w=1.5){c.beginPath();c.ellipse(x,y,r,s,tilt,0,Math.PI*2);ink(col,edge,w)}
 const milk='#fff8df';
 if(color==='red'){
  c.rotate(.23);
  c.beginPath();c.moveTo(0,-9);c.bezierCurveTo(13,-15,18,-3,9,7);c.bezierCurveTo(2,16,-2,16,-9,7);c.bezierCurveTo(-18,-3,-13,-15,0,-9);ink('#de3848',milk,3);
  c.beginPath();c.moveTo(-10,-13);c.quadraticCurveTo(-6,-14,-3,-12);c.quadraticCurveTo(1,-20,3,-12);c.quadraticCurveTo(7,-14,10,-13);c.quadraticCurveTo(8,-9,3,-8);c.quadraticCurveTo(2,-6,0,-5);c.lineTo(-3,-8);c.quadraticCurveTo(-9,-9,-10,-13);ink('#609550',milk,1.9);
  for(const [u,v] of [[-6,-2],[5,-1],[0,6]])oval(u,v,1.6,2,'#ffe38c');
 }else if(color==='blue'){
  c.beginPath();c.moveTo(-11,9);c.bezierCurveTo(-21,9,-19,-4,-11,-4);c.bezierCurveTo(-9,-15,6,-15,8,-6);c.bezierCurveTo(19,-7,22,8,12,9);ink('#fefff6','#4074a1',2);
  c.beginPath();c.moveTo(-12,5);c.quadraticCurveTo(-1,8,12,4);c.lineTo(12,7);c.lineTo(-11,7);ink('#badff2');
  oval(-4,-1,1.6,2.1,'#405777');oval(4,-1,1.6,2.1,'#405777');
 }else if(color==='yellow'){
  for(let k=0;k<5;k++){
   const a=k*Math.PI*.4;oval(Math.sin(a)*8,-Math.cos(a)*8,6.5,7.8,'#fffdf3',a,'#d78232',1.6)
  }oval(0,0,6.8,6.8,'#ffac22',0,milk,2);oval(-1.6,-2.2,2.1,1.7,'#ffee9b');
 }else if(color==='green'){
  c.beginPath();c.moveTo(-1,6);c.quadraticCurveTo(-15,8,-15,-7);c.quadraticCurveTo(-1,-9,-1,6);ink('#a7d65c',milk,2.6);
  c.beginPath();c.moveTo(0,3);c.quadraticCurveTo(-2,-14,14,-13);c.quadraticCurveTo(16,3,0,3);ink('#438558',milk,2.6);
  c.beginPath();c.moveTo(-1,2);c.lineTo(1,2);c.lineTo(1,11);c.lineTo(-1,11);ink('#478652',milk,1.7);
  c.beginPath();c.moveTo(-13,14);c.quadraticCurveTo(0,4,13,14);ink('#f0f6b1',milk,1.7);
 }else{
  c.rotate(-.15);
  c.beginPath();c.moveTo(2,-14);c.bezierCurveTo(-5,-4,3,6,14,4);c.bezierCurveTo(8,19,-14,17,-14,0);c.bezierCurveTo(-14,-8,-7,-15,2,-14);ink('#ffe388',milk,2.5);
  c.beginPath();c.moveTo(10,-13);c.quadraticCurveTo(10,-8,15,-8);c.quadraticCurveTo(10,-7,10,-2);c.quadraticCurveTo(9,-7,4,-8);c.quadraticCurveTo(9,-9,10,-13);ink('#fffddd');
 }
 c.restore()
}
const atlases=new WeakMap(),roof=[234,197,171];
function tint(c,img,car,dir,frame){
 const {color,cap}=car,side=dir==='right';
 const [w,h,,cy,stamp,x,y]=frame,[base,milk,cream]=flavors[color];
 c.clearRect(x,y,w,h);
 c.drawImage(img,x,y,w,h);
 const pixels=c.getImageData(x,y,w,h),data=pixels.data;
 if(!data[((h>>1)*w+(w>>1))*4+3])throw Error('empty vehicle texture');
 const lo=base.indexOf(Math.min(...base)),hi=base.indexOf(Math.max(...base));
 for(let i=0;i<data.length;i+=4){
  if(!data[i+3])continue;
  const y=Math.floor(i/(4*w))+.5;
  const r=data[i],g=data[i+1],b=data[i+2];
  const ratio=norm((data[i+hi]-data[i+lo]-35)/55)*norm((data[i+hi]-93)/58);
  let mask=ratio;
  if(color==='red')mask*=norm((r-g-37)/39);
  if(color==='yellow')mask*=norm((g-b-38)/44);
  if(color==='purple')mask*=norm((b-r-7)/26);
  const blend=norm((cy-y+stamp)/(stamp*2));
  const gloss=.14*blend*blend;
  if(y<h*(side?(cap===6?.15:.32):.39)&&r>181&&g>158&&b>120)mask=0;
  if(mask>.01){
   for(let j=0;j<3;j++){
    const target=milk[j]+(cream[j]-milk[j])*gloss+(data[i+j]-base[j])*.70;
    data[i+j]+=mask*(target-data[i+j]);
   }
  }else if(y<h*(side?.33:.43)&&r>204&&g>167&&b>125){
   const f=norm((r-204)/38)*.52;
   for(let j=0;j<3;j++)data[i+j]+=(cream[j]-roof[j])*f;
  }
 }
 c.putImageData(pixels,x,y);
}

// 首次遇到该座数和朝向才调色，后续直接复用。旧版画布不支持读写像素时改用同款矢量涂装。
export function creamFrame(media,img,car,dir){
  if(!img?.height||!media.cacheCanvas)return null;
  const frame=coords[dir][car.cap];
  if(!frame||img.width!==frame[0]||img.height!==frame[1])return null;
  let atlas=atlases.get(media);
  if(!atlas){atlas=new Map();atlases.set(media,atlas);}
  const color=car.color;
  let entry=atlas.get(color);
  if(entry===null)return null;
  try{
    if(!entry){
      const sheet=media.cacheCanvas(636,474),ctx=sheet?.getContext('2d');
      if(!ctx?.getImageData||!ctx.putImageData){atlas.set(color,null);return null;}
      entry={sheet,ctx,frames:new Map()};atlas.set(color,entry);
    }
    const old=entry.frames.get(frame);
    if(old?.img===img)return old;
    tint(entry.ctx,img,car,dir,frame);
    const result={img,sheet:entry.sheet,x:frame[5],y:frame[6],
      roof:(frame[8]+frame[10])/frame[1],waist:frame[12]/frame[1]};
    entry.frames.set(frame,result);
    return result;
  }catch(error){
    atlas.set(color,null);logGameError('skin.cream',error,{color});
    return null;
  }
}

export function drawLivery(c,car,dir,w,h,tinted=false){
  const [sw,sh,cx,cy,r,,,x,y,rw,rh,a,b,bw,bh]=coords[dir][car.cap];
  const [,milk,cream]=flavors[car.color];
  c.save();c.translate(-w*.5,-h*.5);c.scale(w/sw,h/sh);
  c.globalCompositeOperation='source-atop';
  if(!tinted){
    rect(c,x,y,rw,rh,rh*.33,'rgba('+cream.join(',')+',.46)');
    rect(c,a,b,bw,bh,bh*.32,'rgba('+milk.join(',')+',.77)');
  }
  motif(c,car.color,cx,cy,r);
  c.restore();
}
export function liverySpark(c,design,x,y,r){
  motif(c,design.color,x,y,r);
}

// 伙伴专属车保留原角色头像与颜色。
const paints={
  red:   ['#661146','#eb1d46','#ff9267','#ffcab3','#ff7634','#8c2548','#ffad48','#f73e24'],
  blue:  ['#211262','#1263f2','#25f7ff','#b6f3ff','#81cdff','#27378d','#c1faff','#4282fc'],
  yellow:['#953022','#ffa613','#fffb72','#ffe998','#fff6d8','#8a4025','#ffffff','#ffe1bb'],
  green: ['#103c52','#009b61','#73ffb0','#beffd5','#d78a4c','#246041','#ffe49b','#e48341'],
  purple:['#31115e','#8635d4','#ff82ec','#eac3ff','#bf8aff','#541d80','#efc7ff','#9841c3']
};
const cream='#fff8dd',white='#ffffff',ink='#391d39';
function gradient(c,x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v);
  for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i]);
  return g;
}
function polygon(c,color,p){
  c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath();c.fillStyle=color;c.fill();
}
function glint(c,x,y,r,color=cream){
  polygon(c,color,[x,y-r,x+r*.23,y-r*.24,x+r*.88,y,x+r*.23,y+r*.24,x,y+r,x-r*.23,y+r*.24,x-r*.88,y,x-r*.23,y-r*.24]);
}
function feather(c,x,y,w,h,color){
  c.beginPath();c.moveTo(x,y);
  c.bezierCurveTo(x+w*.1,y-h,x+w*.64,y-h,x+w,y-h*.85);
  c.bezierCurveTo(x+w*.83,y+h*.18,x+w*.21,y+h*.21,x,y);
  c.fillStyle=color;c.fill();
}
// x、y 是头像中心。小棋盘上保留眼睛和鼻尖的留白，水豚保留橘子，狐耳、兔耳分开绘制。
export function mascot(c,color,x,y,w,h,phase=0){
  const fox=color==='red',bear=color==='blue',rabbit=color==='yellow',capy=color==='green',owl=color==='purple';
  const [,,,,fur,,lit,shade]=paints[color];
  const top=rabbit?.23:.12;
  const blink=phase>0&&((phase+({red:.9,blue:1.8,yellow:2.4,green:.4,purple:1.4})[color])%4.6)<.16;
  c.save();c.translate(x,y);c.scale(w*.5,h*.5);
  const body=gradient(c,0,-.64,0,.95,lit,fur,shade);
  c.lineJoin='round';
  function bean(x,y,rx,ry,fill,stroke,width=.062){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=fill;c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
  }
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    if(fox||owl){
      polygon(c,fur,[.26,-.49,.87,-.95,.86,-.23,.72,.04]);
      c.lineWidth=.081;c.strokeStyle=ink;c.stroke();
      polygon(c,fox?'#ffaba6':'#742da0',[.46,-.44,.78,-.79,.76,-.25]);
    }else if(rabbit){
      c.beginPath();c.ellipse(.44,-.47,.224,.55,.36,0,Math.PI*2);
      c.fillStyle=cream;c.fill();c.strokeStyle='#66322c';c.lineWidth=.07;c.stroke();
      c.beginPath();c.ellipse(.47,-.48,.112,.37,.36,0,Math.PI*2);c.fillStyle='#ff8d98';c.fill();
    }else{
      bean(.65,-.51,bear?.30:.21,bear?.38:.25,fur,ink);
      bean(.65,-.51,bear?.17:.11,bear?.23:.14,bear?'#ffaabb':'#8b4733');
    }
    c.restore();
  }
  bean(0,top,.93,rabbit?.70:.79,body,ink,.08);
  if(fox){
    c.beginPath();c.moveTo(-.87,.13);c.quadraticCurveTo(-.58,-.28,0,.32);
    c.quadraticCurveTo(.58,-.28,.87,.13);c.bezierCurveTo(.96,1.08,-.96,1.08,-.87,.13);
    c.fillStyle=cream;c.fill();
  }
  if(capy){
    bean(0,-.68,.26,.30,'#ff9d13','#753624',.052);
    feather(c,.01,-.9,.33,.14,'#53ca66');bean(-.09,-.75,.07,.08,'#ffe58c');
  }
  if(bear||capy)bean(0,.39,.34,.34,bear?'#fff7eb':'#ffe1a1');
  for(const s of [-1,1]){
    const ex=s*(capy?.50:owl?.41:.42),ey=top-(owl?.01:.035);
    if(owl)bean(ex,ey,.42,.56,cream);
    if(!blink){
      const r=owl?.25:.187;
      bean(ex,ey,r,r*1.38,'#24142c');
      bean(ex-.05,ey-.093,r*.36,r*.47,white);
      bean(ex+.044,ey+.112,r*.18,r*.21,'#a77fc1');
    }else{
      c.beginPath();c.moveTo(ex-.13,ey);c.quadraticCurveTo(ex,ey+.10,ex+.13,ey);
      c.strokeStyle=ink;c.lineWidth=.074;c.stroke();
    }
    bean(s*.65,top+.28,.14,.105,capy?'#ed6545':'#ff6b80');
  }
  if(owl)polygon(c,'#ff8c0a',[-.16,.23,0,.16,.16,.23,0,.5]);
  else{
    bean(0,top+.16,capy?.15:.104,.097,rabbit?'#dd5870':ink);
    c.beginPath();c.moveTo(-.18,top+.34);c.quadraticCurveTo(-.09,top+.49,0,top+.28);
    c.quadraticCurveTo(.09,top+.49,.18,top+.34);c.lineWidth=.049;c.strokeStyle=ink;c.stroke();
  }
  if(!rabbit&&!capy)glint(c,0,-.47,.19,owl?'#ffef83':white);
  c.restore();
}
