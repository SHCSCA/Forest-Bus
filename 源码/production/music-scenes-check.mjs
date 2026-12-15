import assert from 'node:assert/strict';
import {createAudio} from '../src/audio.mjs';
import {surface,deck} from './game-surface.mjs';

// 归档版五章每个八分音符的 MIDI 音高，-1 是休止。用固定样本检查实际调度的音，防止只改 BPM。
const scores=[
  [104,64,67,69,67,64,-1,62,60,64,62,60,62,64,67,69,-1],
  [112,62,64,67,64,62,59,57,-1,59,62,64,-1,62,59,57,55],
  [108,65,69,72,76,74,-1,72,69,67,72,74,77,76,74,72,-1],
  [102,69,66,64,62,64,66,-1,69,71,69,66,64,67,66,64,62],
  [94,70,67,65,62,63,-1,62,58,60,62,65,67,65,62,60,-1]
];
function graph(){
  const gains=[],tones=[];
  const param=()=>({value:0,setValueAtTime(x){this.value=x;},setTargetAtTime(x){this.value=x;},
    exponentialRampToValueAtTime(){},linearRampToValueAtTime(){}});
  const node=()=>({connect(target){this.dest=target;},disconnect(){}});
  const ctx={currentTime:0,state:'running',destination:{},createGain(){
    const track={...node(),gain:param()};gains.push(track);return track;
  },createOscillator(){return {...node(),frequency:param(),start(time){
    tones.push({time,midi:69+12*Math.log2(this.frequency.value/440),track:gains.indexOf(this.dest.dest)});
  },stop(){}};}};
  return {ctx,gains,tones};
}
const round=n=>Math.round(n*1e6)/1e6;
for(const [chapter,[bpm,...notes]] of scores.entries()){
  const {ctx,gains,tones}=graph();
  const au=createAudio({audioContext:()=>ctx,get:()=>null});
  au.unlock();au.enter(chapter);au.mode(false,false,true);
  const step=30/bpm;
  for(let i=0;i<16;i++){
    ctx.currentTime=i*step;
    if(i===6)au.enter(chapter); // 同一乐章重开或下一站也不能回到第一个音。
    au.tick();
  }
  const expected=notes.flatMap((midi,i)=>midi<0?[]:[[midi,round(.04+i*step)]]);
  // 同时发出的高八度泛音不计入主声部。
  const melody=tones.filter(n=>n.track===3).filter((_,i)=>!(i%2));
  assert.deepEqual(melody.map(e=>[round(e.midi),round(e.time)]),expected,'chapter '+chapter);
  assert.equal(gains[2].gain.value,0,'same chapter clears the old relay');
  au.mode(true,false,true);ctx.currentTime=16*step;au.tick();
  const accent=tones.filter(n=>n.track===3).at(-2);
  assert.equal(round(accent.midi),notes[0]+2);
  au.station();const count=tones.length;au.tick();
  assert.deepEqual(tones.slice(count).map(n=>round(n.midi)),[48,64,76]);
  assert.equal(gains[2].gain.value,0);
}
// 从游戏入口派车、停手、暂停、再回站，音乐状态由真正的输入和计时驱动。
const {ctx,gains}=graph();
const g=surface({kind:'wechat',profile:{next:7,cleared:[1,2,3,4,5,6]},overrides:{audioContext:()=>ctx}});
g.tick(1510);g.tap('play');g.tick(50);
assert.equal(gains[2].gain.value,0);
for(const car of deck[6].route.slice(0,2)){g.tap('car',car);g.tick(1300);}
assert.ok(gains[2].gain.value>0,'dispatch drives the beat');
g.tick(4400);assert.equal(gains[2].gain.value,0);assert.ok(gains[1].gain.value>0);
g.tap('car',deck[6].route[2]);g.tick(200);
assert.ok(gains[2].gain.value>0,'resume without restarting the melody');
g.tap('pause');g.tick(100);assert.equal(gains[2].gain.value,0);
g.tap('pauseHome');g.tick(100);
assert.equal(g.view().screen,'home');assert.equal(gains[3].gain.value,.8*10**(-1/20));
g.tap('settings');g.tick(400);
const beforeTone=gains[3].gain.value;
g.tap('musicLevel',-.1);
assert.ok(Math.abs(gains[3].gain.value-beforeTone*7/8)<1e-6);
assert.equal(g.view().audio.voiceLevel,.6);
g.tap('voiceLevel',-.1);
assert.equal(g.view().audio.musicLevel,.7);
assert.equal(g.view().audio.voiceLevel,.5);
assert.equal(g.view().audio.volume,.75);
assert.equal(g.view().audio.fxLevel,.8);
g.tap('fxLevel',-.1);g.tap('fxLevel',-.1);
assert.equal(g.view().audio.fxLevel,.6);
assert.equal(gains[4].gain.value,.6);
assert.equal(g.view().audio.musicLevel,.7);
assert.equal(g.view().audio.voiceLevel,.5);
g.tap('previewFx');g.tick(180);assert.ok(g.view().fxSample);
g.tap('previewFx');g.tick(50);assert.equal(g.view().fxSample,'');
const stored=g.memory.get('snapshot-v1');
assert.deepEqual(stored.audio,g.view().audio);
assert.deepEqual(stored,g.memory.get('snapshot-v1-backup'));
const restart=surface({kind:'wechat',snapshot:structuredClone(stored)});
restart.tick(1510);restart.tap('settings');
assert.deepEqual(restart.view().audio,g.view().audio);
for(let i=0;i<7;i++)restart.tap('musicLevel',-.1);
assert.equal(restart.view().audio.musicLevel,0);
assert.equal(restart.view().audio.voiceLevel,.5);
restart.tap('toggle','voice');
restart.tap('musicLevel',.1);
assert.equal(restart.view().audio.voice,false);
assert.equal(restart.view().audio.musicLevel,.1);
console.log('五章原速、旋律、连发升调、同章续拍、停手与暂停后回站通过。');
