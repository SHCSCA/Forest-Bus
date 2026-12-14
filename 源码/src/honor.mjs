import {line,oval} from './paint-kit.mjs';

const palette=[
 ['#285947','#45b48f','#a5f4d6','#ffffc5'],
 ['#51437f','#778bde','#b8e9ff','#fff7c7'],
 ['#873f31','#ed854b','#ffdf77','#fffcda']
];
function gleam(c,x,y,r,tint){
  c.beginPath();c.moveTo(x,y-r);c.quadraticCurveTo(x,y,x+r*.78,y);
  c.quadraticCurveTo(x,y,x,y+r);c.quadraticCurveTo(x,y,x-r*.78,y);
  c.quadraticCurveTo(x,y,x,y-r);c.fillStyle=tint;c.fill();
}

// 周章只出现在任务、奖励和特效选择区。
export function honorPin(c,x,y,r,tier,t){
  const [ink,base,edge,light]=palette[tier-1];
  const beat=t===undefined?0:Math.sin(t*.0038);
  c.save();c.translate(x,y);c.scale(r,r);c.lineJoin='round';
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.rotate(-.075*beat);
    c.beginPath();c.moveTo(.25,.3);
    if(tier===3){
      c.bezierCurveTo(.94,-.36,1.7,-.26,2.42,-1.15);
      c.quadraticCurveTo(2.55,-.34,1.86,.04);
      c.quadraticCurveTo(2.21,.27,1.38,.57);
      c.quadraticCurveTo(1.57,1.1,.25,.64);
    }else{
      c.bezierCurveTo(.85,-.39,1.14,-.92,2.18,-.83);
      c.bezierCurveTo(2.19,.29,1.53,.78,.25,.52);
    }
    const wing=c.createLinearGradient(0,-.72,0,.68);
    wing.addColorStop(0,light);wing.addColorStop(.48,edge);wing.addColorStop(1,base);
    c.closePath();c.lineWidth=.105;c.strokeStyle=ink;c.fillStyle=wing;c.fill();c.stroke();
    line(c,.73,.26,1.67,-.22,base,.11);
    oval(c,1.52,-.35,.15,.08,'#ffffef');c.restore();
  }
  const stone=c.createLinearGradient(0,-1,0,1);
  stone.addColorStop(0,edge);stone.addColorStop(.46,base);stone.addColorStop(1,ink);
  for(const [radius,fill] of [[1.03,ink],[.94,'#efbf72'],[.88,light],[.78,stone]])oval(c,0,0,radius,radius,fill);
  if(tier===2){
    oval(c,-.06,0,.58,.58,light);oval(c,.17,-.19,.46,.46,base);
    gleam(c,.33,-.25,.26,'#fff');
  }else if(tier===3){
    c.beginPath();
    c.moveTo(0,-.71);
    for(let i=1;i<10;i++){
      const a=i*Math.PI/5,r=i%2?.34:.71;
      c.lineTo(r*Math.sin(a),-r*Math.cos(a));
    }
    c.closePath();c.fillStyle=light;c.fill();
  }else{
    c.rotate(beat*.1);line(c,0,.46,0,-.09,light,.14);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);c.rotate(.75);oval(c,.03,-.35,.18,.34,light);c.restore();
    }
  }
  oval(c,.37,-.45,.16,.09,'#ffffffc9');
  gleam(c,-.68,-.69,.32+.19*beat,'#fff');
  c.restore();
}

// 满载离站的短尾迹。只读过去的轨迹，先画光点再画车辆，停车时不创建装饰。
export function honorGem(c,tier,r){
  const [ink,base,edge,light]=palette[tier-1];
  c.save();c.scale(r,r);c.lineJoin=c.lineCap='round';
  const g=c.createLinearGradient(0,-1,0,1);
  g.addColorStop(0,light);g.addColorStop(.46,edge);g.addColorStop(1,base);
  if(tier===1){
    for(const s of [-1,1]){
      c.save();c.scale(s,1);c.rotate(s===1?-.16:.16);
      c.beginPath();c.moveTo(.01,.46);c.bezierCurveTo(-.11,-.32,.35,-.69,1.06,-.59);
      c.bezierCurveTo(1.02,.15,.74,.58,.01,.46);
      c.fillStyle=g;c.fill();c.strokeStyle=ink;c.lineWidth=.065;c.stroke();
      line(c,0,.41,.56,-.14,'#348a64',.095);c.restore();
    }
    line(c,0,.35,0,.75,ink,.10);
  }else if(tier===2){
    c.beginPath();c.moveTo(.47,-.88);c.bezierCurveTo(-.15,-.59,-.12,.61,.98,.2);
    c.bezierCurveTo(.44,1.61,-1.34,.77,-.91,-.43);
    c.quadraticCurveTo(-.53,-1.26,.47,-.88);
    c.fillStyle=g;c.fill();c.lineWidth=.08;c.strokeStyle=ink;c.stroke();
    gleam(c,.54,-.37,.33,'#a7a4ff');
  }else{
    c.beginPath();
    for(let j=0;j<10;j++){
      const angle=j*Math.PI/5,a=j%2?.54:1;
      c.lineTo(a*Math.sin(angle),-a*Math.cos(angle));
    }
    c.closePath();c.fillStyle=g;c.fill();c.strokeStyle='#c66e37';c.lineWidth=.09;c.stroke();
    gleam(c,-.16,-.21,.29,'#fff');
  }
  c.restore();
}
export function honorTrail(c,track,now,begin,size,tier,{reduce=false,joint=false,amount=5}={}){
  if(reduce||!palette[tier-1]||now<=begin||size<=0||amount<=0)return;
  const head=track(now),prev=track(Math.max(begin,now-15));
  if(Math.hypot(head.x-prev.x,head.y-prev.y)<.02)return;
  const n=Math.min(joint?3:5,amount),life=size>100?1100:340,elapsed=now-begin;
  // 一个缓慢浮动的主题符号，周围只有细光。快速转弯时按年龄限制尾迹长度。
  for(let i=0;i<n;i++){
    const u=i===0?.37+.076*Math.sin(6.28*elapsed/life):(elapsed/life+(i-1)/(n-1))%1;
    const age=Math.min(elapsed,u*life);
    const p=track(now-age),len=Math.hypot(p.dx,p.dy);
    if(len<.015)continue;
    const dx=p.dx/len,dy=p.dy/len;
    const drift=(joint?-.17:.01)+(i?.14*Math.sin(4.7*u+i*3.8):.035*Math.cos(elapsed*.008))-u*u*.13;
    const lag=Math.min(1,size*u*.69/Math.max(.01,Math.hypot(head.x-p.x,head.y-p.y)));
    const x=head.x+(p.x-head.x)*lag-size*(dx*.49+dy*drift);
    const y=head.y+(p.y-head.y)*lag-size*(dy*.49-dx*drift);
    const a=Math.min(1,elapsed/65,u*7,(1-u)*3.8),r=size*(joint?.082:.096)*(i?.68-.32*u:.94);
    c.save();c.translate(x,y);c.globalAlpha*=a;
    if(!i){
      const [,color,edge]=palette[tier-1],s=elapsed/life;
      const shine=c.createRadialGradient(0,0,0,0,0,r*2.3);
      shine.addColorStop(0,edge);shine.addColorStop(.37,color+'73');shine.addColorStop(1,color+'00');
      oval(c,0,0,r*2.3,r*2.3,shine);
      c.save();c.rotate(Math.atan2(dy,dx));
      for(let j=0;j<tier;j++){
        const shift=r*((j-1)*.75+Math.sin(s*5+j)*.46);
        const beam=c.createLinearGradient(0,0,-r*4,0);
        beam.addColorStop(0,'#fff9d9');beam.addColorStop(.38,edge);beam.addColorStop(1,color+'00');
        c.beginPath();c.moveTo(-r*.48,0);c.quadraticCurveTo(-r*2,shift-r*.45,-r*(3.55+.33*j),shift*1.45);
        c.quadraticCurveTo(-r*2,shift+r*.06,-r*.48,r*.13);c.fillStyle=beam;c.fill();
      }
      c.restore();
    }
    c.rotate((i%2?-.5:.5)*(u*1.4-.52));
    if(i===0)honorGem(c,tier,r);
    else{
      gleam(c,0,0,r*.78,palette[tier-1][1]);
      gleam(c,0,0,r*.47,'#fffbe5');
    }
    c.restore();
  }
}
