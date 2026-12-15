import {logGameError,reportFailure} from './diagnostics.mjs';
import {releaseConfig} from './release-config.mjs';
import {stereoPanner,vistaMix} from './vista-sound.mjs';

// 五章保留早期版乐谱和配器。候车旋律借用第一章开头四音，独立编排。
const musicScores=[
  {base:60,shape:'guitar',env:'birds',bass:[0,5,7,0,9,5,2,7],tune:[4,7,9,7,4,-1,2,0,4,2,0,2,4,7,9,-1]},
  {base:55,shape:'pluck',env:'water',bass:[0,4,5,7,0,9,5,7],tune:[7,9,12,9,7,4,2,-1,4,7,9,-1,7,4,2,0]},
  {base:65,shape:'celesta',env:'leaves',bass:[0,9,5,7,0,2,5,7],tune:[0,4,7,11,9,-1,7,4,2,7,9,12,11,9,7,-1]},
  {base:62,shape:'rhodes',env:'cicada',bass:[0,5,4,7,0,9,5,7],tune:[7,4,2,0,2,4,-1,7,9,7,4,2,5,4,2,0]},
  {base:58,shape:'box',env:'crickets',bass:[0,5,0,7,9,5,2,7],tune:[12,9,7,4,5,-1,4,0,2,4,7,9,7,4,2,-1]}
];
// 湖畔候车，16 小节约 40 秒。负数留给湖水、风声和报站。
const stationTune=[
  64,67,69,67, 64,-1,62,60, 62,64,67,-1, 62,-1,-1,-1,
  64,67,69,72, 71,-1,67,64, 65,64,62,-1, 60,-1,-1,-1,
  69,-1,72,76, 74,72,71,-1, 67,-1,64,67, 69,-1,-1,-1,
  64,67,69,67, 65,-1,64,62, 60,-1,64,62, 60,-1,-1,-1
];
const stationRoots=[48,45,50,43,48,52,41,48,45,43,48,41,48,41,43,48];
const hz=(n)=>440*2**((n-69)/12);
const notes=[0,2,4,7,9,12];
// 车站、五章依次排列。音名和节拍不变，长音、三角波与 PCM 按同一段旋律的外放听感校准。
const leadTone=[1.55,1.84,1.98,1.66,1.03,1.18];
const leadPCM=[1.48,1.52,1.62,1.37,.96,1.07];
// 车站和关卡配乐统一衰减 1 dB，保留玩家已有的音量百分比。
const musicTrim=10**(-1/20);
const defaultAudio={music:true,fx:true,voice:true,calls:true,volume:.75,musicLevel:.8,voiceLevel:.6,fxLevel:.8};
// 按原录音的实测差异补偿少数偏响或偏轻的片段，保留原有表情与自然起伏。
const voiceTrim={
  animal:{morning:1.33,board:1.25,greenwave:1.72,lastbay:1.65,green:1.48,unlockbay:1.4,
    garage:.72,full:.74,double:.8,blue:.88,mystery:1.22,rush:1.26,vip:1.25},
  dongbei:{morning:1.25,board:1.35,greenwave:1.17,unlockbay:.79,full:1.24,clear:.86}
};
function settings(saved={}){
  const next={...defaultAudio};
  for(const key of ['music','fx','voice'])if(typeof saved[key]==='boolean')next[key]=saved[key];
  next.calls=typeof saved.calls==='boolean'?saved.calls:next.voice;
  for(const key of ['volume','musicLevel','voiceLevel','fxLevel']){
    if(Number.isFinite(saved[key]))next[key]=Math.max(0,Math.min(1,saved[key]));
  }
  return next;
}
const foley=['start-2','start-4','start-6','impact','path','board','full','reveal','garage','latch','shuffle','magnet','undo','shutter','decor'];
const samples={blocked:'impact',path:'path',board:'board',full:'full',reveal:'reveal',garage:'garage',latch:'latch',gate:'latch',unlock:'latch',
  shuffle:'shuffle',magnet:'magnet',undo:'undo',shutter:'shutter',decor:'decor'};
const renderedFx=new Set(['pop','wave','unlock_chain','success','chain_rattle','timer_tick','fail','rescue','vip','idle','warning','ticket']);
const ticketNotes=[84,86,88,91,93,96,98];
function renderedAction(key,info){
  if(key==='depart')return 'fx-game/depart-'+([2,4,6].includes(info.cap)?info.cap:4);
  if(key==='board')return 'fx-game/board-'+Math.max(1,Math.min(6,info.seat??1));
  if(key==='full')return 'fx-game/full-'+Math.max(0,Math.min(2,info.relay??0));
  if(renderedFx.has(key))return 'fx-game/'+key;
  return samples[key]?'foley/'+samples[key]:null;
}
export function createAudio(host) {
  const config=settings(host.get('audio')||{});
  // 首页也有旋律。首次手势前没有创建音频上下文，不会自动播放。
  let context,master,music,rhythm,lead,effects,ambient,soundBed,score=-1,running=true,paused=false;
  let stationBeat=0,quiet=false;
  let tourLeft,tourRight,tourWorld=0,tourNext=0,tourBeat=0;
  let beat=0,next=0,raised=false,intense=false,flow=false,lastCue=-Infinity,announcement=null,animal=null;
  const clips=new Map();
  const vistaCues=new Map();
  const liveEffects=new Set(),nativeActions=new Set(),liveMusic=new Set();
  let tones=false,pcm=false;
  let actionStops=null,graphReady=false,synthReady=false,retryAt=-Infinity,musicRetryAt=-Infinity,actionRetryAt=-Infinity;
  function startNode(node,dest,inputs,start,stopAt){
    const live=dest===effects?liveEffects:liveMusic;
    let ended=false;
    function finish(){
      if(ended)return;
      ended=true;
      live.delete(stop);
      try{node.onended=null;}catch{}
      try{node.disconnect();}catch{}
      for(const input of inputs)try{input.disconnect();}catch{}
    }
    function stop(fade=false){
      if(ended)return;
      // 场景切换让当前音符短暂收尾，未发声的音符及切后台、静音仍立即取消。
      if(fade&&start<timer()){
        const gain=inputs[inputs.length-1]?.gain,at=timer();
        if(gain?.cancelScheduledValues&&gain.linearRampToValueAtTime){
          try{
            const value=gain.value;
            gain.cancelScheduledValues(at);
            gain.setValueAtTime(value,at);
            gain.linearRampToValueAtTime(0,at+.035);
            node.stop(at+.04);return;
          }catch{}
        }
      }
      finish();
      try{node.stop();}catch{}
    }
    if(live===liveMusic&&live.size>=32)live.values().next().value();
    live.add(stop);
    if(dest===effects)actionStops?.push(stop);
    try{
      // Some host getters return the event dispatcher instead of the assigned listener.
      node.onended=finish;
      let from=node;
      for(const input of inputs){
        from.connect(input);
        from=input;
      }
      from.connect(dest);
      node.start(start);
      if(stopAt!==undefined)node.stop(stopAt);
    }catch(error){
      stop();
      throw error;
    }
  }
  function stopMusic(fade=false){
    for(const stop of liveMusic)stop(fade);
    next=timer()+.04;
    tourNext=next;
    beat-=beat%8;
  }
  function stopEffects(){
    for(const stop of liveEffects)stop();
    for(const playing of nativeActions)playing.clip?.stop();
    nativeActions.clear();
  }
  function playRendered(key,info){
    const path=renderedAction(key,info);
    if(!path||!host.actionClip)return false;
    let rate=1;
    if(key==='ticket')rate=2**((ticketNotes[info.index]-91)/12);
    if(key==='gate'||key==='latch')rate=info.open?1.15:.91;
    const gain=path.startsWith('foley/')?.24:1;
    if(nativeActions.size>=8){
      const oldest=nativeActions.values().next().value;
      oldest.clip?.stop();nativeActions.delete(oldest);
    }
    const playing={gain};nativeActions.add(playing);
    try{
      playing.clip=host.actionClip(path,config.volume*config.fxLevel*gain,()=>nativeActions.delete(playing),rate);
      if(!playing.clip)nativeActions.delete(playing);
      return !!playing.clip;
    }catch(error){nativeActions.delete(playing);logGameError('audio.actionFile',error,{key});return false;}
  }
  function timer() { return context?.currentTime||0; }
  function param(node,amount,ramp=.06) {
    const t=timer();
    if(!node)return;
    if(!ramp||!node.gain.setTargetAtTime){
      try{
        node.gain.cancelScheduledValues?.(t);
        if(node.gain.setValueAtTime){node.gain.setValueAtTime(amount,t);return;}
      }catch{}
      node.gain.value=amount;return;
    }
    try{node.gain.setTargetAtTime(amount,t,ramp);}catch{param(node,amount,0);}
  }
  function mix(fresh=false) {
    // 第一拍前设置好声道。停手、连发、候车区压力只改变节奏或配器，主旋律始终等响。
    const fade=fresh?0:.055;
    const bed=config.music&&running?config.musicLevel*musicTrim*(announcement?.91:1)*(tourWorld?.88:1):0;
    param(master,paused?0:config.volume,fade);
    param(music,bed*(score<0?.89:.86),fade);
    param(lead,bed,fade);
    param(rhythm,quiet?0:bed*(raised?.69:intense?.62:flow?.58:0),fresh?0:flow?.10:.34);
    param(ambient,bed*(tourWorld?.47:.78),fade);
    param(effects,config.fx?config.fxLevel:0,fade);
  }
  function unlock() {
    if(paused||host.audioBlocked?.())return;
    const now=host.clock?.()??Date.now();
    if(!graphReady&&now<retryAt)return;
    try {
      if(!graphReady) {
        retryAt=now+2000;
        context=host.audioContext();
        if(!context)return;
        master=context.createGain();music=context.createGain();rhythm=context.createGain();
        lead=context.createGain();effects=context.createGain();ambient=context.createGain();
        master.connect(context.destination);
        for(const track of [music,rhythm,lead,ambient]){
          track.gain.value=0;track.connect(master);
        }
        effects.gain.value=0;
        let limited=false;
        try{
          const limiter=context.createDynamicsCompressor?.();
          if(limiter){
            limiter.threshold.value=-15;limiter.knee.value=18;
            limiter.ratio.value=4;limiter.attack.value=.006;limiter.release.value=.14;
            limiter.connect(master);effects.connect(limiter);limited=true;
          }
        }catch(error){logGameError('audio.limiter',error);}
        if(!limited)effects.connect(master);
        tourLeft=stereoPanner(context);tourRight=stereoPanner(context);
        if(tourLeft){tourLeft.pan.value=-.70;tourLeft.connect(ambient);}
        if(tourRight){tourRight.pan.value=.70;tourRight.connect(ambient);}
        for(const name of foley)Promise.resolve().then(()=>host.sample?.(name,context))
          .then(value=>{if(value)clips.set(name,value);}).catch(error=>logGameError('audio.sample',error,{name}));
        next=timer()+.06;
        graphReady=true;
        const envelope=effects.gain;
        tones=!!(context.createOscillator&&envelope.setValueAtTime&&
          envelope.linearRampToValueAtTime&&envelope.exponentialRampToValueAtTime);
        pcm=!!(context.createBuffer&&context.createBufferSource);
        synthReady=!!(tones&&pcm&&context.createBiquadFilter);
        mix(true);
      }
      if(context.state!=='running') context.resume?.()?.catch?.(reportFailure('audio.resume'));
    } catch(error){logGameError('audio.engine',error);}
  }
  function note(dest,f,t,len,volume=0.16,wave='sine',end=f) {
    if(!context)return;
    const o=context.createOscillator(),e=context.createGain();
    const start=Math.max(t,timer()+.001);
    o.type=wave;
    o.frequency.setValueAtTime(f,start);
    if(f!==end) o.frequency.exponentialRampToValueAtTime(end,start+len*.85);
    e.gain.setValueAtTime(.0001,start);
    const sustained=score<0&&(dest===lead||dest===music);
    e.gain.linearRampToValueAtTime(volume,start+(sustained?.025:.009));
    if(sustained)e.gain.exponentialRampToValueAtTime(volume*.23,start+len*.6);
    else if(dest===lead)e.gain.exponentialRampToValueAtTime(volume*.24,start+len*.50);
    e.gain.exponentialRampToValueAtTime(.0001,start+len);
    startNode(o,dest,[e],start,start+len+.012);
  }
  function noise(dest,h,t,len,v,quality=.7) {
    if(!context)return;
    if(!soundBed) {
      soundBed=context.createBuffer(1,context.sampleRate,context.sampleRate);
      let seed=79;
      const a=soundBed.getChannelData(0);
      for(let i=0;i<a.length;i++){seed=(Math.imul(seed,1664525)+1013904223)|0;a[i]=seed/2147483648;}
    }
    const o=context.createBufferSource(),e=context.createGain(),f=context.createBiquadFilter();
    const start=Math.max(t,timer()+.001);
    o.buffer=soundBed;f.type='bandpass';f.frequency.value=h;f.Q.value=quality;
    e.gain.setValueAtTime(.0001,start);e.gain.linearRampToValueAtTime(v,start+Math.min(.02,len*.5));
    e.gain.exponentialRampToValueAtTime(.0001,start+len);
    startNode(o,dest,[f,e],start,start+len+.012);
  }
  function key(dest,f,t,len,volume,wave='sine',end=f){
    const melody=dest===lead;
    const level=melody?leadTone[score+1]:score<0?.86:dest===music?1.82:dest===rhythm?1.44:1;
    if(tones){
      try{return note(dest,f,t,len,volume*level,wave,end);}
      catch(error){if(!pcm)throw error;tones=false;logGameError('audio.piano',error);}
    }
    // 部分微信环境仅支持 BufferSource，直接写入单声道琴音，不依赖滤波器或包络接口。
    const rate=22050,n=Math.ceil(len*rate),buffer=context.createBuffer(1,n,rate);
    const data=buffer.getChannelData(0),delta=2*Math.PI*f/rate;
    const sine=Math.sin(delta),cosine=Math.cos(delta);
    let x=1,y=0;
    const attack=score<0?525:198;
    const gain=melody?leadPCM[score+1]:1;
    for(let i=0;i<n;i++){
      data[i]=volume*gain*Math.min(1,i/attack)*(1-i/n)**2*y*(1+.18*x);
      const nx=x*cosine-y*sine;
      y=y*cosine+x*sine;x=nx;
    }
    const src=context.createBufferSource();
    src.buffer=buffer;
    startNode(src,dest,[],Math.max(t,timer()+.001));
  }
  function stationSong(t,step){
    const pos=step%8,bar=(step>>3)%16,root=stationRoots[bar];
    if(pos===0)key(music,hz(root),t,1.35,.128,'triangle');
    if(pos===3||pos===6&&bar%4!==3)key(music,hz(root+(pos===3?7:12)),t,.58,.067,'triangle');
    if(pos%2)return;
    const pitch=stationTune[bar*4+pos/2];
    if(pitch<0)return;
    const f=hz(pitch);
    key(lead,f,t+.012,pos===0?1.18:.76,pos===0?.123:.092);
    if(pos===0)key(lead,f*2,t+.016,.29,.023);
  }
  function song(t,step) {
    const s=musicScores[score], transpose=raised?2:0;
    const index=step%16;
    const pitch=hz(s.base+transpose+s.tune[index]);
    const bass=hz(s.base+transpose-12+s.bass[Math.floor(step/4)%s.bass.length]);
    const long=s.shape==='rhodes'||s.shape==='box';
    if(s.tune[index]>=0) {
      key(lead,pitch,t,long?.55:.24,.134,long?'sine':'triangle');
      key(lead,pitch*(s.shape==='celesta'?3.02:2),t,.17,.046);
    }
    if(index%4===0){
      key(music,bass*.5,t,.41,.125,'triangle');
      // 保留低音根音，把原五度伴音提高两个八度，小喇叭也能听清重拍。
      key(music,bass*3.004,t+.014,.28,.045);
    }
    if(index%4===2) {
      key(music,bass*1.5,t,.22,.05);
      key(music,bass*2,t+.027,.26,.045);
    }
    if(!synthReady||!tones)return;
    if(index%2===1)noise(rhythm,intense?1400:3700,t,.055,.092);
    if(index%4===0)key(rhythm,intense?87:158,t,.101,.102,'sine',intense?61:123);
    const env=s.env;
    if(index===3||index===11) {
      if(env==='birds'||env==='crickets') {
        const f=env==='birds'?1850:2500;
        key(ambient,f,t,.085,.028,'sine',f*1.35);
        key(ambient,f*1.3,t+.12,.07,.020,'sine',f*.9);
      } else noise(ambient,env==='water'?1030:env==='cicada'?3200:1550,t,.42,.042);
    }
    if(env==='cicada'&&index%4===1) noise(ambient,420,t,.15,.045);
  }
  function tick() {
    if(paused)return;
    if(host.audioBlocked?.()){if(liveMusic.size)stopMusic();return;}
    updateVista();
    if(!graphReady||(!tones&&!pcm)||timer()<musicRetryAt||context.state==='suspended')return;
    if(!running||!config.music||!config.musicLevel||!config.volume)return;
    try {
      const now=timer();
      if(tourWorld&&synthReady&&tones&&tourNext<=now+.06){
        const left=tourLeft??ambient,right=tourRight??ambient,at=Math.max(tourNext,now);
        noise(left,tourWorld===1?770:1040,at,.83,.031,.6);
        noise(right,tourWorld===1?1230:700,at+.12,.71,.025,.54);
        if(tourBeat++%4===0){
          const pitch=tourWorld===1?1940:2450;
          note(right,pitch,at+.09,.11,.018,'sine',pitch*1.26);
          note(right,pitch*1.29,at+.25,.085,.014,'sine',pitch*.96);
        }
        tourNext=at+.70;
      }
      // 长帧后直接从下一拍继续，跳过空的弱拍，避免补发积压音符。
      if(next<now-.18){next=now+.025;beat+=beat%2;}
      while(next<now+.18) {
        const at=next;
        next+=30/(score<0?96:releaseConfig.chapterBpms[score]);
        if(score<0)stationSong(at,beat++);
        else song(at,beat++);
      }
    } catch(error){musicRetryAt=timer()+2;logGameError('audio.music',error);}
  }
  function changeScene(nextScore){
    const changed=score!==nextScore||!running;
    if(changed){
      if(score<0)stationBeat=beat-beat%8;
      stopMusic(true);
      beat=nextScore<0?stationBeat:0;
    }
    clearVista();
    score=nextScore;running=true;tourWorld=0;raised=false;intense=false;flow=false;quiet=false;mix(changed);
  }
  function enter(section){changeScene(musicScores[section]?section:0);}
  function station(){changeScene(-1);}
  function tour(world=0) {
    if(world!==tourWorld){tourWorld=world;tourNext=timer();tourBeat=0;}
    if(world){unlock();running=true;}
    mix();
  }
  function mode(wave,pressure,moving=false,soft=false) {
    if(raised===wave&&intense===pressure&&flow===moving&&quiet===soft)return;
    raised=wave;intense=pressure;flow=moving;quiet=soft;mix();
  }
  function halt() {
    running=false;tourWorld=0;
    hush();clearVista();stopEffects();stopMusic();
    mix();
  }
  function pause(value) {
    paused=value;
    if(value){hush();clearVista();stopEffects();stopMusic();}
    else next=timer()+.03;
    mix(!value);
  }
  function configChange(key,value) {
    const unmute=!config[key]&&value&&['music','musicLevel','volume','fx','fxLevel'].includes(key);
    config[key]=value;
    if((key==='music'||key==='musicLevel'||key==='volume')&&!value)stopMusic();
    if((key==='voice'||key==='voiceLevel')&&!value)stopAnnouncement();
    if(key==='voiceLevel'||key==='volume')announcement?.stop?.setVolume?.(voiceGain(announcement.trim));
    if(key==='volume')animal?.stop?.setVolume?.(config.volume*animal.gain);
    if(key==='calls'&&!value)stopAnimal();
    if(key==='volume'&&!value)hush();
    if((key==='fx'||key==='fxLevel'||key==='volume')&&!value){clearVista();stopEffects();}
    else if(key==='volume'||key==='fxLevel'){
      updateVista();
      for(const playing of nativeActions)playing.clip?.setVolume(config.volume*config.fxLevel*playing.gain);
    }
    host.set('audio',{...config});
    mix(!!unmute);
  }
  const vistaLevel=volume=>config.volume*volume*(config.fxLevel/defaultAudio.fxLevel);
  function vistaCue(name,where){
    if(paused||!config.fx||!config.fxLevel||!config.volume||!host.vistaClip)return false;
    const locate=typeof where==='function'?where:()=>where;
    const placement=vistaMix(name,locate());
    if(!placement.volume)return false;
    vistaCues.get(name)?.clip?.stop();
    const cue={locate,volume:vistaLevel(placement.volume),pan:placement.pan};
    vistaCues.set(name,cue);
    cue.clip=host.vistaClip(name,cue.volume,cue.pan,()=>{if(vistaCues.get(name)===cue)vistaCues.delete(name);});
    return true;
  }
  function updateVista(){
    for(const [name,cue] of vistaCues){
      const {volume,pan}=vistaMix(name,cue.locate());
      const next=vistaLevel(volume);
      if(Math.abs(cue.volume-next)<.0007&&Math.abs(cue.pan-pan)<.005)continue;
      cue.volume=next;cue.pan=pan;cue.clip?.setMix(next,pan);
    }
  }
  function clearVista(){
    for(const cue of vistaCues.values())cue.clip?.stop();
    vistaCues.clear();
  }
  const timeLast=new Map();
  function foleyAt(key,info,t) {
    const name=key==='depart'?'start-'+(info.cap??4):samples[key];
    const clip=clips.get(name);
    if(!clip)return false;
    const source=context.createBufferSource(),gain=context.createGain();
    const pitch=key==='board'&&info.pairIndex===1?2**(2/12):key==='full'?2**((Math.min(2,info.relay??0)*2)/12):key==='latch'||key==='gate'?(info.open?1.15:.91):1;
    source.buffer=clip;
    if(source.playbackRate)source.playbackRate.value=pitch;
    gain.gain.value=key==='board'?.14:key==='full'?.29:key==='depart'?.30:.24;
    startNode(source,effects,[gain],t);
    return true;
  }
  function play(key,info={}) {
    if(!config.fx||!config.fxLevel||!config.volume||paused)return;
    const now=host.clock?host.clock()/1000:timer();
    const t=timer()+.001;
    const min=key==='board'?.062:key==='depart'||key==='ticket'?0:key==='pop'?.046:key==='blocked'?.24:.12;
    const identity=key==='board'||key==='full'?key+info.slot:key;
    if(info.pairIndex!==1&&now-(timeLast.get(identity)??-Infinity)<min)return;
    timeLast.set(identity,now);
    if(!graphReady||!synthReady){playRendered(key,info);return;}
    const recording=key==='depart'?'start-'+(info.cap??4):samples[key];
    if((now<actionRetryAt||context.state==='suspended'||recording&&!clips.has(recording))&&playRendered(key,info))return;
    const n=(m,at=.0,len=.17,v=.15,w='sine',end=m)=>note(effects,hz(m),t+at,len,v,w,hz(end));
    const z=(f,at=.0,len=.09,v=.10)=>noise(effects,f,t+at,len,v);
    const chord=(keys,gap=.068)=>keys.forEach((m,i)=>n(m,gap*i,.23,.14));
    actionStops=[];
    try {
      const recorded=foleyAt(key,info,t);
      if(key==='pop'||key==='depart'){
        const pitch=710*(.96+Math.random()*.08);
        note(effects,pitch,t,.045,.095,'sine',pitch*.58);
        note(effects,pitch*1.51,t,.026,.024,'triangle',pitch*.98);
      }
      if(recorded&&key!=='board'&&key!=='full')return;
      switch(key){
        case 'depart':{
          const shift={2:3,4:0,6:-4}[info.cap]??0;
          n(51+shift,0,.14,.19,'triangle',56+shift);n(56+shift,.092,.125,.13,'triangle');z(580,0,.17,.14);break;
        }
        case 'blocked':n(43,0,.16,.23,'triangle',32);n(58,.04,.11,.105,'sine',64);z(1040,0,.055);break;
        case 'path':chord([82,89],.055);break;
        case 'board':{
          const pitch=72+notes[Math.min(5,Math.max(0,(info.seat??1)-1))];
          n(pitch,0,.145,.142);n(pitch+24,.002,.075,.036);
          n(pitch+31,.003,.052,.018);
          if(info.pairIndex===1)n(pitch+4,0,.15,.053);
          if(info.seat===6){n(87,.054,.108,.081,'sine',80);n(82,.106,.112,.047,'sine',86);}
        }if(!recorded)z(2350,0,.025,.095);break;
        case 'full':{
          if(!recorded)chord(info.answer?[81,86]:[76,81],.056);
          const relay=Math.max(0,Math.min(2,info.relay??0));
          if(relay){
            const shift=relay*2;
            [67,74,79,83].forEach((pitch,i)=>{n(pitch+shift,.043*i,.235,.100);n(pitch+shift+12,.043*i,.12,.023);});
            z(2180,.10,.073,.054);z(3980,.151,.048,.045);
          }
          break;
        }
        case 'wave':
          [67,71,74,79,83,86].forEach((pitch,i)=>n(pitch,.043*i,.23,.098));
          z(2140,.024,.085,.052);z(4800,.103,.14,.048);break;
        case 'chain_rattle':
          [0,.036,.077].forEach((at,i)=>{z(3850-i*480,at,.042,.090-i*.016);n(91-i*5,at,.059,.050,'triangle');});
          break;
        case 'unlock_chain':
          z(4160,0,.074,.089);z(5650,.047,.065,.045);
          n(76,0,.18,.083);n(88,.019,.166,.044);n(95,.052,.121,.026);n(100,.079,.080,.018);
          break;
        case 'timer_tick':
          n(71,0,.033,.071,'triangle',65);z(1450,0,.028,.041);break;
        case 'reveal':z(2700,0,.18,.15);chord([76,83],.108);break;
        case 'garage':z(960,0,.12);n(55,.02,.10,.12,'triangle',62);break;
        case 'gate':n(info.open?75:59,0,.063,.13,'triangle');break;
        case 'unlock':z(2320,0,.075,.15);chord([64,69,76],.058);break;
        case 'shuffle':z(2800,0,.21,.13);n(64,.11,.10,.17,'triangle');break;
        case 'magnet':z(580,0,.34,.15);chord([64,71],.127);break;
        case 'undo':n(76,0,.21,.20,'triangle',50);break;
        case 'vip':chord([82,88],.06);break;
        case 'idle':z(1650,0,.083,.14);n(63,.012,.07,.12);break;
        case 'warning':chord([63,72,63,72],.12);break;
        case 'fail':n(55,0,.27,.14,'triangle',43);n(46,.19,.34,.165,'sine',34);break;
        case 'rescue':chord([72,76,79,84],.045);break;
        case 'latch':n(78,0,.065,.13,'triangle');break;
        case 'success':chord([64,67,72,76],.092);break;
        case 'ticket':{
          const pitch=ticketNotes[info.index],gain=.36-.14*info.index/6;
          n(pitch,0,.14,gain);n(pitch+12,0,.055,gain*.22);break;
        }
        case 'decor':z(490,0,.07,.14);z(630,.09,.07,.12);z(750,.18,.09,.14);chord([65,69,77],.18);break;
        case 'shutter':z(1470,0,.066,.16);z(2500,.078,.043,.10);break;
      }
    } catch(error){
      for(const stop of actionStops)stop();
      actionRetryAt=now+2;
      logGameError('audio.action',error,{key});playRendered(key,info);
    }finally{actionStops=null;}
  }
  function stopAnimal() {
    const current=animal;
    animal=null;current?.stop?.();
  }
  function stopAnnouncement() {
    const current=announcement;
    announcement=null;current?.stop?.();
    mix();
  }
  function hush() {
    stopAnimal();stopAnnouncement();
    lastCue=-Infinity;
  }
  function voiceGain(trim=1){return config.volume*config.voiceLevel*releaseConfig.animalAudio.stationGain*trim;}
  function cue(key,force=false,style=releaseConfig.defaultVoiceStyle) {
    const now=host.clock()/1000;
    if(!config.voice||!voiceGain()||paused||!host.voice)return false;
    if(!force&&(announcement||now-lastCue<1.25))return false;
    stopAnimal();stopAnnouncement();
    const current={trim:voiceTrim[style]?.[key]??1};
    announcement=current;lastCue=now;mix();
    current.stop=host.voice(key,voiceGain(current.trim),()=>{
      if(announcement===current){announcement=null;mix();}
    },style);
    return true;
  }
  function chirp(key,scale=1) {
    if(announcement||!config.calls||!config.volume||paused||!host.call)return false;
    stopAnimal();
    const current={gain:releaseConfig.animalAudio.callGain*Math.min(1,Math.max(0,scale))};
    animal=current;
    current.stop=host.call(key,config.volume*current.gain,()=>{
      if(animal===current)animal=null;
    });
    return true;
  }
  function restore(saved){
    Object.assign(config,settings(saved));hush();
    if(!config.music||!config.musicLevel||!config.volume)stopMusic();
    if(!config.fx||!config.fxLevel||!config.volume){clearVista();stopEffects();}else{
      updateVista();for(const playing of nativeActions)playing.clip?.setVolume(config.volume*config.fxLevel*playing.gain);
    }
    mix();
  }
  function ticketTick(i){
    if(Number.isInteger(i)&&i>=0&&i<ticketNotes.length)play('ticket',{index:i});
  }
  return {config,unlock,tick,enter,station,halt,tour,pause,mode,play,ticketTick,stopEffects,cue,chirp,vistaCue,clearVista,hush,configChange,restore,speaking:()=>!!announcement};
}
