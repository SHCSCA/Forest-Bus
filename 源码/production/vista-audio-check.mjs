import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createAudio} from '../src/audio.mjs';
import {webHost,wechatHost} from '../src/platform.mjs';
import {vistaMix} from '../src/vista-sound.mjs';

const cues=['copper','wind','boat','train'];
const clips=Object.fromEntries(cues.map(cue=>{
  const file=`foley/vista-${cue}.mp3`;
  return [file,readFileSync(new URL('../assets/'+file,import.meta.url))];
}));
assert.equal(new Set(Object.values(clips).map(clip=>createHash('sha256').update(clip).digest('hex'))).size,4);
assert.ok(Object.values(clips).reduce((bytes,clip)=>bytes+clip.length,0)<9*1024);
for(const [file,clip] of Object.entries(clips)){
  const firstRate=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160][clip[2]>>4];
  const firstLength=firstRate*3+(clip[2]>>1&1);
  const offset=/Info|Xing/.test(clip.subarray(4,firstLength).toString('latin1'))?firstLength:0;
  assert.equal(clip[offset],0xff,file);
  assert.equal(clip[offset+1]&0xfe,0xf2,file);
  assert.equal(clip[offset+2]>>4,2,'16 kbps '+file);
  assert.equal((clip[offset+2]>>2)&3,1,'24 kHz '+file);
  assert.equal(clip[offset+3]>>6,3,'mono sample for stereo positioning '+file);
}

const center={x:187.5,y:496,width:375,height:800};
const left={...center,x:60},right={...center,x:315};
const far={...center,x:-80},back={...center,y:135};
assert.ok(Math.abs(vistaMix('copper',left).pan+vistaMix('copper',right).pan)<.000001);
assert.ok(Math.abs(vistaMix('copper',left).volume-vistaMix('copper',right).volume)<.000001);
assert.ok(vistaMix('copper',center).volume>vistaMix('copper',left).volume);
assert.ok(vistaMix('copper',center).volume>vistaMix('copper',back).volume);
assert.equal(vistaMix('copper',far).volume,0);
assert.equal(vistaMix('copper',null).volume,0);
assert.equal(vistaMix('other',center).volume,0);

const turn=()=>new Promise(resolve=>setImmediate(resolve));
const manifest=Object.fromEntries(Object.entries(clips).map(([file,bytes])=>[file,'data:audio/mpeg;base64,'+bytes.toString('base64')]));
const fileKey=path=>path.replace(/^assets\//,'');
function simulation(kind,method){
  let hold=false,resumeDecode;
  const outputs=[],saves=[];
  const param=value=>({value,setTargetAtTime(next){this.value=next;}});
  const graph=()=>({links:[],connect(dest,output,input){this.links.push({dest,output,input});},disconnect(){this.links.length=0;}});
  const audio={
    state:'running',currentTime:4,destination:{},
    createGain:()=>({...graph(),gain:param(0)}),
    createBufferSource(){
      return {...graph(),start(){outputs.push(this);},stop(){this.stopped=true;}};
    },
    decodeAudioData(bytes,done,failed){
      const result=()=>method==='decode-failure'?failed(new Error('QA decode unavailable')):done(bytes);
      if(hold)resumeDecode=result;else result();
    }
  };
  if(method==='panner')audio.createStereoPanner=()=>({...graph(),pan:param(0)});
  if(method==='merger'){
    audio.createStereoPanner=()=>{throw new Error('QA platform exposes a stub stereo panner');};
    audio.createChannelMerger=count=>({...graph(),count});
  }
  const onMedia=player=>{outputs.push(player);};
  const win={
    atob,performance:{now:()=>5000},localStorage:{getItem(){return null;},setItem(key,value){saves.push([key,JSON.parse(value)]);}},
    Audio:class {
      constructor(src){this.buffer=Buffer.from(src.split(',')[1],'base64');}
      play(){onMedia(this);return Promise.resolve();}
      pause(){this.stopped=true;}
    }
  };
  if(method!=='native')win.AudioContext=function(){return audio;};
  const wx={
    createCanvas:()=>({}),createWebAudioContext:()=>method==='native'?null:audio,
    getStorageSync(){},setStorageSync(key,value){saves.push([key,value]);},
    getFileSystemManager:()=>({readFile({filePath,success,fail}){
      const clip=clips[fileKey(filePath)];
      if(clip)success({data:Uint8Array.from(clip).buffer});else fail(new Error('QA omits other effects'));
    }}),
    createInnerAudioContext:()=>({
      onEnded(fn){this.onended=fn;},onError(){},destroy(){this.stopped=true;},
      play(){this.buffer=clips[fileKey(this.src)];onMedia(this);}
    })
  };
  const host=kind==='web'?webHost({ownerDocument:{defaultView:win}},manifest):wechatHost(wx,{performance:win.performance});
  if(kind==='wechat'){
    const sample=host.sample;
    host.sample=(key,...args)=>clips['foley/'+key+'.mp3']?sample(key,...args):null;
  }
  const engine=createAudio(host);
  engine.unlock();
  return {engine,outputs,saves,holdDecode(){hold=true;},resumeDecode(){hold=false;resumeDecode();}};
}

for(const kind of ['web','wechat'])for(const method of ['panner','merger','mono','native','decode-failure']){
  const previousError=console.error;
  const handled=[];
  if(method==='decode-failure')console.error=(...args)=>handled.push(args);
  try{
    const {engine,outputs,saves}=simulation(kind,method);
    const isNative=method==='native'||method==='decode-failure';
    const current=()=>outputs.at(-1);
    const level=()=>isNative?current().volume:current().links[0].dest.gain.value;
    const route=()=>current().links[0].dest.links.map(link=>link.dest);
    let place=left;
    assert.equal(engine.vistaCue('copper',()=>place),true);
    await turn();
    assert.deepEqual(Buffer.from(current().buffer),clips['foley/vista-copper.mp3']);
    assert.equal(level(),engine.config.volume*vistaMix('copper',left).volume);
    if(method==='panner')assert.ok(route()[0].pan.value<0);
    if(method==='merger'){
      const [l,r]=route();
      assert.equal(l.links[0].input,0);
      assert.equal(r.links[0].input,1);
      assert.ok(l.gain.value>r.gain.value);
    }
    const quiet=level();
    place=center;engine.tick();assert.ok(level()>quiet,`${kind} ${method} recenters gain with the camera`);
    place=right;engine.tick();assert.ok(Math.abs(level()-quiet)<.000001);
    if(method==='panner')assert.ok(route()[0].pan.value>0);
    if(method==='merger')assert.ok(route()[0].gain.value<route()[1].gain.value);
    place=far;engine.tick();assert.equal(level(),0);
    place=center;engine.tick();
    const before=level();
    engine.configChange('fxLevel',.4);assert.equal(level(),before*.5);
    engine.configChange('fxLevel',.8);assert.equal(level(),before);
    engine.configChange('volume',.375);assert.equal(level(),before*.5);
    assert.equal(saves.at(-1)[1].volume,.375);
    engine.configChange('fx',false);assert.equal(current().stopped,true);assert.equal(engine.vistaCue('wind',center),false);
    engine.configChange('fx',true);
    for(const cue of cues.slice(1)){
      assert.equal(engine.vistaCue(cue,center),true);
      await turn();
      assert.deepEqual(Buffer.from(current().buffer),clips[`foley/vista-${cue}.mp3`]);
    }
    engine.pause(true);assert.ok(outputs.every(output=>output.stopped));assert.equal(engine.vistaCue('boat',center),false);
    engine.pause(false);engine.tick();assert.equal(outputs.length,4,'returning to the foreground cannot replay stopped effects');
    engine.configChange('volume',0);assert.equal(engine.vistaCue('boat',center),false);
    engine.configChange('volume',.75);
    assert.equal(engine.vistaCue('boat',far),false);
    assert.equal(engine.vistaCue('boat',center),true);
    await turn();
    engine.clearVista();assert.equal(current().stopped,true);
    if(method==='decode-failure')assert.ok(handled.every(([,details])=>details.event==='audio.decode'));
  }finally{console.error=previousError;}
}

for(const kind of ['web','wechat']){
  const {engine,outputs,holdDecode,resumeDecode}=simulation(kind,'panner');
  holdDecode();engine.vistaCue('train',center);await turn();
  engine.pause(true);resumeDecode();await turn();
  assert.deepEqual(outputs,[],'a cue decoding during background entry must never start');
}
console.log('Four vista clips verified across Web and WeChat stereo, channel-merger, mono and native fallback, including pan, distance, volume, mute and background.');
