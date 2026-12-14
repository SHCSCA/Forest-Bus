import {line,oval,rect} from './paint-kit.mjs';
import {homeHearts} from './growth-model.mjs';
import {beginInkPath} from './vista-path.mjs';
import {keepsakeIcon} from './keepsake.mjs';
import {homeDockLayout} from './board-layout.mjs';

const tau=Math.PI*2,milk='#fff9dd',bark='#785947';
function stroke(c,color,w){c.strokeStyle=color;c.lineWidth=w;c.stroke();}
function fade(c,y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((a,i)=>g.addColorStop(i/(colors.length-1),a));return g;
}
function light(c,x,y,r,f){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,f);g.addColorStop(1,'#ffe39d00');oval(c,x,y,r,r,g);
}
function flower(c,x,y,r,color){
  c.save();c.translate(x,y);c.rotate(x);
  oval(c,0,.8,r,r,'#8f5d4640');
  for(let j=0;j<5;j++){
    c.rotate(tau/5);oval(c,0,-.55*r,r*.41,r*.53,color);
    oval(c,.08*r,-.8*r,.19*r,.18*r,'#ffffff87');
  }
  oval(c,0,0,.32*r,.32*r,'#ecad50');oval(c,-.5,-.5,.14*r,.14*r,milk);c.restore();
}
function bouquet(c,x,y,s,pink,t){
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(.055*Math.sin(2*t+x));
  for(let j=0;j<8;j++){
    c.save();c.rotate(.65*j-2.55);
    const l=16+6*Math.cos(4*j);
    oval(c,0,-l*.56,3.3,l*.64,j%2?'#4a896c':'#84aa5e');
    line(c,0,0,.1,-l,'#ced381',.7);c.restore();
  }
  const petals=pink?['#c58190','#ffbec8','#ffebda']:['#7e90be','#9ebfe5','#e1efff'];
  for(const [a,b,r,k] of [[-8,-11,5,0],[3,-15,5,1],[9,-7,6,2],[-1,-7,6.5,1],[-10,-3,4.5,2],[4,0,4,0]])flower(c,a,b,r,petals[k]);
  c.restore();
}

function ink(c,d,fill,edge=bark,w=1.45){
  beginInkPath(c,d);
  if(fill){c.fillStyle=fill;c.fill();}
  if(edge)stroke(c,edge,w);
}
// 伴手礼放在舱内，藤篮与包袱分别沿用湖畔和樱川的材质。
function present(c,pink){
  c.save();c.translate(31,-4);
  if(pink){
    ink(c,'M-16 2 Q-23 -14 -4 -25 L5 -25 Q24 -15 17 1 Q1 6 -16 2Z',
      fade(c,-25,29,'#ffe7d7','#ed9d9f','#ad6576'),'#965969');
    ink(c,'M-4 -22 Q-14 -5 9 0 M4 -23 Q-2 -18 15 -9',null,'#ffe5cc',2);
    ink(c,'M0 -22 Q-18 -24 -14 -34 Q-2 -35 0 -22 Q3 -37 16 -31 Q14 -22 0 -22Z','#f5b5ba','#995f6a',1.6);
    flower(c,1,-24,5,'#fff2c1');
  }else{
    ink(c,'M-13 -10 C-21 -39 20 -37 13 -10',null,bark,4);
    stroke(c,'#efc988',2);
    oval(c,0,-20,11,5,'#7d985b');
    flower(c,-6,-22,4.5,'#b9d3ff');flower(c,1,-24,4.6,'#fff7d6');flower(c,8,-21,4,'#a5c9eb');
    ink(c,'M-18 -12 L-14 1 Q0 6 14 1 L18 -12Z',fade(c,-12,16,'#9f663b','#f2bf70','#af7746'));
    for(let x=-12;x<=12;x+=5)line(c,x,-10,x+2,0,'#ffe0a7',1.4);
    for(const y of [-9,-4])line(c,-15,y,15,y,'#a06e45',1.3);
    ink(c,'M-17 -14 Q-10 -24 0 -19 Q10 -25 17 -14 L13 -10 L9 -11 L3 -5 L-3 -11 L-14 -9Z',milk,'#ac8256');
    ink(c,'M-1 -15 Q-18 -15 -13 -25 Q-4 -27 0 -17 Q9 -30 14 -21 Q14 -13 0 -15 L8 -4 L-1 -9 L-8 -6Z','#d47861','#935342',1.2);
    oval(c,0,-16,3,3,'#ffda8d');
  }
  c.restore();
}
function passenger(c,i,t,hop){
  const fur=['#e09554','#88a1b9','#f7e2c1','#c39467','#9786ac'][i],ivory='#fff3d6';
  c.save();c.translate(-11,-20-hop*4-Math.sin(t*2)*.6);c.rotate(.045*Math.sin(t*1.6)+hop*.12);
  oval(c,-2,18,13,13,fur);stroke(c,bark,1.6);
  ink(c,'M-14 9 Q-3 14 12 9 L10 15 L-10 16 L-16 23 L-17 16Z',i===0?'#779890':'#be7168');
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    if(i===0||i===4){
      ink(c,'M4 -9 L14 -19 Q17 -11 14 0Z',fur);
      ink(c,'M8 -9 L13 -15 L13 -6Z','#e8aca1',null);
    }else{
      c.rotate(.26);
      const r=i===2?10:i===3?4:6;
      oval(c,8,-12,5,r,fur);stroke(c,bark,1.7);oval(c,8,-12,2.7,r*.68,'#dfaa9c');
    }
    c.restore();
  }
  oval(c,0,0,16,13,fade(c,-12,25,fur,fur,ivory));stroke(c,bark,1.6);
  if(i===0)ink(c,'M-15 2 Q-8 -1 2 5 Q10 -1 15 2 C12 15 -12 16 -15 2',ivory,null);
  if(i===3){oval(c,1,-14,5,4,'#f29e40');oval(c,4,-18,3,1.6,'#769559');}
  for(const s of [-1,1]){
    const x=2+s*6.5;
    if(i===4)oval(c,x,1,6,7,ivory);
    if((t+i*.54)%4.9>4.7)line(c,x-2,1,x+2,1,'#50372c',1.6);
    else {oval(c,x,.5,2.45,3.05,'#4c3631');oval(c,x-.6,-.6,.95,1.15,ivory);}
    oval(c,x+s*2.5,4.8,2.3,1.35,'#ec9b80');
  }
  oval(c,2,4,1.9,1.3,i===4?'#d58e3f':'#744434');
  ink(c,'M-1 6 Q2 9 5 6',null,'#855340',1.15);
  c.restore();
}
function pavilion(c,pink,t){
  const wood=pink?'#794954':'#926744';
  for(const x of [-56,-32,7]){
    line(c,x,-34,x-2,-4,wood,4);line(c,x+1,-33,x-1,-5,'#efcf92',1.35);
  }
  if(pink){
    ink(c,'M-61 -32 Q-51 -35 -46 -45 L-11 -51 Q-4 -38 16 -37 L-2 -29Z','#955457','#624354');
    ink(c,'M-59 -34 L-27 -31 L-11 -51 L-46 -47Z',fade(c,-49,18,'#68464e','#af7063'));
    for(let x=-43;x<-12;x+=5)line(c,x,-46,x-11,-33,'#d79a7f',1);
    ink(c,'M-63 -34 Q-23 -28 16 -37',null,'#623641',3.5);stroke(c,'#f2b883',1.4);
    ink(c,'M-54 -2 Q-45 -39 -70 -51 M-54 -27 Q-71 -30 -74 -40 M-56 -37 L-45 -51',null,wood,2);
    for(const [x,y,r] of [[-67,-47,6],[-59,-41,5],[-72,-39,4],[-48,-49,4],[-65,-32,4]])flower(c,x,y,r,'#ffbec6');
    c.save();c.translate(10,-35);c.rotate(.13*Math.sin(t*2));
    line(c,0,0,0,24,wood,1.8);light(c,0,11,26,'#ffb35db9');
    oval(c,0,11,5,7,fade(c,4,14,'#de7661','#fff0ae','#dd7660'));stroke(c,wood,1);
    c.restore();
  }else{
    // 白帆布篷顶和细木肋
    ink(c,'M-65 -23 Q-60 -46 -43 -47 L-12 -46 Q2 -45 11 -28 L-21 -23Z','#927253');
    ink(c,'M-65 -23 Q-60 -46 -43 -47 L-12 -46 Q-26 -44 -29 -23Z',
      fade(c,-46,23,'#fff8d6','#f5dfab','#b99768'));
    for(let j=0;j<3;j++){
      c.save();c.translate(-10*j,0);
      ink(c,'M-26 -46 Q-40 -41 -43 -23',null,'#ac8c63',1.2);c.restore();
    }
    ink(c,'M-31 -23 Q-25 -47 -12 -46 Q3 -45 11 -28',null,'#7e5b40',4);
    stroke(c,'#ffeabc',1.9);
    ink(c,'M-64 -24 L-31 -23 L-34 -15 Q-38 -12 -43 -17 Q-49 -13 -54 -17 Q-59 -13 -65 -17Z','#85ada9');
    line(c,-64,-23,-32,-22,'#fbf0bb',2);
  }
}
function skiff(c,a,i,t,hop,pink){
  const edge=pink?'#66444b':'#876144';
  ink(c,'M-78 -12 Q-22 -25 78 -12 Q71 12 -25 8 Q-64 6 -78 -12Z',pink?'#8d5652':'#b68959',edge);
  pavilion(c,pink,t);
  passenger(c,i,t,hop);
  if(a.claimable)present(c,pink);
  else if(a.skinOwned)keepsakeIcon(c,i,31,-11,30);
  else bouquet(c,32,-6,1,pink,t);
  const hull='M-78 -12 Q-11 6 78 -13 Q63 12 36 14 Q-22 18 -54 11 Q-70 5 -78 -12Z';
  ink(c,hull,fade(c,-9,25,...(pink?['#dd9a6d','#a96552','#78474b','#463448']:['#b67848','#efbc76','#ca8f54','#856246'])),edge,1.9);
  c.save();c.clip();
  ink(c,'M-78 -10 Q-6 9 78 -11',null,pink?'#f3c281':'#fff0b9',4);
  for(let j=0;j<3;j++){
    c.translate(0,5);
    ink(c,'M-78 -10 Q-6 9 78 -11',null,'#794734ae',1.25);
  }
  c.restore();
  for(const x of [-56,-39,35,53])line(c,x,-1,x+3,9,edge,2.2);
  for(let j=0;j<5;j++){
    const x=(j-2)*12,y=7-x*x*.004;
    if(a.claimed>j)flower(c,x,y,4.5,pink?'#ffccca':'#fff5cb');
    else oval(c,x,y,1.35,1.35,'#ffdda3');
  }
  bouquet(c,-51,-4,1.19,pink,t);bouquet(c,-34,-2,.72,pink,t);
  bouquet(c,56,-7,.87,pink,t);
  for(const s of [-1,1]){
    oval(c,-11+9*s,-.4,3.6,2.8,milk);stroke(c,bark,1.2);
  }
  // 小桨随水起伏
  c.save();c.translate(-35,0);c.rotate(-.13+.04*Math.sin(1.9*t));
  line(c,8,-10,-18,16,edge,3.6);
  line(c,8,-10,-18,16,'#efc37a',1.5);
  ink(c,'M-12 10 Q-18 9 -29 23 L-22 25 Q-10 15 -12 10Z','#b58254',edge);c.restore();
}
function water(c,t,pink){
  const glow=pink?'#ffe4c9':'#fffddd';
  oval(c,-1,15,62,6,pink?'#45364f7c':'#31585667');
  // 屋顶、船舷和灯色的倒影随水波分成短笔触。
  for(let j=0;j<9;j++){
    const dx=5*Math.sin(t*2+j*2.32),y=18+j*2.8;
    oval(c,dx-(j>3?21:0),y,54-j*4.6,1.8,j<3?(pink?'#90454c77':'#91664d53'):(pink?'#7b537648':'#ffe5a93e'));
    if(pink)oval(c,10+dx,y,5,1.4,'#ffb76d85');
    oval(c,dx+(j%2?32:-43),y,3+j%5,1.1,glow+'a3');
  }
  for(let k=0;k<3;k++){
    const f=(k/3+t*.21)%1;
    c.save();c.globalAlpha*=Math.sin(f*Math.PI)*.8;
    c.beginPath();c.ellipse(0,16,63+40*f,7+14*f,0,.13+k*2,2.58+k*2);
    stroke(c,glow,1.9-f);c.restore();
  }
  for(let j=0;j<5;j++){
    const f=(j*.617+t*.18)%1,dx=(j%2?1:-1)*(78+23*f),y=6+j*4;
    c.save();c.translate(dx,y);c.globalAlpha*=Math.sin(f*Math.PI);
    if(pink){c.rotate(j+t);oval(c,0,0,4,1.9,'#ffcad2');}
    else {oval(c,0,0,4.5,1.1,milk);oval(c,0,0,1,4.5,milk);}
    c.restore();
  }
}
// 提示按屏幕尺寸绘制。只变化暖光与明暗，中心的感叹号始终可辨。
function signal(c,t,reduce){
  const pulse=reduce?1:.5+.5*Math.cos(t*tau/1.65);
  c.save();c.translate(0,-33-1.6*pulse);
  if(!reduce){
    c.save();c.globalAlpha*=.12+.76*pulse;
    light(c,0,0,17+5*pulse,'#ffdd7df0');
    oval(c,0,0,9+3.2*pulse,9+3.2*pulse,'#fffade78');c.restore();
  }
  c.globalAlpha*=.66+.34*pulse;
  c.scale(.91+.09*pulse,.91+.09*pulse);
  ink(c,'M-2 8 C-13 5 -10 -9 0 -9 C10 -9 13 5 2 8 L0 11Z',
    fade(c,-9,18,'#ff9859','#e55e39','#cd4d33'),milk,1.6);
  ink(c,'M-1.65 -4 Q-1.65 -6 0 -6 Q1.7 -6 1.65 -4 L1 1 Q0 2 -1 1 Z',milk,null);
  oval(c,0,4.1,1.45,1.45,milk);c.restore();
}
export function flowerBoat(c,v,world){
  const zoom=world.zoom??1,i=v.boatPick??0;
  if(zoom>=1.20||!v.profile.skins||!v.profile.oneHand)return;
  const a=homeHearts(v.profile).partners[i],pink=v.profile.activeWorld===2;
  const t=v.reduce?0:(v.homeTime??v.t)*.001;
  const hop=v.reduce?0:Math.sin(Math.min(1,(v.t-(v.boatAt??-Infinity))/510)*Math.PI);
  // 以两张画的岸线为锚点。湖上停在码头下游，樱川留在河道中间。
  const scale=world.worldW/375*.406;
  const x=world.x(pink?1240:1530)+7*Math.sin(t*.39);
  const y=Math.min(homeDockLayout(v.stage).playY-32,world.top+world.y(pink?1490:1455))+.82*Math.sin(t*1.82);
  c.save();c.globalAlpha*=Math.max(0,1-(zoom-1)*5);
  c.translate(x,y);c.lineCap='round';c.lineJoin='round';
  c.save();c.scale(scale,scale);
  water(c,t,pink);
  c.rotate(.016*Math.sin(t*1.82+.4));
  skiff(c,a,i,t,hop,pink);c.restore();
  if(a.claimable)signal(c,t,v.reduce);
  c.restore();
  if(zoom<1.02&&!v.panel){
    v.hitboxes.push({action:'boat',value:i,x:x-41,y:y-(a.claimable?49:32),w:82,h:a.claimable?64:52});
  }
}
