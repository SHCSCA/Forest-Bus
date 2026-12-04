export const colors = ['red', 'blue', 'yellow', 'green', 'purple'];
export const directions = {up:[0,-1], right:[1,0], down:[0,1], left:[-1,0]};
export const chapters = [
  {first:1, last:10, clock:'06:10', title:'晨雾草甸', look:'dawn', voice:'morning'},
  {first:11, last:25, clock:'08:05', title:'溪畔码头', look:'morning', voice:'green'},
  {first:26, last:45, clock:'12:18', title:'岔口松林', look:'noon', voice:'garage'},
  {first:46, last:70, clock:'17:55', title:'晚霞果园', look:'sunset', voice:'rush'},
  {first:71, last:100, clock:'19:40', title:'星夜总站', look:'night', voice:'night'}
];
export const regularStops=100;
export const pilotFirst=101;
export function chapterOf(id) {
  const index=chapters.findIndex(c=>id<=c.last);
  return index<0?chapters.length-1:index;
}

const indexed = new WeakMap();
function details(level) {
  let index = indexed.get(level);
  if (index) return index;
  const cars = new Map(level.vehicles.map(car => [car.id, car]));
  const stock = level.garages.map(({x,y,dir,stock},garage) => stock.map(data=>{
    const car={...data,x,y,dir,garage};
    cars.set(car.id,car);
    return car;
  }));
  const passengers = new Map(level.lanes.flat().map(p => [p.id,p]));
  index={cars,stock,passengers};
  indexed.set(level,index);
  return index;
}
export function vehicle(level,id) { return details(level).cars.get(id); }
export function passenger(level,id) { return details(level).passengers.get(id); }
export function footprint(car) {
  const [dx,dy]=directions[car.dir];
  return car.cap===6 ? [[car.x,car.y],[car.x-dx,car.y-dy]] : [[car.x,car.y]];
}
export function activeCars(level,state) {
  const cars=level.vehicles.filter(car=>state.left.includes(car.id));
  for (let i=0;i<level.garages.length;i++) {
    const car=details(level).stock[i][state.stock[i]];
    if(car) cars.push(car);
  }
  return cars;
}
export function ray(level,car) {
  const [dx,dy] = directions[car.dir];
  let x=car.x+dx, y=car.y+dy;
  const cells = [];
  while (x>=0 && x<level.cols && y>=0 && y<level.rows) {
    cells.push([x,y]); x+=dx; y+=dy;
  }
  return cells;
}
export function isVehicleLocked(car,state) {
  return car.lockKey!==undefined && !state.unlockedKeys?.includes(car.lockKey);
}
function chainBlock(level,car) {
  return {cause:'lock',id:car.id,keyId:car.lockKey,
    keyCar:level.vehicles.find(other=>other.keyId===car.lockKey)?.id};
}
export function inspection(level,state,car,board=activeCars(level,state)) {
  if(isVehicleLocked(car,state))return chainBlock(level,car);
  if (car.gate !== undefined && !state.gates[car.gate]) return {cause:'gate',id:car.id};
  const path=ray(level,car);
  for(const [x,y] of path) {
    const hit=board.find(other=>other.id!==car.id && (other.x===x&&other.y===y ||
      other.cap===6 && footprint(other).some(([cx,cy])=>cx===x&&cy===y)));
    if(hit) return {cause:'vehicle',id:hit.id,x,y};
  }
  return null;
}
export function legal(level,state) {
  if(!state.bays.includes(null)) return [];
  const board=activeCars(level,state);
  return board.filter(car=>!inspection(level,state,car,board));
}
export function headsShown(state,side) { return state.lanes[side].slice(0,state.lanes.length===2?4:8); }
export function waitingCount(state) { return state.lanes.reduce((n,lane)=>n+lane.length,0); }
export function initial(level) {
  const s={
    left:level.vehicles.map(x=>x.id),
    stock:level.garages.map(()=>0),
    bays:[null,null,null], lanes:level.lanes.map(l=>l.map(x=>x.id)), gates:[...level.gates],
    revealed:[], appeared:{}, prefer:0, serial:0, moves:0, streak:0, wave:false,
    waveEarned:false, vip:0, status:'playing', cause:null
  };
  if(level.vehicles.some(car=>car.keyId!==undefined))s.unlockedKeys=[];
  expose(level,s,[],false);
  outcome(level,s);
  return s;
}
function copy(s) {
  return {...s,left:[...s.left],stock:[...s.stock],bays:s.bays.map(b=>b&&{...b}),
    lanes:s.lanes.map(l=>[...l]),gates:[...s.gates],revealed:[...s.revealed],appeared:{...s.appeared},
    ...(s.unlockedKeys?{unlockedKeys:[...s.unlockedKeys]}:{})};
}
function expose(level,s,events,announce=true) {
  const board=activeCars(level,s);
  for(const car of board) {
    if (car.blind && !s.revealed.includes(car.id) && !inspection(level,s,car,board)) {
      s.revealed.push(car.id);
      if(announce) events.push({type:'reveal',car:car.id});
    }
  }
  markVisible(level,s);
}
function markVisible(level,s) {
  for(let side=0;side<s.lanes.length;side++) for(const id of headsShown(s,side)) {
    if(passenger(level,id).vip && s.appeared[id]===undefined) s.appeared[id]=s.moves;
  }
}
function outcome(level,s) {
  if(!waitingCount(s)) {s.status='won';s.cause=null;return;}
  s.cause=s.bays.every(Boolean)?'bays':legal(level,s).length===0?'yard':null;
  s.status=s.cause?'lost':'playing';
}
function settle(level,s,events) {
  const order=s.lanes.length===2 ? [s.prefer,1-s.prefer] : [0];
  while (true) {
    let candidate;
    for(const side of order) {
      const id=s.lanes[side][0];
      if(id===undefined) continue;
      const person=passenger(level,id);
      const group=person.pair===undefined ? [id] : s.lanes[side].slice(0,2);
      const matches=s.bays.map((b,slot)=>({b,slot}))
        .filter(({b})=>b&&vehicle(level,b.id).color===person.color&&vehicle(level,b.id).cap-b.load>=group.length)
        .sort((a,b)=>a.b.order-b.b.order);
      if(matches.length) {
        candidate={...matches[0],side,group};
        break;
      }
    }
    if(!candidate) break;
    const {b,slot,side,group}=candidate, car=vehicle(level,b.id);
    s.lanes[side].splice(0,group.length);
    for(const [index,id] of group.entries()){
      const person=passenger(level,id);
      const timely=Boolean(person.vip && s.moves-(s.appeared[id]??s.moves)<=5);
      b.load++;
      events.push({type:'board',car:b.id,slot,side,id,color:car.color,seat:b.load,cap:car.cap,vip:timely,
        ...(group.length===2?{pair:person.pair,pairIndex:index}:{})});
      if(timely)s.vip++;
    }
    if(b.load===car.cap) {
      events.push({type:'leave',car:b.id,slot,color:car.color,cap:car.cap});
      s.bays[slot]=null;
    }
    markVisible(level,s);
  }
}
function removeCar(level,s,car,events) {
  if(car.garage!==undefined) {
    s.stock[car.garage]++;
    const replacement=details(level).stock[car.garage][s.stock[car.garage]];
    if(replacement) events.push({type:'garage',car:replacement.id,garage:car.garage});
  } else {
    s.left=s.left.filter(id=>id!==car.id);
  }
}
function error(state,reason) { return {state,events:[],reason}; }
function finish(level,s,events,newCar=null) {
  settle(level,s,events);
  const leaves=events.filter(e=>e.type==='leave');
  if(newCar!==null) {
    const quick=leaves.some(e=>e.car===newCar);
    s.streak=quick?s.streak+1:0;
    const wave=s.streak>=3 || leaves.length>=3;
    if(wave&&!s.wave) events.push({type:'wave'});
    s.wave=wave;
    s.waveEarned ||= wave;
  }
  if(leaves.length>=2) events.push({type:'relay',count:leaves.length,slots:leaves.map(e=>e.slot)});
  outcome(level,s);
  return {state:s,events,reason:null};
}
export function dispatch(level,state,id,slot=state.bays.indexOf(null),options={}) {
  if(state.status==='won') return error(state,'closed');
  const board=activeCars(level,state);
  const car=board.find(item=>item.id===id);
  if(!car) return error(state,'missing');
  if(isVehicleLocked(car,state))return {state,events:[],reason:'lock',blocked:chainBlock(level,car)};
  if(!options.airlift) {
    const blocked=inspection(level,state,car,board);
    if(blocked) return {state,events:[],reason:blocked.cause,blocked};
  }
  if(slot<0 || state.bays[slot]!==null) return error(state,'bays');
  const before=new Set(board.filter(v=>!inspection(level,state,v,board)).map(v=>v.id));
  const s=copy(state);
  if(!options.airlift) s.moves++;
  if(s.lanes[options.side]) s.prefer=options.side;
  s.bays[slot]={id,load:0,order:++s.serial};
  const event={type:options.airlift?'airlift':'depart',car:id,slot,opened:[]};
  const events=[event];
  removeCar(level,s,car,events);
  if(car.keyId!==undefined && !s.unlockedKeys?.includes(car.keyId)) {
    s.unlockedKeys=[...(s.unlockedKeys??[]),car.keyId];
    const partner=level.vehicles.find(other=>other.lockKey===car.keyId);
    events.push({type:'unlockChain',keyId:car.keyId,car:car.id,lockedCar:partner?.id,slot});
  }
  if(s.gates.length && !options.airlift) {
    s.gates=s.gates.map(on=>!on);
    events.push({type:'gate',lights:[...s.gates]});
  }
  const next=activeCars(level,s);
  event.opened=next.filter(v=>!before.has(v.id) && !inspection(level,s,v,next)).map(v=>v.id);
  expose(level,s,events);
  return finish(level,s,events,id);
}
export function favor(level,state,side) {
  if(!state.lanes[side] || side===state.prefer || state.status==='won') return error(state,'none');
  const s=copy(state);
  s.prefer=side;
  return finish(level,s,[]);
}
export function openBay(level,state) {
  if(state.bays.length>=5 || state.status==='won') return error(state,'none');
  const s=copy(state);
  s.bays.push(null);
  return finish(level,s,[{type:'unlock',slot:s.bays.length-1}]);
}
export function undo(level,current,previous) {
  if(!previous) return error(current,'none');
  const s=copy(previous);
  while(s.bays.length<current.bays.length) s.bays.push(null);
  s.serial=Math.max(s.serial,current.serial);
  outcome(level,s);
  return {state:s,events:[{type:'undo'}],reason:null};
}
function regroup(level,state,kind) {
  if(state.status==='won') return error(state,'none');
  const target=state.bays.filter(Boolean).sort((a,b)=>b.load-a.load || a.order-b.order)[0];
  if(!target) return error(state,'none');
  const car=vehicle(level,target.id);
  const need=car.cap-target.load;
  const s=copy(state);
  const order=s.lanes.length===2?[s.prefer,1-s.prefer]:[0];
  const groups=[];
  for(const side of order) {
    const lane=s.lanes[side];
    for(let index=0;index<lane.length;){
      const person=passenger(level,lane[index]);
      const size=person.pair===undefined?1:2;
      if(person.color===car.color)groups.push(lane.slice(index,index+size));
      index+=size;
    }
  }
  const fills=Array(need+1).fill(null);
  fills[0]=[];
  for(const group of groups){
    for(let seats=need;seats>=group.length;seats--){
      if(!fills[seats]&&fills[seats-group.length])fills[seats]=[...fills[seats-group.length],...group];
    }
    if(fills[need])break;
  }
  const chosen=fills[need];
  if(!chosen)return error(state,'none');
  const selected=new Set(chosen);
  s.lanes=s.lanes.map(lane=>lane.filter(id=>!selected.has(id)));
  s.lanes[s.prefer].unshift(...chosen);
  const events=[{type:kind,car:target.id,lanes:s.lanes.map(l=>[...l])}];
  expose(level,s,events);
  return finish(level,s,events);
}
export function shuffleQueue(level,state) { return regroup(level,state,'shuffle'); }
export function magnet(level,state,id) {
  return state.bays.includes(null)
    ? dispatch(level,state,id,state.bays.indexOf(null),{airlift:true})
    : regroup(level,state,'magnet');
}

export function parkingDependencies(level) {
  const board=activeCars(level,{left:level.vehicles.map(car=>car.id),stock:level.garages.map(()=>0)});
  const cells=new Map(board.flatMap(car=>footprint(car).map(([x,y])=>[x+','+y,car.id])));
  return new Map(board.map(car=>[car.id,[...new Set(
    ray(level,car).map(([x,y])=>cells.get(x+','+y)).filter(id=>id!==undefined&&id!==car.id))]]));
}
export function escapeDepths(edges) {
  const depths=new Map(),visiting=new Set();
  function depth(id) {
    if(depths.has(id))return depths.get(id);
    if(visiting.has(id))throw Error('Parking dependency deadlock at '+id);
    visiting.add(id);
    const blockers=edges.get(id)??[];
    const steps=blockers.length?1+Math.max(...blockers.map(depth)):0;
    visiting.delete(id);
    depths.set(id,steps);
    return steps;
  }
  for(const id of edges.keys())depth(id);
  return depths;
}
function validateChains(level) {
  const carriers=new Map(),locked=new Map();
  for(const car of level.vehicles) {
    if(car.keyId!==undefined&&car.lockKey!==undefined)throw Error('A key carrier cannot be chained');
    for(const [id,group] of [[car.keyId,carriers],[car.lockKey,locked]]) {
      if(id===undefined)continue;
      if(![1,2].includes(id)||group.has(id))throw Error('Invalid or duplicate key/chain '+id);
      group.set(id,car.id);
    }
  }
  if(!carriers.size&&!locked.size)return;
  if(carriers.size!==locked.size)throw Error('Key and chain counts do not match');
  const edges=parkingDependencies(level),depths=escapeDepths(edges);
  for(const [keyId,carId] of carriers) {
    const chained=locked.get(keyId);
    if(!chained)throw Error('Missing chain for key '+keyId);
    if(depths.get(carId)>=depths.get(chained)||depths.get(carId)>2)
      throw Error('Key carrier must have a shallower escape path: '+keyId);
    edges.get(chained).push(carId);
  }
  escapeDepths(edges);
}
export function validate(level) {
  const occupied=new Set();
  const ids=new Set();
  const totals=Object.fromEntries(colors.map(c=>[c,0]));
  function register(car) {
    if(ids.has(car.id) || !colors.includes(car.color) || ![2,4,6].includes(car.cap)) throw Error('Vehicle '+car.id);
    ids.add(car.id);totals[car.color]+=car.cap;
  }
  function occupy(x,y) {
    const key=x+','+y;
    if(x<0||x>=level.cols||y<0||y>=level.rows||occupied.has(key)) throw Error('Parking overlap '+key);
    occupied.add(key);
  }
  for(const car of level.vehicles) {register(car);footprint(car).forEach(([x,y])=>occupy(x,y));}
  for(const garage of level.garages) {
    occupy(garage.x,garage.y);
    for(const car of garage.stock) {
      register(car);
      if(car.cap===6)throw Error('Garage cannot hold a double-decker');
      if(car.keyId!==undefined||car.lockKey!==undefined)throw Error('Chains belong on visible parked vehicles');
    }
  }
  const riders=level.lanes.flat();
  if(new Set(riders.map(p=>p.id)).size!==riders.length) throw Error('Passenger identity duplicated');
  const pairs=new Set();
  for(const lane of level.lanes)for(let i=0;i<lane.length;i++){
    const a=lane[i];
    if(a.pair===undefined)continue;
    const b=lane[++i];
    if(!b||b.pair!==a.pair||b.color!==a.color||pairs.has(a.pair))throw Error('Invalid passenger pair');
    pairs.add(a.pair);
  }
  for(const p of riders) totals[p.color]--;
  if(Object.values(totals).some(n=>n!==0)) throw Error('Color or capacity does not match queue');
  validateChains(level);
  return true;
}
