import {performerHand} from './vista-performers.mjs';

// Positions are feet on the finished painting, in the game's 2240×1260 space.
// Contact points use the illustrated props themselves, including the underside of the bridge lamp.
const castHome={
  1:{red:[965,855,109],blue:[775,795,118],yellow:[1185,862,103]},
  2:{red:[1032,849,109],blue:[1127,841,118],yellow:[1553,908,105]}
};
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=(s,a,b)=>smooth((s-a)/(b-a));
const windowed=(s,a,b,c,d)=>ease(s,a,b)*(1-ease(s,c,d));

const slots={
  1:[
    {id:'lake-bell',color:'red',pose:'bell',label:'红狐摇铜铃',target:[1267,871],face:1,way:[[1030,855],[1148,910]],offset:[.37,.77]},
    {id:'lake-cup',color:'blue',pose:'cup',label:'蓝熊取咖啡',target:[580,674],face:-1,feet:[626,756],way:[[723,773],[677,767],[649,769]]},
    {id:'lake-boat',color:'yellow',pose:'wave',label:'黄兔招呼小船',target:[1664,939],face:1,feet:[1470,850],way:[[1280,873],[1371,885],[1404,886]]}
  ],
  2:[
    {id:'sakura-lamp',color:'red',pose:'lantern',label:'红狐点灯迎车',target:[1003,831],face:-1,way:[[1072,889]],offset:[.38,.74]},
    {id:'sakura-chime',color:'yellow',pose:'chime',label:'黄兔拨风铃',target:[1687,792],face:1,feet:[1670,892],way:[[1589,913],[1620,903],[1645,896]]},
    {id:'sakura-firefly',color:'blue',pose:'firefly',label:'蓝熊引萤入掌',target:[1379,792],face:1,feet:[1348,888],way:[[1203,847],[1267,874]]}
  ]
};
function variants(world,selected) {
  return slots[world].map(s=>{
    if(s.pose==='bell'&&!selected.has(1))return {...s,pose:'watch',label:'红狐在门边看表',target:[1126,795],feet:[1094,866],way:[[994,859]]};
    if(s.pose==='cup'&&!selected.has(5))return {...s,label:'蓝熊喝随身热饮',ownCup:true,target:[691,684],feet:[693,740],way:[[743,774]]};
    if(s.pose==='lantern'&&!selected.has(13))return {...s,pose:'wave',label:'红狐在桥头迎车',target:[986,810],feet:[1004,874],way:[[1050,866]]};
    return s;
  });
}
const colors=['red','blue','yellow'];
const gait={
  red:{pace:82,steps:2.1},blue:{pace:72,steps:1.8},yellow:{pace:92,steps:2.45}
};
const rampSeconds=.35;
const gatherBreath=.30;
const notice=.65;
const pauseAfter=.8;
const dwell={bell:2.7,watch:2.65,cup:4.12,wave:2.9,lantern:4.5,chime:2.8,firefly:3.12};
const turnSeconds={red:.54,blue:.62,yellow:.50};

function home(world,color){return castHome[world][color];}
function idle(world,color,t,reduce) {
  const [x,y,h]=home(world,color);
  const phase={red:.25,blue:2.2,yellow:4.5}[color];
  return {color,x,y,h,face:1,walk:0,stride:0,reach:0,carry:0,sip:0,look:reduce?0:Math.sin(t*.61+phase)*.16,
    pose:'idle',beat:.5,breath:reduce?0:Math.sin(t*2.15+phase),still:reduce};
}
function feetFor(scene,h){
  if(scene.feet)return scene.feet;
  return [scene.target[0]-scene.face*h*scene.offset[0],scene.target[1]+h*scene.offset[1]];
}
function trace(points){
  let length=0;
  const knots=[{p:points[0],at:0}],legs=[];
  for(const p of points.slice(1)){
    const prev=knots[knots.length-1].p,dx=p[0]-prev[0],dy=p[1]-prev[1],len=Math.hypot(dx,dy);
    if(len<.001)continue;
    legs.push({x:prev[0],y:prev[1],dx,dy,len,at:length});
    length+=len;knots.push({p,at:length});
  }
  return {knots,legs,length};
}
function routeAt(route,distance){
  const d=Math.min(route.length,Math.max(0,distance));
  const leg=route.legs.find(l=>d<=l.at+l.len+.00001);
  if(!leg)return {x:route.knots[0].p[0],y:route.knots[0].p[1],face:1};
  const u=clamp((d-leg.at)/leg.len);
  return {x:leg.x+u*leg.dx,y:leg.y+u*leg.dy,face:Math.sign(leg.dx)||1};
}
function rejoin(route,origin,towardProp){
  if(!origin)return towardProp?route:trace(route.knots.map(k=>k.p).reverse());
  let nearest=Infinity,point=route.knots[0].p,index=0;
  for(const [i,l] of route.legs.entries()){
    const u=clamp(((origin.x-l.x)*l.dx+(origin.y-l.y)*l.dy)/(l.len*l.len));
    const p=[l.x+u*l.dx,l.y+u*l.dy],gap=Math.hypot(origin.x-p[0],origin.y-p[1]);
    if(gap<nearest){nearest=gap;point=p;index=i;}
  }
  const onward=towardProp?route.knots.slice(index+1):route.knots.slice(0,index+1).reverse();
  return trace([[origin.x,origin.y],point,...onward.map(k=>k.p)]);
}
// A short eased departure and arrival surround constant-speed travel. Extending a path adds seconds,
// never pixels per second. A very short remaining stride can end before reaching cruising speed.
function walking(route,pace){
  const ramp=Math.min(rampSeconds,Math.sqrt(route.length*rampSeconds/pace));
  const peak=pace*ramp/rampSeconds;
  return {route,ramp,peak,length:route.length,time:peak?route.length/peak+ramp:0};
}
// Use the same distance curve as the feet to locate each change of direction once per route.
function timeAtKnot(leg,distance){
  const edge=Math.min(distance,leg.length-distance),span=leg.peak*leg.ramp;
  if(edge>=span*.5)return distance/leg.peak+leg.ramp*.5;
  let low=0,high=1;
  for(let i=0;i<16;i++){
    const u=(low+high)*.5;
    if(span*u*u*u*(1-u*.5)<edge)low=u;else high=u;
  }
  const t=leg.ramp*(low+high)*.5;
  return distance<=leg.length*.5?t:leg.time-t;
}
function turnAt(track,t){
  for(let i=track.events.length-1;i>=0;i--){
    const e=track.events[i];
    if(t>=e.at)return lerp(e.from,e.face,ease(t,e.at,e.at+track.duration));
  }
  return track.initial;
}
function planTurns(color,origin){
  const track={events:[],initial:origin?.turnFacing??origin?.face??1,duration:turnSeconds[color]};
  function face(at,direction){
    const last=track.events[track.events.length-1];
    if((last?.face??track.initial)===direction)return;
    track.events.push({at,from:turnAt(track,at),face:direction});
  }
  function follow(leg,start){
    for(const l of leg.route.legs)face(start+(l.at?timeAtKnot(leg,l.at):0),Math.sign(l.dx)||1);
  }
  face(0,origin?.face??1);
  return {track,face,follow};
}
function stepAlong(leg,time,a,phaseStart=0){
  const t=Math.max(0,Math.min(leg.time,time)),r=leg.ramp;
  let distance=0,weight=0;
  if(r){
    const edge=Math.min(t,leg.time-t),u=clamp(edge/r);
    weight=smooth(u);
    if(edge<r){
      const travelled=leg.peak*r*u*u*u*(1-u*.5);
      distance=t<leg.time/2?travelled:leg.length-travelled;
    }else distance=leg.peak*(t-r/2);
  }
  const pt=routeAt(leg.route,distance),{pace,steps}=gait[a.color];
  Object.assign(a,pt,{walk:weight*leg.peak/pace,stride:phaseStart+Math.PI*distance*steps/pace,look:.22*weight});
  a.strideRatio=2*pace/steps/a.h;
  return a;
}
function releaseTime(origin){
  if(origin?.carry>.02)return 1.3;
  return origin?.reach>.02 ? .65 : 0;
}
function releasing(still,origin,t,duration){
  if(!origin||t>=duration)return null;
  const u=clamp(t/duration);
  if(origin.carry>.02){
    return {...origin,sip:origin.sip*(1-ease(u,0,.58)),reach:lerp(origin.reach,1,ease(u,0,.58))*(1-ease(u,.74,1)),
      carry:origin.carry*(1-ease(u,.59,.72)),walk:0,breath:still.breath};
  }
  return {...origin,breath:still.breath,reach:origin.reach*(1-smooth(u)),look:lerp(origin.look,still.look,u)};
}
function scenePlan(world,scene,origin){
  const [x,y,h]=home(world,scene.color),feet=feetFor(scene,h);
  const route=trace([[x,y],...scene.way,feet]),{pace}=gait[scene.color];
  const outward=walking(rejoin(route,origin,true),pace),inward=walking(rejoin(route,null,false),pace);
  const alreadyThere=!!origin&&outward.length<4;
  const launch=Math.max(alreadyThere?0:gatherBreath,releaseTime(origin)),arrive=launch+outward.time;
  const gesture=arrive+notice,release=gesture+dwell[scene.pose],depart=release+pauseAfter;
  const returned=depart+inward.time,end=returned+1.65;
  const turn=planTurns(scene.color,origin);
  turn.follow(outward,launch);turn.face(arrive,scene.face);
  if(scene.pose==='lantern')turn.face(gesture+2.03,1);
  turn.follow(inward,depart);turn.face(returned,1);
  return {scene,route,feet,outward,inward,launch,arrive,gesture,release,depart,returned,end,origin,alreadyThere,turns:turn.track};
}
const autoCache=new Map(),manualCache=new WeakMap();
function program(world,selected){
  const key=world+':'+[1,5,13].map(n=>Number(selected.has(n))).join('');
  if(autoCache.has(key))return autoCache.get(key);
  let startMs=0;
  const plans=variants(world,selected).map(scene=>{
    const plan=scenePlan(world,scene);
    plan.autoStartMs=startMs;plan.autoDurationMs=Math.ceil(plan.end*1000);
    startMs+=plan.autoDurationMs;return plan;
  });
  const value={key,plans,cycleMs:startMs};
  autoCache.set(key,value);return value;
}
function manualProgram(world,auto,playback){
  const saved=manualCache.get(playback);
  if(saved?.key===auto.key)return saved;
  const item=auto.plans.find(p=>p.scene.id===playback.id);
  if(!item)return null;
  const actors=playback.fromActors||[],actorFor=color=>actors.find(a=>a.color===color);
  const main=scenePlan(world,item.scene,actorFor(item.scene.color));
  const returns=auto.plans.filter(p=>p!==item).map(p=>{
    const {color}=p.scene,origin=actorFor(color);
    const leg=walking(rejoin(p.route,origin||idle(world,color,0,false),false),gait[color].pace);
    const wait=releaseTime(origin);
    const end=wait+leg.time,turn=planTurns(color,origin);
    turn.follow(leg,wait);turn.face(end,1);
    return {color,leg,origin,wait,end,turns:turn.track};
  });
  const durationMs=Math.ceil(Math.max(main.end,...returns.map(r=>r.end))*1000);
  const value={key:auto.key,main,returns,durationMs};manualCache.set(playback,value);return value;
}
export function getCycleDuration(world,selected){return program(world,selected).cycleMs;}
export function getScenes(world,selected,playback){
  const auto=program(world,selected),manual=playback&&manualProgram(world,auto,playback);
  return auto.plans.map(({scene,autoStartMs,autoDurationMs})=>({id:scene.id,color:scene.color,label:scene.label,
    x:scene.target[0],y:scene.target[1],autoStartMs,autoDurationMs,
    durationMs:manual?.main.scene.id===scene.id?manual.durationMs:autoDurationMs}));
}
// Legacy scenery keys use a five-part normalized cue clock. Only these trigger weights consult it.
// The ambient light, locomotive, water, and the actor's breath continue advancing in real seconds.
function cuePhase(p,t){
  const sections=[[0,0],[p.arrive,1.62],[p.gesture,1.65],[p.release,3.70],[p.depart,3.84],[p.returned,5]];
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i];
    if(t<=b[0])return lerp(a[1],b[1],clamp((t-a[0])/(b[0]-a[0]||1)));
  }
  return 5;
}
function performing(world,p,age,t){
  const {scene,origin}=p,a=idle(world,scene.color,t,false),held=releasing(a,origin,age,releaseTime(origin));
  if(origin&&age===0)return {...origin};
  if(held)return held;
  if(age<p.launch){
    if(origin){a.x=origin.x;a.y=origin.y;a.face=origin.face;a.stride=origin.stride||0;a.walk=origin.walk*(1-ease(age,0,.35));}
    a.look=.76*ease(age,0,Math.min(.30,p.launch));return a;
  }
  const phaseStart=origin?.stride||0;
  if(age<p.arrive)return stepAlong(p.outward,age-p.launch,a,phaseStart);
  if(age>=p.depart){
    if(age>=p.returned)return a;
    const {pace,steps}=gait[a.color];
    return stepAlong(p.inward,age-p.depart,a,phaseStart+Math.PI*p.outward.length*steps/pace);
  }
  [a.x,a.y]=p.feet;a.face=scene.pose==='lantern'&&age>p.gesture+2.03?1:scene.face;
  const glance=p.alreadyThere?ease(age,p.arrive,p.arrive+.3):ease(age,p.arrive+.25,p.gesture);
  a.look=glance*(1-ease(age,p.release,p.depart));
  const act=age-p.gesture,duration=dwell[scene.pose];
  a.beat=clamp(act/duration);
  if(act<0||age>=p.release)return a;
  a.pose=scene.pose;a.reach=windowed(act,0,.55,duration-.45,duration);
  if(scene.pose==='chime'||(scene.pose==='cup'&&!scene.ownCup)){
    a.contactOffset=[(scene.target[0]-a.x)*a.face/a.h,(scene.target[1]-a.y)/a.h];
  }
  if(scene.pose==='cup'){
    a.ownCup=!!scene.ownCup;
    a.reach=windowed(act,0,.55,3.75,duration);
    a.carry=windowed(act,.56,.62,3.68,3.74);
    a.sip=ease(act,.56,1.01)*(1-.55*ease(act,2.51,2.95)-.45*ease(act,3.16,3.67));
    a.nod=windowed(act,2.89,3.06,3.14,3.32);
  }
  if(scene.pose==='lantern'){
    a.reach=windowed(act,0,.55,.8,1.28);
    a.look=1-ease(act,1.75,2.05);
    if(act>2.03){a.pose='wave';a.look=ease(act,2.03,2.30);a.beat=clamp((act-2.30)/(duration-2.30));a.reach=windowed(act,2.30,2.75,duration-.45,duration);}
  }
  return a;
}
function returning(world,r,age,t){
  const a=idle(world,r.color,t,false);
  if(!r.origin||age>=r.end)return a;
  if(age===0)return {...r.origin};
  return releasing(a,r.origin,age,r.wait)||stepAlong(r.leg,age-r.wait,a,r.origin.stride||0);
}
function cuesFor(p,age,a,manual,startMs){
  const {scene}=p,s=cuePhase(p,age),elapsed=age-p.gesture,duration=dwell[scene.pose],result=[];
  const [x,y]=scene.target,hand=performerHand(a);
  const add=(type,cx,cy,amount,progress=clamp(elapsed/duration))=>{
    result.push({type,x:cx,y:cy,amount:clamp(amount),progress:clamp(progress),actor:a.color,startMs,phaseTime:s,
      elapsedSeconds:age,actionSeconds:elapsed,sceneProgress:clamp(age/p.end),manual});
  };
  switch(scene.id){
    case 'lake-bell':case 'sakura-chime':{
      const strike=.55,tail=scene.pose==='bell'?2.65:3.5,since=elapsed-strike;
      if(scene.pose!=='watch'&&since>=0&&since<=tail)add(scene.pose,x,y,1-ease(since,0,tail),since/tail);
      break;
    }
    case 'lake-cup':
      if(a.carry>0)add('cup',hand.x,hand.y-.06*a.h,a.carry);
      break;
    case 'lake-boat':
      add('boat',x,y,windowed(elapsed,.48,.93,duration-.25,duration+.65));break;
    case 'sakura-lamp':
      if(scene.pose==='lantern')add('lantern',x,y,windowed(elapsed,.55,.76,duration-.15,duration+.74));
      add('train',x,y,windowed(elapsed,.78,1.36,duration-.18,duration+.8));break;
    case 'sakura-firefly':
      add('firefly',hand.x,hand.y,windowed(elapsed,.18,1.04,duration-.58,duration+.36),clamp((elapsed-.18)/(duration+.18)));
      break;
  }
  return result;
}
export function getPerformanceFrame(world,timeMs,selected,playback,reduce=false,autoOffsetMs=0){
  const auto=program(world,selected),t=timeMs/1000;
  const local=((timeMs+autoOffsetMs)%auto.cycleMs+auto.cycleMs)%auto.cycleMs;
  let p=auto.plans.find(row=>local<row.autoStartMs+row.autoDurationMs);
  let age=(local-p.autoStartMs)/1000;
  const manual=playback&&manualProgram(world,auto,playback),manualAge=playback?(timeMs-playback.start)/1000:0;
  // At the boundary all actors are already home. The viewer starts the following scene at this exact time.
  if(manual){p=manual.main;age=Math.max(0,manualAge);}
  const actors=colors.map(color=>{
    if(reduce)return idle(world,color,0,true);
    if(color===p.scene.color){
      const actor=performing(world,p,age,t);actor.turnFacing=turnAt(p.turns,age);return actor;
    }
    const journey=manual?.returns.find(r=>r.color===color);
    if(!journey)return idle(world,color,t,false);
    const actor=returning(world,journey,age,t);actor.turnFacing=turnAt(journey.turns,age);return actor;
  });
  const focus=actors.find(a=>a.color===p.scene.color);
  const cues=reduce?[]:cuesFor(p,age,focus,!!manual,timeMs-age*1000);
  const targets=auto.plans.map(({scene:s})=>({id:s.id,x:s.target[0],y:s.target[1],r:s.pose==='cup'?48:50,label:s.label}));
  return {actors,cues,targets,time:timeMs,scene:{activeId:p.scene.id},activeId:p.scene.id};
}
