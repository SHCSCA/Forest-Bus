import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdir,stat} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Use the same mixer, curves, recorded Foley and musical score as the live game.
// Only the WeChat player which cannot run Web Audio needs the pre-rendered copies.
const root=fileURLToPath(new URL('../',import.meta.url));
const output=path.join(root,'assets','fx-game');
const {chromium}=createRequire(import.meta.url)('playwright');
const ffmpeg=process.env.FFMPEG_PATH || 'ffmpeg';
const rate=24000;
const cues=[
  ['pop'],...[2,4,6].map(cap=>['depart',{cap},'depart-'+cap]),
  ...[1,2,3,4,5,6].map(seat=>['board',{seat,slot:0},'board-'+seat]),
  ...[0,1,2].map(relay=>['full',{relay,slot:0},'full-'+relay]),
  ...['wave','unlock_chain','success','chain_rattle','timer_tick','fail','rescue','vip','idle','warning','ticket'].map(key=>[key])
];
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:undefined);
try{
  await mkdir(output,{recursive:true});
  const page=await browser.newPage();
  await page.route('**/*',async route=>{
    const name=new URL(route.request().url()).pathname;
    if(name==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Game audio rendering</title>'});
    if(!/^\/src\/[\w-]+\.mjs$|^\/assets\/foley\/[\w-]+\.mp3$/.test(name))return route.abort();
    await route.fulfill({path:path.join(root,name.slice(1)),contentType:name.endsWith('.mjs')?'text/javascript':'audio/mpeg'});
  });
  await page.goto('http://forest-audio.test/');
  const clips=await page.evaluate(async({cues,rate})=>{
    const {createAudio}=await import('/src/audio.mjs');
    const decoder=new OfflineAudioContext(1,rate,rate);
    const samples=new Map();
    for(const name of ['board','full','start-2','start-4','start-6']){
      const response=await fetch('/assets/foley/'+name+'.mp3');
      if(!response.ok)throw Error('Missing Foley '+name);
      samples.set(name,await decoder.decodeAudioData(await response.arrayBuffer()));
    }
    const result=[];
    // Fix only the button pitch jitter; in-game variation is applied on playback.
    Math.random=()=>0.5;
    for(const [event,info={},file=event] of cues){
      let now=0;
      const offline=new OfflineAudioContext(1,Math.ceil(rate*1.7),rate);
      const context=new Proxy(offline,{get(target,key){
        if(key==='currentTime')return now;
        if(key==='state')return 'running';
        const value=Reflect.get(target,key,target);
        return typeof value==='function'?value.bind(target):value;
      }});
      const mixer=createAudio({
        kind:'web',get:()=>({volume:1,music:false,fx:true,voice:false,calls:false}),
        audioContext:()=>context,sample:key=>samples.get(key)
      });
      mixer.unlock();
      // unlock preloads the samples asynchronously. Schedule after the volume
      // ramps settle and trim only the time before the audible event.
      await new Promise(resolve=>setTimeout(resolve,0));
      now=.48;
      if(event==='ticket')mixer.ticketTick(3);else mixer.play(event,info);
      const buffer=await offline.startRendering();
      const data=buffer.getChannelData(0).subarray(Math.floor(now*rate));
      let last=data.length-1;
      while(last>0&&Math.abs(data[last])<.00006)last--;
      if(last<=0)throw Error('Silent event '+file);
      const end=Math.min(data.length,last+Math.ceil(.018*rate));
      const pcm=new Int16Array(end);
      let peak=0;
      for(let i=0;i<end;i++){
        // Strip the fixed 0.8 effects bus; the native player reapplies it once.
        const v=data[i]*1.25;
        peak=Math.max(peak,Math.abs(v));
        pcm[i]=Math.round(Math.min(1,Math.max(-1,v))*32767);
      }
      if(peak>.91||peak<.01)throw Error('Unexpected effect peak '+file+' '+peak);
      const bytes=new Uint8Array(pcm.buffer);
      let binary='';
      for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
      result.push({file,pcm:btoa(binary),peak,seconds:pcm.length/rate});
    }
    return result;
  },{cues,rate});
  let total=0;
  for(const {file,pcm,seconds,peak} of clips){
    const target=path.join(output,file+'.mp3');
    const encoder=spawnSync(ffmpeg,['-nostdin','-loglevel','error','-y','-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0',
      '-map_metadata','-1','-c:a','libmp3lame','-b:a','32k','-write_xing','1',target],{input:Buffer.from(pcm,'base64')});
    if(encoder.error)throw encoder.error;
    assert.equal(encoder.status,0,encoder.stderr?.toString());
    const bytes=(await stat(target)).size;total+=bytes;
    console.log(file,Math.round(seconds*1000)+'ms',Math.round(20*Math.log10(peak))+'dBFS',bytes+'B');
  }
  console.log(clips.length+' effects, '+total+' bytes');
}finally{await browser.close();}
