import {line,oval,rect} from './paint-kit.mjs';

export function keepsakeIcon(c,index,x,y,size){
  c.save();c.translate(x,y);c.scale(size/48,size/48);
  c.lineJoin=c.lineCap='round';
  const ink='#774834',milk='#fff6d8',gold='#ffcb60',pink='#ff947e';
  const l=(...a)=>line(c,...a),o=(x,y,w,h,f,s)=>{
    oval(c,x,y,w,h,f);if(s){c.strokeStyle=ink;c.lineWidth=s;c.stroke();}
  };
  const b=(x,y,w,h,r,f,s=1.4)=>rect(c,x,y,w,h,r,f,s&&ink,s);
  function g(y,h,a,z){
    const v=c.createLinearGradient(0,y,0,h);
    v.addColorStop(0,a);v.addColorStop(1,z);return v;
  }
  function p(f,s,...v){
    c.beginPath();c.moveTo(v[0],v[1]);
    for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);
    c.closePath();c.fillStyle=f;c.fill();
    if(s){c.lineWidth=s;c.strokeStyle=ink;c.stroke();}
  }
  function face(y){
    for(const d of [-1,1]){
      o(d*4,y,1.1,1.45,ink);o(d*6,y+2,1.6,1,pink);
    }
    c.beginPath();c.moveTo(-1.5,y+1);c.quadraticCurveTo(0,y+3.6,1.5,y+1);
    c.lineWidth=1;c.strokeStyle=ink;c.stroke();
  }
  function star(x,y,r,f=milk){
    c.save();c.translate(x,y);c.scale(r,r);
    p(f,0,0,-1,.28,-.26,.93,0,.28,.26,0,1,-.28,.26,-.93,0,-.28,-.26);
    c.restore();
  }
  for(let i=0;i<3;i++)o(0,18,19-i*3,4-i,'#78462516');
  if(index===0){
    for(const d of [-1,1]){
      l(12*d,-6,-12*d,16,ink,6);
      l(12*d,-6,-12*d,16,d<0?'#d48855':'#f8bf7c',3.4);
    }
    for(const d of [-1,1])l(10*d,16,14*d,16,ink,2.6);
    o(0,5,2.6,2.6,gold,1.1);o(-.5,4.5,.9,.9,milk);
    b(-19,-15,38,14,5,'#c95540');
    b(-19,-18,38,13,5,g(-18,-5,'#ffab7b','#f66b58'));
    l(-14,-15,-8,-15,milk,1.6);
    p(milk,0,-6,-15,0,-12,6,-15,5,-9,0,-6,-5,-9);
    for(const d of [-1,1]){
      l(2*d,-10,d*3,-10.6,ink,1);
      for(const i of [9,13])l(i*d,-7,(i+1.4)*d,-7,'#ffce9a',.9);
    }
    o(0,-8,1.2,.9,ink);
  }else if(index===1){
    const blue=g(-7,12,'#a6dff8','#5491cf');
    p(g(-12,19,'#dfbd94',milk),1.5,-14,-13,14,-13,11,16,8,19,-8,19,-11,16);
    b(-14,-6,28,18,3,blue);
    l(-11,-3,-11,7,'#ddf5ff',1.4);
    b(-1,-21,9,3,1.4,'#6795be',1);
    for(const d of [-1,1])o(d*6,-1,2.6,2.6,milk,1);
    o(0,4,8,6,milk,1);face(3);
    o(0,4,1.4,1,ink);star(10.5,5,2);
    b(-14,-19,28,7,3,blue);
    b(-17,-15,34,5,2,'#94d7ed');
    l(-10,-17,-4,-17,milk,1.4);
  }else if(index===2){
    b(-15,11,30,8,3,'#b85f4e');
    l(-12,17,9,17,pink,1);
    b(-18,5,36,10,3,g(5,15,'#ffe99b','#e89533'));
    l(-14,8,-9,8,milk,1.5);star(13,10,3);
    l(-13,12,9,12,'#d78a3f',1);
    b(-7,-6,14,13,3,g(-1,6,'#cf8232',gold));
    for(const d of [-1,1]){
      l(4*d,-9,7*d,-18,ink,8);
      l(4*d,-9,7*d,-18,milk,5);
      l(4*d,-9,7*d,-17,pink,2);
    }
    o(0,-5,11,8.5,g(-15,5,milk,'#ffc34e'),1.5);face(-5);
    o(-4,-10,2.7,1,'#ffffff');
  }else if(index===3){
    o(0,13,21,6,'#c17a46',1.5);o(0,10,21,6,'#f5bc76',1.5);
    o(0,10,17,4,'#bc7544');
    c.translate(-4,0);
    for(const d of [-1,1]){
      c.beginPath();c.moveTo(d*4,-11);c.bezierCurveTo(d*4-5,-15,d*4+4,-16,d*4,-20);
      c.strokeStyle='#c9915d';c.lineWidth=1.8;c.stroke();
    }
    b(-12,-7,24,19,8,g(-7,12,'#e0f1b3','#72b187'));
    o(0,-6,12,4.7,milk,1.4);o(0,-5.7,9,2.6,'#8aa340');
    o(-3,-6,3,.65,'#dce972');o(2,-6,.8,.6,milk);
    l(-10,-1,-10,2,milk,1);
    face(5);o(16,6,5.8,5,g(1,10,'#ffd957','#f28934'),1.3);
    o(17,1,3,1.7,'#639854',1);o(14,5,1.3,.8,milk);
  }else{
    c.rotate(.15);
    p(g(-15,20,'#dec2fa','#9667cc'),1.5,-12,-14,12,-14,12,19,0,12,-12,19);
    b(-12,-16,24,5,2,g(-16,-11,milk,gold));
    o(0,-14,2.8,2.8,ink);
    l(0,-14,6,-21,ink,3);l(0,-14,6,-21,milk,1.5);
    c.beginPath();c.arc(-1,0,7.5,.31,-1.52);
    c.bezierCurveTo(-4,-1,1,5,6.2,2.3);
    c.fillStyle=g(-7,7,milk,gold);c.fill();
    star(5,-4,4,'#fff9bd');star(6,4,1.5);
    for(const d of [-1,1])l(d*10,-8,d*10,10,'#f4d6fc',.65);
    for(const d of [-1,1])l(0,9,d*9,14,milk,1.2);
  }
  c.restore();
}
