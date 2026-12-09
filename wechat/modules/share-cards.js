'use strict';

function numberField(value,max){
  if(typeof value!=='string'||!/^\d{1,6}$/.test(value))return null;
  const n=Number(value);
  return n<=max?n:null;
}

function readShareCard(query,memories,levels){
  if(!query)return null;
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

function recordText(record){
  return record.stars+' 星 · '+record.uses+' 道具 · '+record.sec+' 秒';
}

function challengeResult(mine,target){
  const delta=mine.stars-target.stars||target.uses-mine.uses||target.sec-mine.sec;
  return delta>0?'打破了好友纪录':delta<0?'本次未超过好友':'追平了好友纪录';
}

module.exports={readShareCard,recordText,challengeResult};
