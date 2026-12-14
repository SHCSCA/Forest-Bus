import {line,oval,rect,round} from './paint-kit.mjs';

// 坐标以原车九幅素材为基准。车顶、窗间、腰身、轮毂分别绘制，车窗及玻璃边框保留。
const cars={
  2:{
    side:[160,118,23,11,110,34,9,76,135,26,78,39,119,103,14],
    up:[101,160,12,10,77,67,10,114,81,27,17,84,126],
    down:[115,160,22,10,71,63,14,113,87,29,29,85,128]
  },
  4:{
    side:[175,96,10,5,151,26,6,59,149,26,85,39,137,83,14],
    up:[110,175,11,7,90,71,8,116,94,34,15,96,137],
    down:[121,175,15,7,91,70,14,116,93,39,29,93,144]
  },
  6:{
    side:[273,165,17,13,231,31,8,122,222,29,139,60,220,146,18],
    up:[165,295,24,13,117,95,10,224,145,40,24,141,244],
    down:[165,257,27,14,111,80,21,199,123,29,40,125,215]
  }
};
// 珐琅深色、宝石主色、极光、邮车浅色、毛色、暗部描边。
const paints={
  red:   ['#661146','#eb1d46','#ff9267','#ffcab3','#ff7634','#8c2548','#ffad48','#f73e24'],
  blue:  ['#211262','#1263f2','#25f7ff','#b6f3ff','#81cdff','#27378d','#c1faff','#4282fc'],
  yellow:['#953022','#ffa613','#fffb72','#ffe998','#fff6d8','#8a4025','#ffffff','#ffe1bb'],
  green: ['#103c52','#009b61','#73ffb0','#beffd5','#d78a4c','#246041','#ffe49b','#e48341'],
  purple:['#31115e','#8635d4','#ff82ec','#eac3ff','#bf8aff','#541d80','#efc7ff','#9841c3']
};
const cream='#fff8dd',white='#ffffff',gold='#ffce61',ink='#391d39';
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
function jewel(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r,r);
  const p=[0,-1,.31,-.38,.97,-.29,.48,.21,.59,.9,0,.58,-.59,.9,-.48,.21,-.97,-.29,-.31,-.38];
  polygon(c,gradient(c,0,-1,0,1,white,'#fff06b','#ff9a1a'),p);
  c.lineJoin='round';c.lineWidth=.105;c.strokeStyle='#a34918';c.stroke();
  polygon(c,'#fffbd2',[-.94,-.29,-.31,-.38,0,-1,0,.04]);
  polygon(c,'#ffc31a',[0,.04,.97,-.29,.48,.21,.59,.9]);
  glint(c,0,-.05,.39,white);c.restore();
}
function crescent(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r,r);
  c.beginPath();c.arc(0,0,1,-1.37,.66,true);
  c.bezierCurveTo(-.43,.77,-.68,-.54,.20,-.98);
  c.fillStyle=gradient(c,0,-1,0,1,white,'#fff5a7','#ffc343');c.fill();
  glint(c,.51,-.22,.53,white);c.restore();
}
function heart(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r,r);
  c.beginPath();c.moveTo(0,.93);c.bezierCurveTo(-2.2,-.52,-.68,-1.4,0,-.49);
  c.bezierCurveTo(.7,-1.4,2.2,-.52,0,.93);
  c.fillStyle='#fb3f65';c.fill();oval(c,-.47,-.39,.19,.13,'#ffced4');c.restore();
}
function letter(c,x,y,r,edge){
  c.save();c.translate(x,y);c.scale(r,r);
  rect(c,-1,-.68,2,1.36,.20,'#ffda9d',edge,.13);
  polygon(c,cream,[-.93,.53,0,-.09,.93,.53]);
  polygon(c,white,[-.96,-.54,.96,-.54,0,.16]);
  for(const s of [-1,1])line(c,0,.16,s*.95,-.54,edge,.07);
  heart(c,0,.11,.41);c.restore();
}
export function liverySpark(c,design,x,y,r){
  if(design.series==='trail')letter(c,x,y,r,paints[design.color][5]);
  else{glint(c,x,y,r*1.22,gold);glint(c,x,y,r*.76,white);}
}
function feather(c,x,y,w,h,color){
  c.beginPath();c.moveTo(x,y);
  c.bezierCurveTo(x+w*.1,y-h,x+w*.64,y-h,x+w,y-h*.85);
  c.bezierCurveTo(x+w*.83,y+h*.18,x+w*.21,y+h*.21,x,y);
  c.fillStyle=color;c.fill();
}
function blossom(c,color,x,y,r){
  const dark=paints[color][5];
  c.save();c.translate(x,y);c.scale(r,r);
  if(color==='red'){
    polygon(c,'#ea2936',[0,-1,.24,-.47,.49,-.65,.42,-.11,.84,-.37,.77,-.09,1,.03,.49,.46,.58,.65,0,.55,-.58,.65,-.49,.46,-1,.03,-.77,-.09,-.84,-.37,-.42,-.11,-.49,-.65,-.24,-.47]);
    line(c,0,.31,0,.92,dark,.13);line(c,0,-.4,0,.36,gold,.11);
  }else if(color==='blue'){
    c.beginPath();c.moveTo(-.98,.34);c.bezierCurveTo(-.1,.35,-.18,-1.38,.86,-.53);
    c.bezierCurveTo(.11,-.63,-.04,.69,.9,.26);c.quadraticCurveTo(.43,1.04,-.98,.34);
    c.fillStyle='#1b69d6';c.fill();oval(c,.56,-.1,.18,.18,'#15c8e9');oval(c,-.61,-.53,.15,.15,dark);
  }else if(color==='yellow'){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;c.beginPath();c.ellipse(.64*Math.cos(a),.64*Math.sin(a),.34,.23,a,0,Math.PI*2);
      c.fillStyle=i%2?'#f49c14':'#ffcb19';c.fill();
    }
    oval(c,0,0,.47,.47,dark);oval(c,-.11,-.11,.13,.13,gold);
  }else if(color==='green'){
    line(c,0,.8,0,-.2,dark,.14);
    feather(c,0,.12,-.93,.76,'#08834d');feather(c,0,-.13,.86,.79,'#4bbf50');
  }else{
    feather(c,.15,-.33,-.76,.57,'#30874f');
    for(let j=-1;j<=1;j++)for(let i=0;i<4-Math.abs(j);i++)
      oval(c,j*.49+(i%2?.1:-.1),-.27+i*.3-j*.05,.24-i*.02,.20,i%2?'#bb71f2':'#802fb9');
  }
  c.restore();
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

// 共用一幅铺满车身的底漆，叠加金色弧线、极光和月亮。车顶与车身分别裁切到原车蒙皮。
function enamel(c,color,night,w,h,t){
  const [deep,main,light,pastel,,dark]=paints[color];
  c.fillStyle=night?gradient(c,0,0,w,h,deep,main,light,main,deep):gradient(c,0,0,0,h,white,pastel,light);
  c.fillRect(0,0,w,h);
  if(night){
    const drift=Math.sin(t*1.42)*.13;
    c.fillStyle=gradient(c,0,0,0,h,deep,main);c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w,h*.52);
    c.bezierCurveTo(w*.67,h*(.02+drift),w*.28,h*(1+drift),0,h*.51);c.closePath();c.fill();
    c.beginPath();c.moveTo(0,h*.79);
    c.bezierCurveTo(w*.31,h*(.21-drift),w*.64,h*(1.28+drift),w,h*.51);
    c.lineTo(w,h);c.lineTo(0,h);c.fillStyle=deep+'91';c.fill();
    c.strokeStyle=gold;c.lineWidth=Math.min(2.5,h*.057);c.stroke();
    c.fillStyle=gradient(c,0,0,0,h*.48,light+'aa',main+'00');
    c.fillRect(0,0,w,h*.47);
    for(let i=0;i<7;i++){
      const x=w*(i+.5)/7,y=h*(.19+(i*7%5)*.14),size=Math.min(h*.18,w*.057);
      if(i%2===0)glint(c,x,y,size*(.95+.30*Math.sin(t*3+i)),i%3?white:'#fff087');
      else oval(c,x,y,size*.32,size*.32,cream);
    }
  }else{
    c.fillStyle=main;c.fillRect(0,h*.43,w,h*.57);
    c.beginPath();c.moveTo(0,h*.21);
    for(let i=0;i<5;i++)c.quadraticCurveTo((i+.5)*w/5,h*.84,(i+1)*w/5,h*.21);
    c.lineTo(w,0);c.lineTo(0,0);c.fillStyle=cream;c.fill();
    line(c,0,h*.83,w,h*.83,pastel,h*.11);
    line(c,0,h*.95,w,h*.95,dark,h*.06);
  }
}
function roof(c,color,night,x,y,w,h,t,side,plate){
  const [,,,pastel,,border]=paints[color];
  c.save();c.translate(x,y);
  const r=Math.min(h*.35,w*.20);
  round(c,0,0,w,h,r);c.clip();enamel(c,color,night,w,h,t);
  const cy=h*.55;
  if(night){
    if(side){
      crescent(c,w*.85,cy,h*.39);
      glint(c,w*.13,h*.49,h*.40,cream);
      if(!plate){
        for(const s of [-1,1]){
          feather(c,w*.5,h*.49,s*w*.24,h*.34,'#fff8ed');
          feather(c,w*.5,h*.65,s*w*.18,h*.23,gold);
        }
        jewel(c,w*.50,h*.50,h*.475);
      }
    }else if(plate){
      crescent(c,w*.46,h*.67,h*.29);
      for(const s of [-1,1])glint(c,w*(.5+s*.325),h*.75,h*.13,white);
    }else{
      glint(c,w*.11,h*.41,h*.115,gold);
      glint(c,w*.86,h*.61,h*.15,gold);
      mascot(c,color,w*.5,h*.53,Math.min(w*.79,h*1.11),h*.92,t);
    }
  }else if(side){
    if(!plate){
      for(const s of [-1,1]){
        feather(c,w*.5,h*.47,w*.40*s,h*.31,white);
        feather(c,w*.5,h*.65,w*.32*s,h*.22,pastel);
      }
      const rr=h*.47;
      oval(c,w*.5,h*.5,rr,rr,white);
      blossom(c,color,w*.5,h*.5,rr*.9);
    }
    for(const u of [.14,.86]){
      if(plate){
        oval(c,w*u,cy,h*.35,h*.35,cream);
        blossom(c,color,w*u,cy,h*.30);
      }else heart(c,w*u,h*.52,h*.33);
    }
  }else{
    const rr=Math.min(w,h)*(plate?.6:1),my=h*(plate?.70:.50);
    oval(c,w*.5,my,rr*.46,rr*.46,white);
    oval(c,w*.5,my,rr*.41,rr*.41,cream);
    blossom(c,color,w*.50,my,rr*.38);
    for(const s of [-1,1])heart(c,w*(.5+s*.37),h*.72,rr*.115);
  }
  round(c,0,0,w,h,r);c.strokeStyle=night?gold:border;c.lineWidth=Math.min(5,h*.11);c.stroke();
  line(c,r*.84,2,w-r*.84,2,'#ffffffac',1.55);
  c.restore();
}

function stripe(c,night,color,x,y,w,h,t){
  const [deep,main,,pastel,,edge]=paints[color];
  c.save();c.translate(x,y);
  round(c,0,0,w,h,h*.33);c.clip();
  if(night){
    c.fillStyle=gradient(c,0,0,w,h,main,deep,main,deep,main);c.fillRect(0,0,w,h);
    for(let i=0;i<7;i++)glint(c,(i+.5)*w/7,h*.5,h*(.41+.095*Math.sin(t*3+i)),i%2?gold:white);
    for(const pos of [.05,.95])line(c,0,h*pos,w,h*pos,gold,h*.17);
  }else{
    c.fillStyle=cream;c.fillRect(0,0,w,h);
    const step=Math.max(h*2.2,w/12);
    for(let x=0;x<w;x+=step)polygon(c,Math.round(x/step)%2?main:edge,[x,0,x+h*.88,0,x+h*.17,h,x-h*.71,h]);
    line(c,0,0,w,0,pastel,h*.16);
  }
  c.restore();
}

function wheel(c,color,x,y,r,night,t){
  const [deep,main]=paints[color];
  oval(c,x,y,r,r,deep);oval(c,x,y,r*.81,r*.81,night?gold:cream);
  if(night){
    const size=r*.62;oval(c,x,y,size,size,main);
    glint(c,x,y,size*(.89+.18*Math.sin(t*4)),white);
  }else heart(c,x,y,r*.56);
}
function sidePanel(c,color,night,cap,spec,t){
  const [, , , , , ,x,y,w,h,mid,a,b,wy,r]=spec;
  const dark=paints[color][5];
  c.save();c.translate(x,y);
  const left=a-x,right=b-x,offset=mid-x;
  c.beginPath();c.moveTo(0,1);c.lineTo(w,1);c.lineTo(w,h);
  c.lineTo(right+r+3,h);c.arc(right,wy-y,r+3,0,Math.PI,true);
  c.lineTo(right-r-3,h);c.lineTo(left+r+3,h);c.arc(left,wy-y,r+3,0,Math.PI,true);
  c.lineTo(left-r-3,h);c.lineTo(0,h);c.closePath();c.clip();
  enamel(c,color,night,w,h,t);
  if(night){
    line(c,1,2,w-1,2,gold,2);
    line(c,1,h-1,w-1,h-1,gold,2);
    for(const s of [-1,1]){
      feather(c,offset+s*h*.43,h*.57,s*h*.49,h*.27,cream);
      glint(c,offset+s*h*.96,h*.34,h*.21,gold);
    }
  }else{
    stripe(c,false,color,0,0,w,Math.min(9,h*.34),t);
  }
  c.restore();
  // 外框不越过车窗和轮胎。图案盖满两轮间的金属板，短屏时也能从下半车身识别。
  const mh=h+6,mw=Math.min(b-a-r*2-4,mh*1.45),cy=y+h*.50;
  if(night){
    mascot(c,color,mid,cy-1.5,mw,mh,t);
  }else{
    const span=Math.min((b-a-r*2-4)*.5,h*1.42);
    for(const s of [-1,1])feather(c,mid,cy+h*.17,span*s,h*.4,cream);
    letter(c,mid,cy,h*.61,dark);
  }
  if(cap===6)stripe(c,night,color,12,78,232,12,t);
  for(const xx of [a,b])wheel(c,color,xx,wy,r*.69,night,t);
}

function endPanel(c,color,night,cap,spec,up,t,plate){
  const [sw,,,,,,x,y,w,h,l,r,sy]=spec;
  const [deep,,,,,edge]=paints[color],cx=sw*.5;
  c.save();c.translate(x,y);
  round(c,0,0,w,h,Math.min(h*.23,w*.15));c.clip();enamel(c,color,night,w,h,t);
  line(c,0,1,w,1,night?gold:edge,2);
  line(c,0,h-1,w,h-1,night?gold:edge,2);
  c.restore();
  if(cap===6)stripe(c,night,color,19,up?160:139,127,13,t);
  for(const xx of [l,r]){
    if(up){
      rect(c,xx-5,sy-9,10,18,4,deep,gold,1.5);
      oval(c,xx,sy-2,3,5,'#ff8085');
    }else{
      oval(c,xx,sy,10,10,deep);oval(c,xx,sy,8,8,gold);
      if(night)glint(c,xx,sy,7,white);else heart(c,xx,sy,5);
    }
  }
  if(night){
    if(plate)mascot(c,color,cx,y+h*.50,Math.min(r-l-(up?8:16),(h+8)*1.31),h+8,t);
    else crescent(c,cx,y+h*.50,h*.41);
  }else letter(c,cx,y+h*.50,h*.56,edge);
}

export function drawLivery(c,design,cap,dir,w,h,phase=0,plate=false){
  const side=dir==='right'||dir==='left',night=design.series==='night',color=design.color;
  const spec=cars[cap][side?'side':dir];
  const [sw,sh,x,y,rw,rh]=spec;
  c.save();c.translate(-w*.5,-h*.5);c.scale(w/sw,h/sh);
  c.globalCompositeOperation='source-atop';
  roof(c,color,night,x,y,rw,rh,phase,side,plate);
  if(side)sidePanel(c,color,night,cap,spec,phase);
  else endPanel(c,color,night,cap,spec,dir==='up',phase,plate);
  c.restore();
}
