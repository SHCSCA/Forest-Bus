import {existsSync,readFileSync,renameSync,writeFileSync,mkdirSync} from 'node:fs';
import {candidate,certify,measure,replay,rng} from '../src/generator.mjs';
import {colors,initial,legal,vehicle} from '../src/core.mjs';

const pocket=new URL('levels.json',import.meta.url);
const reportPath=new URL('tune-31-results.json',import.meta.url);
const deck=JSON.parse(readFileSync(pocket));
const ids=[15,40,56,63,81,85,91,98];
const bounds={
  15:{late:[.60,1]},40:{greedy:[.15,.28]},56:{greedy:[.8,1]},
  63:{greedy:[.70,1]},81:{greedy:[.70,1]},85:{smart:[.55,1]},91:{greedy:[.70,.85]},98:{greedy:[.70,1]}
};
const soft={
  15:{greedy:[.15,.28],smart:[.55,.78],late:[.63,.9]},
  40:{greedy:[.17,.26],smart:[.55,.72],late:[.53,1]},
  56:{greedy:[.81,.98],smart:[.92,1],depth:[1,5]},
  63:{greedy:[.72,.87],smart:[.95,1],late:[.10,.40]},
  81:{greedy:[.72,.87],smart:[.95,1],late:[.10,.40]},
  85:{greedy:[.12,.32],smart:[.57,.75],late:[.61,1]},
  91:{greedy:[.72,.83],smart:[.95,1],late:[.10,.42]},
  98:{greedy:[.72,.87],smart:[.95,1],late:[.10,.40]}
};
const roles={
  tutorial:{greedy:[.85,1],smart:[1,1],late:[0,.10],opening:[.6,1],depth:[1,2]},
  flow:{greedy:[.70,.85],smart:[.95,1],late:[.15,.25],opening:[.6,1],depth:[1,2]},
  standard:{greedy:[.45,.65],smart:[.80,.92],late:[.45,.65],opening:[.3,.6],depth:[2,3]},
  rush_boss:{greedy:[.15,.28],smart:[.55,.72],late:[.65,1],opening:[.2,.4],depth:[3,5]}
};
function gap(x,[a,b]) {return Math.max(0,a-x,x-b);}
function passes(id,m) {return Object.entries(bounds[id]).every(([k,b])=>gap(m[k],b)<1e-8);}
function rank(id,m) {
  const weights={greedy:3.7,smart:2.7,late:1.7,depth:.09};
  return Object.entries(soft[id]).reduce((n,[k,b])=>n+weights[k]*gap(m[k],b),0);
}
function note(row){
  const m=row.metrics;
  const diagnostics={...m,opening:m.solvable/m.count};
  row.misses=Object.entries(roles[row.level.type]).filter(([k,b])=>gap(diagnostics[k],b)>1e-8).map(([k])=>k);
  if(row.level.type!=='tutorial'&&m.smart-m.greedy<.20)row.misses.push('delta');
  return row;
}
function readableLanes(row,seed,colorNoise) {
  const original=row.level;
  let state=initial(original);
  const proof=replay(original,row.route);
  if(!proof.won)return null;
  const choices=proof.history.map(turn=>{
    const available=legal(original,state).map(c=>c.id);
    state=turn.state;
    return available;
  });
  const random=rng(seed), assigned=new Map(), usage=colors.slice(0,original.colorCount).map(color=>({color,used:0}));
  const caps=new Map(row.route.map(id=>[id,vehicle(original,id).cap]));
  for(let i=row.route.length-1;i>=0;i--) {
    const id=row.route[i];
    const weights=new Map(usage.map(item=>[item.color,item.used*.25+random()*colorNoise]));
    for(const competitor of choices[i]) {
      const paint=assigned.get(competitor);
      if(paint)weights.set(paint,weights.get(paint)+(caps.get(competitor)===caps.get(id)?1.1:2.55));
    }
    const selected=usage.reduce((best,item)=>weights.get(item.color)<weights.get(best.color)?item:best);
    selected.used++;assigned.set(id,selected.color);
  }
  const level=structuredClone(original);
  for(const car of [...level.vehicles,...level.garages.flatMap(g=>g.stock)])car.color=assigned.get(car.id);
  const order=row.route.flatMap(id=>Array(caps.get(id)).fill(assigned.get(id)));
  let vip=false;
  for(const lane of level.lanes)for(const person of lane){
    delete person.vip;
    person.color=order[Number(person.id)];
    if(!vip&&person.color==='red'){person.vip=true;vip=true;}
  }
  return {...row,level};
}
const output=process.argv[2];
if(output==='--merge'){
  const state=[];
  for(const id of ids) {
    const {row,before,replicate,seed,variant}=JSON.parse(readFileSync(process.argv[3]+'/'+id+'.json','utf8'));
    if(!certify(row)||!passes(id,row.metrics))throw Error('3.1 target not verified: '+id);
    deck[id-1]=note(row);
    state.push({id,before,after:row.metrics,replicate,seed,variant});
  }
  const temp=new URL('levels.json.new',import.meta.url);
  writeFileSync(temp,JSON.stringify(deck));renameSync(temp,pocket);
  writeFileSync(reportPath,JSON.stringify(state,null,2)+'\n');
  console.log('Updated',state.map(x=>x.id).join(','));
} else {
  const id=Number(output),folder=process.argv[3], tries=Number(process.argv[4]??380);
  const start=Number(process.argv[5]??1158);
  if(!bounds[id]||!folder)throw Error('Provide an identified station and output directory');
  const oldReview=existsSync(reportPath)?JSON.parse(readFileSync(reportPath,'utf8')).find(r=>r.id===id):null;
  const before=oldReview?.before??deck[id-1].metrics;
  const recast=id===63||id===91;
  const candidates=[];
  for(let i=0;i<tries;i++){
    const seed=(id*51073+(start+i)*31781)|0;
    const variant=recast?{queueMix:0,blockWeight:.12+(i%13)*.05,stockRange:1+i%2,keepPair:i%3!==0}
      :[81,98,56].includes(id)?{queueMix:.12+(i%7)*.045}:null;
    const source=candidate(id,seed,variant);
    if(!source||!certify(source))continue;
    const options=recast?[.78,1.85,3.5,5.6].map(colorNoise=>({row:readableLanes(source,seed+colorNoise*1000,colorNoise),colorNoise})):[{row:source}];
    for(const {row,colorNoise} of options){
      if(!row)continue;
      const m=measure(row.level,52,24,id*971);
      const distance=Object.entries(bounds[id]).reduce((s,[k,b])=>s+gap(m[k],b),0);
      candidates.push({row,seed,variant:colorNoise?{...variant,colorNoise}:variant,score:distance*15+rank(id,m)});
    }
  }
  candidates.sort((a,b)=>a.score-b.score);
  let verified;
  for(const next of candidates.slice(0,90)) {
    const m=measure(next.row.level,200,100,id*971,true);
    if(!passes(id,m))continue;
    const replicate=measure(next.row.level,200,100,id*5029);
    const score=rank(id,m)+rank(id,replicate)+(passes(id,replicate)?0:.33);
    if(!verified||score<verified.score){
      verified={row:{...next.row,metrics:m,note:next.row.level.cue},before,replicate,seed:next.seed,variant:next.variant,score};
    }
    if(score<.003 && passes(id,replicate))break;
  }
  if(!verified)throw Error('No verified board at '+id+'; best candidates: '+candidates.slice(0,5).map(c=>c.seed+' ('+c.score.toFixed(2)+')').join(', '));
  mkdirSync(folder,{recursive:true});
  writeFileSync(folder+'/'+id+'.json',JSON.stringify(verified));
  console.log(id,JSON.stringify(verified.row.metrics),JSON.stringify(verified.replicate));
}
