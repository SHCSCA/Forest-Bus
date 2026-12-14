import {passenger,vehicle} from './core.mjs';

const refreshedStops=new Set([15,40,56,63,81,85,91,98]);
export function boardSignature(level) {
  let hash=2166136261;
  for(const char of JSON.stringify(level))hash=Math.imul(hash^char.charCodeAt(0),16777619);
  return hash.toString(36);
}

function matches(level,s) {
  if(!s || !Array.isArray(s.lanes) || s.lanes.length!==level.lanes.length ||
     !Number.isInteger(s.prefer) || s.prefer<0 || s.prefer>=s.lanes.length ||
     !Array.isArray(s.stock) || s.stock.length!==level.garages.length ||
     !Array.isArray(s.gates) || s.gates.length!==level.gates.length)return false;
  const validCars=Array.isArray(s.left)&&s.left.every(id=>level.vehicles.some(v=>v.id===id));
  if(!validCars||!s.stock.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=level.garages[i].stock.length))return false;
  if(!s.lanes.every(lane=>Array.isArray(lane)&&lane.every(id=>!!passenger(level,id))))return false;
  return Array.isArray(s.bays)&&s.bays.every(b=>{
    if(b===null)return true;
    const car=vehicle(level,b?.id);
    return car&&Number.isInteger(b.load)&&b.load>=0&&b.load<car.cap;
  });
}

export function levelForRun(level,run){
  // 第十二站仅调整了新盘的挂表位置，旧残局沿用开局时的贵宾身份。
  if(level.id!==12||run?.board!=='f26zvw')return level;
  const lanes=level.lanes.map(lane=>lane.map(person=>{
    const restored={...person};delete restored.vip;
    if(person.id==='36')restored.vip=true;
    return restored;
  }));
  return {...level,lanes};
}
export function compatibleRun(value,levels) {
  const base=value&&levels[value.id-1],level=base&&levelForRun(base,value);
  if(!level)return null;
  return matchBoard(value,level);
}

export function matchBoard(value,level) {
  if(value.restart || (value.board?value.board!==boardSignature(level):refreshedStops.has(value.id)) ||
      !matches(level,value.state))return {id:level.id,restart:true};
  return {...value,history:(value.history||[]).filter(step=>matches(level,step))};
}

