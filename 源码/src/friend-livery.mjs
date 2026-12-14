import {rect,oval} from './paint-kit.mjs';
import {mascot} from './coach-livery.mjs';

// 伙伴车沿用原图的轮廓、车轮、窗框和车灯。仅给车顶和腰板罩色，留一只小伙伴。
const milk={
  red:['#ffd6c7','#ed8177'],blue:['#cfebfa','#76ace2'],yellow:['#ffe496','#f5b844'],
  green:['#ccedb6','#78bf8d'],purple:['#e7d9f8','#b18eda']
};
// 车体尺寸、车顶与腰板的内接矩形、头像中心及宽高。原车朝右，反向由 bus 镜像。
const side=[
  [160,118,21,9,115,38,10,75,136,26,79,88,27,25],
  [175,96,10,5,153,28,7,58,151,26,88,70,29,26],
  [273,165,15,12,236,34,9,121,222,29,138,136,33,30]
];
const up=[[101,160,11,9,79,70],[110,175,11,7,89,73],[165,295,21,13,124,96]];
const down=[[115,160,19,9,75,65],[121,175,15,7,91,72],[165,257,25,13,115,81]];

// 没有像素读写能力时也沿着轮拱避开轮胎，不能用一块色带盖住车轮。
const wheelArches=[[39,119,103,16.5],[39,138,82,15],[60,220,146,21]];
function fallback(c,car,end,isUp,j,w,h,x,y,rw,rh,bx,by,bw,bh){
  const [roof,body]=milk[car.color];
  const wash=c.createLinearGradient(0,y,0,y+rh);
  wash.addColorStop(0,roof);wash.addColorStop(1,body);
  c.save();c.globalAlpha*=!end&&j===2?.53:.78;
  rect(c,x,y,rw,rh,Math.min(rh*.49,rw*.29),wash);
  c.restore();
  if(end){
    const top=isUp?.705:j===2?.764:.68;
    rect(c,w*.19,h*top,w*.62,h*(isUp?.17:.13),w*.044,body+'b8');
  }else{
    const [l,r,cy,radius]=wheelArches[j];
    c.save();c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w,cy);
    for(const cx of [r,l])c.arc(cx,cy,radius,0,-Math.PI,true);
    c.lineTo(0,cy);c.closePath();c.clip();
    c.globalAlpha*=.75;
    rect(c,bx,by,bw,bh,bh*.28,body);
    if(j===2)rect(c,12,75,191,14,5,body);
    c.restore();
  }
}

export function friendLivery(c,car,dir,shown,shownH,shineAt,tinted=false){
  const j=car.cap/2-1,isUp=dir==='up',end=isUp||dir==='down';
  const [w,h,x,y,rw,rh,bx,by,bw,bh,fx,fy,fw,fh]=(isUp?up:end?down:side)[j];
  const t=shineAt===undefined?0:shineAt*.001+(Number(car.id)||0)*.35;
  c.save();c.translate(-shown*.5,-shownH*.5);c.scale(shown/w,shownH/h);
  c.globalCompositeOperation='source-atop';
  if(!tinted)fallback(c,car,end,isUp,j,w,h,x,y,rw,rh,bx,by,bw,bh);
  // 单个柔和头像和两只小爪。只眨眼和轻轻歪头，关闭动态时完全静止。
  const width=end?w*(isUp?.42:.46):fw,height=end?h*(isUp?.19:.22):fh;
  c.translate(end?w*.5:fx,end?h*(isUp?.766:.695):fy);
  c.rotate(.055*Math.sin(t*2));
  mascot(c,car.color,0,0,width,height,t);
  for(const sign of [-1,1]){
    oval(c,sign*width*.28,height*.386,width*.116,height*.084,'#fff7de');
    c.strokeStyle='#875644';c.lineWidth=width*.022;c.stroke();
  }
  c.restore();
}
