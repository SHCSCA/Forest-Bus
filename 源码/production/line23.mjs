import {readFileSync,writeFileSync} from 'node:fs';
import {escapeDepths,parkingDependencies,validate} from '../src/core.mjs';
import {candidate,measure,replay,rng} from '../src/generator.mjs';

const blossoms=[
  '落樱双人站','石泉同乘','花溪转车处','晚樱候车廊','春水高峰',
  '木桥双座','花瓣渡口','温泉山脚','映樱客栈','红桥高峰',
  '青苔踏步','树影同行','铃响汤町','石灯换车','樱川高峰',
  '花房旁座','木廊双票','霞粉岔路','樱川便道','粉桥高峰',
  '枝头报站','帘下等同伴','泉烟转乘','浮桥候车','蒸汽高峰',
  '花町双程','云枝路口','落花木台','半轮晚月','樱川归站'
];
const rain=[
  '金钥初见','檐下雨声','青荷候车','水珠渡口','雨幕高峰',
  '细雨石路','荷影岔道','浅水脚印','暮云落叶','荷桥高峰',
  '雨后苇湾','伞下长谈','挂灯汤街','夜色慢站','檐铃高峰',
  '雾灯临水','树梢点灯','追萤岔口','银锁小径','双钥高峰',
  '长夜一盏','雨凇廊桥','竹叶回声','水边车库','压灯高峰',
  '泛光木平台','晚露萤径','灯影溪头','微光两岸','溪灯高峰',
  '浮灯停靠','水镜屋檐','岸草摇摆','星点萤桥','星雨高峰',
  '薄雾小径','风停荷叶','雨歇旧塔','环湖晚车','萤塔高峰',
  '月雨路标','岸芦换乘','信号灯下','银金同车','归林高峰',
  '暖窗北坡','细雨最后一站','竹灯送别','末班逐光','雨夜终点'
];

function withPairs(level,route,seed) {
  const used=new Set(),adjacent=[];
  const walk=replay(level,route);
  if(!walk.won)return null;
  const positions=new Map(level.lanes.flatMap(lane=>lane.map((person,index)=>[person.id,index])));
  const random=rng(seed);
  for(const {events} of walk.history) {
    for(let i=0;i<events.length-1;i++) {
      const a=events[i],b=events[i+1];
      if(a.type!=='board'||b.type!=='board'||a.car!==b.car||a.side!==b.side||
        positions.get(b.id)!==positions.get(a.id)+1)continue;
      adjacent.push({a,b,weight:random()+(a.cap===6?.45:0)});
    }
  }
  const flags=new Map();
  for(const {a,b} of adjacent.sort((x,y)=>y.weight-x.weight)) {
    if(used.has(a.id)||used.has(b.id))continue;
    const key='p'+flags.size/2;
    flags.set(a.id,key);flags.set(b.id,key);
    used.add(a.id);used.add(b.id);
    if(flags.size>=2*(3+Math.floor((level.id-121)/6)))break;
  }
  if(flags.size<6)return null;
  return {...level,lanes:level.lanes.map(lane=>lane.map(person=>flags.has(person.id)
    ?{...person,pair:flags.get(person.id)}:person))};
}

function withChains(level,route,seed) {
  const depth=escapeDepths(parkingDependencies(level));
  const routeIndex=new Map(route.map((id,index)=>[id,index]));
  const random=rng(seed),pairs=[];
  for(const carrier of level.vehicles) {
    const d=depth.get(carrier.id);
    if(carrier.cap===6||carrier.blind||d>2)continue;
    for(const locked of level.vehicles) {
      if(locked.cap<4||depth.get(locked.id)<=d||routeIndex.get(locked.id)<=routeIndex.get(carrier.id))continue;
      const weight=(locked.cap===6?4:0)+(carrier.cap===2?2:0)+(carrier.gate===undefined?1:0)
        +Math.min(3,depth.get(locked.id)-d)*.45+random();
      pairs.push({carrier,locked,weight});
    }
  }
  const tags=new Map();
  const max=level.highPeak||level.id%3===0?2:1;
  for(const {carrier,locked} of pairs.sort((a,b)=>b.weight-a.weight)) {
    if(tags.has(carrier.id)||tags.has(locked.id))continue;
    const key=1+tags.size/2;
    tags.set(carrier.id,{keyId:key});tags.set(locked.id,{lockKey:key});
    if(tags.size===max*2)break;
  }
  if(tags.size!==max*2)return null;
  return {...level,vehicles:level.vehicles.map(car=>tags.has(car.id)?{...car,...tags.get(car.id)}:car)};
}

function firstKeyStop() {
  const vehicles=[
    {id:'1',color:'yellow',cap:2,x:1,y:0,dir:'up',keyId:1},
    {id:'2',color:'red',cap:2,x:3,y:0,dir:'up'},
    {id:'3',color:'blue',cap:6,x:1,y:2,dir:'up',lockKey:1},
    {id:'4',color:'green',cap:4,x:4,y:2,dir:'right'},
    {id:'5',color:'purple',cap:2,x:0,y:4,dir:'left'}
  ];
  const route=['1','3','2','4','5'];
  const riders=route.flatMap(id=>{
    const car=vehicles[Number(id)-1];
    return Array(car.cap).fill(car.color);
  });
  const level={id:151,theme:4,cols:5,rows:5,colorCount:5,type:'tutorial',title:rain[0],
    cue:'找车顶闪着金钥匙的小巴，先让它开走，再派锁住的双层车。',
    vehicles,garages:[],gates:[],lanes:[riders.map((color,i)=>({id:String(i),color}))],
    dual:false,line:3,highPeak:false};
  return {level,route};
}

const normalRange=Array.from({length:48},(_,i)=>i+44).filter(id=>id%5!==0);
const busyRange=[50,55,60,65,70,75,80,85,90,95,100];
function makeStop(id,iteration) {
  const highPeak=id%5===0, pair=id<=150;
  const options=highPeak?busyRange:normalRange;
  const seed=(id*99287)^(iteration*43103);
  const model=options[(id*7+iteration)%options.length];
  const roll=candidate(model,seed,{
    queueMix:highPeak?.76+(iteration%4)*.055:.18+(iteration%7)*.085,
    blockWeight:highPeak?1.6+(iteration%3)*.14:.5+(iteration%5)*.15,
    stockRange:highPeak?3:2
  });
  if(!roll)return null;
  const level={...roll.level,id,theme:pair?1:4,type:highPeak?'rush_boss':id%2?'flow':'standard',
    title:pair?blossoms[id-121]:rain[id-151],
    cue:id===121?'双人票会遇到车库、道闸与双层车。先数两个人的位置。':
      id===152?'先找能走的钥匙车，铁链解开后再读车头箭头。':'',
    ...(pair?{pilot:true}:{}),line:pair?2:3,highPeak};
  if(!replay(level,roll.route).won)return null;
  const upgraded=pair?withPairs(level,roll.route,seed+91873):withChains(level,roll.route,seed+47017);
  if(!upgraded||!replay(upgraded,roll.route).won)return null;
  validate(upgraded);
  return {level:upgraded,route:roll.route};
}

function rank(metrics,highPeak) {
  const greedy=highPeak?.22:.76,smart=highPeak?.65:.91;
  const difficulty=Math.abs(metrics.greedy-greedy)*4+Math.abs(metrics.smart-smart)*2;
  return difficulty+(highPeak?Math.max(0,3-metrics.depth)*.45:Math.max(0,metrics.depth-3)*.14);
}
function identity(level) {
  return JSON.stringify([level.cols,level.rows,level.vehicles,level.garages,level.gates,level.lanes]);
}
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const seen=new Set([...read('levels.json'),...read('pilot.json')].map(({level})=>identity(level)));
const rows=[];
for(let id=121;id<=200;id++) {
  let best=id===151?firstKeyStop():null,bestScore=Infinity;
  if(!best) {
    const highPeak=id%5===0;
    for(let attempt=1;attempt<=180;attempt++) {
      const next=makeStop(id,attempt);
      if(!next||seen.has(identity(next.level)))continue;
      const measurements=measure(next.level,24,12,id*133+attempt);
      const score=rank(measurements,highPeak);
      if(score<bestScore){best=next;bestScore=score;}
      if(attempt>=24&&bestScore<.52 || attempt>=42&&best)break;
    }
  }
  if(!best)throw Error('Could not generate station '+id);
  validate(best.level);
  if(!replay(best.level,best.route).won)throw Error('No three-bay route at station '+id);
  seen.add(identity(best.level));
  const metrics=measure(best.level,200,100,id*731);
  rows.push({...best,metrics});
  console.log(id,best.level.title,metrics.greedy.toFixed(2),metrics.smart.toFixed(2));
}
writeFileSync(new URL('line23.json',import.meta.url),JSON.stringify(rows));
console.log('Generated '+rows.length+' stations, each solved with three bays and no tools.');
