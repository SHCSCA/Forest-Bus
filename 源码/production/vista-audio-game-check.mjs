import assert from 'node:assert/strict';
import {surface} from './game-surface.mjs';

const built=Array.from({length:10},(_,i)=>i+1);
const cleared=Array.from({length:200},(_,i)=>i+1);
function station(world){
  const sounds=[];
  const game=surface({profile:{cleared,next:200,builtLandmarks:{world1:built,world2:built},activeWorld:world,
    owned:[1,13],placedDecor:[1,13]},overrides:{
    vistaClip(name,volume,pan,finish){
      const sound={name,volume,pan,mixes:[],stopped:false,finish};
      sounds.push(sound);
      return {stop(){sound.stopped=true;},setMix(nextVolume,nextPan){sound.mixes.push([nextVolume,nextPan]);}};
    }
  }});
  game.tick(1505);game.tick(17);
  assert.equal(game.view().profile.activeWorld,world);
  assert.ok(game.view().stationVista.frame,'real finished-station painting supplies a performance frame');
  return {game,sounds};
}

function aim(game,target){
  for(let count=0;count<4;count++){
    const px=game.view().homeProjection.x(target);
    if(Math.abs(px-187.5)<9)return;
    const dx=Math.max(-296,Math.min(296,187.5-px)),x=dx<0?337:38,y=285;
    game.point(x,y,'down');game.tick(17);
    game.point(x+dx,y,'move');game.idle(108,18);
    game.point(x+dx,y,'up');
  }
}

function perform(game,id,after){
  const target=game.view().stationVista.frame.targets.find(item=>item.id===id);
  if(game.view().homeCamera.mode==='overview'){
    game.tap('homeDetail');game.idle(700);
  }
  aim(game,target.x);
  const count=game.trace.filter(entry=>entry.kind==='tone'||entry.kind==='call').length;
  game.tap('stationScene',id,'down');game.tap('stationScene',id,'up');
  assert.equal(game.view().stationVista.frame.activeId,id,'the touchscreen actually selected '+id);
  assert.equal(game.trace.filter(entry=>entry.kind==='tone'||entry.kind==='call').length,count,'the station gesture has no extra click or animal sound');
  game.idle(700);
  if(after)aim(game,after);
}

for(const [world,id,kind,visual,look] of [
  [1,'lake-bell','copper','bell'],[1,'lake-boat','boat','boat',1870],
  [2,'sakura-chime','wind','chime'],[2,'sakura-lamp','train','train',1930]
]){
  const {game,sounds}=station(world);
  perform(game,id,look);
  game.until(()=>sounds.some(sample=>sample.name===kind),17_000);
  const received=sounds.find(sample=>sample.name===kind);
  const matching=game.view().stationVista.frame.cues.find(cue=>cue.type===visual);
  assert.ok(matching?.manual && matching.amount>=.12,kind+' is scheduled by the selected visual action');
  assert.ok(received.volume>0&&received.volume<.20,'audible but quiet effect '+kind);
  assert.ok(Math.abs(received.pan)<=.85);
  if(kind==='copper'){
    const initial=game.view().homeProjection.x(matching.x);
    game.point(180,285,'down');game.tick(17);game.point(263,285,'move');
    game.idle(115,18);game.point(263,285,'up');
    const moved=game.view().homeProjection.x(matching.x);
    assert.ok(Math.abs(initial-moved)>65,'actual user drag shifted the copper bell');
    assert.ok(received.mixes.at(-1)[0]<received.volume && received.mixes.at(-1)[1]>received.pan,
      'the ringing source follows the panned camera and fades as it moves from center');
  }
  game.idle(700,20);
  received.finish();
  game.idle(540,20);
  assert.equal(sounds.filter(sample=>sample.name===kind).length,1,'one visual action may not retrigger on every paint: '+kind);
}

const muted=station(1);
muted.game.tap('settings');muted.game.tap('toggle','fx');muted.game.tap('close');
assert.equal(muted.game.view().audio.fx,false);
perform(muted.game,'lake-bell');
muted.game.until(()=>muted.game.view().stationVista.frame.cues.some(cue=>cue.type==='bell'&&cue.amount>=.12),11_000);
assert.equal(muted.sounds.length,0,'the visible action stays silent after the FX toggle');

const hidden=station(1);
perform(hidden.game,'lake-bell');
hidden.game.until(()=>hidden.sounds.length===1,11_000);
hidden.game.visibility(true);
assert.ok(hidden.sounds[0].stopped,'hiding the actual game stops the active station sound');
hidden.game.tick(20_000);hidden.game.visibility(false);hidden.game.idle(100,20);
assert.equal(hidden.sounds.length,1,'returning during the same scene does not replay a station sound');

const overlay=station(1);
perform(overlay.game,'lake-bell');
overlay.game.until(()=>overlay.sounds.length===1,11_000);
overlay.game.tap('settings');
assert.ok(overlay.sounds[0].stopped,'opening a modal stops the underlying station sound');
overlay.game.tap('close');overlay.game.idle(120,20);
assert.equal(overlay.sounds.length,1,'closing a modal during the same action does not replay its cue');
console.log('Four production Canvas station scenes play exactly once per touch-triggered action and honor camera movement, FX mute and app visibility.');
