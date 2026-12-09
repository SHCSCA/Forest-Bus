'use strict';
const {bossStops, decorItems, memories, supplies, vipLimits}=require("./catalog.js");
const {boxCount,starsFor,totalStars}=require("./journey.js");
const {bounded,unlockEarnedSkins}=require("./save-profile.js");
const {dayKey, validDay}=require("./game-date.js");
const {releaseConfig}=require("./release-config.js");
const {blueprintCount,landmarkReady,stationEffects,worldAvailable}=require("./station.js");
const {decorAtStation,equippedInSlot,stationDecorPlace}=require("./station-decor.js");
const {changeEnergy,coffeePrice}=require("./energy.js");
const {findSkin,setWorn,skinStatus}=require("./skins.js");










const memoryStops=new Set(memories.map(item=>item[0]));
const bossSet=new Set(bossStops);
const accepted={ok:true};
const already={ok:true,duplicate:true,reward:0};
const refused={ok:false};

function finish(p,op,count) {
  const daily=op.kind==='daily';
  const id=op.id;
  if(daily ? !validDay(op.day)||op.day>dayKey() : !(Number.isSafeInteger(id)&&id>=1&&id<=Math.min(count,p.next)))return refused;
  if(daily&&p.days.includes(op.day))return already;
  if(!daily){
    const rating=starsFor(bounded(op.uses,Number.MAX_SAFE_INTEGER));
    if(p.cleared.includes(id)){
      if(p.stars[id]>=rating)return already;
      p.stars[id]=rating;unlockEarnedSkins(p);return {ok:true,reward:0};
    }
    p.stars[id]=rating;
  }
  const base=!daily&&bossSet.has(id)?60:20;
  const vip=bounded(op.vip,daily?2:Number(vipLimits[id-1]||0));
  let reward=base+vip*10+(op.wave===true?Math.floor(base*.2):0);
  let blueprint=0;
  if(daily)p.days.push(op.day);
  else {
    if(p.streak>=3)reward+=10;
    reward+=Math.floor(reward*Math.min(5,Math.floor(p.owned.length/5))*.05);
    const before=blueprintCount(p.cleared);
    p.cleared.push(id);p.next=Math.max(p.next,Math.min(count,id+1));
    blueprint=blueprintCount(p.cleared)-before;
    p.blueprints+=blueprint;
    p.normalWins++;p.streak=Math.min(Number.MAX_SAFE_INTEGER,p.streak+1);
    if(id===3)p.undoVoucher=true;
    unlockEarnedSkins(p);
  }
  p.bonuses[daily?'d'+op.day:'s'+id]=reward;
  p.tickets+=reward;
  return {ok:true,reward,blueprint};
}

function placeDecoration(profile,place,on){
  if(place.slot==='lake_blossom'){profile.lakeBlossom=on;return;}
  if(place.slot==='lake_deck')profile.lakeParasol=on&&place.id===2;
  const remaining=profile.placedDecor.filter(id=>stationDecorPlace(id)?.slot!==place.slot);
  profile.placedDecor=on&&!(place.id===2&&place.world===1)?[...remaining,place.id]:remaining;
}

function applySaveEvent(p,op,count=releaseConfig.totalStops) {
  switch(op.kind) {
    case 'recommendPrompt': {
      const rec=p.recommend;
      if(rec.done||rec.promptCount>=3||!bounded(op.at,Number.MAX_SAFE_INTEGER)||
        rec.promptCount>0&&(op.at-rec.lastPromptAt<604800000||p.cleared.length-rec.lastPromptClears<15))return refused;
      rec.lastPromptAt=op.at;
      rec.lastPromptClears=p.cleared.length;
      rec.promptCount++;
      return accepted;
    }
    case 'recommendDone':
      if(p.recommend.done)return already;
      p.recommend.done=true;
      return accepted;
    case 'win': case 'daily': return finish(p,op,count);
    case 'memory': {
      if(!memoryStops.has(op.id)||!p.cleared.includes(op.id))return refused;
      if(p.memories.includes(op.id))return already;
      const reward=op.id===100?150:60;
      p.tickets+=reward;p.memories.push(op.id);
      if(op.id===100)p.supplies.magnet++;
      return {ok:true,reward};
    }
    case 'decor': {
      if(!Number.isInteger(op.id)||!decorItems[op.id-1]||!decorAtStation(op.id,p.activeWorld))return refused;
      if(p.owned.includes(op.id))return already;
      const cost=decorItems[op.id-1][1];
      if(p.tickets<cost||(op.id===15&&!p.cleared.includes(100)))return refused;
      p.tickets-=cost;p.owned.push(op.id);p.garden=Math.floor((op.id-1)/7);
      const place=stationDecorPlace(op.id,p.activeWorld);
      placeDecoration(p,place,true);
      return accepted;
    }
    case 'placeDecor': {
      const place=stationDecorPlace(op.id,p.activeWorld);
      if(!place||!decorAtStation(op.id,p.activeWorld)||!p.owned.includes(op.id)||typeof op.placed!=='boolean')return refused;
      if((equippedInSlot(p,place.slot)===op.id)===op.placed)return already;
      placeDecoration(p,place,op.placed);
      return accepted;
    }
    case 'exchange': {
      if(!Object.prototype.hasOwnProperty.call(supplies,op.key)||!validDay(op.day)||op.day>dayKey()||op.day<p.exchange.day)return refused;
      const item=supplies[op.key];
      const used=op.day===p.exchange.day?p.exchange.counts[op.key]||0:0;
      if(used>=item.limit||p.tickets<item.price)return refused;
      if(p.exchange.day!==op.day)p.exchange={day:op.day,counts:{}};
      p.exchange.counts[op.key]=used+1;p.tickets-=item.price;p.supplies[op.key]++;
      return accepted;
    }
    case 'use': {
      if(!Object.prototype.hasOwnProperty.call(supplies,op.key))return refused;
      if(op.key==='undo'&&p.undoVoucher)p.undoVoucher=false;
      else if(p.supplies[op.key]>0)p.supplies[op.key]--;
      else return refused;
      return accepted;
    }
    case 'double': {
      if(!Object.prototype.hasOwnProperty.call(p.bonuses,op.key))return refused;
      if(!p.bonuses[op.key])return already;
      p.tickets+=p.bonuses[op.key];p.bonuses[op.key]=0;
      return accepted;
    }
    case 'starBox': {
      if(op.index!==p.starBoxes+1||op.index>boxCount(p))return refused;
      p.starBoxes=op.index;p.tickets+=releaseConfig.starBox.tickets;p.supplies.undo+=releaseConfig.starBox.undo;
      return {ok:true,reward:releaseConfig.starBox.tickets};
    }
    case 'mechanic':
      if(!Number.isInteger(op.id)||op.id<1||op.id>count)return refused;
      if(!p.seenMechanics.includes(op.id))p.seenMechanics.push(op.id);
      return accepted;
    case 'seen':
      if(!Number.isInteger(op.id)||op.id<1||op.id>count)return refused;
      if(!p.seen.includes(op.id))p.seen.push(op.id);
      return accepted;
    case 'garden':
      if(!Number.isInteger(op.id)||op.id<0||op.id>Math.floor((decorItems.length-1)/7))return refused;
      p.garden=op.id;return accepted;
    case 'worldSelect':
      if(!worldAvailable(p,op.id))return refused;
      if(p.activeWorld===op.id)return already;
      p.activeWorld=op.id;return accepted;
    case 'worldBuild': {
      const world=p.activeWorld;
      if(!worldAvailable(p,world)||!landmarkReady(p,world,op.id))return refused;
      const built=p.builtLandmarks['world'+world];
      if(built.includes(op.id))return already;
      if(!p.blueprints)return refused;
      p.blueprints--;
      built.push(op.id);
      return accepted;
    }
    case 'worldEffect': {
      const effect=stationEffects.find(item=>item.id===op.id);
      if(!effect)return refused;
      if(!p.worldFxOwned.includes(effect.id)){
        if(totalStars(p)<effect.stars||p.tickets<effect.tickets)return refused;
        p.tickets-=effect.tickets;
        p.worldFxOwned.push(effect.id);
      }
      const index=p.worldFx.indexOf(effect.id);
      if(index===-1)p.worldFx.push(effect.id);
      else p.worldFx.splice(index,1);
      return accepted;
    }
    case 'energy': {
      if(!Number.isSafeInteger(op.at)||op.at<0||(op.mode==='buy'&&p.tickets<coffeePrice))return refused;
      const result=changeEnergy(p.energy,op.mode,op.at);
      if(!result.ok)return refused;
      if(op.mode==='buy')p.tickets-=coffeePrice;
      p.energy=result.value;
      return accepted;
    }
    case 'adWatch':
      p.adWatchTotal=Math.min(Number.MAX_SAFE_INTEGER,p.adWatchTotal+1);
      unlockEarnedSkins(p);return accepted;
    case 'skin': {
      if(op.mode==='equip'&&op.id===''){
        p.skins.equippedByColor={};return accepted;
      }
      const skin=findSkin(op.id);
      if(!skin)return refused;
      if(op.mode==='remove'){
        setWorn(p.skins.equippedByColor,skin,false);return accepted;
      }
      if(!['equip','buy'].includes(op.mode))return refused;
      const status=skinStatus(p,skin.id);
      if(!status.available){
        if(op.mode!=='buy'||!status.price||p.tickets<status.price)return refused;
        p.tickets-=status.price;
      }
      if(!status.owned)p.skins.unlocked.push(skin.id);
      setWorn(p.skins.equippedByColor,skin,true);
      return accepted;
    }
    case 'resetStreak':p.streak=0;return accepted;
    case 'adTime':p.adAt=Math.max(p.adAt,bounded(op.at,Date.now()+300000));return accepted;
    default:return refused;
  }
}


module.exports={applySaveEvent};
