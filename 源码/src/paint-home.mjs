import {clamp,width} from './layout.mjs';
import {smooth} from './effects.mjs';
import {landmarkReady,landmarkRequirement,stationEffects,stationWorlds,worldComplete} from './station.mjs';
import {drawStationVista} from './station-vista.mjs';
import {drawStationReflections} from './station-reflections.mjs';
import {decorFocusTarget,drawPlacedDecor} from './decor-scene.mjs';
import {decorItems} from './catalog.mjs';
import {homeSubBarY} from './board-layout.mjs';
import {panoramaProjection} from './panorama.mjs';
import {drawPortraitExtension,blendPortraitEdges,drawStreamRipples} from './portrait-art.mjs';
import {line,button,oval,warm,wood,label,art,rect} from './paint-kit.mjs';
import {totalStars} from './journey.mjs';
import {homeHud,tourHud} from './home-hud.mjs';
import {worldArtLayout} from './world-art-layout.mjs';
import {homeActorLayers} from './paint-sprites.mjs';
import {flowerBoat} from './flower-boat.mjs';

function drawHomeCast(c,media,v,world) {
  const spots=worldArtLayout[v.profile.activeWorld===2?1:0];
  const cast=spots.cast.map(([color,x,y,h])=>({color,x:world.x(x),y:world.y(y),h:h*world.yScale}));
  const actorsVisible=cast.some(actor=>actor.x+actor.h>0&&actor.x-actor.h<width);
  const layers=actorsVisible?homeActorLayers({...v,splashAge:1500+(v.homeTime??v.t)},cast):[];
  layers.sort((a,b)=>a.depth-b.depth);
  for(const layer of layers)layer.draw(c,media);
}

function drawBackdrop(c, image, world) {
  const left=world.x(0), right=left+world.worldW;
  c.drawImage(image,left,0,world.worldW,world.worldH);
  // A mirrored edge supplies the few exposed pixels during the elastic overscroll.
  if(left<=0&&right>=width)return;
  c.save();
  c.translate(2*(left>0?left:right),0);
  c.scale(-1,1);
  c.drawImage(image,left,0,world.worldW,world.worldH);
  c.restore();
}

function drawPanorama(c,media,v,spec,world) {
  const ready=v.kind!=='wechat'||v.homePackState==='ready';
  const layer=worldArtLayout[spec.id-1];
  const prefix='worlds/'+spec.finish;
  const background=(ready&&art(c,media,prefix+'-base.webp'))||art(c,media,prefix+'-preview.webp');
  if(background?.width)drawBackdrop(c,background,world);
  else {
    const wash=c.createLinearGradient(0,0,0,world.worldH);
    wash.addColorStop(0,spec.id===1?'#d8eee5':'#e5c5d6');
    wash.addColorStop(1,spec.id===1?'#aac4a8':'#948ba6');
    c.fillStyle=wash;c.fillRect(0,0,width,world.worldH);
  }
  v.worldFx?.drawSky(c,world,v,media);
  if(!ready)return;
  const built=v.profile.builtLandmarks['world'+spec.id];
  const age=v.t-(v.landmarkFx?.at??-Infinity);
  const construction=!v.reduce&&v.landmarkFx?.world===spec.id&&age>=0&&age<700;
  const stem='worlds/slots/'+(spec.id===1?'lake':'sakura')+'-';
  for(const [i,pair] of spec.slotPairs.entries()){
    const tier=Number(built.includes(pair[0]))+Number(built.includes(pair[1]));
    if(!tier)continue;
    const animate=construction&&pair.includes(v.landmarkFx.id);
    const u=animate?smooth(clamp(age/700)):1;
    const key=stem+String(i+1).padStart(2,'0')+'-';
    const drawTier=(level,alpha,rise=0)=>{
      const [wx,wy]=layer.slots[i][level-1];
      const x=world.x(wx), y=world.y(wy)-rise;
      if(x>=width)return;
      const img=art(c,media,key+level+'.webp');
      if(!img?.width||x+img.width*world.scale<=0)return;
      c.save();c.globalAlpha=alpha;
      c.drawImage(img,x,y,img.width*world.scale,img.height*world.scale);c.restore();
      return [x+img.width*world.scale/2,y+img.height*world.scale*.56];
    };
    if(animate&&tier===2)drawTier(1,1-u);
    const center=drawTier(tier,u,animate?5*(1-u):0);
    if(center&&animate){
      c.save();c.globalAlpha=Math.sin(Math.PI*u)*.72;
      for(let j=0;j<5;j++){
        const angle=j*2*Math.PI/5;
        oval(c,center[0]+Math.cos(angle)*(6+29*u),center[1]+Math.sin(angle)*(6+19*u)-16*u,2.8,2,'#fff0af');
      }
      c.restore();
    }
  }
  v.worldFx?.drawWater(c,world,v,media);
  v.worldFx?.drawProps(c,world,v,media);
}

const lastBuilds=new WeakMap();
function finishConstruction(c,v,world,id,finished) {
  const factory=v.cacheCanvas,fx=v.landmarkFx;
  if(!factory)return;
  let last=lastBuilds.get(factory);
  if(last&&(last.fx!==fx||v.reduce)){lastBuilds.delete(factory);last=null;}
  if(v.reduce||fx?.world!==id||!worldComplete(v.profile,id))return;
  const age=v.t-fx.at;
  if(age<540||age>5000){if(last)lastBuilds.delete(factory);return;}
  if(!finished&&!last&&c.canvas){
    const image=factory(width,Math.round(v.stage.h));
    if(!image||image===c.canvas)return;
    const q=c.canvas.width/v.stage.width,stage=v.stage;
    image.getContext('2d').drawImage(c.canvas,stage.x*q,0,width*stage.scale*q,stage.h*stage.scale*q,0,0,image.width,image.height);
    lastBuilds.set(factory,{fx,image,left:world.x(0),top:world.top,worldW:world.worldW});
  }else if(finished&&last){
    if(last.start===undefined)last.start=v.t;
    const u=(v.t-last.start)/250;
    if(u>=1){lastBuilds.delete(factory);return;}
    const ratio=world.worldW/last.worldW;
    c.save();c.globalAlpha*=1-smooth(clamp(u));
    c.drawImage(last.image,world.x(0)-last.left*ratio,world.top-last.top*ratio,width*ratio,v.stage.h*ratio);c.restore();
  }
}

export function home(c,media,view) {
  const {profile,stage}=view;
  const spec=stationWorlds[profile.activeWorld===2?1:0],portrait=view.homeProjection;
  const world=portrait??panoramaProjection(stage,view.panoramaOffset);
  const nonInteractive=view.homeShowcase||view.posterMode;
  const scene=nonInteractive?{...view,hitboxes:[],riderReaction:null}:view;
  const firstBox=scene.hitboxes.length;
  if(portrait){
    drawPortraitExtension(c,media,view,world);
    c.save();c.translate(0,world.top);
    c.beginPath();c.rect(world.x(0),0,world.worldW,world.worldH);c.clip();
  }
  const building=!view.reduce&&view.landmarkFx?.world===spec.id&&view.t-view.landmarkFx.at<700;
  const finished=worldComplete(profile,spec.id)&&!building&&drawStationVista(c,media,scene,world);
  if(!finished){
    drawPanorama(c,media,scene,spec,world);
    drawPlacedDecor(c,media,scene,world,spec.id);
    drawHomeCast(c,media,scene,world);
    scene.worldFx?.drawFront(c,world,scene,media);
  }
  if(portrait){
    c.restore();blendPortraitEdges(c,media,view,world,!!finished);
    drawStationReflections(c,media,view,world,spec,finished);
    if(finished&&spec.id===1)drawStreamRipples(c,view,world);
    finishConstruction(c,view,world,spec.id,finished);
    // Scene interactions are drawn in core-local coordinates; the HUD is stage-local.
    for(let i=firstBox;i<scene.hitboxes.length;i++)scene.hitboxes[i].y+=world.top;
  }
  if(view.posterMode)return;
  if(portrait&&!nonInteractive&&!view.decorVisit)flowerBoat(c,view,world);
  if(view.homeShowcase)tourHud(c,view);
  else {
    homeHud(c,view,spec.id);
    if(view.decorVisit&&!view.panel)drawDecorVisit(c,view,world,!!finished);
  }
}

function drawDecorVisit(c,view,world,finished){
  const {id,at}=view.decorVisit;
  const item=decorFocusTarget(view.profile,id,view.profile.activeWorld,finished);
  if(!item)return;
  const belowTabs=homeSubBarY(view.stage)+34;
  button(c,view.hitboxes,'回装扮',237,belowTabs,82,30,'returnDecor',null,'cream','back');
  const elapsed=view.t-at-(view.reduce?0:450);
  if(elapsed<0)return;
  const opacity=view.reduce?1:clamp((2600-elapsed)/400);
  const x=world.x(item.x),y=world.top+world.y(item.y-item.height*.45);
  const radius=clamp(item.height*world.scale*.49,14,39);
  c.save();c.globalAlpha=opacity;
  c.lineWidth=1.45;c.strokeStyle='#f5c96b';
  const breath=view.reduce?0:2.8*(1-Math.cos(elapsed*Math.PI/590));
  for(const r of (view.reduce?[radius]:[radius+breath,radius+6+breath*.5])){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();
  }
  const name=decorItems[id-1][0],w=Math.max(105,Array.from(name).length*13+25);
  const left=clamp(x-w/2,10,width-w-10),top=Math.max(belowTabs+36,y-radius-34);
  rect(c,left,top,w,27,13,'rgba(255,251,235,.96)','#ab7546',1);
  const pointer=clamp(x,left+11,left+w-11);
  c.fillStyle='#fff9e7';c.strokeStyle='#ab7546';c.lineWidth=1;
  c.beginPath();c.moveTo(pointer-5,top+26.4);c.lineTo(pointer,top+33);c.lineTo(pointer+5,top+26.4);c.fill();c.stroke();
  label(c,name,left+w/2,top+14,12,warm,{align:'center',bold:true});
  c.restore();
}

export function worldPanel(c,media,v) {
  const {profile,stage,hitboxes}=v;
  const world=profile.activeWorld,spec=stationWorlds[world-1],built=profile.builtLandmarks['world'+world];
  const top=Math.max(stage.capBottom,stage.headerY)+9,bottom=stage.h-stage.bottom-11;
  rect(c,12,top,351,bottom-top,16,'#f7ecd5','#7b5737',2);
  wood(c,19,top+8,337,52,9);
  label(c,spec.name,34,top+27,19,warm,{bold:true,serif:true,max:257});
  label(c,'蓝图 '+profile.blueprints+' 张 · 已建 '+built.length+'/10',34,top+47,10.5,'#695335');
  if(v.kind==='wechat')button(c,hitboxes,'晒车站',240,top+17,69,28,'worldPoster');
  button(c,hitboxes,'',320,top+19,24,24,'close',null,'cream','close');
  const first=top+73;
  const pitch=Math.min(44,(bottom-first-37)/11);
  for(let i=0;i<spec.landmarks.length;i++){
    const id=i+1,item=spec.landmarks[i],done=built.includes(id),ready=landmarkReady(profile,world,id);
    const x=i%2?192:23,y=first+Math.floor(i/2)*pitch;
    const canBuild=ready&&!done&&profile.blueprints>0;
    rect(c,x,y,160,pitch-5,6,done?'#dfe5c9':'#fff3db','#bfa87d',.8);
    label(c,item.name,x+7,y+pitch*.30,10,warm,{bold:true,max:148});
    const progress='首通 '+profile.cleared.length+'/'+landmarkRequirement(world,id)+' 站';
    label(c,done?'已落成':ready?'蓝图 1 张':progress,
      x+7,y+pitch*.65,9,done?'#3b6545':'#73563a',{max:83});
    if(!done)hitboxes.push({x,y,w:160,h:pitch-5,action:canBuild?'worldBuild':'worldBuildHint',value:id});
    if(canBuild)button(c,hitboxes,'建设',x+113,y+pitch*.46,41,Math.max(15,pitch*.37),null,null,'main');
  }
  const divider=first+5*pitch+7;
  line(c,24,divider,350,divider,'#d2bc91',.85);
  label(c,'车站特效',25,divider+13,13,warm,{bold:true});
  const stars=totalStars(profile);
  for(const [i,effect] of stationEffects.entries()){
    const y=divider+25+i*pitch;
    const own=profile.worldFxOwned.includes(effect.id),on=profile.worldFx.includes(effect.id);
    const available=own||stars>=effect.stars&&profile.tickets>=effect.tickets;
    rect(c,23,y,329,pitch-5,6,on?'#e4e7d1':'#fff6e4','#c9b78d',.8);
    label(c,effect.label,30,y+(pitch-5)*.5,11,warm,{bold:true,max:159});
    label(c,own?(on?'已开启':'已兑换'):effect.stars+' ★ · '+effect.tickets+' 票',
      263,y+(pitch-5)*.5,9,own?'#4c6a47':'#755735',{align:'right',max:80});
    if(available)button(c,hitboxes,on?'关闭':own?'开启':'兑换',284,y+4,61,pitch-13,'worldEffect',effect.id,on?'cream':'main');
  }
}
