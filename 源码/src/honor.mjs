import {line,oval,rect} from './paint-kit.mjs';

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

// 独立的小珐琅章和缎带，预览与棋盘使用同一组轮廓。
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
export function honorPaint(c,car,dir,w,h,tier,t){
  const [ink,base,edge,light]=palette[tier-1];
  const vertical=dir==='up'||dir==='down',side=dir==='left'?-1:1;
  const span=w*(vertical?.59:.54),r=Math.min(w*(vertical?.105:.079),h*(vertical?.072:.103));
  const x=vertical?0:-side*span*.28,y=h*(vertical?car.cap===6?-.324:-.233:car.cap===6?-.345:-.315);
  c.save();c.globalCompositeOperation='source-atop';
  const left=-span*.5-(vertical?0:side*w*.08);
  const satin=c.createLinearGradient(0,y-r*.54,0,y+r*.54);
  satin.addColorStop(0,light);satin.addColorStop(.3,edge);satin.addColorStop(.64,base);satin.addColorStop(1,ink);
  rect(c,left,y-r*.47,span,r*.94,r*.45,ink);
  rect(c,left+r*.09,y-r*.38,span-r*.18,r*.76,r*.33,satin);
  for(let i=1;i<10;i++)oval(c,left+span*i/10,y+r*.29,r*.09,r*.09,light);
  for(let i=0;i<(tier===3?4:2);i++){
    const u=(((t??700)/2200+i*.25+(Number(car.id)||0)*.11)%1);
    gleam(c,left+span/2+side*(u-.5)*(span-r),y,r*.85*Math.sin(u*Math.PI),light);
  }
  honorPin(c,x,y,r,tier,t);
  // 短车顶留给方向牌。两侧的同色珠灯在最密棋盘上也能辨认荣誉等级。
  for(const s of [-1,1]){
    const a=s*w*(vertical?.348:.342);
    const b=h*(vertical?(dir==='up'?.075:.022):car.cap===6?.287:.20);
    const beat=t===undefined?0:Math.sin(t*.005+s);
    const z=r*(vertical?.59:.63),rx=vertical?z:z*1.66,ry=vertical?z*1.52:z;
    oval(c,a,b,rx,ry,ink);oval(c,a,b,rx*.88,ry*.88,base);
    oval(c,a,b-z*.27,rx*.7,ry*.5,edge);gleam(c,a,b-z*.18,z*(1.23+.44*beat),light);
  }
  c.restore();
}
