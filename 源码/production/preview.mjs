import {once} from 'node:events';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGame} from '../src/game.mjs';

const out=process.argv[2];
if(!out)throw Error('Provide an output directory');
const root=fileURLToPath(new URL('..',import.meta.url));
const req=createRequire(import.meta.url);
const paths=[...(req.resolve.paths('@napi-rs/canvas')||[]),...(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?[process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES]:[])];
const {createCanvas,loadImage}=req(req.resolve('@napi-rs/canvas',{paths}));
const levels=JSON.parse(readFileSync(path.join(root,'production/levels.json'))).map(r=>r.level);
const voices=JSON.parse(readFileSync(path.join(root,'production/voice-text.json')));
const durations=JSON.parse(readFileSync(path.join(root,'production/voice-durations.json')));
const assetRoot=path.join(root,'assets');
const keys=readdirSync(assetRoot,{recursive:true}).filter(f=>f.endsWith('.webp'));
const images=new Map(await Promise.all(keys.map(async x=>[x,await loadImage(path.join(assetRoot,x))])));
const width=540,height=1170;
const canvas=createCanvas(width,height);
const audioEvents=[];
const recordingStart=1510;
let input,frame,ms=0,spokenEnd;
const recordTime=()=>Math.max(0,(ms-recordingStart)/1000);
function param(value=0) {
  return {value,points:[],
    setValueAtTime(v,t){this.points.push([t,v,'set']);},
    setTargetAtTime(v,t){this.points.push([t,v,'set']);this.value=v;},
    linearRampToValueAtTime(v,t){this.points.push([t,v,'linear']);},
    exponentialRampToValueAtTime(v,t){this.points.push([t,v,'exp']);}
  };
}
const destination={end:true};
function node(props={}) {
  return {...props,connect(to){this.to=to;},disconnect(){}};
}
function source(kind,own={}) {
  return node({...own,start(t){this.at=t;},stop(end){
    let n=this.to,noiseFreq=850,nvelope=[];
    if(kind==='noise'&&n){noiseFreq=n.frequency.value;n=n.to;}
    if(n?.gain){nvelope=n.gain.points;n=n.to;}
    let gain=1;
    while(n&&!n.end){gain*=n.gain?.value??1;n=n.to;}
    if(gain>.0001)audioEvents.push({kind,at:this.at,end,gain,shape:this.type,frequency:this.frequency?.points,noiseFreq,envelope:nvelope});
  }});
}
const audio={
  destination,state:'running',sampleRate:44100,
  get currentTime(){return recordTime();},
  createGain:()=>node({gain:param()}),
  createBiquadFilter:()=>node({frequency:param(),Q:param()}),
  createOscillator:()=>source('tone',{type:'sine',frequency:param()}),
  createBufferSource:()=>source('noise'),
  createBuffer:()=>({getChannelData:()=>new Float32Array(30870)})
};
const host={
  kind:'web',canvas,clock:()=>ms,canReward:true,
  viewport:()=>({width,height,dpr:1}), frame(callback){frame=callback;},
  load:name=>images.get(name),image(){}, hidden(){},resize(){}, input(fn){input=fn;},keyboard(){},quiet:()=>false,
  get(){return null;},set(){},audioContext:()=>audio,preloadVoice(){},rank(){},publishRank(){},
  reward:async()=>true,interstitial:async()=>false,
  voice(key,volume,end){
    const clip={kind:'voice',at:recordTime(),key,volume};
    audioEvents.push(clip);spokenEnd={at:ms+durations[key],end};
    return ()=>{clip.end=recordTime();spokenEnd=null;};
  },
  call(key,volume){
    const clip={kind:'call',at:recordTime(),key,volume};
    audioEvents.push(clip);return ()=>{clip.end=recordTime();};
  }
};
const game=createGame(host,levels,voices,durations);
function tap(action,value) {
  const box=game.targets().find(b=>b.action===action&&(value===undefined||b.value===value));
  if(!box)throw Error('Missing capture target '+action+' '+value);
  const {x,y,scale}=game.view().stage;
  input(x+(box.x+box.w/2)*scale,y+(box.y+box.h/2)*scale,'tap');
}
ms=recordingStart;frame(ms);tap('map');tap('mapMode',true);
const cue=[
 [460,'mapChapter',3],[1130,'pickLevel',46],[2250,'skip'],[2930,'car','1'],
 [3240,'car','2'],[3470,'car','3'],[10150,'car','6'],[13450,'car','4']
];
const proc=spawn('ffmpeg',['-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',width+'x'+height,
 '-r','24','-i','pipe:0','-t','15','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','20',
 path.join(out,'preview.silent.mp4')],{stdio:['pipe','inherit','inherit']});
for(let i=0;i<360;i++) {
  const elapsed=i*1000/24;
  ms=recordingStart+elapsed;
  if(spokenEnd&&ms>=spokenEnd.at){const {end}=spokenEnd;spokenEnd=null;end();}
  while(cue.length&&cue[0][0]<=elapsed){
    const [,action,value]=cue.shift();
    tap(action,value);
  }
  frame(ms);
  if(!proc.stdin.write(canvas.data()))await once(proc.stdin,'drain');
}
proc.stdin.end();
const [code]=await once(proc,'exit');
if(code)throw Error('Video encoder failed');
if(!game.view().state.waveEarned)throw Error('Preview missed the relay');
writeFileSync(path.join(out,'preview.audio.json'),JSON.stringify(audioEvents));
