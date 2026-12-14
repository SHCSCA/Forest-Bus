import {width} from './layout.mjs';
import {homeBarY,homeSubBarY,homeDockLayout} from './board-layout.mjs';
import {totalStars} from './journey.mjs';
import {worldAvailable,worldComplete} from './station.mjs';
import {label,line,oval,pictogram,pressScale,rect} from './paint-kit.mjs';
import {challengeEntry} from './challenge-icons.mjs';
import {dayKey} from './game-date.mjs';

const ink='#493d31',outline='#745a43',cream='#fff7e7';
const navItems=[
  ['worldPanel','建设'],['shop','装扮'],['diary','手账'],['rank','战绩']
];

function glass(c,x,y,w,h,r=h/2){
  rect(c,x,y+1.5,w,h,r,'rgba(74,54,34,.14)');
  rect(c,x,y,w,h,r,'rgba(255,250,240,.88)','#c8a77e',1);
  rect(c,x+1.5,y+1.5,w-3,h-3,Math.max(1,r-1.5),null,'rgba(255,255,255,.65)',.75);
}

function icon(c,type,x,y,size){
  c.save();c.translate(x,y);c.scale(size/12,size/12);
  c.lineCap='round';c.lineJoin='round';c.lineWidth=1.3;c.strokeStyle=outline;
  if(type==='map'){
    c.beginPath();c.moveTo(-9,-5.5);c.lineTo(-3,-8);c.lineTo(3,-5.5);c.lineTo(9,-8);
    c.lineTo(9,5.5);c.lineTo(3,8);c.lineTo(-3,5.5);c.lineTo(-9,8);c.closePath();
    c.fillStyle='#eee4c4';c.fill();c.stroke();
    line(c,-3,-7,-3,5,outline,.8);line(c,3,-5,3,7,outline,.8);
    c.beginPath();c.moveTo(-6,4);c.bezierCurveTo(-1,-5,1,5,6,-2);c.strokeStyle='#638881';c.stroke();
    c.beginPath();c.moveTo(4.5,-1.2);c.bezierCurveTo(3.4,-3,1,-5,1.6,-7.1);
    c.bezierCurveTo(2.3,-10.2,7.4,-10.1,7.7,-7);c.bezierCurveTo(8,-5.2,6,-3,4.5,-1.2);
    c.fillStyle='#d77e64';c.fill();c.strokeStyle=outline;c.lineWidth=.8;c.stroke();
    oval(c,4.65,-6.5,1,1,'#ffe2bd');
  }else if(type==='growth'){
    for(const [x,y] of [[-7,-2],[-2.6,-6.6],[2.6,-6.6],[7,-2]])oval(c,x,y,2.25,2.9,'#a8654b');
    c.beginPath();c.moveTo(0,7);c.bezierCurveTo(-13,11,-5,-1,0,-1);
    c.bezierCurveTo(5,-1,13,11,0,7);c.fillStyle='#e28d72';c.fill();c.stroke();
    oval(c,0,3.7,1.5,1.5,'#fff8dc');
  }else if(type==='diary'){
    rect(c,-7.1,-8.5,14.6,17.2,2.1,'#e6a887',outline,1.15);
    rect(c,-6.4,5.4,13.4,2.35,.9,'#fbdfb9',outline,.7);
    line(c,-4.4,-7.1,-4.4,4.6,'#a87054',.9);
    line(c,-2.1,-5.3,4.4,-5.3,'#f7cbb0',.8);
    line(c,0,-2.4,3,-2.4,'#ffe0c2',.8);
    line(c,2.4,6.6,2.4,9.2,'#b36752',1.2);
  }else if(type==='gameClub'){
    oval(c,-2,-1,7.8,5.8,'#93b7a5');
    c.beginPath();c.moveTo(-8,2);c.lineTo(-9,7);c.lineTo(-3,3);c.fill();
    oval(c,3.3,3,6.6,4.9,'#faf3df');c.beginPath();c.ellipse(3.3,3,6.6,4.9,0,0,Math.PI*2);c.stroke();
    oval(c,1.8,2.7,.85,.85,outline);oval(c,5,2.7,.85,.85,outline);
  }else if(type==='worldPanel'){
    c.save();c.rotate(-.68);
    rect(c,-1.55,-3,3.1,14,1.3,'#cf936a',outline,.95);
    rect(c,-5.8,-8.1,11.3,5.1,1.2,'#9bb6a5',outline,1);
    line(c,-4,-6.8,3.2,-6.8,'#dce8d2',.8);c.restore();
    c.rotate(.70);
    rect(c,-1.55,-2.5,3.1,13.5,1.25,'#e1a380',outline,.95);
    c.beginPath();c.moveTo(-2.1,-1.9);c.lineTo(-2.1,-6.9);
    c.quadraticCurveTo(-1.9,-9.7,1.6,-10.7);c.lineTo(2.4,-4.2);c.lineTo(1.6,-1.9);c.closePath();
    c.fillStyle='#c5d7ba';c.fill();c.stroke();line(c,.1,-4,.5,-7.8,'#eff1da',.7);
  }else if(type==='shop'){
    c.beginPath();c.arc(0,-7.8,1.85,Math.PI*.99,Math.PI*2.82);c.stroke();
    line(c,0,-5.9,0,-4.7,outline,1);
    c.beginPath();c.moveTo(0,-4.7);c.quadraticCurveTo(2.2,-4.7,8.8,.6);
    c.quadraticCurveTo(11,3.7,7.1,4.1);c.lineTo(-7.1,4.1);
    c.quadraticCurveTo(-11,3.7,-8.8,.6);c.quadraticCurveTo(-2.8,-4.5,0,-4.7);c.closePath();
    c.fillStyle='#e8bd96';c.fill();c.stroke();
    oval(c,-3.4,1.2,1.9,1.9,'#c58d64');oval(c,3.4,1.2,1.9,1.9,'#c58d64');
    c.beginPath();c.ellipse(0,4.3,5.1,4.2,0,0,Math.PI*2);c.fillStyle='#f7d4a7';c.fill();c.lineWidth=.85;c.stroke();
    oval(c,-1.6,3.6,.48,.63,outline);oval(c,1.6,3.6,.48,.63,outline);oval(c,0,5,1,.66,outline);
  }else if(type==='play'){
    const dark='#e5f6dd';
    rect(c,-9,-6.5,18,12.5,3.2,'#237252',dark,1.2);
    for(const xx of [-6.9,-2.4,2.1])rect(c,xx,-4.6,3.8,4.5,1,'#fff9e7');
    oval(c,-5.5,6.1,2.1,2.1,dark);oval(c,5.5,6.1,2.1,2.1,dark);
    line(c,-6.8,2.6,4,2.6,'#d1edc6',1.05);
  }else if(type==='guide'){
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      c.beginPath();c.moveTo(0,-6);c.quadraticCurveTo(4,-9,9,-7.7);
      c.lineTo(9,6.2);c.quadraticCurveTo(4.5,5.1,0,8);c.closePath();
      c.fillStyle='#a7c2aa';c.fill();c.strokeStyle='#705b42';c.lineWidth=1.3;c.stroke();
      c.beginPath();c.moveTo(.5,-5.6);c.quadraticCurveTo(3.8,-8.3,8,-7.3);
      c.lineTo(8,4.9);c.quadraticCurveTo(3.8,4.3,.5,6.7);c.closePath();
      c.fillStyle='#fff1d0';c.fill();c.strokeStyle='#a18966';c.lineWidth=.65;c.stroke();
      for(const y of [-3.3,0]){c.beginPath();c.moveTo(2.1,y+.3);c.quadraticCurveTo(4.1,y-1,6.3,y-1.0);c.strokeStyle='#bd996a';c.lineWidth=.65;c.stroke();}
      c.restore();
    }
  }else if(type==='rank'){
    c.beginPath();c.moveTo(-5.5,-6.5);c.lineTo(5.5,-6.5);c.lineTo(4.2,-.5);
    c.quadraticCurveTo(0,7,-4.2,-.5);c.closePath();c.fillStyle='#e2b567';c.fill();c.stroke();
    c.beginPath();c.moveTo(-5.5,-5);c.bezierCurveTo(-12,-7,-9,1,-4,1.5);
    c.moveTo(5.5,-5);c.bezierCurveTo(12,-7,9,1,4,1.5);c.stroke();
    line(c,-3.6,-4,-2.6,-1.3,'#ffe7a8',1);
    line(c,0,4,0,7,outline,1.7);rect(c,-3.8,6.5,7.6,2.2,.9,'#e2b567',outline,.85);
  }else if(type==='ticket'){
    c.rotate(-.14);rect(c,-9,-5.5,18,11,2,'#e8bf7b',outline,1);
    line(c,2.7,-3.5,2.7,3.5,'#a37845',1);line(c,-6,-1,-1,-1,'#fff4ce',1.25);
  }else if(type==='coffee'){
    c.beginPath();c.arc(5,-1,3.4,-Math.PI*.5,Math.PI*.55);c.stroke();
    c.beginPath();c.moveTo(-7,-4);c.lineTo(5,-4);c.lineTo(4,2);
    c.quadraticCurveTo(1,7,-4,4.7);c.quadraticCurveTo(-7,2,-7,-4);c.closePath();
    c.fillStyle='#9ac6c4';c.fill();c.stroke();line(c,-7,7,6.5,7,'#869f90',1);
    c.beginPath();c.moveTo(-2,-6);c.quadraticCurveTo(0,-8,-2,-10);c.strokeStyle='#9d8170';c.stroke();
  }else if(type==='settings'){
    c.beginPath();
    for(let i=0;i<32;i++){
      const a=(i-.5)*Math.PI/16,rad=i%4===0||i%4===3?6:8;
      if(i===0)c.moveTo(Math.cos(a)*rad,Math.sin(a)*rad);else c.lineTo(Math.cos(a)*rad,Math.sin(a)*rad);
    }
    c.closePath();c.fillStyle='#c6c9ab';c.fill();c.stroke();
    oval(c,0,0,3.1,3.1,cream);c.beginPath();c.arc(0,0,3.1,0,Math.PI*2);c.stroke();
  }else if(type==='tour'){
    rect(c,-8,-4.4,16,11,2.3,'#a4c5ae',outline);
    rect(c,-4,-7,7,3.4,1.2,'#a4c5ae',outline,1);
    oval(c,0,1.1,3.4,3.4,'#f9e7c0');c.beginPath();c.arc(0,1.1,3.4,0,Math.PI*2);c.stroke();
  }else{
    pictogram(c,type,0,0,outline,8);
  }
  c.restore();
}

function hit(v,x,y,w,h,action,value){
  v.hitboxes.push({x,y,w,h,action,value});
}

function badge(c,x,y,n){
  const s=String(n),w=s.length>1?18:14;
  rect(c,x-w/2,y-7,w,14,7,'#b95433','#fff5d9',1);
  label(c,s,x,y,9,'#fffaf1',{align:'center',bold:true});
}

function sideButton(c,v,x,y,type,name){
  const size=44;
  c.save();c.translate(x+size/2,y+size/2);
  const scale=pressScale(v.hitboxes,type,'side');
  c.scale(scale,scale);
  glass(c,-22,-22,44,44);
  icon(c,type,0,-5.6,13.4);
  label(c,name,0,10.3,9.5,ink,{align:'center',bold:true});
  if(type==='growth'&&v.heartReady>0)badge(c,16,-16,v.heartReady);
  c.restore();hit(v,x,y,size,size,type,'side');
}

function drawTop(c,v,worldId,dailyDone){
  c.save();
  const {profile,stage}=v;
  const edge=12,gap=5,y=homeBarY(stage),right=stage.capBottom?Math.min(width-edge,stage.capLeft-8):width-edge;
  const settingsX=right-28;
  const cell=(settingsX-edge-gap*3)/3;
  const tickets=String(profile.tickets),stars='★'+totalStars(profile)+'/'+(v.levels?.length||200)*3;
  for(const [i,[glyph,text,action,value]] of [
    ['ticket',tickets,'shop','tickets'],[null,stars,'map','stars'],['coffee',(v.coffee?.count??5)+'/5','coffeePanel']
  ].entries()){
    const x=edge+i*(cell+gap);
    glass(c,x,y,cell,28);
    if(glyph)icon(c,glyph,x+13,y+14,9.5);
    label(c,text,x+cell/2+(glyph?7:0),y+14,11.2,glyph?ink:'#876331',{align:'center',bold:true,max:cell-(glyph?24:5)});
    hit(v,x,y,cell,28,action,value);
  }
  glass(c,settingsX,y,28,28);icon(c,'settings',settingsX+14,y+14,12);hit(v,settingsX,y,28,28,'settings');
  const subY=homeSubBarY(stage),segW=186,half=segW/2,segX=(width-segW)/2;
  glass(c,segX,subY,segW,26);
  for(const [i,title] of ['森光湖畔','樱川温泉'].entries()){
    const x=segX+i*half,selected=i+1===worldId,locked=i===1&&!worldAvailable(profile,2);
    if(selected)rect(c,x+2,subY+2,half-4,22,11,'#36866e');
    if(locked)pictogram(c,'lock',x+15,subY+13,'#8d7d67',5.5);
    label(c,title,x+half/2+(locked?3:0),subY+13,11.5,selected?'#fffaf0':ink,{align:'center',bold:true});
    hit(v,x,subY,half,26,'worldSelect',i+1);
  }
  if(worldComplete(profile,worldId)){
    const x=segX+segW+7;
    glass(c,x,subY,28,26);icon(c,'tour',x+14,subY+8.5,8);
    label(c,'巡礼',x+14,subY+19.1,8.2,ink,{align:'center',bold:true});hit(v,x,subY,28,26,'worldShowcase');
  }
  if(v.homePackState==='failed'){
    const x=segX-61;
    glass(c,x,subY,55,26);label(c,'重试画卷',x+27.5,subY+13,10,ink,{align:'center',bold:true});
    hit(v,x,subY,55,26,'worldPackRetry');
  }
  if(v.saveStatus==='failed')label(c,'本机保存失败',12,subY+31,9,'#9d3829',{bold:true});

  const sideY=subY+40;
  sideButton(c,v,14,sideY,'map','路线图');
  challengeEntry(c,v.hitboxes,sideY+54,'daily',dailyDone);
  challengeEntry(c,v.hitboxes,sideY+124,'handBook',profile.oneHand?.length||0);
  sideButton(c,v,317,sideY,'guide','玩法');
  sideButton(c,v,317,sideY+58,'gameClub','游戏圈');
  sideButton(c,v,317,sideY+116,'growth','成长簿');
  c.restore();
}

function drawBottom(c,v){
  c.save();
  const {stage,profile}=v;
  const {playY,playH,navY,navH}=homeDockLayout(stage);
  const playW=221,playX=(width-playW)/2,playCX=width/2,run=v.savedRun;
  const title=run&&!run.restart?'继续 · 第 '+run.id+' 站':'发车 · 第 '+(run?.id||profile.next)+' 站';
  c.save();c.translate(playCX,playY+playH/2);
  const playScale=pressScale(v.hitboxes,'play');c.scale(playScale,playScale);
  const green=c.createLinearGradient(0,-playH/2,0,playH/2);
  green.addColorStop(0,'#60ba96');green.addColorStop(.4,'#389979');green.addColorStop(1,'#24765c');
  rect(c,-playW/2,-playH/2+2,playW,playH,playH/2,'rgba(38,62,44,.26)');
  rect(c,-playW/2,-playH/2,playW,playH,playH/2,green,'#e8edc9',1.25);
  rect(c,-playW/2+3,-playH/2+3,playW-6,playH-6,playH/2-3,null,'#b5d7be',.5);
  icon(c,'play',-67,0,14);
  label(c,title,9,0,16.5,'#fff9e8',{align:'center',bold:true,max:135});
  c.restore();hit(v,playX,playY,playW,playH,'play');

  const mode=v.homeCamera?.mode;
  if(mode){
    const x=13,w=57,y=playY+(playH-29)/2;
    glass(c,x,y,w,29);
    label(c,mode==='overview'?'看中景':'回全景',x+w/2,y+14.5,11,ink,{align:'center',bold:true});
    hit(v,x,playY,w,playH,'homeZoom');
    if(mode!=='detail'){
      const right=width-x-w;
      glass(c,right,y,w,29);
      label(c,'看近景',right+w/2,y+14.5,11,ink,{align:'center',bold:true});
      hit(v,right,playY,w,playH,'homeDetail');
    }
  }

  const navX=16,navW=width-navX*2,cellW=navW/4;
  glass(c,navX,navY,navW,navH,18);
  for(const [i,[action,title]] of navItems.entries()){
    const x=navX+i*cellW,cx=x+cellW/2;
    if(i)line(c,x,navY+16,x,navY+navH-16,'#cbbca680',.7);
    icon(c,action,cx,navY+16,16.3);
    label(c,title,cx,navY+36.5,11.3,ink,{align:'center',bold:true});
    if(action==='worldPanel'&&profile.blueprints>0)badge(c,cx+16,navY+9,profile.blueprints);
    hit(v,x,navY,cellW,navH,action,'dock');
  }
  c.restore();
}

// Group the stationary controls in one small atlas. The transparent center of the
// world is never allocated, cleared or composited by this layer.
const hudSheets=new WeakMap();
function createHudSheet(v){
  const {stage}=v,ratio=Math.min(3,stage.scale*stage.dpr);
  const offset=Math.floor((homeBarY(stage)-2)*ratio);
  const topPixels=Math.ceil((homeSubBarY(stage)+230)*ratio)-offset;
  const bottomY=Math.floor(homeDockLayout(stage).playY-2);
  const pixelsWide=Math.ceil(width*ratio),bottomPixels=Math.ceil((stage.h-bottomY)*ratio);
  const sheet=v.cacheCanvas(pixelsWide,topPixels+bottomPixels);
  const ctx=sheet?.getContext('2d');
  return {stage,sheet,ctx,ratio,offset,topPixels,pixelsWide,bottomPixels,bottomY,boxes:[],key:null};
}

export function homeHud(c,v,worldId){
  const {profile,stage}=v,pressed=v.hitboxes.press,released=v.hitboxes.release;
  const dailyDone=Boolean(profile.days?.length&&profile.days.includes(dayKey()));
  const animating=(pressed||released&&v.t-released.at<146)&&!v.reduce;
  if(!v.cacheCanvas||animating){drawTop(c,v,worldId,dailyDone);drawBottom(c,v);return;}
  let cache=hudSheets.get(c);
  if(cache?.stage!==stage){
    cache=createHudSheet(v);hudSheets.set(c,cache);
  }
  const {sheet,ctx,offset,topPixels,pixelsWide,bottomPixels,bottomY,ratio}=cache;
  if(!ctx){drawTop(c,v,worldId,dailyDone);drawBottom(c,v);return;}
  const key=[worldId,worldComplete(profile,worldId),worldAvailable(profile,2),profile.tickets,totalStars(profile),
    dailyDone,profile.oneHand?.length,v.heartReady,v.coffee?.count,profile.blueprints,v.savedRun?.id,v.savedRun?.restart,profile.next,v.homePackState,v.saveStatus,v.homeCamera?.mode].join('/');
  if(key!==cache.key){
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,sheet.width,sheet.height);
    cache.boxes=[];const state={...v,hitboxes:cache.boxes};
    ctx.setTransform(ratio,0,0,ratio,0,-offset);drawTop(ctx,state,worldId,dailyDone);
    ctx.setTransform(ratio,0,0,ratio,0,topPixels-bottomY*ratio);drawBottom(ctx,state);
    cache.key=key;
  }
  c.drawImage(sheet,0,0,pixelsWide,topPixels,0,offset/ratio,pixelsWide/ratio,topPixels/ratio);
  c.drawImage(sheet,0,topPixels,pixelsWide,bottomPixels,0,bottomY,pixelsWide/ratio,bottomPixels/ratio);
  v.hitboxes.push(...cache.boxes);
}

export function tourHud(c,v){
  const y=v.stage.h-Math.max(v.stage.bottom,8)-42;
  for(const [x,w,name,action] of [[72,113,v.kind==='wechat'?'晒车站':'保存纪念海报','worldPoster'],[193,110,'退出巡礼','worldExitShowcase']]){
    glass(c,x,y,w,34);
    label(c,name,x+w/2,y+17,11.5,ink,{align:'center',bold:true});
    hit(v,x,y,w,34,action);
  }
}
