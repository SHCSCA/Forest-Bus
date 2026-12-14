import {oval} from './paint-kit.mjs';

// 锚点均以导出的原画像素为单位。每种车型分别标注双眼、星坠和前爪。
const side=[
  [297,233,199,90,252,80,140,199,215,149],
  [430,242,328,89,385,82,221,209,332,159],
  [402,290,319,106,365,98,205,256,312,185]
];
const face=[
  [259,341,91,206,172,206,63,302,95,277],
  [287,391,103,256,185,256,66,354,110,330],
  [287,419,103,286,184,286,66,383,109,357]
];
const tail=[
  [245,355,122,268,39,283],
  [273,401,136,308,40,328],
  [272,435,136,351,40,365]
];

function gleam(c,x,y,r,halo=1.35){
  const glow=c.createRadialGradient(x,y,0,x,y,r*halo);
  glow.addColorStop(0,'#fffbd5');glow.addColorStop(1,'#ffce5500');
  oval(c,x,y,r*halo,r*halo,glow);
  c.save();c.translate(x,y);c.scale(r,r);
  c.beginPath();c.moveTo(0,-1);c.quadraticCurveTo(.12,-.10,.84,0);
  c.quadraticCurveTo(.11,.12,0,1);c.quadraticCurveTo(-.11,.12,-.84,0);
  c.quadraticCurveTo(-.12,-.10,0,-1);c.fillStyle='#fff';c.fill();c.restore();
}
function smile(c,x,y,r,close){
  const fur=c.createRadialGradient(x,y,0,x,y,r*1.62);
  fur.addColorStop(0,'#fff4e8');fur.addColorStop(.72,'#ffefdf');fur.addColorStop(1,'#ffead600');
  c.save();c.globalAlpha*=close;
  oval(c,x,y,r*1.62,r*1.62,fur);
  c.strokeStyle='#6a3b29';c.lineWidth=r*.36;c.lineCap='round';c.beginPath();
  c.moveTo(x-r*.76,y+r*.13);c.quadraticCurveTo(x,y-r*.74,x+r*.76,y+r*.13);c.stroke();c.restore();
}
function wave(c,x,y,lift,t){
  c.save();c.translate(x,y-lift*23);c.rotate(lift*(.28*Math.sin(t*14)-.13));
  c.globalAlpha*=Math.min(1,lift*3);
  const fur=c.createRadialGradient(-6,-11,2,0,0,28);
  fur.addColorStop(0,'#ffffff');fur.addColorStop(.64,'#fff5eb');fur.addColorStop(1,'#efbd96');
  oval(c,0,3,23,22,'#ac714660');oval(c,0,0,22,23,fur);
  oval(c,0,5,9,7,'#f59b94');oval(c,-2,3,3,2,'#ffbcb2');
  for(const i of [-1,0,1])oval(c,i*10,-11+Math.abs(i)*3,3.7,4.4,'#faa49c');
  c.restore();
}
export function bunnyFace(c,box,cap,dir,time,happy,id){
  const i=cap/2-1,back=dir==='up',front=dir==='down';
  const data=(back?tail:front?face:side)[i];
  const [w,h,x,y,u,v,sx,sy,px,py]=data,t=time*.001+id*.323;
  const pulse=.5+.5*Math.sin(t*4.9);
  c.save();c.translate(box.x,box.y);c.scale(box.w/w,box.h/h);
  c.globalCompositeOperation='source-atop';
  if(back){
    // 两座车的后窗更靠近星坠。收窄最外圈光晕，保留星芒尺寸和亮度。
    gleam(c,x,y,13+20*pulse,cap===2?1.08:1.35);
    c.globalAlpha*=.25+.55*pulse;
    for(const a of [u,w-u])oval(c,a,v,11,13,'#ffcf8a');
  }else{
    const blink=Math.min(1,Math.max(0,(.15-Math.abs(t%3.24-1.04))/.065));
    const r=front?16:13;
    for(const sign of [-1,1]){
      const dx=sign<0?x:u,dy=sign<0?y:v;
      if(blink)smile(c,dx,dy,r,blink);
      else gleam(c,dx-3,dy-5,2+4*pulse);
      c.save();c.globalAlpha*=happy?.59:.09+.24*pulse;
      oval(c,dx+sign*r*.66,dy+r*1.35,r*.96,r*.53,'#ff8f87');c.restore();
    }
    const lift=happy?1:box.w>100?Math.min(1,Math.max(0,(.67-Math.abs(t%3.24-1.17))/.29)):0;
    if(lift)wave(c,px,py,lift,t);
    gleam(c,sx-4,sy-4,8+17*pulse);
    if(front)gleam(c,w-sx,sy,8+13*pulse);
  }
  c.restore();
}
