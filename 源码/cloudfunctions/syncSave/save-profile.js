'use strict';
const {validDay}=require("./game-date.js");
const {decorItems, memories, supplies}=require("./catalog.js");
const {releaseConfig}=require("./release-config.js");




function copySave(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function bounded(value, max, fallback=0) {
  return Number.isSafeInteger(value) && value >= 0 && value <= max ? value : fallback;
}

function ids(input, predicate) {
  return [...new Set((Array.isArray(input)?input:[]).filter(predicate))].sort((a,b)=>a-b);
}

function normalizeProfile(raw={}, count=releaseConfig.totalStops) {
  const data=raw||{};
  const cleared=ids(data.cleared,n=>Number.isInteger(n)&&n>0&&n<=count);
  const owned=ids(data.owned,n=>Number.isInteger(n)&&n>0&&n<=decorItems.length);
  const memoryStops=memories.map(item=>item[0]);
  const next=Math.min(count,Math.max(1,bounded(data.next,count),...cleared.map(n=>n+1)));
  const tools=Object.fromEntries(Object.keys(supplies).map(k=>[k,bounded(data.supplies?.[k],10000)]));
  const counts={};
  for(const [key,item] of Object.entries(supplies)) if(data.exchange?.counts?.[key]) {
    counts[key]=bounded(data.exchange.counts[key],item.limit);
  }
  const bonuses={};
  for(const [id,value] of Object.entries(data.bonuses||{})) {
    if(/^(?:s\d{1,3}|d20\d{2}-\d{2}-\d{2})$/.test(id) && Number.isSafeInteger(value) && value>=0 && value<=250) bonuses[id]=value;
  }
  return {next,tickets:bounded(data.tickets,10000000),cleared,owned,
    days:[...new Set((Array.isArray(data.days)?data.days:[]).filter(validDay))].sort(),
    undoVoucher:data.undoVoucher===true, seen:ids(data.seen,n=>Number.isInteger(n)&&n>0&&n<=count),
    adAt:bounded(data.adAt,Number.MAX_SAFE_INTEGER),normalWins:Math.max(cleared.length,bounded(data.normalWins,count)),
    streak:bounded(data.streak,Number.MAX_SAFE_INTEGER),memories:ids(data.memories,n=>memoryStops.includes(n)),
    supplies:tools,exchange:{day:validDay(data.exchange?.day)?data.exchange.day:'',counts},
    garden:bounded(data.garden,Math.ceil(decorItems.length/7)-1),bonuses};
}

function mergeLegacyAssets(target, legacy) {
  for(const key of ['cleared','owned','memories','seen','days']) {
    target[key]=[...new Set([...target[key],...legacy[key]])];
    if(key==='days') target[key].sort(); else target[key].sort((a,b)=>a-b);
  }
  target.next=Math.max(target.next,legacy.next);
  target.normalWins=Math.max(target.normalWins,target.cleared.length);
}

function cleanSettings(value, audio=false) {
  if(!value||typeof value!=='object')return null;
  const out={};
  for(const key of audio?['music','fx','voice','calls']:['reduce','haptics']) {
    if(typeof value[key]==='boolean')out[key]=value[key];
  }
  if(audio&&Number.isFinite(value.volume))out.volume=Math.max(0,Math.min(1,value.volume));
  return out;
}


module.exports={copySave,bounded,normalizeProfile,mergeLegacyAssets,cleanSettings};
