import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {candidate, replay, solve} from '../src/generator.mjs';
import {dispatch, initial, legal, validate} from '../src/core.mjs';

const names=[
  '并肩来车','给我们留两座','同行的早班','隔一辆就到','两张票一份约','桥头等同伴',
  '先停哪一辆','摇摇晃晃的约定','别把朋友落下','双人早高峰','木桥会合','顺路换一班',
  '薄雾里牵手','等候的四个座位','两对同行','木棚换乘','茶香满车','两张最后的票',
  '一起赶末班','沿溪再出发',
];

function firstStop() {
  const vehicles=[
    {id:'1',color:'red',cap:2,x:0,y:1,dir:'left'},
    {id:'2',color:'yellow',cap:2,x:4,y:2,dir:'right'},
    {id:'3',color:'blue',cap:4,x:2,y:4,dir:'down'},
  ];
  const colors=['red','red','yellow','yellow','blue','blue','blue','blue'];
  const lanes=[colors.map((color,i)=>({id:String(i),color,...(i<2?{pair:'a'}:i===6||i===7?{pair:'b'}:{})}))];
  const level={id:101,theme:1,cols:5,rows:5,colorCount:3,type:'tutorial',title:names[0],pilot:true,
    cue:'同一张双人票要一起上车，车里得有两个空座。',vehicles,garages:[],gates:[],lanes,dual:false};
  return {level,route:['1','2','3'],changed:0};
}

function bestTrial(id) {
  const progress=id-102;
  const base=progress<3?9+progress*2:progress<13?16+progress:30+(progress%5);
  let best;
  for(let attempt=0;attempt<31;attempt++){
    const entry=candidate(base,Math.imul(id,74747)+attempt*1717);
    if(!entry)continue;
    const old=entry.level;
    const result=replay(old,entry.route);
    if(!result.won)continue;
    const lane=old.lanes[0];
    const indexes=new Map(lane.map((p,i)=>[p.id,i]));
    const events=result.history.flatMap(step=>step.events.filter(e=>e.type==='board'));
    const possible=[];
    for(let i=0;i<events.length-1;i++){
      const a=events[i],b=events[i+1],at=indexes.get(a.id);
      if(a.car===b.car&&at+1===indexes.get(b.id))possible.push(at);
    }
    const selected=new Set();
    const flags=new Map();
    const spread=possible.length?attempt%possible.length:0;
    const ordered=progress<3?possible:[...possible.slice(spread),...possible.slice(0,spread)];
    for(const p of ordered){
      if(selected.has(p)||selected.has(p+1))continue;
      const key='p'+p;
      flags.set(p,key);flags.set(p+1,key);selected.add(p);selected.add(p+1);
      if(flags.size>=2*Math.min(9,2+Math.floor(progress/3)))break;
    }
    if(flags.size<2)continue;
    const level={...old,id,title:names[id-101],theme:1,pilot:true,type:progress<2?'tutorial':id%5===0?'rush_boss':'standard',
      cue:progress<2?'先看双人票，给同行的乘客留两个空座。':id%5===0?'泊位紧张，先把能一起上车的乘客送走。':'',
      lanes:[lane.map((p,i)=>flags.has(i)?{...p,pair:flags.get(i)}:p)]};
    if(!replay(level,entry.route).won)continue;
    const a=initial(old),b=initial(level);
    let changed=0;
    for(const car of legal(level,b)){
      const ordinary=solve(old,dispatch(old,a,car.id).state,4500);
      const together=solve(level,dispatch(level,b,car.id).state,4500);
      if(ordinary.result==='solved'&&together.result==='unsolved')changed++;
    }
    const rank=changed*6+flags.size*.12-Math.abs(old.vehicles.length-(progress<4?6:9))*.2;
    if(!best||best.rank<rank)best={level,route:entry.route,changed,rank};
    if(changed>=2)break;
  }
  assert.ok(best,'No pair pilot for '+id);
  const {level,route,changed}=best;
  return {level,route,changed};
}

const entries=[firstStop(),...Array.from({length:19},(_,i)=>bestTrial(102+i))];
assert.ok(entries.some(e=>e.changed>0),'Pairs need to change an actual choice.');
for(const {level,route} of entries){
  validate(level);
  assert.ok(replay(level,route).won);
}
writeFileSync(new URL('pilot.json',import.meta.url),JSON.stringify(entries));
console.log(entries.map(e=>e.level.id+' '+e.level.title+' · '+e.changed+' opening changes').join('\n'));
