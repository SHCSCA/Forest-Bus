import {writeFileSync} from 'node:fs';
import {candidate, certify, daily, measure, plan, trainingRelay} from '../src/generator.mjs';

const bands={
  tutorial:{greedy:[.85,1],smart:[1,1],late:[0,.10],opening:[.6,1],depth:[1,2]},
  flow:{greedy:[.70,.85],smart:[.95,1],late:[.15,.25],opening:[.6,1],depth:[1,2]},
  standard:{greedy:[.45,.65],smart:[.80,.92],late:[.45,.65],opening:[.3,.6],depth:[2,3]},
  rush_boss:{greedy:[.15,.28],smart:[.55,.72],late:[.65,1],opening:[.2,.4],depth:[3,5]}
};
function distance(v,[a,b]) { return v<a?a-v:v>b?v-b:0; }
function score(m,type) {
  const b=bands[type];
  return distance(m.greedy,b.greedy)*4+distance(m.smart,b.smart)*3
    +distance(m.late,b.late)*1.9+distance(m.depth,b.depth)*.13
    +(m.count?distance(m.solvable/m.count,b.opening)*.78:0)
    +(type==='tutorial'?0:Math.max(0,.20-(m.smart-m.greedy))*.6);
}
const rows=[];
const attempts=Number(process.argv[2]??24);
for(let id=1;id<=100;id++) {
  let winner;
  if(id===46) winner=trainingRelay();
  else {
    const valid=[];
    for(let i=0;i<attempts;i++) {
      const roll=candidate(id,Math.imul(id+647,40503)+53177*i);
      if(!roll||!certify(roll)) continue;
      const preview=measure(roll.level,24,10,id*13+i);
      valid.push({...roll,rank:score(preview,plan(id).type)});
    }
    valid.sort((a,b)=>a.rank-b.rank);
    const finalists=valid.slice(0,10);
    for(const next of finalists) {
      const m=measure(next.level,64,28,id*169,true);
      const grade=score(m,next.level.type);
      if(!winner||grade<winner.grade)winner={...next,grade};
    }
  }
  if(!winner) throw Error('Could not produce '+id);
  const metrics=measure(winner.level,200,100,id*971,true);
  const bar=bands[winner.level.type];
  const misses=Object.keys(bar).filter(k=>distance(k==='opening'?metrics.solvable/metrics.count:metrics[k],bar[k])>1e-8);
  if(winner.level.type!=='tutorial'&&metrics.smart-metrics.greedy<.20)misses.push('delta');
  const note=winner.level.cue;
  rows.push({level:winner.level,route:winner.route,metrics,misses,note});
  process.stdout.write(id+' '+winner.level.type+' '+Math.round(metrics.greedy*100)+'/'+Math.round(metrics.smart*100)+'% · '+misses.join(',')+'\n');
}
const out=new URL('../production/levels.json',import.meta.url);
writeFileSync(out,JSON.stringify(rows));
console.log('Saved and replayed',rows.length,'levels.');
