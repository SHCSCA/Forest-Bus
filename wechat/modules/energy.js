'use strict';

const coffeePrice = 80;
const rechargeMs = 900_000;
const roundMs = 180_000;

function coffeeState(raw, at) {
  const now = Math.max(0, Number(at) || 0);
  const count = Number.isInteger(raw?.count) ? Math.max(0, Math.min(5, raw.count)) : 5;
  const updatedAt = Number.isFinite(raw?.updatedAt) ? Math.max(0, Math.min(now, raw.updatedAt)) : now;
  const infiniteUntil = Math.max(0, Number(raw?.infiniteUntil) || 0);
  if (count === 5) return {count, updatedAt:now, infiniteUntil};
  const recovered = Math.floor((now - updatedAt) / rechargeMs);
  const next = Math.min(5, count + recovered);
  return {count:next, updatedAt:next === 5 ? now : updatedAt + recovered * rechargeMs, infiniteUntil};
}

function changeEnergy(raw, mode, at) {
  const value = coffeeState(raw, at);
  if (mode === 'spend') {
    if (value.infiniteUntil > at) return {ok:true,value};
    if (value.count === 0) return {ok:false,value};
    return {ok:true,value:{...value,count:value.count-1}};
  }
  if (mode === 'infinite') return {ok:true,value:{...value,infiniteUntil:at+rechargeMs}};
  if (mode === 'buy' || mode === 'reward') {
    if (value.count === 5) return {ok:false,value};
    const count = Math.min(5, value.count + (mode === 'reward' ? 3 : 1));
    return {ok:true,value:{...value,count,updatedAt:count===5?at:value.updatedAt}};
  }
  return {ok:false,value};
}

function timedService(level, daily, practice=false) {
  return !practice && (Boolean(daily) || level.id >= 15 && level.id % 5 === 0);
}

function freeRetry(level, practice=false) {
  return practice || level.id>=1 && level.id<=5;
}

function restoreTimer(data) {
  return {
    remaining:Number.isFinite(data?.remaining)?Math.max(0,Math.min(roundMs,data.remaining)):roundMs,
    extensions:Number.isInteger(data?.extensions)?Math.max(0,Math.min(2,data.extensions)):0
  };
}

module.exports={coffeePrice,rechargeMs,roundMs,coffeeState,changeEnergy,timedService,freeRetry,restoreTimer};
