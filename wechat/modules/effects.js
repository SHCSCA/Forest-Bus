'use strict';
const {releaseConfig}=require("./release-config.js");
const {clamp}=require("./layout.js");



function easeOutBack(u) {
  const t=clamp(u)-1;
  return 1+2.70158*t*t*t+1.70158*t*t;
}
function smooth(u) {
  const f=clamp(u);
  return f*f*(3-2*f);
}
function roundedPath(points) {
  const p=points.filter((v,i)=>!i||v.x!==points[i-1].x||v.y!==points[i-1].y);
  const samples=[p[0]];
  for (let i=1;i<p.length-1;i++) {
    const a=p[i-1], b=p[i], c=p[i+1];
    const enter=Math.hypot(b.x-a.x,b.y-a.y),exit=Math.hypot(c.x-b.x,c.y-b.y);
    const radius=Math.min(23,enter*.37,exit*.37);
    const first={x:b.x+(a.x-b.x)*radius/enter,y:b.y+(a.y-b.y)*radius/enter};
    const last={x:b.x+(c.x-b.x)*radius/exit,y:b.y+(c.y-b.y)*radius/exit};
    for(let s=0;s<=6;s++) {
      const u=s/6,v=1-u;
      samples.push({x:v*v*first.x+2*u*v*b.x+u*u*last.x,y:v*v*first.y+2*u*v*b.y+u*u*last.y});
    }
  }
  samples.push(p[p.length-1]);
  const lengths=samples.slice(1).map((b,i)=>Math.hypot(b.x-samples[i].x,b.y-samples[i].y)||1e-6);
  const total=lengths.reduce((a,b)=>a+b,0);
  function sample(u) {
    let distance=total*clamp(u);
    let i=0;
    while(i<lengths.length-1&&distance>lengths[i])distance-=lengths[i++];
    const a=samples[i],b=samples[i+1],f=distance/lengths[i];
    const dx=b.x-a.x,dy=b.y-a.y;
    const angle=Math.atan2(dy,dx);
    const rot=Math.abs(dx)>=Math.abs(dy)?(dx>=0?'right':'left'):(dy>=0?'down':'up');
    const facing=rot==='right'?0:rot==='left'?(angle<0?-Math.PI:Math.PI):rot==='up'?-Math.PI/2:Math.PI/2;
    return {x:a.x+dx*f,y:a.y+dy*f,rot,lean:clamp((angle-facing)*.43,-.29,.29),dx,dy};
  }
  return {length:total,sample};
}
const tints=['#ed826c','#fee1a2','#95babb','#e7b74d','#eac4da'];
const bursts={
  unseal:{duration:420,spread:32,lift:49,gravity:21},
  stars:{duration:420,spread:39,lift:58,gravity:44},
  confetti:{duration:630,spread:62,lift:92,gravity:88},
  punch:{duration:320,spread:0,lift:36,gravity:7},
  music:{duration:380,spread:15,lift:39,gravity:9},
  spark:{duration:420,spread:29,lift:43,gravity:28}
};
const priority={stars:4,confetti:4,reward:4,rainbow:3,unseal:3,punch:2,music:2,spark:1};
function createParticles() {
  // 为移动尾气预留 15 个粒子位，避免遮住关键反馈。
  const pool=Array.from({length:45},()=>({end:0}));
  function emit(kind,x,y,t,{count=1,color,to,seed=0,scene,flight}={}) {
    const spec=bursts[kind];
    for(let i=0;i<count;i++) {
      let p=pool.find(item=>item.end<=t);
      if(!p){
        for(const old of pool) {
          const rank=priority[old.kind]??0;
          if(rank<(priority[kind]??0)&&(!p||rank<(priority[p.kind]??0)||rank===(priority[p.kind]??0)&&old.end<p.end))p=old;
        }
        if(!p)break;
      }
      const spin=i*2.399+seed,angle=(i+.45)/count*Math.PI;
      let duration=spec?.duration??420,delay=0;
      if(kind==='reward'){delay=i*releaseConfig.timing.ticketGap;duration=releaseConfig.timing.ticketFlight;}
      if(kind==='weather')duration=1620;
      if(kind==='petal')duration=850+i*61;
      if(flight)duration=flight.end-t+420;
      const dx=spec?Math.cos(angle)*spec.spread:0;
      const dy=spec?-spec.lift*(.68+.32*Math.sin(angle)):0;
      Object.assign(p,{kind,x,y,at:t+delay,end:t+delay+duration,scene,a:spin,dx,dy,
        gravity:spec?.gravity??0,to,flight,color:color??tints[i%tints.length],i});
    }
  }
  function reset(){for(const item of pool){item.end=0;item.flight=undefined;}}
  return {pool,emit,reset};
}

module.exports={easeOutBack,smooth,roundedPath,createParticles};
