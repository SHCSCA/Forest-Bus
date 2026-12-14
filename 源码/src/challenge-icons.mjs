import {label,line,oval,rect,pressScale} from './paint-kit.mjs';

// 两个图案共用 64 单位画布。闹钟配闪电，两辆巴士用手指点选。
export function emblem(c,daily){
  const edge='#673527',milk='#fff8db';
  c.save();c.scale(.49,.49);c.lineJoin=c.lineCap='round';
  function gradient(y,end,a,b){
    const g=c.createLinearGradient(0,y,0,end);g.addColorStop(0,a);g.addColorStop(1,b);return g;
  }
  function stroke(w=2.4,color=edge){c.strokeStyle=color;c.lineWidth=w;c.stroke();}
  function dot(x,y,w,h,fill,s){oval(c,x,y,w,h,fill);if(s)stroke(s);}
  function box(x,y,w,h,r,f,s=2.3){rect(c,x,y,w,h,r,f,s?edge:null,s);}
  function path(fill,x,y,...xy){
    c.beginPath();c.moveTo(x,y);
    for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
    c.closePath();c.fillStyle=fill;c.fill();stroke();
  }
  dot(0,25,25,4,'#85543530');
  if(daily){
    c.rotate(-.13);
    const coral=gradient(-19,21,'#ffaf66','#e04437');
    for(const i of [-1,1]){
      c.save();c.scale(i,1);
      line(c,11,15,16,24,edge,6);
      line(c,11,15,16,24,'#f9884e',2.3);
      c.translate(15,-18);c.rotate(.6);
      dot(0,0,11.5,9,gradient(-8,4,'#ffb36d','#ff5648'),2.5);
      line(c,-3,-5,2,-5,milk,2.4);c.restore();
    }
    dot(0,2,22,22,coral,2.6);
    dot(0,1,17.6,17.6,gradient(-16,19,'#fffff3','#ffe9a1'),2);
    line(c,0,-10,0,1,edge,3.8);line(c,-8,-3,0,1,edge,3.8);
    dot(0,1,3,3,'#ff6854',1.6);
    for(const i of [-1,1]){
      dot(i*8,6,1.7,2.1,edge);
      dot(i*11,9,2,1.2,'#f48365');
    }
    c.beginPath();c.arc(0,8,3,0,Math.PI);stroke(1.8);
    path(gradient(-9,24,'#fffd82','#ffa419'),19,-6,32,-6,24,5,32,5,14,26,17,12,10,12);
    line(c,21,-2,26,-2,milk,1.8);
    for(let i=0;i<2;i++)line(c,-32-i*3,-7+i*10,-25,-7+i*10,'#e66b37',3.3);
  }else{
    for(const i of [-1,1]){
      c.save();c.translate(i*13,i<0?-6:1);c.rotate(i*.14);
      const front=i>0;
      for(const j of [-1,1])box(j*9-3.5,10,7,11,3,'#563d39');
      box(-16,-18,32,34,8,front?'#248c86':'#df8b42');
      box(-16,-20,32,32,7,front?gradient(-20,12,'#94f3cb','#46bfa7'):gradient(-20,12,'#fff389','#ffb344'));
      box(-13,-14,26,15,4,gradient(-14,1,'#ace9fc','#fffcdf'),1.8);
      box(-6,-18,12,2.4,1.2,milk,0);
      for(const j of [-1,1]){
        dot(j*6,-6,1.8,2.4,edge);
        dot(j*10,6,2.6,2.6,milk,1.5);
      }
      c.beginPath();c.arc(0,4,3,0,Math.PI);stroke(2);c.restore();
    }
    c.save();c.translate(17,14);c.rotate(-.5);
    for(const k of [0,1]){
      const f=k?milk:edge,w=k?6:10;
      line(c,-5,6,-5,-7,f,w);line(c,-10,5,-6,11,f,w);
      line(c,-4,8,5,8,f,w+4);line(c,1,3,1,9,f,w);line(c,7,5,7,9,f,w);
    }
    c.restore();
    for(const i of [-1,0,1])line(c,9+i*6,-21,9+i*10,-29+Math.abs(i)*2,'#df7830',3.6);
  }
  c.restore();
}

export function challengeEntry(c,h,y,key,progress){
  const daily=key==='daily',s=pressScale(h,key,'side');
  const color=daily?'#ad4724':'#236e61',dim=daily&&progress;
  const sub=daily?(progress?'今日已完成':'首通20票起'):progress===101?'全部答对':progress?progress+'/101 题':'答题集车皮';
  c.save();c.translate(36,y+31);c.scale(s,s);
  const paper=c.createLinearGradient(0,-31,0,14);
  paper.addColorStop(0,daily?'#fff0d9':'#edf8eb');paper.addColorStop(.85,'#fffbef');
  rect(c,-29,-29,58,62,19,'#5a312624');
  rect(c,-29,-31,58,62,19,paper,'#b99873',.9);
  c.save();c.translate(0,-16);c.scale(.94,.94);emblem(c,daily);c.restore();
  const font={align:'center',bold:true,max:51};
  label(c,daily?'每日加急':'一手挑战',0,5.7,11.7,'#503526',font);
  label(c,sub,0,20,10.1,dim?'#2a684f':color,font);
  c.restore();
  h.push({x:6,y,w:60,h:62,action:key,value:'side'});
}
