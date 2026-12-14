import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {createGame} from '../src/game.mjs';
import {mapNode} from '../src/layout.mjs';

const root=fileURLToPath(new URL('..',import.meta.url));
const req=createRequire(import.meta.url);
const runtime=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const paths=[...(req.resolve.paths('@napi-rs/canvas')||[]),...(runtime?[runtime]:[])];
const {createCanvas,Image,loadImage,GlobalFonts}=req(req.resolve('@napi-rs/canvas',{paths}));
const fontDir=process.env.WINDIR&&path.join(process.env.WINDIR,'Fonts');
if(fontDir){
  const fonts=[['msyh.TTF','Noto Sans CJK SC'],['simsun.ttc','Noto Serif CJK SC'],['msyh.TTF','Microsoft YaHei']];
  for(const [name,family] of fonts){const file=path.join(fontDir,name);if(fs.existsSync(file))GlobalFonts.registerFromPath(file,family);}
}
const json=name=>JSON.parse(fs.readFileSync(path.join(root,'production',name+'.json')));
const deck=[...json('levels'),...json('pilot'),...json('line23')],voiceText=json('voice-text'),voiceDurations=json('voice-durations');
const keys=fs.readdirSync(path.join(root,'assets'),{recursive:true}).filter(x=>x.endsWith('.webp')).map(x=>x.split(path.sep).join('/'));
const media=new Map(await Promise.all(keys.map(async key=>[key,await loadImage(path.join(root,'assets',key))])));
const output=process.argv[2];
if(output)fs.mkdirSync(output,{recursive:true});
const gainParam=()=>({value:0,setTargetAtTime(v){this.value=v;},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
function surface({width=375,height=667,profile,run,preferences,viewport={},snapshot,overrides={},canReward=true,kind='web'}={}) {
  let now=0,next,input,visibility,voiceEnds;
  const trace=[],memory=new Map();
  if(snapshot)memory.set('snapshot-v1',structuredClone(snapshot));
  if(profile)memory.set('progress',profile);
  if(run)memory.set('run',run);
  if(preferences)memory.set('preferences',preferences);
  const canvas=createCanvas(width,height);
  const context={
    destination:{},state:'running',sampleRate:22050,
    get currentTime(){return now/1000;},
    createGain(){return {gain:gainParam(),connect(){},disconnect(){}};},
    createOscillator(){return {frequency:gainParam(),connect(){},disconnect(){},
      start(t){trace.push({time:t,kind:'tone',freq:this.frequency.value});},stop(){}};},
    createBuffer(){return {getChannelData(){return new Float32Array(15435);}};},
    createBufferSource(){return {connect(){},disconnect(){},start(t){trace.push({time:t,kind:'fx-buffer',sample:this.buffer?.key});},stop(){}};},
    createBiquadFilter(){return {frequency:{},Q:{},connect(){},disconnect(){}};}
  };
  const host={
    kind,canvas,canReward,clock:()=>now,viewport:()=>({width,height,dpr:1,...viewport}),
    load:key=>media.get(key)??null,image:()=>new Image(),
    input(fn){input=fn;},frame(fn){next=fn;},hidden(fn){visibility=fn;},resize(){},keyboard(){},quiet:()=>false,
    get(key){return memory.has(key)?structuredClone(memory.get(key)):null;},
    set(key,value){if(value===null)memory.delete(key);else memory.set(key,structuredClone(value));},
    audioContext:()=>context,preloadVoice(){},
    voice(key,volume,end,style){
      trace.push({time:now/1000,kind:'voice',key,volume,style});
      voiceEnds={at:now+(voiceDurations[style]?.[key]??voiceDurations[key]??0),end};
      return ()=>{voiceEnds=null;};
    },
    call(key,volume){trace.push({time:now/1000,kind:'call',key,volume});return ()=>{};},
    vibrate(value){trace.push({time:now/1000,kind:'haptic',value});},
    reward:async()=>true,ranks:()=>null,publishRank(){},share:()=>false,interstitial:async()=>false,...overrides
  };
  const game=createGame(host,deck.map(row=>row.level),voiceText,voiceDurations);
  const view=()=>game.view();
  function tick(ms=16){
    now+=ms;
    if(voiceEnds&&now>=voiceEnds.at){const {end}=voiceEnds;voiceEnds=null;end();}
    next(now);
  }
  function idle(ms,step=20){while(ms>0){const part=Math.min(step,ms);tick(part);ms-=part;}}
  function target(action,value){return game.targets().find(b=>b.action===action&&(value===undefined||b.value===value));}
  function point(x,y,phase='tap',delta=0){
    const stage=view().stage;
    return input(x*stage.scale+stage.x,y*stage.scale,phase,delta);
  }
  function tap(action,value,phase='tap'){
    const box=target(action,value);
    assert.ok(box,['Missing target',action,value,view().screen,view().panel?.name,view().level.id].join(' '));
    return point(box.x+box.w/2,box.y+box.h/2,phase);
  }
  function photo(name) {
    if(output)fs.writeFileSync(path.join(output,name+'.png'),canvas.toBuffer('image/png'));
  }
  function until(test,max=6000,afterFrame){
    for(let elapsed=0;elapsed<max&&!test();elapsed+=17){tick(17);afterFrame?.();}
    assert.ok(test(),'Timed out waiting for '+test);
  }
  function seekStation(id){
    const {stage,panel}=view();
    if(target('pickLevel',id))return;
    const scroll=mapNode(id).y-(stage.mapBottom-stage.mapTop)*.42;
    point(200,stage.mapTop+60,'wheel',(scroll-panel.scroll)*stage.scale);
  }
  function station(id){
    tap('map');tap('mapMode',true);tap('mapLine',id>=151?2:id>=101?1:0);seekStation(id);
    tap('pickLevel',id);
    if(view().panel?.name==='story')tap('skip');
    if(view().panel?.name==='mechanic')tap('mechanicOK');
  }
  return {view,tick,tap,point,target,idle,photo,memory,trace,host,visibility,until,station,seekStation};
}
const debounce=async()=>{for(let i=0;i<5;i++)await Promise.resolve();};
function settled({view}) {
  const {state,visual}=view();
  if(visual.transit.length||visual.crossing.length)return false;
  return JSON.stringify(visual.queues)===JSON.stringify(state.lanes)&&
    state.bays.every((bay,slot)=>bay?.id===visual.bays[slot]?.id&&bay?.load===visual.bays[slot]?.load);
}

export {surface,deck,media,root,voiceText,voiceDurations,settled,debounce,createCanvas};
