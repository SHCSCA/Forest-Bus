import {dayKey,validDay} from './game-date.mjs';

function numberField(value,max){
  if(typeof value!=='string'||!/^\d{1,6}$/.test(value))return null;
  const n=Number(value);
  return n<=max?n:null;
}

export function readShareCard(query,memories,levels){
  if(!query)return null;
  if(query.from==='hand'||query.puzzle!==undefined){
    const id=numberField(query.puzzle,101);
    if(!id||String(id)!==query.puzzle||query.from!=='hand'||query.v!=='1'||
      ['stop','pk','day','memory','stars','uses','sec'].some(k=>query[k]!==undefined))return null;
    return {type:'hand',id};
  }
  if(query.from==='daily'){
    const {day}=query;
    if(query.v!=='1'||!validDay(day)||day>dayKey()||
       ['memory','pk','stop','stars','uses','sec'].some(k=>query[k]!==undefined))return null;
    return {type:'daily',day};
  }
  if(query.memory!==undefined){
    const index=memories.findIndex(([id])=>id===numberField(query.memory,levels.length));
    return index<0?null:{type:'memory',index};
  }
  const stop=numberField(query.stop,levels.length);
  if(!stop||levels[stop-1]?.id!==stop)return null;
  if(query.from==='station'&&query.pk===undefined)return {type:'station',stop};
  if(query.pk!=='1')return null;
  const stars=numberField(query.stars,3);
  const uses=numberField(query.uses,999999),sec=numberField(query.sec,999999);
  if(!stars||uses===null||sec===null)return null;
  return {type:'pk',stop,stars,uses,sec};
}

export function recordText(record){
  return record.stars+' 星 · '+record.uses+' 道具 · '+record.sec+' 秒';
}

export function challengeResult(mine,target){
  const delta=mine.stars-target.stars||target.uses-mine.uses||target.sec-mine.sec;
  return delta>0?'打破了好友纪录':delta<0?'本次未超过好友':'追平了好友纪录';
}
