import {oval,line} from './paint-kit.mjs';
import {sugarHeart} from './coach-effects.mjs';

// 每条是原画的宽高、两只眼的中心和随身饰物的中心，按 2、4、6 座排列。
// 使用同一份侧视原画镜像，所有局部动作均限制在原车可见像素内。
const faces={
 red:[
  [[319,247,240,100,289,89,168,205],[437,247,357,100,406,89,256,206],[432,295,345,122,399,111,252,257]],
  [[252,344,92,220,167,220,129,241],[284,396,105,270,187,270,146,294],[285,427,104,305,184,305,144,329]]],
 blue:[
  [[295,235,205,89,256,77,143,198],[425,246,327,91,384,82,235,208],[410,296,310,104,369,95,216,258]],
  [[267,346,95,209,178,209,137,230],[290,398,106,261,190,261,148,284],[294,427,106,292,189,292,148,314]]],
 green:[
  [[295,234,200,79,266,61,249,132],[429,237,326,83,396,63,382,133],[407,292,300,91,373,73,356,155]],
  [[271,353,91,199,184,197,140,270],[300,411,101,252,200,250,153,329],[297,430,102,284,197,282,151,357]]],
 purple:[
  [[303,238,216,93,271,81,188,66],[423,246,327,96,387,84,298,68],[415,293,317,111,379,98,284,79]],
  [[273,346,95,209,183,209,187,143],[304,398,107,259,198,258,221,190],[303,426,107,294,196,294,210,233]]]
};

function flash(c,x,y,r,col='#fff9bc'){
  c.save();c.translate(x,y);c.scale(r,r);c.beginPath();c.moveTo(0,-1.15);
  c.quadraticCurveTo(.10,-.12,1,0);c.quadraticCurveTo(.10,.12,0,1.15);
  c.quadraticCurveTo(-.10,.12,-1,0);c.quadraticCurveTo(-.10,-.12,0,-1.15);
  c.closePath();c.fillStyle=col;c.fill();c.restore();
}
function bubble(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r,r);
  const g=c.createLinearGradient(-1,-1,.45,.92);
  g.addColorStop(0,'#edfcff');g.addColorStop(.39,'#86e9ffe0');g.addColorStop(.76,'#89bbf7ab');g.addColorStop(1,'#f9d8fd');
  oval(c,0,0,1,1,g);c.strokeStyle='#4d9cca';c.lineWidth=.082;c.stroke();
  c.beginPath();c.arc(0,0,.8,3.35,4.51);c.lineWidth=.18;c.lineCap='round';c.strokeStyle='#fff';c.stroke();
  oval(c,.36,.58,.21,.10,'#fff');c.restore();
}
function orange(c,x,y,r,t){
  c.save();c.translate(x,y);c.scale(r,r);
  const g=c.createRadialGradient(-.3,-.3,0,0,0,1);
  g.addColorStop(0,'#ffdc52');g.addColorStop(.61,'#ffaf1e');g.addColorStop(1,'#ed780b');
  oval(c,0,0,.97,.87,g);c.strokeStyle='#c56a1d';c.lineWidth=.08;c.stroke();
  oval(c,-.36,-.38,.21,.089,'#fff5cb');c.translate(0,-.74);c.rotate(-.53+.29*Math.cos(t*8));
  oval(c,.46,0,.57,.285,'#6ea53a');c.strokeStyle='#467631';c.stroke();
  line(c,0,0,.67,-.04,'#dcec80',.08);c.restore();
}
export function storyToken(c,color,x,y,r,t){
  if(color==='blue')bubble(c,x,y,r);
  else if(color==='green')orange(c,x,y,r,t);
  else if(color==='red'){
    sugarHeart(c,x,y,r);oval(c,x-r*.42,y-r*.42,r*.16,r*.1,'#fffaf1');
  }else{
    flash(c,x,y,r*1.21,'#be79d8');flash(c,x,y,r,'#ffe07a');flash(c,x,y,r*.43,'#fffbdc');
  }
}
function closeEye(c,x,y,r,amount,color){
  const shade=color==='green'?'#f6be83':color==='blue'?'#fff8f2':'#fff1da';
  const fur=c.createRadialGradient(x,y,0,x,y,r*1.51);
  fur.addColorStop(0,shade);fur.addColorStop(.73,shade);fur.addColorStop(1,shade+'00');
  c.save();c.globalAlpha*=amount;oval(c,x,y,r*1.51,r*1.51,fur);
  c.beginPath();c.moveTo(x-.8*r,y+.09*r);c.quadraticCurveTo(x,y+(color==='blue'?.86:-.78)*r,x+.8*r,y+.09*r);
  c.lineCap='round';c.lineWidth=.34*r;c.strokeStyle='#693b30';c.stroke();c.restore();
}
export function storyFace(c,box,car,dir,time,happy){
  const {color,cap}=car,idx=cap/2-1,front=dir==='down',t=time*.001+(Number(car.id)||0)*.419;
  const cycle=t%3.1,pulse=.5+.5*Math.cos(t*4.2);
  c.save();c.translate(box.x,box.y);c.globalCompositeOperation='source-atop';
  if(dir==='up'){
    const {w,h}=box;
    const y=h*[.76,.79,.817][idx];
    const x=w*(.5+.022*Math.sin(t*6));
    if(color==='green')orange(c,x,y,h*(.059+.006*pulse),t);
    else storyToken(c,color,x,y,w*(.047+.058*pulse),t);
    c.globalAlpha*=pulse*.7;
    for(const k of [.16,.84])oval(c,w*k,h*.806,w*.047,h*.035,'#ffce8a');
    c.restore();return;
  }
  const [w,h,lx,ly,rx,ry,ax,ay]=faces[color][front?1:0][idx];
  c.scale(box.w/w,box.h/h);
  const r=front?17:14,mx=(lx+rx)*.5,my=(ly+ry)*.5+r*1.22;
  const blink=Math.min(1,Math.max(0,(.15-Math.abs(cycle-2.65))/.074));
  const act=happy?1:Math.min(1,Math.max(0,(.54-Math.abs(cycle-1.15))/.18));
  for(const [x,y,k] of [[lx,ly,-1],[rx,ry,1]]){
    const shut=Math.max(blink,color==='purple'||(color==='red'&&k>0)?0:act);
    if(shut)closeEye(c,x,y,r,shut,color);
    else if(color==='purple'&&act)flash(c,x,y,r*(.48+.34*pulse)*act);
    else flash(c,x-4,y-4,r*(.12+.29*pulse),'#fff');
    c.save();c.globalAlpha*=.1+.26*act;
    oval(c,x+k*r*.57,y+r*1.3,r*.87,r*.48,'#ff9391');c.restore();
  }
  if(color==='green'){
    const lift=happy?.75:Math.max(0,Math.sin((cycle-.47)*4.5))**2;
    orange(c,ax,ay-10*lift,r*(1.48+.12*lift),t);
    flash(c,ax-10,ay-6-10*lift,2+pulse*6);
  }else if(color==='purple'){
    const u=cycle/3.1,low=front&&cap<6;
    const x=low?w*.5+(u-.5)*24:ax+(front?-24:7)+u*37;
    const y=low?h*.56+4*Math.sin(u*Math.PI):ay+12-26*Math.sin(u*Math.PI);
    flash(c,x,y,5+11*pulse);
    if(happy)flash(c,x-5,y-3,16);
  }else{
    if(!front)flash(c,ax-3,ay-4,8+10*pulse);
    const u=happy?.52:(cycle-.5)/1.45;
    if(u>0&&u<1){
      const size=Math.sin(u*Math.PI),blue=color==='blue';
      const x=mx-(blue?1:1.8)*u*r,y=my+(blue?.87:1.33)*r*u;
      storyToken(c,color,x,y,r*size*(blue?1.36:1.13),t);
      if(blue&&u>.7)for(let j=0;j<3;j++)flash(c,x+Math.cos(j*2)*r*u*1.4,y+Math.sin(j*2)*r*u*1.4,r*size*.52);
    }
  }
  c.restore();
}
