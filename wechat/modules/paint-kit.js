'use strict';
const {clamp,width}=require("./layout.js");
const {easeOutBack}=require("./effects.js");



const skin={
  red:{base:'#E8544E',line:'#8c2625',name:'红狐',route:'红狐线',symbol:'diamond'},
  blue:{base:'#3B7DD8',line:'#235399',name:'蓝熊',route:'蓝熊线',symbol:'circle'},
  yellow:{base:'#F2B632',line:'#8d5a10',name:'黄兔',route:'黄兔线',symbol:'ears'},
  green:{base:'#4FA86E',line:'#327549',name:'水豚',route:'水豚线',symbol:'leaf'},
  purple:{base:'#8A5CC2',line:'#5C368A',name:'猫头鹰',route:'夜鸮线',symbol:'star'}
};
const warm='#3e2a1e';
const paper='#fff6e3';
const dark='#233a2e';
const forest='#304c39';
const cream='#f2e3c7';
const hint='#746049';
const border='#805c3c';

const themePaper=['#dfcba6','#d9cdac','#d5c59d','#d8b086','#9d9b9f'];
const themeRoad=['#777b74','#767c78','#787b70','#757b7b','#636877'];
const themeAtmosphere=['#ddd0aa','#c3d5bf','#bcc4a0','#f2b78a','#8284a0'];
const titles={tutorial:'调度训练',flow:'轻松班次',standard:'发车调度',rush_boss:'高峰班次'};
const compass={'up':-Math.PI/2,'right':0,'down':Math.PI/2,'left':Math.PI};
function round(c,x,y,w,h,r) {
  c.beginPath();
  c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);
  c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
}
function rect(c,x,y,w,h,r,fill,stroke,line=1) {
  round(c,x,y,w,h,Math.min(r,w/2,h/2));
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke();}
}
function line(c,x1,y1,x2,y2,color,size=1) {
  c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=size;c.lineCap='round';c.stroke();
}
function oval(c,x,y,rx,ry,color) {
  c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,Math.PI*2);c.fillStyle=color;c.fill();
}
function textFont(size,bold,serif=false) {
  return (bold?'700 ':'500 ')+size+'px '+(serif?'"Noto Serif CJK SC", "Songti SC", "SimSun", serif':'"PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif');
}
function label(c,value,x,y,size=13,color=warm,{bold=false,align='left',max,serif=false}={}) {
  c.font=textFont(size,bold,serif);
  c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
  if(max)c.fillText(String(value),x,y,max);else c.fillText(String(value),x,y);
}
const paragraphCache=new WeakMap();
const closingMark=/^[，。、：；！？％‰）〕］｝〉》」』】〙〗’”…,.:;!?%)}\]]/u;
const openingMark=/[（〔［｛〈《「『【〘〖‘“(\[{]$/u;
function paragraphRows(c,text,width) {
  let cache=paragraphCache.get(c);
  if(!cache){cache=new Map();paragraphCache.set(c,cache);}
  const key=c.font+'|'+width+'|'+text;
  if(cache.has(key))return cache.get(key);
  // 句尾标点随前字换行，左括号跟随后字。
  const groups=[];
  for(const token of text.match(/[a-zA-Z0-9]+|./gu)||[]){
    if(closingMark.test(token)&&groups.length>1&&!groups[groups.length-1].trim()){
      const space=groups.pop();groups[groups.length-1]+=space;
    }
    const last=groups.length-1;
    if(last>=0&&(closingMark.test(token)||openingMark.test(groups[last].trimEnd())))groups[last]+=token;
    else groups.push(token);
  }
  const rows=[];
  let row='';
  for(const group of groups){
    const candidate=row+group;
    if(row.trim()&&group.trim()&&c.measureText(candidate.trimEnd()).width>width){
      rows.push(row.trimEnd());row=group.trimStart();
    }else row=candidate.trimStart();
  }
  if(row.trimEnd())rows.push(row.trimEnd());
  if(cache.size>=128)cache.delete(cache.keys().next().value);
  cache.set(key,rows);
  return rows;
}
function lines(c,text,x,y,max,size=12,color=hint,gap=17) {
  let at=0;
  for(const paragraph of String(text).split('\n')) {
    const warning=paragraph.includes('中断')||paragraph.includes('失去金冠');
    c.font=textFont(size,warning);
    for(const row of paragraphRows(c,paragraph,max))
      label(c,row,x,y+at++*gap,size,warning?'#B83731':color,{bold:warning,max});
  }
  return at*gap;
}
function art(c,media,key) {return media(key);}
function cover(c,img,x,y,w,h) {
  if(!img?.width||!img.height)return false;
  const scale=Math.max(w/img.width,h/img.height);
  const sw=w/scale,sh=h/scale;
  c.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,x,y,w,h);
  return true;
}
function contain(c,img,x,y,w,h) {
  if(!img?.width||!img.height)return false;
  const scale=Math.min(w/img.width,h/img.height);
  const ww=img.width*scale,hh=img.height*scale;
  c.drawImage(img,x+(w-ww)/2,y+(h-hh)/2,ww,hh);
  return true;
}
function badgeMark(c,key,x,y,r,ink=paper) {
  c.save();c.translate(x,y);c.fillStyle=ink;c.strokeStyle=ink;c.lineWidth=r*.32;
  const type=skin[key]?.symbol;
  c.beginPath();
  if(type==='circle')c.arc(0,0,r*.82,0,Math.PI*2);
  if(type==='diamond'){c.moveTo(0,-r);c.lineTo(r,0);c.lineTo(0,r);c.lineTo(-r,0);c.closePath();}
  if(type==='leaf'){c.ellipse(0,0,r*.64,r,Math.PI/4,0,Math.PI*2);}
  if(type==='ears'){oval(c,-r*.43,0,r*.26,r,ink);oval(c,r*.43,0,r*.26,r,ink);}
  if(type==='star'){
    for(let i=0;i<8;i++){const a=i*Math.PI/4-Math.PI/2,rr=i%2?r*.39:r;i?c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):c.moveTo(0,-r);}
    c.closePath();
  }
  if(type!=='ears')c.fill();
  c.restore();
}
function arrow(c,x,y,dir,scale,color) {
  c.save();c.translate(x,y);c.rotate(compass[dir]);
  c.beginPath();c.moveTo(-scale,0);c.lineTo(scale*.75,0);
  c.moveTo(scale*.20,-scale*.55);c.lineTo(scale*.82,0);c.lineTo(scale*.20,scale*.55);
  c.strokeStyle=color;c.lineWidth=Math.max(1,scale*.25);c.lineCap='round';c.lineJoin='round';c.stroke();c.restore();
}
function pictogram(c,key,x,y,color=warm,size=10) {
  c.save();c.translate(x,y);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=1.45;c.lineJoin='round';c.lineCap='round';
  c.beginPath();
  if(key==='lock') {
    c.roundRect?.(-.57*size,-size*.08,1.14*size,.84*size,2);
    if(!c.roundRect)c.rect(-.57*size,-size*.08,1.14*size,.84*size);
    c.fill();c.beginPath();c.arc(0,-size*.12,size*.38,Math.PI,2*Math.PI);c.stroke();
    oval(c,0,size*.32,size*.1,size*.16,paper);
  } else if(key==='ticket') {
    c.moveTo(-size,-size*.48);c.lineTo(size,-size*.48);c.lineTo(size,size*.48);c.lineTo(-size,size*.48);c.closePath();c.stroke();
    line(c,0,-size*.24,0,size*.24,color,1.4);
  } else if(key==='sound') {
    c.moveTo(-size,-size*.27);c.lineTo(-size*.56,-size*.27);c.lineTo(-size*.04,-size*.67);
    c.lineTo(-size*.04,size*.67);c.lineTo(-size*.56,size*.27);c.lineTo(-size,size*.27);c.closePath();c.fill();
    c.beginPath();c.arc(-size*.06,0,size*.5,-.81,.81);c.stroke();c.beginPath();c.arc(-size*.06,0,size*.85,-.81,.81);c.stroke();
  } else if(key==='map') {
    c.moveTo(-size,-.68*size);c.lineTo(-.34*size,-.42*size);c.lineTo(.34*size,-.68*size);c.lineTo(size,-.42*size);
    c.lineTo(size,.65*size);c.lineTo(.34*size,.39*size);c.lineTo(-.34*size,.65*size);c.lineTo(-size,.39*size);c.closePath();c.stroke();
    line(c,-.34*size,-.42*size,-.34*size,.65*size,color);line(c,.34*size,-.68*size,.34*size,.39*size,color);
  } else if(key==='undo') {
    c.arc(0,.12*size,.57*size,Math.PI*1.1,Math.PI*2.63);c.stroke();line(c,-.69*size,-.33*size,-.64*size,.03*size,color);line(c,-.69*size,-.33*size,-.33*size,-.26*size,color);
  } else if(key==='shuffle') {
    line(c,-size*.8,-size*.42,size*.65,size*.42,color);line(c,-size*.8,size*.42,size*.65,-size*.42,color);
    line(c,size*.65,-size*.42,size*.22,-size*.55,color);line(c,size*.65,size*.42,size*.31,size*.55,color);
  } else if(key==='magnet') {
    c.arc(0,-size*.05,size*.54,0,Math.PI);c.lineTo(-size*.54,-size*.64);c.moveTo(size*.54,-size*.05);c.lineTo(size*.54,-size*.64);c.stroke();
    line(c,-size*.54,-size*.64,-size*.54,-size*.38,'#ac4b35',2.6);line(c,size*.54,-size*.64,size*.54,-size*.38,'#395e6d',2.6);
  } else if(key==='close') {
    line(c,-size*.48,-size*.48,size*.48,size*.48,color,1.8);line(c,-size*.48,size*.48,size*.48,-size*.48,color,1.8);
  } else if(key==='back') {
    arrow(c,0,0,'left',size*.82,color);
  } else if(key==='play') {
    c.moveTo(-size*.32,-size*.55);c.lineTo(size*.6,0);c.lineTo(-size*.32,size*.55);c.closePath();c.fill();
  } else if(key==='clue') {
    c.arc(0,-size*.23,size*.38,Math.PI*.92,Math.PI*2.42);c.lineTo(0,size*.13);c.stroke();
    oval(c,0,size*.49,size*.11,size*.11,color);
  } else if(key==='crown') {
    c.moveTo(-size*.9,-size*.44);c.lineTo(-size*.44,0);c.lineTo(0,-size*.65);c.lineTo(size*.44,0);
    c.lineTo(size*.9,-size*.44);c.lineTo(size*.64,size*.57);c.lineTo(-size*.64,size*.57);c.closePath();c.fill();
  } else if(key==='video') {
    rect(c,-size,-size*.64,size*2,size*1.28,2,null,color,1);
    pictogram(c,'play',0,0,color,size*.66);
  }
  c.restore();
}
function wood(c,x,y,w,h,r=10) {
  rect(c,x,y+3,w,h,r,'#39271b63');
  rect(c,x,y,w,h,r,'#bc8850','#69492e',1.25);
  rect(c,x+4,y+4,w-8,h-8,Math.max(3,r-3),'#f6e4bc','#835c38',.8);
}
function woodTexture(c,img,x,y,w,h) {
  if(!img?.width||!img.height)return false;
  const sx=Math.min(24,img.width/3),sy=Math.min(19,img.height/3);
  const dx=Math.min(10,w/3),dy=Math.min(8,h/3);
  const sourceX=[0,sx,img.width-sx,img.width],sourceY=[0,sy,img.height-sy,img.height];
  const col=[x,x+dx,x+w-dx,x+w],row=[y,y+dy,y+h-dy,y+h];
  for(let iy=0;iy<3;iy++)for(let ix=0;ix<3;ix++)
    c.drawImage(img,sourceX[ix],sourceY[iy],sourceX[ix+1]-sourceX[ix],sourceY[iy+1]-sourceY[iy],
      col[ix],row[iy],col[ix+1]-col[ix],row[iy+1]-row[iy]);
  return true;
}
function pressScale(hits,action,value) {
  if(!action||hits.reduce)return 1;
  if(hits.press?.action===action&&hits.press.value===value)return .94;
  const r=hits.release;
  if(r?.action!==action||r.value!==value)return 1;
  const u=clamp((hits.t-r.at)/146);
  return .94+.06*easeOutBack(u);
}
function button(c,hits,text,x,y,w,h,action,value,kind='cream',icon) {
  const main=kind==='main', muted=kind==='silent', hot=kind==='hot';
  const ink=main?'#fff8e7':muted?'#877a66':warm;
  const scale=pressScale(hits,action,value);
  c.save();c.translate(x+w/2,y+h/2);c.scale(scale,scale);c.translate(-x-w/2,-y-h/2);
  rect(c,x,y+2,w,h,8,main?'#253629':'#7858326b');
  const hasTexture=woodTexture(c,hits.media?.('props/wood.webp'),x,y,w,h);
  if(!hasTexture)rect(c,x,y,w,h,8,main?'#35724f':muted?'#e7dec9':hot?'#e8bd75':'#fff1d5',main?'#264631':border,1.12);
  if(main||muted||hot)rect(c,x+2,y+3,w-4,h-6,5,main?'#36724fee':muted?'#e7dec9cb':'#eac77ed1',main?'#2b512e':null,.8);
  line(c,x+9,y+4,x+w-9,y+4,main?'#73a77a':'#fff9e8',.6);
  if(icon)pictogram(c,icon,text?x+15:x+w/2,y+h/2,ink,8);
  if(text)label(c,text,x+w/2+(icon?6:0),y+h/2,h<=31?10.8:12.4,ink,{align:'center',bold:true,max:w-(icon?21:9)});
  c.restore();
  if(action)hits.push({x,y,w,h,action,value});
}
function hitList(v) {
  const hits=[];
  Object.assign(hits,{media:v.media,press:v.press,release:v.release,reduce:v.reduce,t:v.t});
  return hits;
}

function speech(c,x,y,text,w=135) {
  const left=clamp(x-w/2,8,367-w);
  rect(c,left,y,w,21,6,'#fff5dd','#9b6b46',.85);
  label(c,text,left+w/2,y+10.5,9.8,warm,{align:'center',bold:true,max:w-12});
}


module.exports={skin,warm,paper,forest,cream,hint,themePaper,themeRoad,themeAtmosphere,titles,round,rect,line,oval,label,lines,art,cover,contain,badgeMark,arrow,pictogram,wood,pressScale,button,hitList,speech};
