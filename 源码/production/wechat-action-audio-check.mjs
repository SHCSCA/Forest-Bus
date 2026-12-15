import assert from 'node:assert/strict';
import {createAudio} from '../src/audio.mjs';
import {wechatHost} from '../src/platform.mjs';

const flush=()=>new Promise(resolve=>setImmediate(resolve));
function device(mode){
  let now=3000,throwNote=false;
  const samples=[],tones=[],players=[],reads=[];
  const param=()=>({value:1,setValueAtTime(v){this.value=v;},setTargetAtTime(){},
    linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
  function node(){
    return {
      connections:[],disconnectCount:0,
      connect(destination){this.connections.push(destination);},
      disconnect(){this.disconnected=true;this.disconnectCount++;},
    };
  }
  function playable(properties){
    let ended;
    const source={
      ...node(),...properties,stopCount:0,
      emitEnded(){ended?.();},
      queueEnd(){const listener=ended;return ()=>listener?.();},
      stop(when){if(when===undefined){this.stopCount++;this.emitEnded();}},
    };
    const dispatch=()=>source.emitEnded();
    Object.defineProperty(source,'onended',{
      get(){return mode==='proxy'?dispatch:ended;},
      set(listener){ended=listener;},
    });
    return source;
  }
  const ac={state:'running',destination:{},sampleRate:24000,get currentTime(){return now/1000;},
    createGain(){const gain=param();if(mode==='partial')delete gain.exponentialRampToValueAtTime;return {...node(),gain};},
    createBuffer(){return {getChannelData:()=>new Float32Array(24000)};},
    createBiquadFilter(){return {...node(),frequency:{},Q:{}};},
    createOscillator:mode==='no-oscillator'?undefined:()=>playable({frequency:param(),
      start(){if(throwNote)throw Error('deliberate oscillator error');tones.push(this);}}),
    createBufferSource:()=>playable({playbackRate:param(),start(){samples.push(this);}}),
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
  audio.configChange('fxLevel',.3);assert.equal(players.at(-1).volume,.4*.3);
  assert.equal(audio.config.musicLevel,.8);
  assert.equal(audio.config.voiceLevel,.6);
  audio.configChange('fxLevel',0);assert.ok(players.every(p=>p.destroyed));
  advance(500);audio.play('pop');assert.equal(players.length,8);
  audio.configChange('fxLevel',.8);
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
  assert.equal(g.samples.at(-1).connections[0].disconnectCount,1,'rollback must disconnect the sample gain');
  assert.equal(g.players.length,1);assert.match(g.players[0].src,/board-2\.mp3$/);
  g.advance(250);g.audio.play('wave');assert.match(g.players[1].src,/wave\.mp3$/);
  assert.equal(g.tones.length,before);
  g.failNote(false);g.advance(2300);g.audio.play('success');
  assert.equal(g.tones.length,before+4,'a temporary synthesis failure must recover');
  assert.equal(g.players.length,2);
}
{
  const g=device('proxy');await flush();
  g.audio.play('board',{seat:2});
  g.audio.play('wave');
  assert.equal(g.samples.length,3,'expected a recorded sample and two filtered noise sources');
  const completed=[g.samples[0],g.tones[0],g.samples[1]];
  const endingPaths=[
    [completed[0],completed[0].connections[0]],
    [completed[1],completed[1].connections[0]],
    [completed[2],completed[2].connections[0],completed[2].connections[0].connections[0]],
  ];
  for(const path of endingPaths){
    const source=path[0];
    const queuedEnd=source.queueEnd();
    source.emitEnded();
    queuedEnd();
    assert.ok(path.every(node=>node.disconnectCount===1),'natural ending must disconnect each node once');
  }
  const pending=g.samples[2],filter=pending.connections[0],gain=filter.connections[0];
  const queuedEnd=pending.queueEnd();
  g.audio.pause(true);
  queuedEnd();
  g.audio.stopEffects();
  assert.ok(completed.every(source=>source.stopCount===0),'completed effects must no longer be tracked');
  assert.equal(pending.stopCount,1,'pausing must stop the pending sound once');
  assert.ok([pending,filter,gain].every(node=>node.disconnectCount===1),'stopping must disconnect the full graph once');
}
console.log('微信动作音缺失能力、构造失败、单次合成异常、延迟解码、完整音阶、静音、暂停、结束回调代理及节点清理均通过。');
