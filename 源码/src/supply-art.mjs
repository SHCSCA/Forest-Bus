import {line,oval,rect} from './paint-kit.mjs';

export function supplyIcon(c,key,x,y,size){
  const ink='#693b2c',milk='#fff9de',white='#fffef5',small=size<35,edge=small?3.1:2.3;
  c.save();c.translate(x,y);c.scale(size/64,size/64);
  c.lineJoin=c.lineCap='round';
  function g(top,bottom,...colors){
    const v=c.createLinearGradient(0,top,0,bottom);
    colors.forEach((col,i)=>v.addColorStop(i/(colors.length-1),col));
    return v;
  }
  function l(...a){line(c,...a);}
  function stroke(s,col=ink){c.lineWidth=s;c.strokeStyle=col;c.stroke();}
  function o(x,y,w,h,f,s=0,col){
    oval(c,x,y,w,h,f);if(s)stroke(s,col);
  }
  function b(x,y,w,h,r,f,s=edge,col=ink){rect(c,x,y,w,h,r,f,s?col:null,s);}
  function path(x,y,...segments){
    c.beginPath();c.moveTo(x,y);
    for(const p of segments){
      if(p.length===2)c.lineTo(...p);
      else if(p.length===4)c.quadraticCurveTo(...p);
      else c.bezierCurveTo(...p);
    }
  }
  function fill(f,s=edge,col){
    c.closePath();c.fillStyle=f;c.fill();if(s)stroke(s,col);
  }
  function star(x,y,r){
    c.save();c.translate(x,y);c.scale(r,r);
    path(0,-1,[.09,-.21,.83,0],[.15,.17,0,1],[-.17,.18,-.83,0],[-.1,-.2,0,-1]);
    fill('#ffcf48',.19,'#9d542b');
    o(-.06,-.2,.12,.17,white);c.restore();
  }
  for(let i=0;i<3;i++)o(0,24,24-4*i,5-i,'#80442016');
  if(key==='undo'){
    c.translate(-.6,.7);
    path(-27,-9,[-29,-11,-26,-14],[-10,-27],[-5,-31,-5,-25],[-5,-20],[3,-20],
      [36,-20,38,24,5,25],[-1,25],[-4,25,-4,22],[-4,15],[-4,12,0,12],[4,12],
      [19,12,19,-6,4,-6],[-5,-6],[-5,0],[-5,5,-10,2]);
    fill(g(-26,24,'#ffdd81','#ffab4f','#f38139'));
    path(-22,-13,[-10,-23]);stroke(2.6,milk);
    path(-22,-9,[-9,-1]);stroke(2,'#e97438');
    path(-1,-16,[12,-17,19,-12,21,-6]);stroke(2.7,'#ffedac');
    path(25,3,[24,16,12,20]);stroke(2.6,'#d96531');
    c.translate(-10,12);
    o(0,1,14,14,'#d99044',edge);
    o(0,0,13,13,g(-13,12,'#fff9b9','#ffc761'));
    o(0,0,10.6,10.6,g(-11,6,'#ffddb0',white),1.4,'#b57649');
    if(!small)for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const r=i%3?.62:1;
      o(Math.cos(a)*8.6,Math.sin(a)*8.6,r,r,'#cd8144');
    }
    l(0,-6.6,0,0,ink,2.8);l(0,0,5,3,ink,2.8);o(0,0,1.8,1.8,'#ed704a');
  }else if(key==='shuffle'){
    for(const d of [-1,1]){
      const rabbit=d>0;
      c.save();c.translate(10*d,rabbit?-4:-7);c.rotate(.21*d);
      const shade=rabbit?'#855fac':'#3e9587';
      b(-14,-17,28,36,5,shade);
      b(-14,-19,28,35,5,rabbit?g(-18,15,'#ffd6fc','#af82df'):g(-18,15,'#c1f1ce','#64c4ad'));
      l(-9,-15,-3,-15,white,1.7);
      c.translate(rabbit?0:-1,-2);
      for(const e of [-1,1]){
        if(rabbit){
          l(e*4,-5,e*6,-11,ink,6.7);l(e*4,-5,e*6,-11,milk,4);
          if(!small)l(e*4,-6,e*6,-11,'#f99c9a',1.7);
        }else o(e*6,-5,3.6,3.8,'#ffdb92',1.6);
      }
      o(0,1,10,8,g(-5,9,rabbit?white:milk,rabbit?'#ffe8d9':'#ffc981'),1.6);
      for(const e of [-1,1]){
        o(e*4,.1,1.35,1.7,ink);o(e*6,3,1.7,1,'#ff9d91');
      }
      o(0,2,1.25,1,rabbit?'#ec7580':ink);
      c.restore();
    }
    for(const d of [1,-1]){
      c.save();c.translate(0,16);c.scale(1,d);
      const f=d===1?g(-8,13,'#a9f6d6','#68d8bb'):g(12,-8,'#ffef89','#ffb741');
      path(-20,-9,[-8,-9],[1,-9,1,3,7,3],[12,3],[12,-1],[24,6],[12,13],[12,9],
        [7,9],[-1,9,-2,-3,-8,-3],[-20,-3],[-23,-3,-23,-9,-20,-9]);
      fill(f,edge);
      if(!small)l(-18,-6-d,-10,-6-d,milk,1.3);
      c.restore();
    }
  }else if(key==='magnet'){
    c.save();c.translate(-1,.5);c.rotate(.48);
    path(-14,-14,[-14,6],[-14,25,14,25,14,6],[14,-14]);
    stroke(17.5);stroke(13,g(-11,27,'#ffa099','#ff625b','#d6373b'));
    path(0,20.25,[7.2,20.25,14,15.5,14,6],[14,-14]);
    c.lineCap='butt';stroke(13,g(-10,27,'#84c6ff','#5489e8','#485bc4'));
    c.lineCap='round';
    path(-18,-8,[-18,7],[-18,13,-14,17]);stroke(2.6,'#ffd8b0');
    path(10,-8,[10,5],[10,12,4,15]);stroke(2.4,'#bde9ff');
    for(const d of [-1,1]){
      b(14*d-7.8,-21,15.6,11,2.4,g(-21,-10,white,'#ffe2ad'));
      l(14*d-4.7,-18,14*d+3,-18,white,2);
    }
    c.restore();
    star(7,-16,small?7:6.6);star(-24,-14,5);
  }else if(key==='bay'){
    c.translate(-.7,0);
    c.save();c.translate(-4,-3);c.rotate(-.08);
    b(-21,-21,42,46,9,'#238583');
    b(-21,-22,42,43,9,g(-22,21,'#98ecd3','#42bba9','#259996'));
    b(-18,-19,36,37,7,null,1.4,'#cff8d8');
    l(-13,-17,-6,-17,milk,1.7);
    for(const dy of [2,0]){
      path(-7,11+dy,[-7,-12+dy],[1,-12+dy],[14,-12+dy,14,3+dy,1,3+dy],[-7,3+dy]);
      stroke(6.5,dy?'#26736c':white);
    }
    if(!small){
      for(const k of [-1,1])o(-14,k*12,1.1,1.1,'#257e77');
      o(13,-14,1.1,1.1,'#257e77');
    }
    c.restore();
    c.save();c.translate(14,12);
    function cross(f,w){
      l(-10,0,10,0,f,w);l(0,-10,0,10,f,w);
    }
    cross(ink,13);cross('#e99031',8.5);c.translate(0,-1);
    cross(g(-14,12,'#ffed80','#ffcd3d','#ffb12f'),7.7);
    l(-8,-2,-3,-2,milk,1.9);l(-1,-10,-1,-5,milk,2);
    c.restore();
  }
  c.restore();
}
