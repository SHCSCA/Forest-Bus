import {bossStops, decorItems, memories, supplies, vipLimits} from './catalog.mjs';
import {boxCount,starsFor,totalStars} from './journey.mjs';
import {bounded,unlockEarnedSkins} from './save-profile.mjs';
import {dayKey, validDay} from './game-date.mjs';
import {releaseConfig} from './release-config.mjs';
import {blueprintCount,landmarkReady,stationEffects,worldAvailable} from './station.mjs';
import {decorAtStation,equippedInSlot,stationDecorPlace} from './station-decor.mjs';
import {changeEnergy,coffeePrice} from './energy.mjs';
import {findSkin,setWorn,skinStatus,validOneHand} from './skins.mjs';
import {growthView,recordWeek,resetHeartReady,wearHonor} from './growth-model.mjs';
import {cleanDailyRun} from './save-run.mjs';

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

function friendship(p,{kind,color,on}){
  const row=growthView(p).partners.find(a=>a.color===color);
  if(!row?.level)return refused;
  if(kind==='friendWear'){
    if(!row.skinOwned||typeof on!=='boolean')return refused;
    if(row.skinOn===on)return already;
    if(on)p.hearts.worn[color]=true;
    else delete p.hearts.worn[color];
    return accepted;
  }
  if(!row.claimable)return already;
  // 一次领齐这个伙伴的所有待领奖励。任一格装不下，保留整批到下次领取。
  const {claimed,level}=row,reward=claimed?0:20;
  const tools=['undo','shuffle','magnet','bay'].slice(Math.max(0,claimed-1),level-1);
  const item=p.tickets+reward>10000000?'tickets':tools.find(k=>p.supplies[k]>=10000);
  if(item)return {ok:false,full:true,item};
  p.tickets+=reward;
  for(const key of tools)p.supplies[key]++;
  p.hearts??={claimed:{},worn:{}};
  p.hearts.claimed[color]=level;
  return {ok:true,from:claimed+1,to:level,count:row.claimable,reward,skin:level===5};
}

export function applySaveEvent(p,op,count=releaseConfig.totalStops) {
  resetHeartReady(p);
  switch(op.kind) {
    case 'handGift': {
      // 今日答对后可任选一份。分享卡片只传题号，不能作为领奖凭证。
      if(!Number.isSafeInteger(op.at)||op.at<0||op.at>4102444799999||
         !validDay(op.day)||op.day!==dayKey(op.at)||!validOneHand(op.id)||!p.oneHand.includes(op.id))return refused;
      if(p.giftDay&&p.giftDay>=op.day)return already;
      if(op.item==='coffee'){
        const change=changeEnergy(p.energy,'thanks',op.at);
        if(!change.ok)return refused;
        p.energy=change.value;
      }else{
        if(!['undo','bay'].includes(op.item)||p.supplies[op.item]>=10000)return refused;
        p.supplies[op.item]++;
      }
      p.giftDay=op.day;
      return accepted;
    }
    case 'dailyPause': {
      if(op.clear){
        if(p.dailyPause?.day!==op.clear)return already;
        delete p.dailyPause;
      }else{
        const paused=cleanDailyRun(op.run);
        if(!paused)return refused;
        p.dailyPause=paused;
      }
      return accepted;
    }
    case 'heartClaim':case 'friendWear':return friendship(p,op);
    case 'honor':return wearHonor(p,op.on,op.tier);
    case 'weekReplay':return recordWeek(p,op,{ok:true,reward:0});
    case 'oneHand': {
      if(!validOneHand(op.id))return refused;
      if(p.oneHand.includes(op.id))return recordWeek(p,op,{...already,unlocked:[]});
      p.oneHand.push(op.id);
      p.oneHand.sort((a,b)=>a-b);
      return recordWeek(p,op,{ok:true,unlocked:unlockEarnedSkins(p)});
    }
    case 'slips': {
      if(p.slips.length)return already;
      // 三张互相独立的建议票。游戏不记录反馈正文，也不接入用户身份。
      for(let i=0;i<3;i++)p.slips.push(100000+300000*i+Math.floor(Math.random()*300000));
      return accepted;
    }
    case 'receipt': {
      if(typeof op.code!=='string'||!/^[1-9]\d{5}$/.test(op.code)||!Number.isSafeInteger(op.at)||op.at<0)return refused;
      // 仅用于单机小额答谢。回执匹配本机的一张票，负号标记已兑现。
      const n=100000+((Number(op.code)-100000)*72137+13579)%900000;
      const i=p.slips.indexOf(n);
      if(i<0)return p.slips.includes(-n)?already:refused;
      const next=changeEnergy(p.energy,'thanks',op.at);
      if(!next.ok)return {ok:false,full:true};
      p.slips[i]=-n;p.energy=next.value;
      return accepted;
    }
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
    case 'win': case 'daily': return recordWeek(p,op,finish(p,op,count));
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
      if(op.mode==='thanks'||!Number.isSafeInteger(op.at)||op.at<0||(op.mode==='buy'&&p.tickets<coffeePrice))return refused;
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

