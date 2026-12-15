import {validDay} from './game-date.mjs';
import {decorItems, memories, supplies} from './catalog.mjs';
import {releaseConfig} from './release-config.mjs';
import {normalizeStation} from './station.mjs';
import {decorInSlot,normalizePlacedDecor,stationDecorPlace} from './station-decor.mjs';
import {busSkins,equippedSlots,findSkin,skinStatus,validOneHand} from './skins.mjs';
import {cleanGrowth,cleanHearts} from './growth-model.mjs';
import {cleanDailyRun} from './save-run.mjs';

export function bounded(value, max, fallback=0) {
  return Number.isSafeInteger(value) && value >= 0 && value <= max ? value : fallback;
}

function ids(input, predicate) {
  return [...new Set((Array.isArray(input)?input:[]).filter(predicate))].sort((a,b)=>a-b);
}

export function unlockEarnedSkins(profile) {
  const unlocked=profile.skins.unlocked,start=unlocked.length;
  for(const skin of busSkins){
    const status=skinStatus(profile,skin.id);
    if(status.available&&!status.owned&&!status.choice)unlocked.push(skin.id);
  }
  return unlocked.slice(start);
}

export function normalizeProfile(raw={}, count=releaseConfig.totalStops) {
  const data=raw||{};
  const validStop=id=>Number.isInteger(id)&&id>0&&id<=count;
  const recordedClears=new Set(ids(data.cleared,validStop));
  const owned=ids(data.owned,n=>Number.isInteger(n)&&n>0&&n<=decorItems.length);
  const memoryStops=memories.map(item=>item[0]);
  const tools=Object.fromEntries(Object.keys(supplies).map(k=>[k,bounded(data.supplies?.[k],10000)]));
  const counts={};
  for(const [key,item] of Object.entries(supplies)) if(data.exchange?.counts?.[key]) {
    counts[key]=bounded(data.exchange.counts[key],item.limit);
  }
  const bonuses={};
  for(const [id,value] of Object.entries(data.bonuses||{})) {
    if(/^(?:s\d{1,3}|d20\d{2}-\d{2}-\d{2})$/.test(id) && Number.isSafeInteger(value) && value>=0 && value<=250) bonuses[id]=value;
  }
  // A main-line settlement is proof of a clear, including a bonus already doubled to zero.
  const settled=Object.keys(bonuses).filter(id=>/^s[1-9]\d{0,2}$/.test(id)).map(id=>Number(id.slice(1)));
  const cleared=ids([...recordedClears,...settled],validStop);
  const next=Math.min(count,Math.max(1,bounded(data.next,count),...cleared.map(n=>n+1)));
  const stars=Object.fromEntries(cleared.map(id=>{
    const rating=data.stars?.[id];
    return [id,[1,2,3].includes(rating)?rating:recordedClears.has(id)?3:1];
  }));
  const starBoxes=bounded(data.starBoxes,Math.floor(Object.values(stars).reduce((a,b)=>a+b,0)/releaseConfig.starBox.step));
  const seenMechanics=ids(data.seenMechanics,id=>Number.isInteger(id)&&id>=1&&id<=count);
  const sourceSkins=data.skins||{};
  const unlocked=['default',...new Set((Array.isArray(sourceSkins.unlocked)?sourceSkins.unlocked:[])
    .filter(findSkin))];
  const skins={unlocked,equippedByColor:equippedSlots(sourceSkins,unlocked)};
  const epoch=value=>bounded(value,Number.MAX_SAFE_INTEGER);
  const energy={count:bounded(data.energy?.count,5,5),updatedAt:epoch(data.energy?.updatedAt),infiniteUntil:epoch(data.energy?.infiniteUntil)};
  const placedDecor=normalizePlacedDecor(data.placedDecor,owned);
  const lakeParasol=owned.includes(2)&&!decorInSlot(placedDecor,'lake_deck')&&
    (typeof data.lakeParasol==='boolean'?data.lakeParasol:!Array.isArray(data.placedDecor)||placedDecor.includes(2));
  const lakeBlossom=owned.includes(25)&&(typeof data.lakeBlossom==='boolean'?data.lakeBlossom:placedDecor.includes(25));
  if(Array.isArray(data.placedDecor)&&typeof data.lakeBlossom!=='boolean'){
    // These three collectibles had no scene geometry in old saves.
    for(const id of [21,20,18]){
      const {slot}=stationDecorPlace(id);
      if(owned.includes(id)&&!(slot==='lake_deck'&&lakeParasol)&&!decorInSlot(placedDecor,slot))placedDecor.push(id);
    }
  }
  const slips=Array.isArray(data.slips)&&data.slips.length===3&&data.slips.every(n=>Number.isInteger(n)&&Math.abs(n)>=100000&&Math.abs(n)<1000000)
    &&new Set(data.slips.map(Math.abs)).size===3?[...data.slips]:[];
  const profile={schema:3,...normalizeStation(data,cleared),skins,energy,slips,oneHand:ids(data.oneHand,validOneHand),
    adWatchTotal:bounded(data.adWatchTotal,Number.MAX_SAFE_INTEGER),
    recommend:{done:data.recommend?.done===true,lastPromptAt:epoch(data.recommend?.lastPromptAt),
      promptCount:bounded(data.recommend?.promptCount,3),lastPromptClears:bounded(data.recommend?.lastPromptClears,count)},
    stars,starBoxes,seenMechanics,next,tickets:bounded(data.tickets,10000000),cleared,owned,placedDecor,lakeParasol,lakeBlossom,
    days:[...new Set((Array.isArray(data.days)?data.days:[]).filter(validDay))].sort(),
    undoVoucher:data.undoVoucher===true, seen:ids(data.seen,n=>Number.isInteger(n)&&n>0&&n<=count),
    adAt:bounded(data.adAt,Number.MAX_SAFE_INTEGER),normalWins:Math.max(cleared.length,bounded(data.normalWins,count)),
    streak:bounded(data.streak,Number.MAX_SAFE_INTEGER),memories:ids(data.memories,n=>memoryStops.includes(n)),
    supplies:tools,exchange:{day:validDay(data.exchange?.day)?data.exchange.day:'',counts},
    garden:bounded(data.garden,Math.ceil(decorItems.length/7)-1),bonuses};
  unlockEarnedSkins(profile);
  const growth=cleanGrowth(profile,data.growth);
  if(growth)profile.growth=growth;
  const hearts=cleanHearts(profile,data.hearts);
  if(hearts)profile.hearts=hearts;
  const paused=cleanDailyRun(data.dailyPause);
  if(paused)profile.dailyPause=paused;
  if(validDay(data.giftDay))profile.giftDay=data.giftDay;
  return profile;
}

export function cleanSettings(value, audio=false) {
  if(!value||typeof value!=='object')return null;
  const out={};
  for(const key of audio?['music','fx','voice','calls']:['reduce','haptics','dialectPromptSeen','seenRouteTip']) {
    if(typeof value[key]==='boolean')out[key]=value[key];
  }
  if(!audio&&['human','animal','dongbei'].includes(value.voiceStyle))out.voiceStyle=value.voiceStyle;
  if(audio)for(const key of ['volume','musicLevel','voiceLevel','fxLevel']){
    if(Number.isFinite(value[key]))out[key]=Math.max(0,Math.min(1,value[key]));
  }
  return out;
}

