import {stationOrnaments,drawStationOrnament} from './station-ornaments.mjs';
import {width} from './layout.mjs';
import {label,rect} from './paint-kit.mjs';
import {getScenes,getPerformanceFrame} from './vista-timing.mjs';
import {drawSceneMotion,getMovingTargets} from './vista-motion.mjs';
import {lakeDecorations,drawLakeDecor} from './vista-lake.mjs';
import {sakuraDecorations,drawSakuraDecor} from './vista-sakura.mjs';
import {addedLakeDecor,addedSakuraDecor,withDecorReveal} from './decor-scene.mjs';
import {stationDecorIds} from './station-decor.mjs';

const stageArt={1:'worlds/lake-finished.webp',2:'worlds/sakura-finished.webp'};
const drawDecorAt=[null,drawLakeDecor,drawSakuraDecor];
const placements=[[],[...addedLakeDecor,...lakeDecorations,...stationOrnaments[0]],[...addedSakuraDecor,...sakuraDecorations,...stationOrnaments[1]]];
const standingProps=new Set([1,2,3,4,6,11,15,16,17,18,20,21,24]);
const worldProjection={scale:1,x:x=>x,y:y=>y};

function beginScene(station,scene,manual,start=station.time){
  const {world,selected,frame}=station;
  const from=station.parked.get(scene.color);
  let playback=null;
  if(manual)playback={id:scene.id,start,fromActors:frame.actors};
  else if(from)playback={id:scene.id,start,fromActors:[from]};
  const duration=playback?getScenes(world,selected,playback).find(s=>s.id===scene.id).durationMs:scene.autoDurationMs;
  station.run={scene,start,duration,playback,manual};
  station.cursor=scene.id;
  if(manual)station.parked.clear();
  else station.parked.delete(scene.color);
}
function restAt(station,actor){
  const standing=station.rest.actors.find(a=>a.color===actor.color);
  return {...standing,x:actor.x,y:actor.y,face:actor.face};
}
function parkScene(station){
  const actor=station.frame.actors.find(a=>a.color===station.run.scene.color);
  station.parked.set(actor.color,restAt(station,actor));
  station.run=null;
}
function prepareOutfit(station,ids){
  const signature=ids.join(',');
  if(signature===station.outfitKey)return;
  const {world,run}=station,selected=new Set(ids);
  station.outfitKey=signature;station.selected=selected;
  station.scenes=getScenes(world,selected);
  station.rest=getPerformanceFrame(world,0,selected,null,true);
  if(run){
    const next=station.scenes.find(s=>s.id===run.scene.id);
    if(next.label!==run.scene.label){
      const actor=station.frame.actors.find(a=>a.color===next.color);
      station.parked.set(next.color,actor);
      beginScene(station,next,run.manual);
    }else run.scene=next;
  }
  const equipped=placements[world].filter(p=>selected.has(p.id)).sort((a,b)=>a.y-b.y);
  station.ground=equipped.filter(p=>!standingProps.has(p.id));
  station.upright=equipped.filter(p=>standingProps.has(p.id));
}

function inView(p,x,margin=0){
  if(!p)return true;
  const at=p.x(x),screenWidth=p.width??width;
  return at>=margin&&at<=screenWidth-margin;
}
function nextInView(station,p){
  const scenes=station.scenes,start=scenes.findIndex(s=>s.id===station.cursor);
  let firstVisible=null;
  for(let step=1;step<=scenes.length;step++){
    const scene=scenes[(start+step)%scenes.length];
    const actor=station.parked.get(scene.color)||station.rest.actors.find(a=>a.color===scene.color);
    if(!inView(p,actor.x))continue;
    if(inView(p,scene.x))return scene;
    firstVisible??=scene;
  }
  return firstVisible;
}
function cameraFrame(station,p){
  const {world,time,selected}=station;
  if(station.reduce){
    const actors=(station.frame||station.rest).actors.map(a=>restAt(station,a));
    return {...station.rest,time,actors,activeId:null,scene:{activeId:null}};
  }
  let run=station.run,start=time;
  if(run&&time-run.start>=run.duration){
    start=run.start+run.duration;
    station.run=null;
  }else if(run&&!run.manual){
    const actor=station.frame?.actors.find(a=>a.color===run.scene.color);
    if(actor&&!inView(p,actor.x,-actor.h*.23*(p?.scale??1)))parkScene(station);
  }
  if(!station.run){
    const next=nextInView(station,p);
    if(next)beginScene(station,next,false,start);
  }
  run=station.run;
  if(!run){
    const actors=station.rest.actors.map(a=>station.parked.get(a.color)||a);
    return {...station.rest,time,actors,activeId:null,scene:{activeId:null}};
  }
  const offset=run.scene.autoStartMs-run.start;
  const frame=getPerformanceFrame(world,time,selected,run.playback,false,offset);
  if(!run.manual){
    frame.actors=frame.actors.map(a=>a.color===run.scene.color?a:station.parked.get(a.color)||a);
    // A camera-driven restart can rejoin a walking route, but it never requests a manual train departure.
    if(run.playback)for(const cue of frame.cues)cue.manual=false;
  }
  return frame;
}
export function createStationVista(){
  const stations=[null,1,2].map(world=>({world,time:0,run:null,frame:null,quiet:null,cursor:null,
    parked:new Map(),cooldown:new Map(),outfitKey:null,selected:new Set()}));
  let current=null,lastClock=null;
  return {
    get frame(){return current?.frame;},
    get time(){return current?.time??0;},
    update(view,world,projection){
      const at=view.homeTime??view.t,station=stations[world];
      if(current===station&&lastClock!==null&&!view.reduce)station.time+=Math.max(0,Math.min(100,at-lastClock));
      lastClock=at;current=station;station.reduce=!!view.reduce;
      prepareOutfit(station,stationDecorIds(view.profile,world));
      if(station.quiet&&(!view.reduce||view.t>=station.quiet.until))station.quiet=null;
      station.frame=cameraFrame(station,projection);
      return station;
    },
    play(id,now){
      if(!current?.frame)return false;
      const scene=current.scenes.find(s=>s.id===id);
      if(!scene||now-(current.cooldown.get(id)??-Infinity)<1200)return false;
      current.cooldown.set(id,now);
      if(current.reduce)current.quiet={scene,until:now+2100};
      else beginScene(current,scene,true);
      return true;
    }
  };
}

function finishedBackdrop(c,image,p){
  const span=Math.min(image.width,image.height*2240/1260),sx=(image.width-span)/2,left=p.x(0);
  const draw=()=>c.drawImage(image,sx,0,span,image.height,left,0,p.worldW,p.worldH);
  draw();
  if(left<=0&&left+p.worldW>=width)return;
  c.save();c.translate(2*(left>0?left:left+p.worldW),0);c.scale(-1,1);draw();c.restore();
}
function sceneTargets(view,p,station,moving){
  function box(x,y,rx,ry,id) {
    const left=p.x(x),top=p.y(y),hw=Math.max(12,rx*p.scale),hh=Math.max(12,ry*p.scale);
    if(left+hw<0||left-hw>width)return;
    view.hitboxes.push({action:'stationScene',value:id,x:left-hw,y:top-hh,w:hw*2,h:hh*2});
  }
  for(const item of station.frame.targets)box(item.x,item.y,item.r,item.r,item.id);
  for(const actor of station.frame.actors){
    const id=station.scenes.find(s=>s.color===actor.color).id;
    box(actor.x,actor.y-actor.h*.52,actor.h*.44,actor.h*.55,id);
  }
  const lake=station.world===1;
  const vehicle=lake?moving.boat:moving.train;
  if(vehicle?.visible)box(vehicle.x,vehicle.y,lake?56:96,lake?25:32,lake?'lake-boat':'sakura-lamp');
}
const soundKinds={bell:'copper',chime:'wind',boat:'boat',train:'train'};
function stationSounds(view,p,station,moving){
  if(!view.vistaCue||view.posterMode||view.reduce)return;
  station.soundPoints??=new Map();
  station.soundEvents??=new Map();
  for(const cue of station.frame.cues){
    const name=soundKinds[cue.type];
    if(!name)continue;
    const point=moving[cue.type]??cue;
    station.soundPoints.set(name,{x:p.x(point.x),y:p.y(point.y),width,height:view.stage.h});
    if(cue.amount<.12||point.visible===false)continue;
    const event=Math.round(cue.startMs);
    if(station.soundEvents.get(name)===event)continue;
    station.soundEvents.set(name,event);
    view.vistaCue(name,()=>station.soundPoints.get(name));
  }
  // Keep the trailing sound attached to its source as the camera or vehicle moves.
  for(const [kind,name] of Object.entries(soundKinds)){
    if(!station.soundPoints.has(name))continue;
    const item=moving[kind]??station.frame.targets.find(t=>t.id===(kind==='bell'?'lake-bell':'sakura-chime'));
    if(item)station.soundPoints.set(name,item.visible===false?null:{x:p.x(item.x),y:p.y(item.y),width,height:view.stage.h});
  }
}
function quietReply(c,p,station){
  const scene=station.quiet?.scene;if(!scene)return;
  const actor=station.frame.actors.find(a=>a.color===scene.color);
  const x=p.x(actor.x),y=p.y(actor.y-actor.h)-25;
  if(x<0||x>width)return;
  const replies={'lake-bell':station.selected.has(1)?'叮铃！':'几点啦？','lake-cup':'喝一口。','lake-boat':'船来啦！',
    'sakura-lamp':station.selected.has(13)?'灯亮了！':'列车来啦！','sakura-chime':'听，风铃！','sakura-firefly':'一只萤火虫！'};
  const message=replies[scene.id],w=message.length*12+14,left=Math.max(2,Math.min(width-w-2,x-w/2));
  rect(c,left,y,w,19,5,'#fff7df','#886b4b',.8);label(c,message,left+w/2,y+10,11,'#533f2c',{bold:true,align:'center'});
}
export function drawStationVista(c,media,view,projection){
  const world=view.profile.activeWorld===2?2:1;
  if(!view.stationVista||view.profile.builtLandmarks['world'+world]?.length!==10||
      (view.kind==='wechat'&&view.homePackState!=='ready'))return false;
  const key=stageArt[world];
  const overviewKey=key.replace('-finished.webp','-overview.webp');
  // Both plates share the full-station registration. Use any available full plate
  // while a newly selected scale's texture is still decoding.
  const wide=projection.zoom<=1.08;
  const preferred=media(wide?overviewKey:key);
  const image=preferred?.width?preferred:media(wide?key:overviewKey);
  if(!image?.width)return false;
  const p={width,...projection};
  const station=view.stationVista.update(view,world,p);
  const options={view,projection:p,selected:station.selected,state:station,performanceFrame:station.frame,
    reduce:station.reduce,locateTrain:view.decorVisit?.id===28,effects:view.profile.worldFx||[],phase:'back'};
  finishedBackdrop(c,image,p);
  c.save();c.translate(p.x(0),0);c.scale(p.scale,p.scale);
  try{
    drawSceneMotion(c,media,world,station.time,options);
    const stampTime=station.reduce?0:station.time;
    const draw=entry=>{
      const spot=withDecorReveal(entry,view);
      if(entry.ornament)drawStationOrnament(c,spot,stampTime);
      else (entry.id===2?drawSakuraDecor:drawDecorAt[world])(c,media,worldProjection,spot,spot,stampTime,station.frame);
    };
    for(const item of station.ground)draw(item);
    let placed=0;
    options.phase='front';
    options.drawThrough=depth=>{
      while(placed<station.upright.length&&station.upright[placed].y<=depth)draw(station.upright[placed++]);
    };
    drawSceneMotion(c,media,world,station.time,options);
  }finally{c.restore();}
  const moving=getMovingTargets(world,station.time,options);
  stationSounds(view,p,station,moving);
  if(!view.homeShowcase&&!view.posterMode){
    sceneTargets(view,p,station,moving);
    quietReply(c,p,station);
  }
  return image;
}
