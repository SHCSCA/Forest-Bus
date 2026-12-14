import {line,oval} from './paint-kit.mjs';

const ink='#745a43',cream='#fff6df';

// 首页小旗与路线图共用纸色、描线和视觉大小。
export function challengeFlag(c){
  c.save();c.rotate(-.12);c.lineJoin='round';
  c.beginPath();c.moveTo(-6,-7);c.bezierCurveTo(0,-11,3,-4,9,-7);
  c.lineTo(6,-1);c.lineTo(9,3);c.bezierCurveTo(2,6,1,-1,-6,3);
  c.closePath();c.strokeStyle=ink;c.lineWidth=1.15;c.fillStyle='#db8565';c.fill();c.stroke();
  line(c,-6,-8,-6,8,ink,1.7);oval(c,-6,-8,1.6,1.6,'#f9ce75');c.lineWidth=.85;c.stroke();
  c.beginPath();
  for(let j=0;j<10;j++){
    const a=j*Math.PI/5,r=j%2?1.35:3;
    c.lineTo(.3+Math.sin(a)*r,-2.2-Math.cos(a)*r);
  }
  c.fillStyle=cream;c.fill();
  c.beginPath();c.moveTo(-6,7);c.quadraticCurveTo(-4,2,1,5);
  c.quadraticCurveTo(-2,9,-6,7);c.fillStyle='#93b7a5';c.fill();c.stroke();
  c.restore();
}

export function emblem(c){
  c.save();c.rotate(-.15);
  for(const i of [-1,1]){
    line(c,i*6,7,i*8,12,ink,2.7);
    oval(c,i*8,-8,5,4.5,'#edb873');c.strokeStyle=ink;c.lineWidth=1.2;c.stroke();
  }
  oval(c,0,0,11,11,'#df8663');c.stroke();
  oval(c,0,0,8.6,8.6,cream);c.lineWidth=.7;c.stroke();
  line(c,0,-5.7,0,0,ink,1.7);line(c,0,0,4,1.7,ink,1.7);
  oval(c,0,0,1.45,1.45,'#c37243');
  c.restore();
}
