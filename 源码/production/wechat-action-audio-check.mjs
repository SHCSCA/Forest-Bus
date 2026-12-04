import assert from 'node:assert/strict';
import {createAudio} from '../src/audio.mjs';
import {wechatHost} from '../src/platform.mjs';

const flush=()=>new Promise(resolve=>setImmediate(resolve));
function device(mode){
  let now=3000,throwNote=false;
  const samples=[],tones=[],players=[],reads=[];
  const param=()=>({value:1,setValueAtTime(v){this.value=v;},setTargetAtTime(){},
    linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
  function node(){return {connect(){},disconnect(){this.disconnected=true;},stop(){this.stopped=true;}};}
  const ac={state:'running',destination:{},sampleRate:24000,get currentTime(){return now/1000;},
    createGain(){const gain=param();if(mode==='partial')delete gain.exponentialRampToValueAtTime;return {...node(),gain};},
    createBuffer(){return {getChannelData:()=>new Float32Array(24000)};},
    createBiquadFilter(){return {...node(),frequency:{},Q:{}};},
    createOscillator:mode==='no-oscillator'?undefined:()=>({...node(),frequency:param(),
      start(){if(throwNote)throw Error('deliberate oscillator error');tones.push(this);}}),
    createBufferSource:()=>({...node(),playbackRate:param(),start(){samples.push(this);}}),
    decodeAudioData(file,ok){ok(file);}
  };
  const wx={createCanvas:()=>({}),getStorageSync(){},setStorageSync(){},
    createWebAudioContext(){if(mode==='throw')throw Error('deliberate context error');return mode==='missing'?null:ac;},
    getFileSystemManager(){return {readFile({filePath,success}){
      const done=()=>success({data:filePath});if(mode==='delayed')reads.push(done);else done();
    }};},
    createInnerAudioContext(){
      const player={playbackRate:1,onEnded(fn){this.ended=fn;},onError(fn){this.error=fn;},
        play(){players.push(this);},destroy(){this.destroyed=true;}};
      return player;
    }
  };
  const audio=createAudio(wechatHost(wx,{performance:{now:()=>now}}));
  audio.unlock();
  return {audio,players,samples,tones,finishReads(){reads.splice(0).forEach(done=>done());},
    advance(ms){now+=ms;},failNote(value){throwNote=value;}};
}
for(const mode of ['missing','throw','no-oscillator','partial']){
  const {audio,players,tones,advance}=device(mode);
  const cues=[['depart',{cap:2},'depart-2'],['board',{seat:1},'board-1'],['board',{seat:6},'board-6'],
    ['full',{relay:2},'full-2'],['wave',{},'wave'],['success',{},'success']];
  for(const [key,info,file] of cues){
    advance(200);audio.play(key,info);
    assert.equal(players.at(-1).src,'assets/fx-game/'+file+'.mp3',mode);
  }
  audio.ticketTick(0);audio.ticketTick(6);
  assert.equal(players.length,8);
  assert.ok(players.at(-2).playbackRate<1&&players.at(-1).playbackRate>1);
  assert.equal(tones.length,0);
  audio.configChange('volume',.4);assert.equal(players.at(-1).volume,.4*.8);
  audio.configChange('fx',false);assert.ok(players.every(p=>p.destroyed));
  audio.play('pop');assert.equal(players.length,8);
  audio.configChange('fx',true);advance(500);audio.play('pop');
  audio.stopEffects();assert.ok(players.at(-1).destroyed);
  audio.pause(true);advance(500);audio.play('success');assert.equal(players.length,9);
  audio.pause(false);advance(500);audio.play('success');assert.equal(players.length,10);
}
{
  const g=device('delayed');await flush();
  g.audio.play('board',{seat:1});assert.equal(g.players.length,1);
  g.audio.pause(true);assert.ok(g.players[0].destroyed);
  g.finishReads();await flush();
  assert.equal(g.players.length,1);assert.equal(g.samples.length,0,'late decode must not replay an event');
  g.audio.pause(false);g.advance(200);g.audio.play('board',{seat:2});
  assert.equal(g.samples.length,1);assert.equal(g.tones.length,3);
  assert.equal(g.players.length,1,'normal sound must not also start a pre-rendered clip');
  g.audio.stopEffects();assert.ok(g.samples[0].disconnected&&g.tones.every(n=>n.disconnected));
}
{
  const g=device('full');await flush();
  g.audio.play('depart',{cap:2});g.advance(40);g.audio.play('depart',{cap:4});
  assert.equal(g.samples.length,2,'two accepted rapid dispatches must both sound');
  const before=g.tones.length;g.failNote(true);g.advance(250);g.audio.play('board',{seat:2});
  assert.ok(g.samples.at(-1).disconnected,'a partial event must stop before the fallback starts');
  assert.equal(g.players.length,1);assert.match(g.players[0].src,/board-2\.mp3$/);
  g.advance(250);g.audio.play('wave');assert.match(g.players[1].src,/wave\.mp3$/);
  assert.equal(g.tones.length,before);
  g.failNote(false);g.advance(2300);g.audio.play('success');
  assert.equal(g.tones.length,before+4,'a temporary synthesis failure must recover');
  assert.equal(g.players.length,2);
}
console.log('微信动作音缺失能力、构造失败、单次合成异常、延迟解码、完整音阶、静音、暂停及无重复播放均通过。');
