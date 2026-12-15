import assert from 'node:assert/strict';
import {createAudio} from '../src/audio.mjs';
import {releaseConfig} from '../src/release-config.mjs';

// 直接读 PCM 后备路径实际排出的采样点。保留增益的时间常数，以免只查目标值漏掉首拍过轻。
const rate=22050;
function timeline(){
  const events=[];
  const valueAt=t=>{
    const e=events.findLast(x=>x.at<=t);
    return !e?1:e.ramp?e.end+(e.start-e.end)*Math.exp(-(t-e.at)/e.ramp):e.end;
  };
  return {valueAt,
    set value(n){this.setValueAtTime(n,0);},get value(){return valueAt(0);},
    setValueAtTime(end,at){events.push({at,end});},
    setTargetAtTime(end,at,ramp){events.push({at,end,ramp,start:valueAt(at)});},
    cancelScheduledValues(t){while(events.at(-1)?.at>=t)events.pop();}
  };
}
function measure(chapter){
  const notes=[],ctx={
    currentTime:0,state:'running',destination:{},
    createGain(){return {gain:timeline(),connect(next){this.next=next;}};},
    createBuffer(channels,count,hz){
      assert.equal(hz,rate);const data=new Float32Array(count);return {getChannelData:()=>data};
    },
    createBufferSource(){
      return {connect(bus){this.bus=bus;},disconnect(){},stop(){},
        start(at){notes.push({at,track:this.bus.gain,master:this.bus.next.gain,data:this.buffer.getChannelData(0)});}
      };
    }
  };
  const player=createAudio({get:()=>({volume:.75,musicLevel:.8}),audioContext:()=>ctx,
    clock:()=>1000*ctx.currentTime,voice:()=>()=>{}});
  player.unlock();player.enter(chapter);
  const step=30/releaseConfig.chapterBpms[chapter],period=16*step;
  const modes=[[false,false,false],[false,false,true],[true,false,true],[false,false,false],[false,false,false,true]];
  for(let bar=0;bar<modes.length;bar++){
    ctx.currentTime=bar*period;player.mode(...modes[bar]);
    if(bar===4)player.cue('morning',true);
    for(let i=0;i<16;i++){ctx.currentTime=bar*period+step*i;player.tick();}
  }
  const samples=new Float32Array(Math.ceil((period*modes.length+.04)*rate));
  for(const e of notes){
    const first=Math.round(rate*e.at);
    for(let i=0;i<e.data.length&&first+i<samples.length;i++){
      const t=(first+i)/rate;
      samples[first+i]+=e.data[i]*e.track.valueAt(t)*e.master.valueAt(t);
    }
  }
  // 两级 260 Hz 高通突出小扬声器能发出的部分，仅用于相对比较。
  const coeff=Math.exp(-2*Math.PI*260/rate);
  for(let band=0;band<2;band++){
    let low=0;
    for(let i=0;i<samples.length;i++){low+=(1-coeff)*(samples[i]-low);samples[i]-=low;}
  }
  const db=(at,len)=>{
    const data=samples.subarray(Math.round(at*rate),Math.round((at+len)*rate));
    return 10*Math.log10(data.reduce((sum,x)=>sum+x*x,0)/data.length);
  };
  const windows=modes.map((m,i)=>db(.04+i*period,period)),first=db(0,.30);
  assert.ok(first>-36&&first>=windows[0]-3,'first downbeat too quiet '+[chapter,first,windows[0]]);
  assert.ok(Math.min(...windows)>-36,'melody lost on small speakers '+[chapter,windows]);
  assert.ok(Math.max(...windows)-Math.min(...windows)<2,'level drifts with moves '+[chapter,windows]);
  return windows[0];
}
const levels=releaseConfig.chapterBpms.map((_,chapter)=>measure(chapter));
assert.ok(Math.max(...levels)-Math.min(...levels)<2,'chapter transitions too loud');
console.log('五章首拍、开局、派车、连发、停手和报站通过，开局高通后 RMS dBFS',levels.map(x=>x.toFixed(1)).join(' / '));
