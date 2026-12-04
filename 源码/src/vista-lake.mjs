import {beginInkPath} from './vista-path.mjs';
// Props are registered to the painted surfaces of the 1376×768 finished plate.
// The viewer applies the same centred cover crop to the plate and the props.
const scale = 1260 / 768;
const trim = (1376 * scale - 2240) / 2;
const toWorldX = x => x * scale - trim;
export const lakeDecorations=[
  [1,764,554],[22,234,365],[19,234,365],[5,405,373],[7,283,550],[27,1160,550]
].map(([id,x,y])=>({id,x:toWorldX(x),y:y*scale}));
const ink='#695340',shade='#695434',cream='#fbefd2',wood='#d7ad78';
function path(c,d,fill,edge=ink,w=.9) {
  beginInkPath(c,d);
  if(fill){c.fillStyle=fill;c.fill();}
  if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke();}
}
function ellipse(c,x,y,rx,ry,fill,edge=null,w=.75,tilt=0) {
  c.beginPath();c.ellipse(x,y,rx,ry,tilt,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill();}
  if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke();}
}
function at(c,x,y,paint){
  c.save();c.translate(x,y);paint();c.restore();
}
function shadow(c,x,y,rx,ry) {
  c.save();c.translate(x,y);c.scale(rx,ry);
  const s=c.createRadialGradient(0,0,0,0,0,1);s.addColorStop(0,'rgba(84,65,54,.27)');s.addColorStop(.66,'rgba(107,88,71,.13)');s.addColorStop(1,'rgba(110,97,76,0)');
  ellipse(c,0,0,1,1,s);c.restore();
}
function post(c,bell) {
  shadow(c,4,1,22,5);
  path(c,'M-3 -2 L-4 -49 L1 -52 L3 -3 L0 0 Z','#b58d63');
  path(c,'M-1 -48 L0 -9 M1 -36 L2 -12',null,'#e6bf8a',.7);
  path(c,'M-24 -45 Q-19 -50 -16 -52 L14 -60 L20 -55 L18 -36 L-17 -27 L-23 -30 Z','#a98057');
  path(c,'M-23 -46 L-17 -51 L14 -58 L18 -55 L16 -38 L-18 -30 L-22 -32 Z','#e1bc88');
  path(c,'M-19 -44 Q-5 -49 14 -53 M-17 -33 Q-4 -36 13 -40',null,'#b68f68',.65);
  path(c,'M-15 -39 Q-10 -49 -3 -46 Q-7 -40 -15 -39 M-11 -41 Q-5 -40 -3 -43 M0 -43 L11 -46 M7 -49 L12 -46 L7 -42',null,'#756e4a',1.3);
  ellipse(c,-18,-38,.85,.85,'#8b7353');ellipse(c,13,-47,.85,.85,'#8b7353');
  c.save();
  const angle=bell?Math.sin(bell.progress*16)*bell.amount*Math.PI/10:0;
  c.translate(12,-35);c.rotate(angle);c.translate(-12,35);
  path(c,'M12 -35 Q14 -31 13 -27',null,shade,.8);
  path(c,'M9 -22 Q10 -25 10 -27 Q13 -31 15 -27 L16 -24 L17 -23 Q14 -20 9 -22 Z','#c8a15f');
  ellipse(c,13.8,-21,1.1,1.3,'#795a42');path(c,'M11 -26 L12 -27',null,'#fff0ac',.9);
  c.restore();
}
function mug(c,x,y,iced=false){
  at(c,x,y,()=>{
    if(iced){
      path(c,'M-2.8 -6 L2.8 -6 L2.2 -.3 Q0 1 -2.2 .1 Z','#b5aa93','#796650',.55);
      path(c,'M-2.4 -4.3 L2.4 -4.3 L1.9 -.8 Q0 0 -1.9 -.7 Z','#735543',null);
      ellipse(c,0,-5.9,2.8,1.05,'#efe1c7','#8a755f',.45);
      path(c,'M.2 -5.5 L1.4 -10 M-1 -5 L-.2 -4.8 M.6 -4.6 L1.1 -4.8',null,'#f8e9cc',.9);
      path(c,'M1 -6 L2.1 -10 L3.5 -10',null,'#857159',.75);
    }else{
      ellipse(c,0,.3,4,1.2,'#d6c2a3','#8f785d',.4);
      path(c,'M1.8 -3 Q5 -4.1 3.8 -1.8 L2.2 -1',null,'#92724f',.7);
      path(c,'M-2.5 -3.1 Q-2.4 .8 .1 .4 Q2.2 .2 2.2 -3.1 Z',cream,'#957d5d',.6);
      ellipse(c,0,-3.1,2.4,.8,'#916b4c','#a68866',.45);
    }
  });
}
function picnic(c){
  shadow(c,1,1,34,8);
  for(const [x,y] of [[-26,-6],[25,-5],[0,3]]){
    path(c,`M${x-2} ${y-17} l4 -1 l-1 18 l-3 1 Z`,'#b99367');
  }
  path(c,'M-32 -22 L-3 -32 L29 -22 L28 -17 L-2 -5 L-32 -15 Z',wood);
  const cloth='M-32 -22 L-3 -33 L30 -23 L28 -13 Q25 -11 22 -13 L-3 -3 Q-6 -5 -8 -4 L-32 -13 Z';
  path(c,cloth,'#f2e6c7');
  c.save();beginInkPath(c,cloth);c.clip();
  for(let n=-5;n<6;n++){
    path(c,`M${n*10-42} -37 l95 34 M${n*10+46} -37 l-90 36`,null,'rgba(168,131,104,.36)',1.45);
  }c.restore();
  path(c,'M-32 -22 L-3 -11 L30 -23 M-3 -11 L-3 -4',null,'#c2aa88',.7);
  path(c,'M-4 -25 Q-8 -21 -6 -18 Q-3 -15 0 -19 Q1 -21 -2 -25 Z','#a8c5ad','#697d6e',.6);
  path(c,'M-3 -24 Q-5 -32 -9 -34 M-3 -24 Q-3 -32 2 -34 M-3 -27 L-3 -36',null,'#7b875f',.7);
  for(const [x,y] of [[-9,-34],[2,-34],[-3,-36]]){ellipse(c,x,y,2.2,1.7,'#fbecd2','#b49473',.45);ellipse(c,x,y,.7,.7,'#bf8e52');}
  mug(c,-17,-20);mug(c,11,-21);
}
function fruit(c,x,y,r){
  ellipse(c,x,y,r,r*.89,'#e6be67','#987a4c',.65,.16);
  path(c,`M${x-2} ${y-r*.5} q1 -1.4 2 -.9`,null,'#fae1a3',1);
  path(c,`M${x} ${y-r*.82} q1.3 -2.5 3.3 -1.9 q-.6 2 -3.3 1.9`,'#889467','#7f825d',.4);
}
function citrus(c){
  shadow(c,0,1,34,8);
  path(c,'M-26 -24 L-21 -23 L-21 0 L-25 1 Z M20 -25 L24 -25 L23 -2 L20 -1 Z','#b58c63');
  path(c,'M-30 -30 L-4 -38 L23 -30 L26 -15 L0 -6 L-28 -14 Z','#bd9669');
  path(c,'M-29 -28 L-27 -15 L0 -7 L0 -19 Z','#ca9b6b');
  path(c,'M0 -19 L26 -28 L25 -15 L0 -7 Z','#ab8259');
  path(c,'M-29 -29 L-4 -37 L26 -29 L0 -19 Z','#99805b');
  for(const [x,y,r] of [[-13,-30,5],[-3,-33,4.6],[7,-32,4.8],[13,-28,4.9],[2,-26,5.1],[-7,-26,4.5],[-18,-26,4.5]])fruit(c,x,y,r);
  path(c,'M-29 -28 L0 -19 L26 -28 L25 -24 L0 -15 L-28 -24 Z','#e3bd86');
  path(c,'M-24 -17 L-3 -11 M4 -12 L21 -18',null,'#947550',.8);
  path(c,'M11 -32 L10 -47 L19 -50 L21 -44 L12 -41',cream,'#9a805a',.75);
  ellipse(c,15.8,-46,1.8,1.6,'#c9a152');
}
function cafe(c,cupLifted) {
  // Both cords start on the existing awning. Its scalloped hem stays in front of the fixings.
  at(c,397,333,()=>{
    path(c,'M-11 -10 L-11 1 M12 -6 L12 5',null,'#78634a',.95);
    path(c,'M-17 -1 L17 4 L17 20 L-17 15 Z','#b9956e','#7c634f',.8);
    path(c,'M-15 1 L15 5.2 L15 17 L-15 13.1 Z','#586a60','#786959',.5);
    c.save();c.transform(1,.145,0,1,0,0);c.font='7px "Microsoft YaHei",sans-serif';c.fillStyle='#f9eed2';c.textAlign='center';c.fillText('冰美式',.1,10.5);c.restore();
  });
  at(c,428,347,()=>{
    path(c,'M0 -14 L0 -6',null,'#7e684f',.75);
    ellipse(c,0,.2,6.8,7,'#d9b488','#8c7257',.8);
    ellipse(c,-3.1,-2.4,1.7,1.8,'#8faeb5');ellipse(c,3.1,-2.4,1.7,1.8,'#8faeb5');
    ellipse(c,0,.7,4.4,3.8,'#94acb1','#74868a',.4);ellipse(c,0,1.7,2.2,1.4,'#e7d9b6');
    for(const x of [-1.8,1.8])ellipse(c,x,0,.45,.5,'#635948');ellipse(c,0,.9,.6,.4,'#6d5e4c');
  });
  ellipse(c,359,414,3.4,1.3,'#c4a687','#9b896d',.48);
  if(!cupLifted)at(c,359,414,()=>mug(c,0,0,true));
  at(c,374,416,()=>mug(c,0,0,true));
}
function looseCoffeeTable(c,steam=0){
  shadow(c,2,1,29,6);
  path(c,'M-18 -21 L-20 1 L-16 1 L-12 -20 M15 -20 L17 1 L21 1 L19 -21 M-2 -18 L-3 5 L1 5 L4 -19','#9b6847');
  ellipse(c,0,-21,26,9,'#b58152','#6d4f3b',1);
  ellipse(c,0,-24,26,9,'#e1bc86','#896342',1);
  path(c,'M-20 -25 Q-13 -31 7 -30 M-19 -21 Q-1 -15 17 -22',null,'#ba8758',.75);
  mug(c,-8,-26,true);mug(c,9,-25,true);
  path(c,'M32 0 L30 -27 L33 -27 L35 0 M29 -2 L37 -2 L38 0 L29 1Z','#a9794e');
  path(c,'M22 -43 L37 -47 L43 -31 L26 -26Z','#d6ac74','#765540',1);
  path(c,'M25 -41 L36 -44 L40 -34 L28 -30Z','#748e88',null);
  ellipse(c,33,-37,4,3.4,'#b6d5d2');ellipse(c,30,-39.6,1.3,1.2,'#b6d5d2');ellipse(c,35,-41,1.2,1.1,'#b6d5d2');
  if(steam>0){
    c.save();c.globalAlpha*=steam*.82;
    path(c,'M8 -33 Q3 -36 9 -38 Q14 -40 10 -45',null,'#edfdf6',1.3);c.restore();
  }
}
function pool(c,t){
  const drift=Math.sin(t/3100)*.5;
  at(c,279,548+drift,()=>{
    ellipse(c,1,3,21,4.6,'rgba(90,133,108,.21)');
    const fur=c.createLinearGradient(0,-23,2,4);fur.addColorStop(0,'#c5ca93');fur.addColorStop(.64,'#b2ba86');fur.addColorStop(1,'#91a07c');
    path(c,'M-17 -.3 C-17 -8 -14 -16 -8 -18 C-7 -22 -2 -24 5 -21 C15 -21 21 -17 22 -13 Q29 -11 28 -7 Q27 -2 18 -.6 C10 2 -7 4 -17 -.3 Z',fur,'#776d4f',1);
    path(c,'M-12 -7 l1.4 -1.3 M-9 -8 l.9 -1.3 M-13 -3 l1.4 -1 M-8 -5 l1 -.9 M-3 -8 l1 -1',null,'rgba(115,127,90,.55)',.6);
    path(c,'M-11 -15 Q-10 -23 -6 -22 Q-3 -20 -5 -16 Z','#aabc83');ellipse(c,-8,-19,1.7,1.6,'#b89a74');
    path(c,'M5 -20 Q8 -25 10 -22 Q11 -19 9 -18', '#a5ac79',ink,.65);
    ellipse(c,19,-8,9.3,5.6,'#d0c5a0',null,.7,-.12);
    path(c,'M9 -10 Q11 -8 14 -10 M22 -10 Q24 -10 25 -10.8 M21 -7 Q23 -6 25 -7',null,'#6b604d',.9);
    path(c,'M-6 -21 Q-5 -25 -2 -27 Q2 -29 8 -26 L13 -24 L10 -21 L2 -22 L-2 -20 Z','#eee7cd','#9c9578',.85);
    path(c,'M-3 -24 Q0 -26 5 -24 M7 -25 L10 -24',null,'#b4baa3',.7);
    path(c,'M0 -26 l3.5 1 M2 -27 l3.4 1',null,'#b9c6af',.65);
    path(c,'M-23 1 Q-6 6 12 3 M16 1 Q23 0 30 -2 M-15 5 Q0 8 9 6',null,'rgba(233,246,220,.92)',1.15);
  });
  at(c,321,555-drift,()=>{
    ellipse(c,0,2.3,12.7,3.3,'rgba(86,140,122,.22)');ellipse(c,0,0,11.7,3.2,'#c6a877','#867754',.75,-.08);
    path(c,'M-9 1 Q-1 2.3 8 -.7',null,'#a98c65',.7);mug(c,1,-2);
    path(c,'M-14 3 Q-5 6 2 4',null,'#dfefda',.75);
  });
}
function lily(c,x,y,size,t,i){
  at(c,x,y,()=>{
    c.scale(size,size);const breath=.5+.5*Math.sin(t/1500+i);
    c.save();c.scale(1,.42);
    const glow=c.createRadialGradient(0,2,1,0,2,22);glow.addColorStop(0,'rgba(199,247,216,'+(.57+breath*.18)+')');glow.addColorStop(1,'rgba(156,229,209,0)');
    ellipse(c,0,2,22,22,glow);c.restore();
    ellipse(c,.7,1.5,8.5,2.1,'rgba(99,146,132,.28)');
    ellipse(c,.6,3,6.9,1.15,'rgba(165,226,182,'+(.19+breath*.06)+')');
    ellipse(c,-.4,4.6,4,.69,'rgba(244,198,193,.22)');
    for(const [px,py,r] of [[-4.4,-3,-.95],[-2.5,-4.8,-.48],[0,-5.1,0],[2.8,-4.5,.47],[4.5,-2.7,.95]]){
      c.save();c.translate(px,py);c.rotate(r);path(c,'M0 4 C-3.3 1 -2.3 -2.6 0 -5 C2.6 -2.1 3.1 .5 0 4 Z','#f5d3cd','#aa8d83',.53);c.restore();
    }
    path(c,'M-7 -1 Q-3 -2 0 .4 Q3 -2 7 -1 Q3 4.5 0 3 Q-5 3 -7 -1 Z','#f0c4bb','#ae9287',.55);
    ellipse(c,0,-1.3,2.2,.95,'#e5bc71');
  });
}
export function drawLakeDecor(c,media,p,entry,placement,t=0,frame){
  c.save();c.translate(p.x(-trim),p.y(0));c.scale(scale*p.scale,scale*p.scale);c.lineJoin='round';c.lineCap='round';
  const anchor=lakeDecorations.find(item=>item.id===entry.id);
  if(anchor)c.translate((placement.x-anchor.x)/scale,(placement.y-anchor.y)/scale);
  switch(entry.id){
    case 1: at(c,764,554,()=>post(c,entry.reveal||frame?.cues.find(q=>q.type==='bell')));break;
    case 22: at(c,234,365,()=>picnic(c));break;
    case 19: at(c,234,365,()=>citrus(c));break;
    case 5:
      if(placement.freestanding)at(c,405,373,()=>looseCoffeeTable(c,entry.reveal?.amount));
      else cafe(c,frame?.actors.some(a=>a.color==='blue'&&a.carry>.03&&!a.ownCup));
      break;
    case 7: pool(c,t);break;
    case 27:
      [[1035,580,.88],[1138,538,1],[1222,561,.94],[1325,650,.91]].forEach(([x,y,s],i)=>lily(c,x,y,s,t,i));
  }
  c.restore();
}
