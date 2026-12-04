import fs from 'node:fs';
import {candidate,certify,measure} from '../src/generator.mjs';
const output=new URL('levels.json',import.meta.url);
const deck=JSON.parse(fs.readFileSync(output));
const targets={
 tutorial:{greedy:[.85,1],smart:[1,1],late:[0,.10],opening:[.6,1],depth:[1,2]},
 flow:{greedy:[.70,.85],smart:[.95,1],late:[.15,.25],opening:[.6,1],depth:[1,2]},
 standard:{greedy:[.45,.65],smart:[.80,.92],late:[.45,.65],opening:[.3,.6],depth:[2,3]},
 rush_boss:{greedy:[.15,.28],smart:[.55,.72],late:[.65,1],opening:[.2,.4],depth:[3,5]}
};
function compare(r) {
 const {metrics:m,level:l}=r;
 const miss=[];
 let grade=0;
 for(const [k,[a,b]] of Object.entries(targets[l.type])){
  if(k==='opening'&&!m.count)continue;
  const v=k==='opening'?m.solvable/m.count:m[k];
  const d=Math.max(a-v,v-b,0);
  if(d>1e-8)miss.push(k);
  grade+=d*({greedy:5,smart:4,late:2,opening:1.05,depth:.12}[k]);
 }
 if(l.type!=='tutorial'&&m.smart-m.greedy<.20){miss.push('delta');grade+=(.20-m.smart+m.greedy)*.6;}
 return {miss,grade};
}
for(const id of [4,5,7,8,9,10,11,16,56,61,100]){
 const original=deck[id-1];
 let best=original,bestScore=compare(best).grade;
 for(let i=0;i<210;i++) {
  const r=candidate(id,id*57681+(i+731)*39147);
  if(!r||!certify(r))continue;
  r.metrics=measure(r.level,45,21,id*971);
  // An exact branch count is cheap relative to a full final bot run.
  if(compare(r).grade>=bestScore+.04)continue;
  r.metrics=measure(r.level,200,100,id*971,true);
  const c=compare(r);
  if(c.grade<bestScore-1e-6){r.misses=c.miss;r.note=r.level.cue;best=r;bestScore=c.grade;}
  if(!best.misses.length)break;
 }
 deck[id-1]=best;
 console.log(id,best!==original,best.metrics.greedy,best.metrics.smart,best.metrics.late,best.misses.join(','));
}
const temporary=new URL('levels.json.new',import.meta.url);
fs.writeFileSync(temporary,JSON.stringify(deck));fs.renameSync(temporary,output);
