'use strict';

const loudness={copper:.24,wind:.22,boat:.21,train:.18};
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

function vistaMix(name,where){
  const {x,y,width,height}=where||{};
  if(!Object.prototype.hasOwnProperty.call(loudness,name)||
     ![x,y,width,height].every(Number.isFinite)||width<=0||height<=0)return {volume:0,pan:0};
  const dx=2*x/width-1,dy=y/height-.62;
  const edge=clamp(1-Math.max(0,Math.abs(dx)-.72)/.60,0,1);
  return {volume:loudness[name]*edge**1.55/(1+1.7*dx*dx+4*dy*dy),pan:.85*clamp(dx,-1,1)};
}

function moveAudioParam(parameter,value,t){
  if(parameter.setTargetAtTime)parameter.setTargetAtTime(value,t,.042);
  else parameter.value=value;
}

function stereoPanner(context){
  try {
    const node=context.createStereoPanner?.();
    return node?.pan?node:null;
  } catch {return null;}
}

function connectVista(context,gain,pan){
  const node=stereoPanner(context);
  if(node){
    node.pan.value=pan;node.connect(context.destination);gain.connect(node);
    return {move(next,t){moveAudioParam(node.pan,next,t);},close(){node.disconnect();}};
  }
  if(!context.createChannelMerger)return null;
  const output=context.createChannelMerger(2);
  if(!output)return null;
  const left=context.createGain(),right=context.createGain();
  const angle=value=>(value+1)*Math.PI/4;
  left.gain.value=Math.cos(angle(pan));right.gain.value=Math.sin(angle(pan));
  left.connect(output,0,0);right.connect(output,0,1);
  output.connect(context.destination);gain.connect(left);gain.connect(right);
  return {move(next,t){moveAudioParam(left.gain,Math.cos(angle(next)),t);moveAudioParam(right.gain,Math.sin(angle(next)),t);},
    close(){left.disconnect();right.disconnect();output.disconnect();}};
}

module.exports={vistaMix,moveAudioParam,stereoPanner,connectVista};
