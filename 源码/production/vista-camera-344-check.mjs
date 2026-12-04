import assert from 'node:assert/strict';
import {makeStage,width} from '../src/layout.mjs';
import {panoramaProjection} from '../src/panorama.mjs';
import {createStationVista} from '../src/station-vista.mjs';
import {getCycleDuration,getPerformanceFrame} from '../src/vista-timing.mjs';

const outfit=[1,22,5,7,27,16,15,12,13,28],profile={placedDecor:outfit};
const stage=makeStage({width:375,height:844});
const phone=position=>({...panoramaProjection(stage,position),width});
const entire={x:x=>x/2240*width,scale:width/2240,width};
function session(world){
  const vista=createStationVista();
  let t=0;
  return {vista,frame:(camera,dt=50,extra={})=>{
    t+=dt;
    return vista.update({t,homeTime:t,profile,...extra},world,camera).frame;
  },get t(){return t;}};
}
const actor=(frame,color)=>frame.actors.find(a=>a.color===color);

for(const world of [1,2]){
  const s=session(world),seen=new Set(),selected=new Set(outfit);
  const cycle=getCycleDuration(world,selected);
  // Watching the whole painting preserves the director's original sequence, route and speed.
  for(let t=0;t<cycle;t+=50){
    const f=s.frame(entire,t?50:0),original=getPerformanceFrame(world,t,selected,null,false);
    assert.equal(f.activeId,original.activeId);
    for(const a of f.actors){
      const b=actor(original,a.color);
      assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<5,'full panorama retains the timed route');
    }
    seen.add(f.activeId);
  }
  assert.equal(seen.size,3);
}

const s=session(1),left=phone(.22),center=phone(.5),right=phone(.7),empty=phone(1);
let frame=s.frame(left,0);
assert.equal(frame.activeId,'lake-cup');
for(let i=0;i<32;i++)frame=s.frame(left);
const paused=actor(frame,'blue');
assert.ok(paused.walk>0&&paused.x<775);
frame=s.frame(right);
assert.equal(frame.activeId,'lake-boat');
assert.equal(actor(frame,'blue').x,paused.x,'panning must preserve offscreen feet');
assert.equal(actor(frame,'blue').walk,0);
for(let i=0;i<150;i++){
  frame=s.frame(right);
  assert.equal(actor(frame,'blue').x,paused.x);
  assert.ok(frame.cues.every(cue=>cue.actor==='yellow'));
}
frame=s.frame(empty);
assert.equal(frame.activeId,null);
assert.deepEqual(frame.cues,[]);
const positions=frame.actors.map(({x,y})=>[x,y]);
for(let i=0;i<32;i++)frame=s.frame(empty);
assert.deepEqual(frame.actors.map(({x,y})=>[x,y]),positions);
frame=s.frame(left);
assert.equal(frame.activeId,'lake-cup');
assert.equal(actor(frame,'blue').x,paused.x,'the actor resumes from the same spot');
let beganDrinking=false,last=actor(frame,'blue').x;
for(let i=0;i<200;i++){
  frame=s.frame(left);
  const bear=actor(frame,'blue');
  assert.ok(Math.abs(bear.x-last)<4,'no catching up after the camera returns');
  last=bear.x;
  if(bear.sip>.8)beganDrinking=true;
}
assert.ok(beganDrinking);

frame=s.frame(center);
assert.ok(s.vista.play('lake-boat',s.t));
assert.equal(s.vista.play('lake-boat',s.t+10),false);
assert.equal(s.frame(left).activeId,'lake-boat','a tap keeps priority while the camera moves');
const time=s.vista.time;
frame=s.frame(left,50,{reduce:true});
assert.ok(frame.actors.every(a=>a.walk===0&&a.reach===0));
assert.equal(s.vista.time,time);
assert.ok(s.vista.play('lake-bell',s.t));
for(let i=0;i<4;i++)assert.deepEqual(s.frame(left,50,{reduce:true}).cues,[]);
assert.equal(s.vista.time,time);
assert.equal(s.frame(left).activeId,'lake-boat','resume the previous action clock after reduced motion');
for(let i=0;i<420&&frame.activeId!=='lake-cup';i++)frame=s.frame(left);
assert.equal(frame.activeId,'lake-cup','return to the camera-selected cast after a tap finishes');

const tour=session(2),first=tour.frame(phone(.55),0,{homeShowcase:true});
assert.equal(first.activeId,'sakura-lamp');
frame=tour.frame(phone(.83),50,{homeShowcase:true});
assert.equal(frame.activeId,'sakura-chime');
for(let i=0;i<180;i++){
  frame=tour.frame(phone(.83),50,{homeShowcase:true});
  assert.ok(frame.cues.every(cue=>cue.actor==='yellow'));
}
console.log('两站全景保留六段原有路线。竖屏镜头切换、离屏静默、巡礼、点播优先和低动态暂停均通过。');
