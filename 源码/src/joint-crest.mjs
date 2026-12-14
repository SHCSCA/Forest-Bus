import {line,oval} from './paint-kit.mjs';

// 森光的双叶与樱川的五瓣花在金色环扣上合成一枚车徽。
export function jointCrest(c,media,x,y,r,time){
  const t=(time??0)*.001,large=r>8;
  const shimmer=.5+.5*Math.sin(t*4);
  const artwork=media('vehicles/story/joint.webp');
  if(artwork?.width){
    const w=r*4.12,h=w*artwork.height/artwork.width;
    c.drawImage(artwork,x-w*.5,y-h*.46,w,h);
    if(time===undefined)return;
    const q=r*(large?.14:.18)*(.28+shimmer);
    c.save();c.globalAlpha*=.22+.78*shimmer;
    if(large){
      const u=x+r*(.68+.06*Math.sin(3*t)),v=y-r*.59;
      c.beginPath();c.moveTo(u,v-q*1.6);
      c.quadraticCurveTo(u+q*.14,v-q*.19,u+q,v);c.quadraticCurveTo(u+q*.11,v+q*.12,u,v+1.6*q);
      c.quadraticCurveTo(u-q*.11,v+q*.11,u-q,v);c.quadraticCurveTo(u-q*.11,v-q*.11,u,v-1.6*q);
      c.fillStyle='#fffde5';c.fill();
    }
    oval(c,x,y+r*.77,q*.72,q*.65,'#fffbc1');c.restore();return;
  }
  c.save();c.translate(x,y);c.scale(r,r);
  c.lineJoin='round';
  for(const d of [-1,1]){
    c.save();c.scale(d,1);
    c.beginPath();c.moveTo(.28,.1);c.quadraticCurveTo(1,-.86,1.94,-.55);
    c.quadraticCurveTo(1.72,.56,.48,.45);c.closePath();
    c.fillStyle='#62bb92';c.fill();c.strokeStyle='#815533';c.lineWidth=.087;c.stroke();
    if(large){
      c.beginPath();c.moveTo(.62,.17);c.quadraticCurveTo(1.48,.11,1.73,-.43);
      c.quadraticCurveTo(1.47,.35,.62,.17);c.fillStyle='#2b886d';c.fill();
      line(c,.66,.09,1.58,-.39,'#e1f5a6',.063);
      c.beginPath();c.moveTo(.15,.32);c.lineTo(.49,1.11);c.lineTo(.78,.86);c.lineTo(1.13,.92);
      c.lineTo(.65,.18);c.fillStyle=d>0?'#e98ca3':'#43aa85';c.fill();c.strokeStyle='#b0754c';c.lineWidth=.05;c.stroke();
    }
    c.restore();
  }
  oval(c,0,.025,1.018,1.018,'#966037');
  oval(c,0,0,.95,.95,'#ffda83');
  oval(c,0,0,.83,.83,'#be6173');
  for(let j=0;j<5;j++){
    const a=j*Math.PI*.4+.078*Math.sin(t*3),dx=Math.sin(a),dy=-Math.cos(a);
    const p=(u,v)=>[u*dx-v*dy,u*dy+v*dx];
    c.beginPath();c.moveTo(...p(.08,0));c.bezierCurveTo(...p(.4,-.52),...p(1.1,-.29),...p(.78,0));
    c.bezierCurveTo(...p(1.1,.29),...p(.4,.52),...p(.08,0));c.closePath();
    c.fillStyle=j%2?'#ffbdd3':'#ffe0e8';c.fill();
    if(large)line(c,...p(.23,0),...p(.51,0),'#fa8ca5',.05);
  }
  oval(c,0,0,.27,.27,'#cf7c24');oval(c,0,-.03,.225,.225,'#ffdc62');
  oval(c,-.064,-.11,.086,.065,'#fffcdc');
  if(large){
    c.save();c.globalAlpha*=.22+.7*shimmer;
    line(c,.32,-.74,.99,-.74,'#fff',.06);line(c,.65,-1.09,.65,-.39,'#fff',.06);c.restore();
  }else{
    c.globalAlpha*=shimmer;oval(c,.60,-.62,.225,.225,'#fff');
  }
  c.restore();
}
