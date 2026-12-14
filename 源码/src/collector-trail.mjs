import {oval,line} from './paint-kit.mjs';
import {storyToken} from './story-motion.mjs';
import {honorGem} from './honor.mjs';

// 每条光带都是沿真实路径展开的闭合曲面。颜色由车尾向远端淡出，避免短线圆帽叠成串珠。
const schemes={
 yellow:['#ffa54c','#ffd466','#fff8ca','#ff9fbd'],
 red:['#ff4b78','#ff89aa','#fff1e1','#ffb64b'],
 blue:['#488cff','#61e5ff','#edffff','#e1a7ff'],
 green:['#5ac083','#b8f76d','#ffffc6','#ffb73c'],
 purple:['#824af4','#d699ff','#fff1ff','#65dbff']
};
const {sin,cos,PI}=Math;
const unit=x=>Math.min(1,Math.max(0,x));

function shine(c,x,y,r,tint='#fffee6'){
  const k=r*.79,b=r*.13;
  c.beginPath();c.moveTo(x,y-r);
  c.quadraticCurveTo(x+b,y-b,x+k,y);c.quadraticCurveTo(x+b,y+b,x,y+r);
  c.quadraticCurveTo(x-b,y+b,x-k,y);c.quadraticCurveTo(x-b,y-b,x,y-r);
  c.fillStyle=tint;c.fill();
}
function halo(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fffcebc4');g.addColorStop(.31,color+'92');g.addColorStop(1,color+'00');
  oval(c,x,y,r,r,g);
}
function lacquer(c,rim,middle,edge){
  const g=c.createLinearGradient(-.2,-1,.3,1);
  g.addColorStop(0,'#fffce8');g.addColorStop(.38,middle);g.addColorStop(1,edge);
  c.fillStyle=g;c.fill();c.strokeStyle=rim;c.lineWidth=.075;c.stroke();
}
function star(c){
  // 圆角糖星
  c.beginPath();
  for(let i=0;i<5;i++){
    const a=2*PI*i/5;
    const x=sin(a),y=-cos(a);
    c.lineTo(x*.83+y*.11,y*.83-x*.11);
    c.quadraticCurveTo(x*1.22,y*1.22,x*.83-y*.11,y*.83+x*.11);
    c.lineTo(sin(a+.2*PI)*.54,-cos(a+.2*PI)*.54);
  }
  c.closePath();lacquer(c,'#fff4c2','#ffe884','#ff8b26');
  shine(c,-.24,-.19,.27,'#fff');
}
function bloom(c,pink){
  for(let j=0;j<5;j++){
    c.beginPath();c.moveTo(0,.05);
    c.bezierCurveTo(-.73,-.34,-.31,-1.3,0,-.89);
    c.bezierCurveTo(.31,-1.3,.73,-.34,0,.05);
    lacquer(c,'#fff8e7',pink?'#ffc9df':'#fffde8',pink?'#f55287':'#ffbd48');
    c.rotate(PI*.4);
  }
  oval(c,0,0,.29,.29,'#ffa832');oval(c,-.07,-.08,.17,.17,'#ffef91');
}
function charm(c,color,t){
  if(color==='yellow')star(c);
  if(color==='red'){
    c.beginPath();c.moveTo(0,.9);
    c.bezierCurveTo(-2,-.34,-.53,-1.43,0,-.52);
    c.bezierCurveTo(.53,-1.43,2,-.34,0,.9);
    lacquer(c,'#fff1dc','#ff889b','#f92d68');
    oval(c,-.53,-.38,.18,.116,'#fff');
  }
  if(color==='green'){
    storyToken(c,color,0,0,1,t);
    oval(c,0,.06,.81,.72,'#fff0ad');
    for(let j=0;j<7;j++){
      const a=j*2*PI/7;
      c.beginPath();c.moveTo(.13*cos(a),.06+.13*sin(a));
      c.arc(0,.06,.66,a+.068,a+.82);c.closePath();c.fillStyle=j%2?'#ff9d15':'#ffb737';c.fill();
    }
    oval(c,-.41,-.24,.18,.073,'#fffcde');
  }
  if(color==='blue'){
    storyToken(c,color,0,0,1,t);
    const g=c.createRadialGradient(.17,.09,.1,0,0,1);
    g.addColorStop(0,'#6484de40');g.addColorStop(.72,'#a6fbff52');g.addColorStop(1,'#fff9fb');
    oval(c,0,0,.98,.98,g);shine(c,-.55,-.55,.3,'#fff');
    c.beginPath();c.arc(0,0,.83,.3,1.38);c.strokeStyle='#ffc9f4';c.lineWidth=.1;c.stroke();
  }
  if(color==='purple'){
    shine(c,0,0,1.26,'#ffbd55');shine(c,0,0,1,'#fff6b8');shine(c,0,0,.49,'#fff');
    c.rotate(PI*.25);shine(c,0,0,.68,'#fff9c3');
  }
}

// 从空出的泊位绽开，五种车各有自己的主图形，荣誉是两侧弧光，联名是向外散开的樱花。
export function launchBloom(c,x,y,age,color,tier,pair){
  if(age<0||age>=420||(!color&&!tier&&!pair))return;
  const u=age/420,rise=1-(1-u)**3,opacity=unit(u*12)*unit((1-u)*2.5);
  const tint=color?schemes[color][1]:tier?['','#8ffacb','#b1cdff','#ffcb66'][tier]:'#ff99bf';
  const r=11+16*rise;
  c.save();c.translate(x,y);c.globalAlpha*=opacity;
  halo(c,0,0,r*1.23,tint);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    c.beginPath();c.ellipse(0,1,r,r*.73,0,-1.82+u,.99+u*.4);
    c.lineWidth=1.6*(1-u)+.45;c.strokeStyle=pair?'#ffd3df':'#fff4bc';c.stroke();
    if(tier){
      const col=['','#7be8af','#abb8ff','#ffd05d'][tier];
      c.save();c.translate(6,-1);c.rotate(-.26-.29*sin(PI*u));
      for(let i=0;i<tier+1;i++){
        const reach=(r-3*i)*.93;
        c.beginPath();c.moveTo(0,1);c.quadraticCurveTo(.68*reach,-5,reach,-9);
        c.quadraticCurveTo(.83*reach,1,0,1);c.fillStyle=i%2?'#fff8cc':col;c.fill();
        c.rotate(.32);
      }
      c.restore();
    }
    if(pair){
      c.save();c.translate(8+18*rise,6-18*sin(u*2.3+side*.31));
      c.scale(4.7,4.7);c.rotate(u*2);bloom(c,true);c.restore();
    }
    shine(c,r*.6,-r*.77,1.4+1.6*sin(u*PI));
    shine(c,r*.73,r*.51,2.3);
    c.restore();
  }
  c.translate(0,2-10*rise);
  const scale=4+5.1*sin(PI*u);
  c.scale(scale,scale);c.rotate(.26*sin(PI*2*u));
  if(color)charm(c,color,age*.002);
  else if(tier)honorGem(c,tier,1);
  else bloom(c,true);
  c.restore();
}

// 先按时间取真实轨迹，再沿弧长等距排布，急转弯、减速或 6 座车起步时都不向前画。
function spine(track,now,begin,size,out,preview){
  const p=track(now),path=[{x:p.x,y:p.y,s:0}];
  const span=size*(out?2.48:1.54),lag=preview?60:12;
  let last=path[0];
  for(let i=1;i<=20&&last.s<span;i++){
    const at=Math.max(begin,now-lag*i),v=track(at);
    const dist=Math.hypot(v.x-last.x,v.y-last.y);
    if(dist>.035){last={x:v.x,y:v.y,s:last.s+dist};path.push(last);}
    if(at===begin)break;
  }
  const start=size*.33,run=Math.min(span,last.s)-start;
  if(run<size*.055)return;
  const steps=20,points=[];
  let j=1;
  for(let i=0;i<=steps;i++){
    const s=start+run*i/steps;
    while(j<path.length-1&&path[j].s<s)j++;
    const a=path[j-1],b=path[j],u=(s-a.s)/(b.s-a.s);
    points.push({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u});
  }
  // 用相邻采样点估计法线；不依赖车头朝向从横变竖那一刻的离散角度。
  for(let i=0;i<=steps;i++){
    const a=points[Math.max(0,i-1)],b=points[Math.min(steps,i+1)];
    const d=Math.hypot(a.x-b.x,a.y-b.y)||1,v=points[i];
    v.nx=(b.y-a.y)/d;v.ny=(a.x-b.x)/d;
  }
  return {points,power:unit(run/(size*.76))};
}

function band(c,pts,spread,w,tint,alpha){
  const head=pts[0],tail=pts[pts.length-1];
  if(Math.hypot(head.x-tail.x,head.y-tail.y)<1)return;
  const g=c.createLinearGradient(head.x,head.y,tail.x,tail.y);
  g.addColorStop(0,tint);g.addColorStop(.42,tint+'e4');g.addColorStop(.8,tint+'89');g.addColorStop(1,tint+'00');
  c.save();c.globalAlpha*=alpha;c.fillStyle=g;c.beginPath();
  for(let k=0;k<2;k++){
    let lastX,lastY;
    for(let i=0;i<pts.length;i++){
      const j=k?pts.length-1-i:i,p=pts[j],u=j/(pts.length-1);
      const off=spread[j]+(k?-1:1)*w*(1-u*u)*(.92+.12*sin(u*8));
      const x=p.x+p.nx*off,y=p.y+p.ny*off;
      if(!i){if(k)c.lineTo(x,y);else c.moveTo(x,y);}
      else c.quadraticCurveTo(lastX,lastY,(lastX+x)/2,(lastY+y)/2);
      lastX=x;lastY=y;
    }
    c.lineTo(lastX,lastY);
  }
  c.closePath();c.fill();c.restore();
}

export function collectorTrail(c,color,track,now,begin,size,{tier=0,pair=false,out=true,preview=false,quiet=false,pink=false}={}){
  const curve=spine(track,now,begin,size,out,preview);
  if(!curve)return;
  const {points:path,power}=curve,[base,mid,pearl,trim]=schemes[color];
  const t=now*(preview?.0017:.0046),phase=({red:1,blue:2,yellow:0,green:3,purple:4})[color];
  const s=size*(out?1:.69),a=[],b=[],d=[],silk=[],upper=[],lower=[];
  const rate=[7,8,10,7,5][phase];
  for(let i=0;i<path.length;i++){
    const u=i/(path.length-1),bend=sin(PI*u);
    const rise=color==='blue'?-.18*u*u:color==='green'?-.095*Math.abs(sin(u*6-t)):0;
    const line=.075+rise+.093*bend*sin(u*rate-t+phase);
    const twist=(.05+.068*bend)*sin(u*9-1.38*t+phase+.35);
    a.push(s*line);b.push(s*(line+twist));d.push(s*(line-.89*twist));
    silk.push(s*(line+.03*cos(u*9-t)-.018));
    upper.push(s*(-.16*bend-.08+.028*sin(u*10-t)));
    lower.push(s*(.15+.135*bend+.038*sin(u*8-t)));
  }
  c.save();c.globalAlpha*=power*(out?1:.62);
  // 不同宽度的晕染、糖色内芯和交织金线。各档共用同一主光带，不因叠穿切换。
  band(c,path,a,s*.127,base,.21);
  band(c,path,a,s*.083,base,.53);
  band(c,path,a,s*.061,mid,.87);
  band(c,path,b,s*.035,trim,.86);
  band(c,path,d,s*.022,pearl,.94);
  band(c,path,silk,s*.014,'#fffefa',.96);
  band(c,path,b,s*.009,pearl,.93);
  if(tier&&out){
    band(c,path,upper,s*.015,['','#88efb8','#bccfff','#ffcf62'][tier],.76);
    band(c,path,upper,s*.005,'#fffbe3',1);
  }
  if(pair){
    band(c,path,lower,s*.026,pink?'#ff95b1':'#ffb1c7',.86);
    band(c,path,lower,s*.012,'#fff5d1',1);
  }
  function at(u,offset){
    const z=u*(path.length-1),i=Math.min(path.length-2,Math.floor(z)),f=z-i;
    const p=path[i],q=path[i+1];
    return {x:p.x+(q.x-p.x)*f+(p.nx+(q.nx-p.nx)*f)*offset*s,y:p.y+(q.y-p.y)*f+(p.ny+(q.ny-p.ny)*f)*offset*s};
  }
  function jewel(u,v,r,angle,draw,glow){
    const p=at(u,v);c.save();c.translate(p.x,p.y);c.scale(r*s,r*s);
    if(glow)halo(c,0,0,1.86,glow);
    c.rotate(angle);draw();c.restore();
  }
  const pulse=sin(t*2.4),bob=cos(t*1.8);
  halo(c,path[1].x,path[1].y+s*.07,s*.21,mid);
  const hero=.317+.044*sin(t*1.65+phase);
  // 五款各自的主动作：星花翻转、爱心双跳、气泡浮起、橘片弹跳、流星掠过。
  const bounce=Math.abs(sin(t*1.9));
  const lift=[.023+.046*bob,.048+.038*pulse,-.063+.078*bob,.119-.19*bounce,.02+.083*sin(t*2)][phase];
  const tilt=[t*.64,.22*sin(t),-.15,.8*sin(t*1.9),.29*bob][phase];
  const pulseSize=color==='red'?.021*(Math.max(0,sin(4*t))**3):.009*pulse;
  jewel(hero,lift,.119+pulseSize,tilt,()=>charm(c,color,t),mid);
  if(!quiet){
    const pos=.67+.045*cos(t+phase);
    const y=color==='blue'?-.154+.065*pulse:.114+.059*pulse;
    jewel(pos,y,.082+.011*bob,color==='red'||color==='green'?-.35+.25*pulse:t*.43,()=>{
      if(color==='yellow')bloom(c,false);
      else if(color==='green')storyToken(c,color,0,0,1,t);
      else if(color==='purple')star(c);
      else charm(c,color,t);
    },pearl);
    if(color==='blue'){
      const u=(t*.38)%1;
      c.save();c.globalAlpha*=sin(PI*u);
      jewel(.47+.103*u,.04-u*.262,.026+u*.045,0,()=>charm(c,color,t));c.restore();
    }
    if(color==='purple'){
      const u=(t*.32)%1,p=at(.74-.18*u,-.255+u*.28),q=at(.89-.18*u,-.30+u*.25);
      c.save();c.globalAlpha*=sin(PI*u);
      line(c,q.x,q.y,p.x,p.y,'#f6c7ff',s*.014);shine(c,p.x,p.y,s*.067);c.restore();
    }
  }
  if(tier&&out)jewel(.188+.018*bob,-.227+.022*pulse,.106,-.18+.1*bob,()=>honorGem(c,tier,1),['','#84f4ad','#acbaff','#ffcb5b'][tier]);
  if(pair){
    jewel(.439+.035*pulse,.264+.027*bob,.1,.33*sin(t),()=>{
      c.rotate(-.45);oval(c,-.96,-.18,.58,.264,'#89da88');line(c,-1.5,-.2,-.5,-.17,'#efffbf',.093);
      c.rotate(.45);bloom(c,true);
    },'#ffb8c5');
    if(!quiet)jewel(.788+.023*bob,.213,.062,t*.64,()=>bloom(c,pink));
  }
  const n=quiet?5:12;
  for(let i=0;i<n;i++){
    const u=(i*.618+t*.153)%1;
    const off=(i%2?1:-1)*(.056+.117*(.5+.5*sin(5.18*i+t*1.44)))+.045;
    const p=at(u,off-u*.071),f=sin(u*PI)*(.64+.36*sin(t*4+i*7)),r=s*f*(i%3?.021:.049);
    if(i%3===0)shine(c,p.x,p.y,r*1.35);
    else oval(c,p.x,p.y,r,r,i%2?pearl:'#ffffff');
  }
  c.restore();
}
