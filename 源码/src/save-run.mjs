import {releaseConfig} from './release-config.mjs';
import {restoreTimer} from './energy.mjs';
import {validDay} from './game-date.mjs';

export function storageBytes(value) {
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

export function cleanRun(run, count=releaseConfig.totalStops) {
  if(!run||!Number.isInteger(run.id)||run.id<1||run.id>count)return null;
  if(run.restart)return {id:run.id,restart:true};
  return cleanBoard(run,releaseConfig.runBytes);
}

// 每日盘独立于 1–200 站的主线续玩槽。只留一局，并为主线及伙伴奖励留出空间。
export function cleanDailyRun(run) {
  if(run?.id!==0||!validDay(run.day)||!run.board||!Number.isFinite(run.timer?.remaining))return null;
  const board=cleanBoard(run,80_000);
  return board&&{...board,day:run.day};
}

function cleanBoard(run,limit) {
  if(!validState(run.state))return null;
  const data={id:run.id,board:typeof run.board==='string'?run.board:undefined,state:run.state,
    history:(Array.isArray(run.history)?run.history:[]).slice(-releaseConfig.historyLimit).filter(validState),
    stats:Object.fromEntries(['uses','maxRelay','totalBoarded'].map(key=>[key,Number.isSafeInteger(run.stats?.[key])&&run.stats[key]>=0?run.stats[key]:0])),
    timestamp:Number.isSafeInteger(run.timestamp)?run.timestamp:0};
  if(run.timer&&Number.isFinite(run.timer.remaining))data.timer=restoreTimer(run.timer);
  if(Number.isSafeInteger(run.stats?.elapsedMs)&&run.stats.elapsedMs>=0)data.stats.elapsedMs=run.stats.elapsedMs;
  while(data.history.length && storageBytes(data)>limit)data.history.shift();
  return storageBytes(data)<=limit?data:null;
}
