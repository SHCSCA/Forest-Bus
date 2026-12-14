import {collectorTrail} from './collector-trail.mjs';
import {round,rect,oval,line} from './paint-kit.mjs';
import {bus} from './paint-sprites.mjs';
import {jointWake} from './joint-crest.mjs';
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
function charm(c,d,x,y,r,t){
  c.save();c.translate(x,y);c.rotate(-.19+.2*Math.cos(t*3));
  creamPuff(c,0,0,r);
  sugarBerry(c,0,-r*.67,r*.74,d.color==='purple'||d.color==='blue');
  const wink=t>0&&t%2.7<.17;
  for(const s of [-1,1]){
    oval(c,s*r*.34,0,r*.088,r*(wink?.036:.135),'#502139');
    oval(c,s*r*.53,r*.20,r*.13,r*.074,'#ffa6a6');
  }
  c.beginPath();c.arc(0,r*.08,r*.123,0,Math.PI);c.lineWidth=r*.052;c.strokeStyle='#502139';c.stroke();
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
export function paradeTrail(c,d,clip,v,stage,now,extra){
  const sec=now/1000,age=now-clip.begin,out=clip.kind==='out';
  if(age<35||(!out&&d.series!=='night'))return;
  const p=clip.point(now,stage),end=out?1:Math.min(1,(1-p.u)*5);
  const amount=Math.min(1,(age-35)/100)*end;
  if(amount<=0)return;
  if(d.story){
    c.save();c.globalAlpha*=amount;
    collectorTrail(c,d.color,at=>clip.point(at,stage),now,clip.begin,clip.w,{...extra,out});
    c.restore();return;
  }
  const path=[],n=7;
  for(let i=0;i<=n;i++){
    const u=i/n,at=now-15-i*14;
    if(at<clip.begin)break;
    const a=clip.point(at,stage),speed=Math.hypot(a.dx,a.dy)||1;
    const back=v.cap===6?23:18;
    path.push({x:a.x-a.dx*back/speed,y:a.y+6-a.dy*back/speed+u*6*Math.sin(u*5+sec*7)});
  }
  if(path.length<2)return;
  c.save();c.globalAlpha=amount;
  for(let i=1;i<path.length;i+=2){
    const q=path[i];c.globalAlpha=amount*(1-i/12);
    if(d.series==='trail'){
      if(i===3)liverySpark(c,d,q.x,q.y+Math.cos(sec*8+i)*4,5);
    }
    else sugarHeart(c,q.x,q.y-3-i*2+Math.sin(sec*8+i)*4,6-i*.35);
  }
  if(out&&d.series!=='trail'&&path.length>3){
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
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const x=w*(.5+s*(.55-i*.094));
      oval(c,x,h*(.89+.06*Math.sin(i*1.45)),w*.139,h*.18,s<0?'#92d3a6':'#ffbac5');
    }
  }
  c.fillStyle='#fbe5b6';c.fillRect(0,h*.87,w,h*.13);
  const equipped=pair?{green:'night-green',purple:'night-purple'}:null;
  // 同屏展示两站发车时真实的花叶尾迹，预览静态时只固定其中一帧。
  const now=840+(ms??130);
  for(const i of [0,1]){
    const color=i?'purple':'green',dir=i?'left':'right',sign=i?-1:1;
    const px=w*(.5+sign*(.152+.035*Math.sin(t*2.3+i))),py=h*((i?.671:.275)+.021*Math.sin(3.6*t+i));
    const size=Math.min(w*(small?.56:.52),h*.72);
    const track=at=>({x:px+sign*(at-now)*size*.0021,y:py,dx:sign*.23,dy:0});
    if(pair&&!small&&ms!==undefined)collectorTrail(c,color,track,now,0,size*.84,{preview:true,pair:true,pink:!!i});
    else jointWake(c,track,now,0,size,{pink:!!i});
    bus(c,media,{cap:4,color,dir},px,py,size,h*.395,{plain:true,equipped,shineAt:ms});
  }
  c.restore();rect(c,x+.5,y+.5,w-1,h-1,8.5,null,'#bc804a',1.25);return true;
}
// 试搭画面只展示发车侧面。原车对照和试驾保留所选座数与真实关卡朝向。
function departureShow(c,media,d,w,h,ms,model){
  const now=ms+1400,t=ms*.001,cap=model.cap;
  const sky=blend(c,0,0,0,h,['#3f4873','#a4889e','#ffce97']);
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  for(let i=0;i<19;i++){
    const x=w*(1-((i*.618+t*.03)%1)),y=h*(.13+(i*.732%1)*.31);
    oval(c,x,y,1,1,'#ffefb4bd');
  }
  for(let i=0;i<=9;i++)oval(c,i*w/9,h*.58,w*.125,h*(.1+.07*Math.cos(i*5)),'#515d76');
  c.fillStyle='#50596a';c.fillRect(0,h*.55,w,h*.45);
  for(let j=0;j<9;j++)rect(c,j*41-(ms*.08)%41,h*.895,20,1.8,1,'#fff1c489');
  const size=cap===6?107:cap===2?86:99,cx=w*.756+2*Math.sin(t*2),cy=h*.596;
  const track=at=>({x:cx-(now-at)*size*.00149,y:cy,dx:1,dy:0});
  collectorTrail(c,d.color,track,now,0,size,{tier:model.trialTier,pair:model.trialJoint,preview:true});
  bus(c,media,{cap,color:d.color,dir:'right'},cx,cy,size,Math.min(size*.79,75),{plain:true,equipped:d.id,shineAt:ms});
}

export function paradeArt(c,media,d,x,y,w,h,ms,model){
  const t=(ms??0)*.001,small=w<140;
  c.save();round(c,x,y,w,h,9);c.clip();c.translate(x,y);
  if(d.story){
    if(!small&&ms!==undefined&&model?.name==='skinPreview')departureShow(c,media,d,w,h,ms,model);
    else meadow(c,media,d,w,h,t,ms,model);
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
    const cap=model?.cap??6,dir=model?.dir??'right';
    const cx=w*.5,cy=h*.52+bob;
    bus(c,media,{cap,color,dir},cx,cy,w*.91,dir==='left'||dir==='right'?Math.min(h*.83,w*.59):h*.83,
      {plain:true,equipped:d.id,shineAt:ms});
  }
  c.restore();
  rect(c,x+.5,y+.5,w-1,h-1,8.5,null,'#b78b5663',1);
  return ok;
}
