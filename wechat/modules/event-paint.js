'use strict';
const {releaseConfig}=require("./release-config.js");
const {clamp}=require("./layout.js");
const {easeOutBack}=require("./effects.js");
const {boardingDoor,gatePoint}=require("./board-layout.js");
const {label,line,oval,rect}=require("./paint-kit.js");






const clock=releaseConfig.timing;
function ring(c,x,y,r,color,w=2){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function star(c,x,y,r,points=4,fill='#ffe799',edge='#835523'){
  c.beginPath();
  for(let i=0;i<points*2;i++){
    const a=i*Math.PI/points-Math.PI/2,k=i%2?r*.43:r;
    const px=x+Math.cos(a)*k,py=y+Math.sin(a)*k;
    if(i)c.lineTo(px,py);else c.moveTo(px,py);
  }
  c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=edge;c.lineWidth=1.3;c.stroke();
}
function drawGate(c,v,car){
  const {x,y}=gatePoint(v.level,car,v.stage),open=v.visual.gates[car.gate],flip=v.visual.gateFlips?.[car.gate];
  const age=flip?v.t-flip.at:Infinity;
  const u=v.reduce?1:easeOutBack(clamp(age/clock.gate));
  const from=flip?.from?1:0,tilt=flip?from+(Number(open)-from)*u:Number(open);
  c.save();c.translate(x,y);
  if(car.dir==='left'||car.dir==='right')c.rotate(Math.PI/2);
  rect(c,-16,-7,8,18,2,'#8c6344','#503925');
  c.save();c.translate(-11,1);c.rotate(-58*Math.PI/180*tilt);
  rect(c,0,-2.5,29,5,2,open?'#71a66b':'#ce7157','#664a39');
  for(let i=4;i<27;i+=7)line(c,i,-1.5,i-2,1.6,'#fff2d8',1.6);
  c.restore();
  oval(c,-12,-8,5,5,'#614330');oval(c,-12,-8,3.5,3.5,open?'#8ae19b':'#ff7761');
  const pulse=(age-clock.gateCatch)/clock.gateRing;
  if(pulse>=0&&pulse<1&&!v.reduce){c.globalAlpha=1-pulse;ring(c,-12,-8,3+11*pulse,open?'#82d982':'#f3816e');}
  c.restore();
}
function drawImpact(c,v,car){
  const p=gatePoint(v.level,car,v.stage),u=clamp((v.t-v.visual.bump.at)/clock.impact);
  c.save();c.globalAlpha=1-u*.8;
  ring(c,p.x,p.y,6+16*u,'#e24a39',2.2);
  star(c,p.x,p.y-2,18,10,'#ffd883','#b94831');
  label(c,'!',p.x+7,p.y-10-(v.reduce?0:6*Math.sin(u*Math.PI)),21,'#aa2f24',{align:'center',bold:true});
  c.restore();
}
function drawVip(c,v){
  for(const item of v.visual.vipLabels||[]){
    const u=clamp((v.t-item.at)/clock.vip),p=boardingDoor(item.slot,v.stage);
    const y=p.y-39-(v.reduce?0:21*u);
    c.save();c.globalAlpha=Math.min(1,(1-u)*4);
    c.font='bold 15px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.lineWidth=3;c.strokeStyle='#67411e';c.strokeText('+10 票',p.x,y);c.fillStyle='#ffdf69';c.fillText('+10 票',p.x,y);
    for(let i=0;i<4;i++){const a=i*Math.PI/2+.3,r=15+16*u;star(c,p.x+Math.cos(a)*r,y+Math.sin(a)*r,4.6);}
    c.restore();
  }
}
function drawSituation(c,v){
  const age=v.t-(v.visual.rescueAt??-Infinity);
  if(v.visual.rescuePending||v.crisis&&age>=clock.rescue){
    const cy=v.stage.h*.50,grad=c.createRadialGradient(187.5,cy,100,187.5,cy,Math.hypot(188,cy));
    const bpm=releaseConfig.chapterBpms[v.level.theme];
    const pulse=v.reduce?.5:(1+Math.cos(v.t*Math.PI*2*bpm/60000))/2;
    grad.addColorStop(0,'rgba(190,84,22,0)');grad.addColorStop(.60,'rgba(190,84,22,0)');
    grad.addColorStop(1,'rgba(210,93,27,'+(.08+.14*pulse)+')');
    c.fillStyle=grad;c.fillRect(0,0,375,v.stage.h);
  }
  if(age<0||age>=clock.rescue)return;
  const y=v.stage.road-58,u=age/clock.rescue,s=v.reduce?1:.68+.32*easeOutBack(clamp((age+8)/180));
  c.save();c.translate(187.5,y);c.scale(s,s);c.globalAlpha=Math.min(1,(1-u)*4);
  for(const sign of [-1,1]){
    c.beginPath();c.moveTo(sign*56,-10);c.lineTo(sign*86,-10);c.lineTo(sign*78,1);
    c.lineTo(sign*86,13);c.lineTo(sign*58,13);c.fillStyle='#c58a3c';c.fill();
  }
  rect(c,-66,-16,132,32,5,'#ffe094','#915d2b',1.5);
  label(c,'绝处逢生！',0,0,19,'#73401d',{bold:true,align:'center'});
  for(let i=0;i<8;i++){const a=i*Math.PI/4,r=1+.22*u;star(c,Math.cos(a)*85*r,Math.sin(a)*29*r,3.8);}
  c.restore();
}

module.exports={drawGate,drawImpact,drawVip,drawSituation};
