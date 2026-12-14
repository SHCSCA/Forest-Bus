import {round,rect,oval,line} from './paint-kit.mjs';
import {bus} from './paint-sprites.mjs';
import {jointCrest} from './joint-crest.mjs';
import {storyToken} from './story-motion.mjs';
import {vehicleArtwork} from './skins.mjs';
import {liverySpark} from './coach-livery.mjs';
import {creamPuff,sugarHeart,sugarBerry} from './coach-effects.mjs';

// 预览和实局共用精灵、尾迹和配色。所有坐标都取自车的实时路径，不修改车的包围盒。
function blend(c,x,y,u,v,colors){
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
  return g;
}
function star(c,x,y,r,color){
  c.save();c.translate(x,y);c.beginPath();
  for(let i=0;i<10;i++){
    const a=i*Math.PI*.2,k=r*(i%2?.48:1);
    c.lineTo(Math.sin(a)*k,-Math.cos(a)*k);
  }
  c.closePath();c.lineJoin='round';c.strokeStyle='#9c4e60';c.lineWidth=r*.23;c.stroke();
  c.fillStyle=color;c.fill();oval(c,-r*.15,-r*.23,r*.13,r*.15,'#fff');c.restore();
}
function wings(c,x,y,r,t){
  for(const s of [-1,1]){
    c.save();c.translate(x,y);c.scale(s*r,r);
    c.rotate(-.24+.34*Math.sin(t*13));
    c.beginPath();c.moveTo(.46,.1);c.bezierCurveTo(1.34,.05,1.76,-1.21,1.85,-.86);
    c.quadraticCurveTo(1.95,-.52,1.39,-.12);c.quadraticCurveTo(2,-.29,1.63,.12);
    c.quadraticCurveTo(1.4,.39,1.08,.34);c.quadraticCurveTo(1.42,.55,1.04,.58);
    c.quadraticCurveTo(.55,.64,.46,.1);
    c.fillStyle=blend(c,1,-.5,1,.59,['#fff','#ffe29c']);
    c.strokeStyle='#bd7049';c.lineWidth=.065;c.fill();c.stroke();c.restore();
  }
}
function charm(c,d,x,y,r,t){
  c.save();c.translate(x,y);c.rotate(-.19+.2*Math.cos(t*3));
  if(d.series==='trail'){wings(c,0,0,r,t);liverySpark(c,d,0,0,r);}
  else{
    creamPuff(c,0,0,r);
    sugarBerry(c,0,-r*.67,r*.74,d.color==='purple'||d.color==='blue');
    const wink=t>0&&t%2.7<.17;
    for(const s of [-1,1]){
      oval(c,s*r*.34,0,r*.088,r*(wink?.036:.135),'#502139');
      oval(c,s*r*.53,r*.20,r*.13,r*.074,'#ffa6a6');
    }
    c.beginPath();c.arc(0,r*.08,r*.123,0,Math.PI);c.lineWidth=r*.052;c.strokeStyle='#502139';c.stroke();
  }
  c.restore();
}

function daisy(c,x,y,r,angle){
  c.save();c.translate(x,y);c.rotate(angle);
  for(let i=0;i<6;i++){
    oval(c,0,-r*.61,r*.35,r*.52,'#da945b99');
    oval(c,0,-r*.62,r*.32,r*.44,'#fffcf2');
    c.rotate(Math.PI/3);
  }
  oval(c,0,0,r*.38,r*.38,'#efa430');oval(c,-.06*r,-.09*r,.26*r,.24*r,'#ffdf66');c.restore();
}
function petals(c,path,amount,t,out){
  c.save();
  for(let i=1;i<path.length;i++){
    const p=path[i],prev=path[i-1],f=1-i/path.length;
    c.globalAlpha=amount*f*(out?.95:.53);
    c.lineCap='round';
    line(c,prev.x,prev.y,p.x,p.y,'#ffca7799',10*f);
    line(c,prev.x,prev.y,p.x,p.y,'#fff8d6',3*f);
    if(i%2===0){
      const y=p.y+(i%4?1:-1)*(3+5*Math.cos(i+t*6)),r=(3+3*f)*(out?1:.64);
      if(i%6===0)sugarHeart(c,p.x,y,r);
      else if(i%6===2)daisy(c,p.x,y,r,t*2+i);
      else star(c,p.x,y,r,'#ffdd60');
    }
  }
  c.restore();
}
function storyTrail(c,color,path,amount,t,out){
  const tint={red:'#ff8093',blue:'#89e5ff',green:'#b5dc67',purple:'#b988ff'}[color];
  c.save();c.lineCap='round';
  for(let i=1;i<path.length;i++){
    const u=i/path.length,a=path[i-1],p=path[i],size=1-u;
    c.globalAlpha=amount*size*(out?1:.54);
    if(color!=='blue'){
      line(c,a.x,a.y,p.x,p.y,tint,7*size);
      line(c,a.x,a.y,p.x,p.y,'#fff7d2',2*size);
    }
    if(i%3!==2)continue;
    const lift=color==='blue'?-u*25:color==='green'?-12*Math.abs(Math.sin(u*7+t*4)):Math.sin(i+t*4)*9;
    const r=(3.9+3.9*size)*(out?1:.65);
    if(color==='purple')line(c,p.x,p.y+lift,p.x+8,p.y+lift-4,'#fff3bb',1.2);
    storyToken(c,color,p.x,p.y+lift,r,t+i);
    if(color==='blue')storyToken(c,color,p.x-4,p.y+lift-10,r*.42,t);
  }
  c.restore();
}
export function paradeTrail(c,d,clip,v,stage,now){
  const sec=now/1000,age=now-clip.begin,out=clip.kind==='out';
  if(age<35||(!out&&d.series!=='night'))return;
  const p=clip.point(now,stage),end=out?1:Math.min(1,(1-p.u)*5);
  const amount=Math.min(1,(age-35)/100)*end;
  if(amount<=0)return;
  const path=[],n=d.story?16:7;
  for(let i=0;i<=n;i++){
    const u=i/n,at=now-15-i*14;
    if(at<clip.begin)break;
    const a=clip.point(at,stage),speed=Math.hypot(a.dx,a.dy)||1;
    const back=v.cap===6?23:18;
    path.push({x:a.x-a.dx*back/speed,y:a.y+6-a.dy*back/speed+u*6*Math.sin(u*5+sec*7)});
  }
  if(path.length<2)return;
  if(d.bunny){petals(c,path,amount,sec,out);return;}
  if(d.story){storyTrail(c,d.color,path,amount,sec,out);return;}
  c.save();c.globalAlpha=amount;
  for(let i=1;i<path.length;i+=2){
    const q=path[i];c.globalAlpha=amount*(1-i/12);
    if(d.series==='trail')liverySpark(c,d,q.x,q.y+Math.cos(sec*8+i)*6,5);
    else sugarHeart(c,q.x,q.y-3-i*2+Math.sin(sec*8+i)*4,6-i*.35);
  }
  if(out&&path.length>3){
    const q=path[Math.min(path.length-1,3)];
    c.globalAlpha=amount;
    charm(c,d,q.x,q.y-15+Math.sin(sec*9)*4,8,sec);
  }
  c.restore();
}
export function boardingSpark(c,d,x,y,age){
  const f=age/540;
  if(!(f>=0&&f<1)||d.series==='trail')return;
  c.save();c.globalAlpha=(1-f*f)*.94;
  for(const i of [-1,1]){
    const u=x+i*(13+15*f),v=y+12-20*Math.sin(f*1.65);
    if(d.bunny){
      if(i<0)daisy(c,u,v,5-f*2,f*3);
      else sugarHeart(c,u,v,4.8-f);
    }else if(d.story)storyToken(c,d.color,u,v,5.3-f*2,f);
    else sugarHeart(c,u,v,4.4-f);
  }
  c.restore();
}
function sky(c,d,w,h,t,small){
  const sweet=d.series==='dessert';
  const bg=sweet?['#fda7bb','#ffdac3','#ffedbe']:['#7dd6e8','#fff4be','#8cc689'];
  c.fillStyle=blend(c,0,0,w*.24,h*1.14,bg);c.fillRect(0,0,w,h);
  const scale=h/130;
  for(let k=0;k<2;k++)for(let i=0;i<9;i++){
    const x=w*(1.2-((i/9+t*(.04+.056*k))%1)*1.4),y=h*(.94+k*.084+.059*Math.sin(i*6.8));
    oval(c,x,y,w*.13,h*.158,sweet?(k?'#fda2b6':'#fff6df'):k?'#6fc594':'#a3d38c');
  }
  for(let i=0;i<5;i++){
    const x=w*(1.16-((i*.24+t*.06)%1)*1.32),y=h*(.10+.20*(i%3));
    creamPuff(c,x,y,h*.133);
    if(sweet)sugarHeart(c,x+19*scale,y-3*scale,h*.046);
  }
}
function meadow(c,media,d,w,h,t,ms,model){
  const small=w<140,cap=model?.cap??4,dir=model?.dir??'right';
  const a=Math.min(h,w*.54),s=a/130;
  const skyColors={red:['#f596a6','#ffdfcd','#ffeed2'],blue:['#6dc5ed','#bdedff','#f1feff'],
    green:['#9adbc2','#fff1bd','#fcffc5'],purple:['#7356aa','#bc99dd','#ffd7ed']};
  c.fillStyle=blend(c,0,0,w*.1,h,skyColors[d.color]??['#f9b8b6','#ffe8c6','#fffbdd']);c.fillRect(0,0,w,h);
  for(let i=0;i<8;i++){
    const x=w*(1.25-((i/8+t*.015)%1)*1.5),y=h*(.46+.15*Math.sin(i*8));
    const cloud=d.color==='purple'?'#ebd2ff':d.color==='blue'?'#f7feff':'#fff7e6';
    oval(c,x,y,w*.152,h*.18,cloud);
    oval(c,x,y+h*.16,w*.175,h*.23,cloud);
  }
  for(let i=0;i<16;i++){
    const x=w*(.02+((i*.624+t*.026)%1)*.96),y=h*(.06+(i*.395%1)*.47);
    const size=(1+.36*Math.sin(t*3+i))*s;
    if(i%3)oval(c,x,y,size*1.45,size*1.45,'#fff');
    else star(c,x,y,size*3.1,'#fff7b1');
  }
  const hills=({purple:['#be93cd','#a37bc3','#f0d4f7'],blue:['#aedcf5','#97c7ef','#ddf5ff'],
    red:['#f4bdac','#f0a098','#ffe6cf']})[d.color]??['#bcd8a8','#9fcab0','#fce2ad'];
  for(const k of [-1,1])oval(c,w*(.5+k*.43),h*.95,w*.61,h*.36,hills[k<0?0:1]);
  oval(c,w*.5,h*1.19,w*.78,h*.41,hills[2]);
  const ww=Math.min(w*.92,a*1.64),hh=a*(small?.94:.88),vertical=dir==='down'||dir==='up';
  oval(c,w*.5,h*.5+hh*.414,vertical?hh*.33:ww*.44,hh*.055,'#a8754857');
  bus(c,media,{cap,dir,color:d.color},w*.5,h*.49,ww,hh,{plain:true,equipped:d.id,shineAt:ms});
  if(small){
    if(!d.bunny)storyToken(c,d.color,w*.15,h*(.19+.054*Math.sin(t*4)),w*.073,t);
    return;
  }
  for(const k of [-1,1]){
    for(let i=0;i<5;i++){
      const x=w*(.5+k*(.5-i*.033)),y=h*(.90+.064*Math.cos(i*3.7));
      const r=s*(12-i*1.35);
      oval(c,x,y+9*s,r*1.3,r*1.6,i%2?'#6ba989':'#91c28f');
      daisy(c,x+2*s*Math.sin(t*2+i),y,r*.8,t*.3+i);
    }
    const u=(t*.52+.23*k+1)%1;
    c.save();c.globalAlpha=Math.sin(Math.PI*u);
    const px=w*(.5+k*(.409+.024*Math.sin(t*2+k)));
    if(d.bunny)sugarHeart(c,px,h*(.59-.46*u),s*(4+5*u));
    else if(d.color==='green')storyToken(c,'green',px,h*(.67-.45*Math.sin(Math.PI*u)),9*s,t);
    else if(d.color==='purple'){
      const py=h*(.1+.53*u);
      line(c,px,py,px+17*s,py-19*s,'#ffe8ae',2.1*s);storyToken(c,'purple',px,py,s*10,t);
    }else storyToken(c,d.color,px,h*(.68-.57*u),s*(7+6*u),t);
    c.restore();
  }
}
export function jointArt(c,media,x,y,w,h,ms,pair=true){
  const t=(ms??0)*.001,small=w<140;
  c.save();round(c,x,y,w,h,9);c.clip();c.translate(x,y);
  c.fillStyle=blend(c,0,0,w,h,['#91d6bb','#fff2ce','#ffa7bb']);c.fillRect(0,0,w,h);
  const approach=.5+.5*Math.cos(2.8*t);
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      oval(c,w*(.5+s*(.52-i*.079)),h*(.7+.12*Math.sin(i*1.45)),w*.118,h*.225,s<0?'#6fbd93':'#ed8fa3');
      oval(c,w*(.5+s*(.52-i*.079)),h*(.68+.12*Math.sin(i*1.45)),w*.117,h*.205,s<0?'#92d3a6':'#ffbac5');
    }
  }
  c.fillStyle='#fee3b6';c.fillRect(0,h*.777,w,h*.23);
  for(let i=0;i<12;i++){
    const a=(t*.26+i*.39)%1,px=w*(i*.618%1)+w*.04*Math.cos(t*3+i);
    c.save();c.translate(px,h*(-.06+a*.93));c.rotate(t*1.27+i);
    oval(c,0,0,h*.018,h*.031,i%2?'#fff5ef':'#ff87a1');c.restore();
  }
  jointCrest(c,media,w*.5,h*((small?.33:.269)+.018*Math.cos(t*3)),Math.min(w*.188,h*.205),ms);
  const equipped=pair?{all:'crown',green:'night-green',purple:'night-purple'}:'crown';
  for(const s of [-1,1]){
    const color=s<0?'green':'purple',dir=s<0?'right':'left';
    const px=w*(.5+s*(.222+approach*.047));
    bus(c,media,{cap:4,color,dir},px,h*(small?.77:.721),w*.429,h*.43,{plain:true,equipped,shineAt:ms});
  }
  if(!small){
    for(const side of [-1,1])star(c,w*(.5+side*.37),h*(.21+.045*Math.sin(t*3+side)),h*.037,'#fff197');
    c.save();c.globalAlpha*=1-approach;
    sugarHeart(c,w*.5,h*(.56+.12*approach),h*.052);c.restore();
  }
  c.restore();rect(c,x+.5,y+.5,w-1,h-1,8.5,null,'#bc804a',1.25);return true;
}
export function paradeArt(c,media,d,x,y,w,h,ms,model){
  const t=(ms??0)*.001,small=w<140;
  c.save();round(c,x,y,w,h,9);c.clip();c.translate(x,y);
  if(d.story){
    meadow(c,media,d,w,h,t,ms,model);
    c.restore();rect(c,x+.5,y+.5,w-1,h-1,8.5,null,'#dca468',1.45);return true;
  }
  sky(c,d,w,h,t,small);
  const color=d.color,bob=Math.sin(t*3.4)*h*.022;
  let ok=true;
  if(d.series==='dessert'){
    const cap=model?.cap??4,dir=model?.dir??'right';
    ok=!!media(vehicleArtwork(d,cap,dir))?.width;
    if(ok){
      const cx=w*.5,cy=h*.49+bob;
      oval(c,cx,h*.88,w*.32,h*.048,'#95513b46');
      bus(c,media,{cap,dir,color},cx,cy,w*.93,h*.87,{plain:true,equipped:d.id,shineAt:ms});
      for(let i=0;i<3;i++){
        const u=(t*.51+i/3)%1;
        c.save();c.globalAlpha=Math.sin(Math.PI*u)*.86;
        sugarHeart(c,w*(i%2?.9:.09)+w*.04*Math.cos(u*4+i),h*(.82-.73*u),h*(.037+.023*u));c.restore();
      }
    }
  }
  else{
    const posX=w*(small?.51:.596),posY=h*(small?.585:.557)+bob;
    oval(c,posX,h*.875,w*.28,h*.047,'#583d492d');
    bus(c,media,{cap:6,color,dir:'right'},posX,posY,w*(small?.94:.74),Math.min(h*.75,w*.48),
      {plain:true,equipped:d.id,shineAt:ms});
    if(!small)charm(c,d,w*.145,h*(.355+.044*Math.sin(t*4.1)),h*.116,t);
  }
  if(!small&&!d.artwork){
    for(let i=0;i<6;i++){
      const u=(i/6+t*.16)%1,px=w*(.022+u*.22),py=h*(.75+.12*Math.cos(i+t*3.1));
      c.save();c.globalAlpha=Math.sin(Math.PI*u);
      liverySpark(c,d,px,py,3+u*3);
      c.restore();
    }
  }
  c.restore();
  rect(c,x+.5,y+.5,w-1,h-1,8.5,null,'#b78b5663',1);
  return ok;
}
