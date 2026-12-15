import assert from 'node:assert/strict';
import {createAudio} from '../src/audio.mjs';
import {wechatHost} from '../src/platform.mjs';
import {deck,surface} from './game-surface.mjs';

// Keep FX off so a button click can never satisfy a music assertion.
const audio={music:true,volume:.75,fx:false,voice:false,calls:false};
const game=surface({kind:'wechat',snapshot:{schema:3,progress:{},audio}});
const tones=()=>game.trace.filter(event=>event.kind==='tone').length;
game.tick(1510);
assert.equal(tones(),0,'wait for a user gesture');
game.tap('settings',undefined,'down');
game.tick(50);
assert.ok(tones()>=3,'first touch starts the home melody and accompaniment');
game.tap('settings',undefined,'up');
game.tap('toggle','music');
const before=tones();
game.tick(2400);
assert.equal(tones(),before);
assert.equal(game.memory.get('snapshot-v1').audio.music,false);
game.tap('toggle','music');
assert.ok(tones()>before,'hear the new setting without leaving settings');
game.tap('close');
game.tap('play');
if(game.view().panel?.name==='story')game.tap('skip');
if(game.view().panel?.name==='mechanic')game.tap('mechanicOK');
const start=tones();
game.idle(730,50);
assert.ok(tones()>start,'board music before dispatch');
for(const car of deck[0].route){game.tap('car',car);game.tick(6000);}
game.until(()=>game.view().panel?.name==='win');
game.tick(400);
game.tap('home');
assert.equal(game.view().screen,'home');
const home=tones();
game.idle(740,50);
assert.ok(tones()>home,'returning from the board keeps home music playing');
game.visibility(true);
const hidden=tones();
game.tick(30_000);
assert.equal(tones(),hidden);
game.visibility(false);
game.tick(50);
assert.ok(tones()>hidden);

// Test the real ad and visibility adapter, including platforms with an incomplete WebAudio graph.
for(const mode of ['full','no-filter','no-oscillator','no-ramp']){
  let now=50,closeAd,closeInterstitial,hide,show,voiceOver,interrupt,resume;
  const tracks=[],played=[];
  const node=()=>({connect(dest){this.dest=dest;},disconnect(){this.dest=null;}});
  const param=()=>({value:1,setTargetAtTime(v){this.value=v;},setValueAtTime(v){this.value=v;},
    linearRampToValueAtTime(){},exponentialRampToValueAtTime:mode==='no-ramp'?null:()=>{}});
  const source=()=>({...node(),start(t){this.at=t;played.push(this);},stop(t){
    if(t===undefined){this.stopped=true;this.onended?.();}
  }});
  const ac={state:'suspended',destination:{},sampleRate:22050,get currentTime(){return now;},
    createGain(){const g={...node(),gain:param()};tracks.push(g);return g;},
    createOscillator:mode==='no-oscillator'?null:()=>({...source(),frequency:param()}),
    createBiquadFilter:mode==='no-filter'?null:()=>({...node(),frequency:param(),Q:param()}),
    createBufferSource:source,
    createBuffer(channels,length){const data=new Float32Array(length);return {getChannelData:()=>data};},
    async resume(){this.state='running';},async suspend(){this.state='suspended';}};
  const wx={createCanvas:()=>({}),createWebAudioContext:()=>ac,
    onHide(fn){hide=fn;},onShow(fn){show=fn;},
    onAudioInterruptionBegin(fn){interrupt=fn;},onAudioInterruptionEnd(fn){resume=fn;},
    createRewardedVideoAd:()=>({onClose(fn){closeAd=fn;},onError(){},async load(){},async show(){}}),
    createInterstitialAd:()=>({onClose(fn){closeInterstitial=fn;},async show(){}})};
  const host=wechatHost(wx,{}, {rewardedAdUnitId:'fixture',interstitialAdUnitId:'fixture'});
  const engine=createAudio({...host,get:()=>({...audio,music:false,voice:true}),set(){},
    voice(key,volume,end){voiceOver=end;return ()=>{};}});
  host.hidden(engine.pause);
  engine.unlock();
  engine.tick();
  assert.equal(played.length,0,'saved music preference');
  engine.configChange('music',true);
  const chord=(board=false)=>{
    const count=played.length;
    engine.tick();engine.tick();
    const downbeat=played.slice(count);
    assert.equal(downbeat.length,board?(mode==='full'?5:4):3,mode+' single scene downbeat');
    const bass=downbeat[board?2:0],lead=downbeat[board?0:1];
    assert.ok(bass.at>=now&&lead.at<now+.15);
    assert.equal(bass.dest?.dest??null,mode==='full'||mode==='no-filter'?tracks[1]:tracks[0]);
    assert.ok(tracks[1].gain.value>.35&&tracks[3].gain.value>0,'audible mix before any moves');
    const trimDb=20*Math.log10(tracks[3].gain.value/engine.config.musicLevel);
    assert.ok(Math.abs(trimDb+1)<1e-6,'home and chapter music must start at the same −1 dB trim');
    if(mode==='no-oscillator'||mode==='no-ramp'){
      for(const key of [bass,lead]){
        const samples=key.buffer.getChannelData(0);
        const rms=Math.sqrt(samples.reduce((s,v)=>s+v*v,0)/samples.length);
        assert.ok(rms>.035&&rms<.15,'fallback contains a bounded pitched signal');
      }
    }
  };
  chord();
  const gain=tracks[3].gain.value;
  engine.cue('morning',true);
  assert.ok(tracks[3].gain.value<gain);
  voiceOver();
  assert.equal(tracks[3].gain.value,gain);
  const stopped=()=>assert.ok(played.every(item=>item.stopped&&!item.dest),mode+' removed all pending sounds');
  for(const type of ['reward','interstitial']){
    const ad=host[type]();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(host.audioBlocked(),true);
    engine.tick();
    stopped();
    const count=played.length;
    now+=30;engine.tick();assert.equal(played.length,count);
    if(type==='reward')closeAd({isEnded:true});else closeInterstitial();
    await ad;
    assert.equal(host.audioBlocked(),false);
    chord();
  }
  hide();stopped();now+=12;show();chord();
  interrupt();stopped();now+=1;hide();resume();assert.ok(host.audioBlocked());show();chord();
  interrupt();hide();show();assert.ok(host.audioBlocked());resume();chord();
  engine.configChange('volume',0);
  stopped();now+=3;engine.tick();stopped();
  engine.configChange('volume',.375);
  assert.equal(tracks[0].gain.value,.375);
  chord();
  for(const section of [1,2,3,4,0]){
    engine.enter(section);stopped();chord(true);
    engine.mode(false,false,true);
    assert.equal(tracks[3].gain.value,gain);assert.ok(tracks[2].gain.value>0);
    engine.mode(true,false,true);
    assert.equal(tracks[3].gain.value,gain,'连发不改变主旋律的音量');
    engine.cue('morning',true);
    assert.ok(tracks[3].gain.value>=gain*.9,'连发报站时只轻微避让');
    voiceOver();
    engine.mode(false,false,false,true);
    assert.equal(tracks[3].gain.value,gain,'故事面板不压低主旋律');
    engine.mode(false,false,false);
    assert.equal(tracks[2].gain.value,0);
    now+=.05;
  }
  engine.station();stopped();chord();
  engine.halt();stopped();
}
console.log('首页首触、设置持久化、开局与回站、前后台、双广告恢复、报站避让、五章旋律和四种音频能力均通过。');
