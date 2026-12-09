import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {activeCars, dispatch, favor, initial, legal, magnet, openBay, passenger, shuffleQueue, undo, validate, vehicle} from '../src/core.mjs';
import {daily, replay, solve} from '../src/generator.mjs';
import {decodeLevel, encodeLevel, lazyLevels} from '../src/codec.mjs';
import {normalizeProfile} from '../src/save-profile.mjs';
import {applySaveEvent} from '../src/save-economy.mjs';

const week=7*24*60*60*1000,initialPrompt=2*week;
let player=normalizeProfile({cleared:[1,2,3]});
const prompt=at=>applySaveEvent(player,{kind:'recommendPrompt',at}).ok;
assert.equal(prompt(initialPrompt),true);
assert.equal(prompt(initialPrompt+week),false,'A week alone is insufficient');
player.cleared=Array.from({length:18},(_,i)=>i+1);
assert.equal(prompt(initialPrompt+week-1),false,'Fifteen new stops alone are insufficient');
assert.equal(prompt(initialPrompt+week),true);
player=normalizeProfile(JSON.parse(JSON.stringify(player)));
player.cleared=Array.from({length:33},(_,i)=>i+1);
assert.equal(prompt(initialPrompt+2*week),true);
player.cleared=Array.from({length:48},(_,i)=>i+1);
assert.equal(prompt(initialPrompt+3*week),false,'Lifetime cap');
player=normalizeProfile({});
assert.equal(applySaveEvent(player,{kind:'recommendDone'}).ok,true);
assert.equal(prompt(initialPrompt),false,'Players who recommended are never prompted');
const pack=JSON.parse(readFileSync(new URL('levels.json',import.meta.url)));
const pairPilot=JSON.parse(readFileSync(new URL('pilot.json',import.meta.url)));
const line23=JSON.parse(readFileSync(new URL('line23.json',import.meta.url)));
assert.equal(pack.length,100);
assert.equal(pairPilot.length,20);
assert.equal(line23.length,80);
const originalLevels=[...pack,...pairPilot,...line23].map(row=>row.level);
assert.equal(createHash('sha256').update(JSON.stringify(originalLevels.slice(0,120))).digest('hex'),
  'a3e49cbfb9e4b13dcca3b935f801159596419b9dcc0fe5fb359a457286b8868d','3.3 save-compatible boards');
const rows=originalLevels.map(encodeLevel);
const lazy=lazyLevels(rows);
assert.equal(typeof Object.getOwnPropertyDescriptor(lazy,45).get,'function');
assert.equal(lazy[0].id,1);
assert.equal(typeof Object.getOwnPropertyDescriptor(lazy,45).get,'function');
for(const [i,level] of originalLevels.entries()) {
  assert.deepStrictEqual(decodeLevel(rows[i]),level);
  assert.strictEqual(JSON.stringify(lazy[i]),JSON.stringify(level),'legacy save signature at station '+level.id);
  assert.strictEqual(lazy[i],lazy[i]);
}
console.log('200 lossless round trips, first 120 save-signature bytes preserved. Level table '+
  Buffer.byteLength(JSON.stringify(originalLevels))+' -> '+Buffer.byteLength(JSON.stringify(rows))+' bytes.');
let checks=0, unknown=0;
for(const [i,{level,route,metrics}] of pack.entries()){
  assert.equal(level.id,i+1);
  validate(level);
  const result=replay(level,route);
  assert.ok(result.won,'No replay for '+level.id);
  assert.equal(result.history.filter(t=>t.reason).length,0);
  const riders=new Set(),leaves=[];
  for(const turn of result.history) {
    assert.equal(turn.state.bays.length,3);
    for(const e of turn.events) {
      if(e.type==='board') {
        assert.equal(passenger(level,e.id).color,vehicle(level,e.car).color);
        assert.ok(e.seat<=vehicle(level,e.car).cap);
        assert.ok(!riders.has(e.id));riders.add(e.id);
      }
      if(e.type==='leave')leaves.push(e.car);
    }
  }
  assert.equal(riders.size,level.lanes.flat().length);
  assert.equal(leaves.length,route.length);
  assert.ok(result.state.bays.every(b=>b===null));
  assert.equal(new Set(leaves).size,route.length);
  assert.ok(metrics.solvable>0);
  checks+=result.history.length;
  unknown+=metrics.unknown;
}
const rush=pack[45];
const seq=replay(rush.level,rush.route);
const chain=seq.history[2].events;
assert.equal(chain.filter(e=>e.type==='board').length,14);
assert.equal(chain.filter(e=>e.type==='leave').length,3);
assert.ok(chain.some(e=>e.type==='wave'));
assert.ok(seq.history[1].events.some(e=>e.type==='reveal'));
const one=initial(rush.level);
assert.equal(dispatch(rush.level,one,'3').reason,'vehicle');
const out=dispatch(rush.level,one,'1');
assert.equal(out.state.bays.filter(Boolean).length,1);
const undoOpen=undo(rush.level,openBay(rush.level,out.state).state,one).state;
assert.equal(undoOpen.bays.length,4);
assert.equal(undoOpen.lanes[0].length,one.lanes[0].length);
assert.deepEqual(undoOpen.gates,one.gates);
const shuffled=shuffleQueue(rush.level,out.state);
assert.ok(shuffled.events.some(e=>e.type==='leave'&&e.car==='1'));
const air=magnet(rush.level,one,'3');
assert.equal(air.events[0].type,'airlift');
assert.equal(dispatch(rush.level,one,'5').blocked.id,'3'); // #5 points through the double-decker's tail.
assert.equal(favor(pack[55].level,initial(pack[55].level),1).state.prefer,1);
assert.equal(pack[60].level.colorCount,5);
for(const day of ['2026-11-27','2026-11-28','2026-12-03']){
 const dayBoard=daily(day);
 validate(dayBoard);
 assert.equal(dayBoard.id,0);
 assert.deepEqual(dayBoard,daily(day));
 assert.equal(solve(dayBoard).result,'solved');
}
let pairBoards=0;
for(const [index,{level,route}] of pairPilot.entries()){
 assert.equal(level.id,101+index);
 validate(level);
 const walk=replay(level,route);
 assert.ok(walk.won&&walk.state.bays.length===3);
 for(const {events} of walk.history){
   for(const [i,event] of events.entries()){
     if(event.type!=='board'||event.pair===undefined||event.pairIndex)continue;
     const b=events[i+1];
     assert.equal(b?.type,'board');
     assert.equal(b.pair,event.pair);
     assert.equal(b.car,event.car);
     assert.equal(b.seat,event.seat+1);
     pairBoards++;
   }
 }
}
assert.ok(pairBoards>=20);
const wrongHint=pack[9].level;
const halfway=['4','1','5','6'].reduce((state,id)=>dispatch(wrongHint,state,id).state,initial(wrongHint));
assert.equal(solve(wrongHint,dispatch(wrongHint,halfway,'3').state).result,'unsolved');
assert.equal(solve(wrongHint,halfway).route[0].id,'8');
console.log('100/100 regular and 20/20 pair replays; '+checks+' regular legal dispatches, '+pairBoards+' simultaneous pair boardings. Geometry, tools, 14-rider chain, hint counterexample, and daily identity passed. '+unknown+' opener searches reached their cap.');

let boardPairs=0,chainPairs=0;
const scores={normal:[],peak:[]},unique=new Set();
for(const level of originalLevels.slice(0,120)) {
  unique.add(JSON.stringify([level.cols,level.rows,level.vehicles,level.garages,level.gates,level.lanes]));
}
for(const [i,{level,route,metrics}] of line23.entries()) {
  const station=i+121;
  const pairs=level.lanes.flat().filter(rider=>rider.pair!==undefined);
  assert.equal(level.id,station);
  assert.equal(level.line,station<=150?2:3);
  assert.equal(level.highPeak,station%5===0);
  assert.equal(level.type==='rush_boss',level.highPeak);
  if(level.highPeak)assert.ok(line23.slice(i-4,i).every(previous=>metrics.greedy<previous.metrics.greedy),
    'station '+station+' must test harder than its preceding four stations');
  const code=JSON.stringify([level.cols,level.rows,level.vehicles,level.garages,level.gates,level.lanes]);
  assert.ok(!unique.has(code),'reused board '+station);
  unique.add(code);
  scores[level.highPeak?'peak':'normal'].push(metrics.greedy);
  validate(level);
  const walk=replay(level,route);
  assert.equal(walk.won,true,'no three-bay solution at station '+station);
  const calculated=solve(level);
  assert.equal(calculated.result,'solved','solver failed at station '+station);
  assert.equal(replay(level,calculated.route).won,true);
  assert.ok(walk.state.bays.every(b=>b===null));
  assert.equal(walk.history.flatMap(step=>step.events).filter(e=>e.type==='leave').length,
    level.vehicles.length+level.garages.reduce((count,garage)=>count+garage.stock.length,0));
  assert.ok(walk.history.every(turn=>turn.state.bays.length===3));
  if(station<=150) {
    const paired=walk.history.flatMap(step=>step.events).filter(e=>e.type==='board'&&e.pair!==undefined);
    assert.ok(pairs.length>=6&&paired.length===pairs.length);
    assert.ok(paired.some(e=>e.cap===6),'no pair boards a double-decker');
    assert.ok(level.gates.length>0&&level.garages.length>0&&level.vehicles.some(car=>car.blind));
    boardPairs+=paired.length/2;
    continue;
  }
  const locked=level.vehicles.filter(car=>car.lockKey!==undefined);
  const start=initial(level), unlocks=walk.history.flatMap(step=>step.events).filter(e=>e.type==='unlockChain');
  assert.ok(locked.length>=1&&locked.length<=2);
  assert.equal(unlocks.length,locked.length);
  for(const car of locked) {
    const original=dispatch(level,start,car.id);
    assert.equal(original.reason,'lock');
    assert.equal(original.blocked.keyId,car.lockKey);
    assert.equal(magnet(level,start,car.id).reason,'lock');
    const event=unlocks.find(e=>e.keyId===car.lockKey);
    const carrier=vehicle(level,event?.car),when=walk.history.findIndex(step=>step.events.includes(event));
    assert.ok(carrier&&(carrier.cap===2||carrier.cap===4));
    assert.equal(event.lockedCar,car.id);
    assert.equal(original.blocked.keyCar,carrier.id);
    const previous=when>0?walk.history[when-1].state:start;
    assert.ok(!previous.unlockedKeys.includes(car.lockKey));
    const current=walk.history[when].state;
    assert.ok(current.unlockedKeys.includes(car.lockKey));
    assert.equal(dispatch(level,undo(level,current,previous).state,car.id).reason,'lock');
  }
  chainPairs+=locked.length;
}
const firstChain=line23[30],firstKey=firstChain.level.vehicles.find(car=>car.keyId===1);
assert.ok(firstChain.metrics.greedy>=.8,'station 151 onboarding must allow a greedy win');
assert.throws(()=>validate({...firstChain.level,vehicles:firstChain.level.vehicles.map(car=>{
  if(car.id!==firstKey.id)return car;
  const {keyId,...withoutKey}=car;
  return withoutKey;
})}),/Key and chain counts/);
const mean=items=>items.reduce((sum,x)=>sum+x,0)/items.length;
assert.ok(mean(scores.peak)<mean(scores.normal),'high-peak cohort must be harder');
console.log('80/80 new three-bay routes; '+boardPairs+' paired boardings across line 2; '+chainPairs+
  ' validated lock pairs across line 3. Station 151 greedy success '+(firstChain.metrics.greedy*100)+
  '%. Mean greedy win: other new stations '+mean(scores.normal).toFixed(3)+', high peaks '+mean(scores.peak).toFixed(3)+'.');
