const norm=v=>Math.min(1,Math.max(0,v));
// 运动残迹只用过去的位置，不会越过车头。入库/出站共用同一套。减弱动态时不画。
export function jointWake(c,track,now,begin,size,{pink=false,reduce=false,amount=5}={}){
 if(reduce||now<=begin)return;
 c.save();c.lineJoin='round';
 const t=now-begin;
 const ageMax=420,parts=Math.max(0,Math.min(5,amount));
 const at=track(now);
 for(let i=parts-1;i>=0;i--){
  const age=(t+i*ageMax/parts)%ageMax;
  if(age>t)continue;
  let p=track(now-age);
  const travel=Math.hypot(p.x-at.x,p.y-at.y);
  if(travel>size*age/ageMax*1.24)p=track(now-age*(size*age/ageMax*1.24/travel));
  const speed=Math.hypot(p.dx,p.dy);if(speed<.018||Math.hypot(p.x-at.x,p.y-at.y)<.02)continue;
  const dx=p.dx/speed,dy=p.dy/speed;
  const u=age/ageMax,a=1-u,k=Math.max(0,Math.min(1,speed/.12));
  const offset=Math.sin(i*4.1+u*2.6)*size*(.09+u*.21);
  const shift=size*.42;
  const x=p.x-dx*shift-dy*offset,y=p.y-dy*shift+dx*offset+size*.1-u*u*size*.28;
  const leaf=pink?i===3:i===0||i===3;
  const r=size*(leaf?.094:.098)*(.72+Math.sin(u*Math.PI)*.48)*Math.sqrt(a);
  if(!r)continue;
  c.save();c.translate(x,y);c.rotate((i%2?1:-1)*u*2.5+i*1.25);c.globalAlpha*=k*norm(u*9)*norm(a*2.3);
  const petal=c.createLinearGradient(0,-r,0,r*.14);
  petal.addColorStop(0,'#fffbed');petal.addColorStop(.54,leaf?'#bde787':pink||i===4?'#ffc6d5':'#fff2c1');
  petal.addColorStop(1,leaf?'#59b779':pink||i===4?'#fb769c':'#ffc375');
  if(leaf){
   c.beginPath();c.moveTo(-r,0);c.bezierCurveTo(-r*.56,-r,r*.64,-r*.88,r,0);c.bezierCurveTo(.38*r,r*.74,-.8*r,.82*r,-r,0);c.fillStyle=petal;c.strokeStyle='#537f4b';c.lineWidth=r*.09;c.fill();c.stroke();
   c.beginPath();c.moveTo(-r,0);c.quadraticCurveTo(-.35*r,-.18*r,r*.65,0);c.strokeStyle='#eaf3ac';c.lineWidth=r*.18;c.stroke();
  }else{
   const blossom=i===1||(parts===1&&i===0);
   if(blossom){
     const glow=c.createRadialGradient(0,0,0,0,0,r*1.9);
     glow.addColorStop(0,'#fff5c8');glow.addColorStop(1,'#ffa5d000');
     c.fillStyle=glow;c.fillRect(-2*r,-2*r,4*r,4*r);
   }
   for(let b=0;b<(blossom?5:1);b++){
    c.rotate(Math.PI*.4);const z=r*(blossom?.92:1.12);
    c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-.72*z,-.44*z,-.54*z,-1.55*z,0,-1.01*z);c.bezierCurveTo(.54*z,-1.55*z,.72*z,-.44*z,0,0);c.fillStyle=petal;c.strokeStyle='#fff9dd';c.lineWidth=r*.09;c.fill();c.stroke();
   }
   if(blossom){c.beginPath();c.arc(0,0,r*.33,0,Math.PI*2);c.fillStyle='#ffcf58';c.fill()}
  }
  c.restore()
 }
 c.restore()
}
