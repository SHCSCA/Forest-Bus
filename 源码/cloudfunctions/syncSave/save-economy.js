'use strict';
const {bossStops, decorItems, memories, supplies, vipLimits}=require("./catalog.js");
const {bounded}=require("./save-profile.js");
const {dayKey, validDay}=require("./game-date.js");
const {releaseConfig}=require("./release-config.js");





const memoryStops=new Set(memories.map(item=>item[0]));
const bossSet=new Set(bossStops);
const accepted={ok:true};
const already={ok:true,duplicate:true,reward:0};
const refused={ok:false};

function finish(p,op,count) {
  const daily=op.kind==='daily';
  const id=op.id;
  if(daily ? !validDay(op.day)||op.day>dayKey() : !(Number.isSafeInteger(id)&&id>=1&&id<=Math.min(count,p.next)))return refused;
  if(daily?p.days.includes(op.day):p.cleared.includes(id))return already;
  const base=!daily&&bossSet.has(id)?60:20;
  const vip=bounded(op.vip,daily?2:Number(vipLimits[id-1]||0));
  let reward=base+vip*10+(op.wave===true?Math.floor(base*.2):0);
  if(daily)p.days.push(op.day);
  else {
    if(p.streak>=3)reward+=10;
    reward+=Math.floor(reward*Math.min(5,Math.floor(p.owned.length/5))*.05);
    p.cleared.push(id);p.next=Math.max(p.next,Math.min(count,id+1));
    p.normalWins++;p.streak=Math.min(Number.MAX_SAFE_INTEGER,p.streak+1);
    if(id===3)p.undoVoucher=true;
  }
  p.bonuses[daily?'d'+op.day:'s'+id]=reward;
  p.tickets+=reward;
  return {ok:true,reward};
}

function applySaveEvent(p,op,count=releaseConfig.totalStops) {
  switch(op.kind) {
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
      if(!Number.isInteger(op.id)||!decorItems[op.id-1])return refused;
      if(p.owned.includes(op.id))return already;
      const cost=decorItems[op.id-1][1];
      if(p.tickets<cost||(op.id===15&&!p.cleared.includes(100)))return refused;
      p.tickets-=cost;p.owned.push(op.id);p.garden=Math.floor((op.id-1)/7);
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
    case 'seen':
      if(!Number.isInteger(op.id)||op.id<1||op.id>count)return refused;
      if(!p.seen.includes(op.id))p.seen.push(op.id);
      return accepted;
    case 'garden':
      if(!Number.isInteger(op.id)||op.id<0||op.id>Math.floor((decorItems.length-1)/7))return refused;
      p.garden=op.id;return accepted;
    case 'resetStreak':p.streak=0;return accepted;
    case 'adTime':p.adAt=Math.max(p.adAt,bounded(op.at,Date.now()+300000));return accepted;
    default:return refused;
  }
}


module.exports={applySaveEvent};
