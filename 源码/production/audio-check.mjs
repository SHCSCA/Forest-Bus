import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createAudio} from '../src/audio.mjs';
import {webHost,wechatHost} from '../src/platform.mjs';
import {releaseConfig} from '../src/release-config.mjs';
import {dongbeiVoiceText} from '../src/voice-ext.mjs';

const asset=path=>readFileSync(new URL('../assets/'+path,import.meta.url));
const captions=JSON.parse(readFileSync(new URL('voice-text.json',import.meta.url)));
const lengths=JSON.parse(readFileSync(new URL('voice-durations.json',import.meta.url)));
const dialectLengths=JSON.parse(readFileSync(new URL('dongbei-durations.json',import.meta.url)));
const files=dir=>readdirSync(new URL('../assets/'+dir+'/',import.meta.url)).map(s=>s.replace(/\.mp3$/,'')).sort();
const bank=releaseConfig.animalAudio;
const calls=Object.keys(bank.recordings).flatMap(color=>bank.variants.map(v=>color+v));
assert.deepEqual(files('voice-animal'),Object.keys(captions).sort());
assert.deepEqual(Object.keys(bank.stationCalls).sort(),Object.keys(captions).sort());
assert.deepEqual(files('voice-human'),Object.keys(captions).sort());
assert.deepEqual(files('voice-dongbei'),Object.keys(captions).sort());
assert.deepEqual(Object.keys(dongbeiVoiceText).sort(),Object.keys(captions).sort());
assert.deepEqual(Object.keys(dialectLengths).sort(),Object.keys(captions).sort());
assert.deepEqual(files('calls'),calls.sort());
assert.equal(new Set(calls.map(key=>createHash('sha256').update(asset('calls/'+key+'.mp3')).digest('hex'))).size,15);
function tagged(path,title) {
  const bytes=asset(path+'.mp3');
  return bytes.includes(Buffer.from(title))||bytes.includes(Buffer.from(title,'utf16le'));
}
for(const key of calls)assert.ok(tagged('calls/'+key,'animal-call/'+key),key);
const dialectHashes=new Set();
let dialectBytes=0;
for(const [event,line] of Object.entries(dongbeiVoiceText)){
  const bytes=asset('voice-dongbei/'+event+'.mp3');
  dialectBytes+=bytes.length;
  assert.ok(line.length>0&&!/牛逼|脏话/.test(line),event);
  assert.ok(dialectLengths[event]>=1000&&dialectLengths[event]<=2000,event);
  assert.ok(tagged('voice-dongbei/'+event,'dongbei-station/'+event),event);
  let offset=bytes.subarray(0,3).toString()==='ID3'
    ? 10+bytes.subarray(6,10).reduce((value,byte)=>value*128+byte,0):0;
  const bitrate=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160][bytes[offset+2]>>4];
  const headerFrame=Math.floor(3*bitrate)+((bytes[offset+2]>>1)&1);
  if(/Info|Xing/.test(bytes.subarray(offset+4,offset+headerFrame).toString('latin1')))offset+=headerFrame;
  assert.equal(bytes[offset],0xff,event);
  assert.equal(bytes[offset+1]&0xfe,0xf2,'MPEG-2 Layer III '+event);
  assert.equal(bytes[offset+2]>>4,3,'24 kbps '+event);
  assert.equal((bytes[offset+2]>>2)&3,1,'24 kHz '+event);
  assert.equal(bytes[offset+3]>>6,3,'mono '+event);
  dialectHashes.add(createHash('sha256').update(bytes).digest('hex'));
}
assert.ok(dialectBytes<=200_000,'东北报站分包音频不超过 200 KB');
assert.equal(dialectHashes.size,18,'方言音频必须分别录制');
for(const [event,cast] of Object.entries(bank.stationCalls)){
  assert.ok(cast.length&&cast.every(key=>calls.includes(key)),event);
  assert.ok(tagged('voice-animal/'+event,'animal-station/'+event),'报站混入旧录音 '+event);
}
const actions=files('foley');
assert.equal(actions.filter(key=>!key.startsWith('vista-')).length,15);
for(const color of ['red','blue','yellow','green','purple'])assert.ok(!actions.includes(color),'duplicate character accent '+color);
assert.deepEqual(Object.keys(lengths).sort(),Object.keys(captions).sort());
const data=Object.fromEntries(['voice-human/blue.mp3','voice-animal/blue.mp3','voice-dongbei/blue.mp3','calls/blue.mp3'].map(path=>[path,asset(path)]));
const sources=Object.fromEntries(Object.entries(data).map(([path,bytes])=>[path,'data:audio/mpeg;base64,'+bytes.toString('base64')]));
const flushed=()=>new Promise(resolve=>setImmediate(resolve));
const assetKey=path=>path.slice(path.lastIndexOf('assets/')+'assets/'.length);

for(const kind of ['web','wechat']){
  for(const method of ['decoded','native','decoder-failure']){
    const gains=[],outputs=[];
    let now=1000,playing;
    const context={
      state:'running',destination:{},get currentTime(){return now/1000;},
      createGain(){
        const gain={value:0,setTargetAtTime(value){this.value=value;}};
        gains.push(gain);return {gain,connect(){},disconnect(){}};
      },
      decodeAudioData(bytes,ok,fail){if(method==='decoder-failure'){fail();return;}ok(bytes);},
      createBufferSource(){return {
        connect(to){this.gain=to.gain;},disconnect(){},stop(){},
        start(){playing=this;outputs.push([Buffer.from(this.buffer),this.gain.value]);}
      };}
    };
    const wx={
      createCanvas:()=>({}),getStorageSync(key){return key.endsWith('audio')?{voice:true,volume:.75}:null;},setStorageSync(){},
      createWebAudioContext:()=>method==='native'?null:context,
      getFileSystemManager:()=>({readFile({filePath,success,fail}){
        const bytes=data[assetKey(filePath)];
        if(bytes)success({data:Uint8Array.from(bytes).buffer});else fail();
      }}),
      createInnerAudioContext:()=>({
        onEnded(fn){this.onended=fn;},onError(){},destroy(){},
        play(){playing=this;outputs.push([data[assetKey(this.src)],this.volume]);}
      })
    };
    const win={
      performance:{now:()=>now},atob,localStorage:{getItem(key){return key.endsWith('audio')?'{"voice":true,"volume":0.75}':null;},setItem(){}},
      AudioContext:method==='native'?null:function(){return context;},
      Audio:class{
        constructor(value){this.bytes=Buffer.from(value.split(',')[1],'base64');}
        pause(){} play(){playing=this;outputs.push([this.bytes,this.volume]);return Promise.resolve();}
      }
    };
    const host=kind==='web'?webHost({ownerDocument:{defaultView:win}},sources):wechatHost(wx,{performance:win.performance});
    const audio=createAudio(host);audio.unlock();audio.enter(0);
    assert.ok(audio.chirp('blue',10));await flushed();
    assert.deepEqual(outputs.at(-1),[data['calls/blue.mp3'],.75*bank.callGain]);
    assert.ok(audio.cue('blue'));await flushed();
    const voice=.75*.6*bank.stationGain;
    assert.deepEqual(outputs.at(-1),[data['voice-human/blue.mp3'],voice]);
    const backing=.8*10**(-1/20);
    if(method!=='native')assert.equal(gains[1].value,backing*.91*.86);
    const currentVolume=()=>method==='decoded'?playing.gain.value:playing.volume;
    audio.configChange('voiceLevel',.3);
    assert.equal(currentVolume(),voice/2,'change the running voice without replaying it');
    audio.configChange('volume',.375);
    assert.equal(currentVolume(),voice/4);
    audio.configChange('volume',.75);
    audio.configChange('voiceLevel',.6);
    const oldEnded=playing.onended;
    assert.equal(audio.chirp('blue'),false);
    assert.equal(audio.cue('blue'),false);
    assert.ok(audio.cue('blue',true,'animal'));await flushed();
    assert.deepEqual(outputs.at(-1),[data['voice-animal/blue.mp3'],voice*.88]);
    oldEnded();
    assert.equal(audio.chirp('blue'),false,'canceled previous voice must not unlock active voice');
    assert.ok(audio.cue('blue',true,'dongbei'));await flushed();
    assert.deepEqual(outputs.at(-1),[data['voice-dongbei/blue.mp3'],voice]);
    playing.onended();
    if(method!=='native')assert.equal(gains[1].value,backing*.86);
    assert.ok(audio.chirp('blue',.5));await flushed();
    assert.deepEqual(outputs.at(-1),[data['calls/blue.mp3'],.75*bank.callGain*.5]);
    audio.configChange('voice',false);assert.equal(audio.cue('blue',true),false);
    assert.ok(audio.chirp('blue'));audio.configChange('calls',false);
    now+=5000;audio.configChange('voice',true);
    assert.ok(audio.cue('blue'));audio.pause(true);
    assert.equal(audio.cue('blue',true),false);
    audio.pause(false);assert.equal(audio.chirp('blue'),false);
    audio.configChange('calls',true);assert.ok(audio.chirp('blue'));audio.hush();
    console.log(kind,method,'OK');
  }
}

{
  let time=3;
  const pitches=[],samples=[];
  const node=()=>({connect(){},disconnect(){},start(){},stop(){}});
  const param=()=>({value:0,setValueAtTime(){},setTargetAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
  const context={
    state:'running',destination:{},sampleRate:24000,get currentTime(){return time;},
    createGain(){return {...node(),gain:param()};},
    createOscillator(){return {...node(),frequency:{...param(),setValueAtTime(freq){pitches.push(freq);}}};},
    createBufferSource(){return {...node(),playbackRate:param(),start(){samples.push(this.buffer);}};},
    createBuffer(){return {getChannelData(){return new Float32Array(16800);}};},
    createBiquadFilter(){return {...node(),frequency:param(),Q:param()};}
  };
  const audio=createAudio({get(){},set(){},audioContext(){return context;},sample(key){return key;}});
  audio.unlock();await flushed();
  audio.play('depart',{cap:6});
  assert.ok(samples.includes('start-6')&&pitches.length>=2,'发车保留实录并叠加木珠');
  time+=.18;
  const before=pitches.length;
  audio.play('board',{slot:0,seat:1});
  assert.ok(samples.includes('board')&&pitches[before]>520&&pitches[before]<525,'第一座晶体音 C5');
  time+=.18;
  const after=pitches.length;
  audio.play('board',{slot:0,seat:6});
  assert.ok(pitches[after]>1040&&pitches[after]<1050,'第六座晶体音 C6');
  time+=.18;
  for(const key of ['pop','full','wave','chain_rattle','unlock_chain','timer_tick']){
    const count=pitches.length;
    audio.play(key,{relay:2});
    assert.ok(pitches.length>count,'3.4 音效 '+key);
    time+=.3;
  }
}
console.log('54 条三套报站、15 条角色叫声、四类叠加音效和机关／倒计时音频通过。旧设置、抢占、音量、暂停和双端播放通过。');
