'use strict';
const {releaseConfig}=require("./release-config.js");


function storageBytes(value) {
  const text=JSON.stringify(value);
  let size=0;
  for(const char of text) {
    const n=char.codePointAt(0);
    size+=n<128?1:n<2048?2:n<65536?3:4;
  }
  return size;
}

function validState(s) {
  return s&&['playing','lost','won'].includes(s.status)&&Number.isInteger(s.moves)&&s.moves>=0&&
    Array.isArray(s.left)&&Array.isArray(s.stock)&&Array.isArray(s.gates)&&Array.isArray(s.revealed)&&
    s.appeared&&typeof s.appeared==='object'&&Array.isArray(s.bays)&&s.bays.length>=3&&s.bays.length<=5&&
    Array.isArray(s.lanes)&&s.lanes.length>=1&&s.lanes.length<=2&&s.lanes.every(Array.isArray);
}

function cleanRun(run, count=releaseConfig.totalStops) {
  if(!run||!Number.isInteger(run.id)||run.id<1||run.id>count)return null;
  if(run.restart)return {id:run.id,restart:true};
  if(!validState(run.state))return null;
  const data={id:run.id,board:typeof run.board==='string'?run.board:undefined,state:run.state,
    history:(Array.isArray(run.history)?run.history:[]).slice(-releaseConfig.historyLimit).filter(validState),
    timestamp:Number.isSafeInteger(run.timestamp)?run.timestamp:0};
  while(data.history.length && storageBytes(data)>releaseConfig.runBytes)data.history.shift();
  return storageBytes(data)<=releaseConfig.runBytes?data:null;
}

function resolveRun(current,incoming,progress) {
  const viable=run=>run&&!progress.cleared.includes(run.id);
  if(!viable(incoming))return viable(current)?current:null;
  if(!viable(current))return incoming;
  if(incoming.id!==current.id)return incoming.id>current.id?incoming:current;
  if(incoming.board!==current.board)return current;
  return (incoming.state?.moves||0)>(current.state?.moves||0)?incoming:current;
}


module.exports={storageBytes,cleanRun,resolveRun};
