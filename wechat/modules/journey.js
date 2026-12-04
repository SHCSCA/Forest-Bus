'use strict';
const {releaseConfig}=require("./release-config.js");
const {passenger,vehicle,waitingCount}=require("./core.js");



function starsFor(uses){return uses===0?3:uses===1?2:1;}
function totalStars(profile){return Object.values(profile.stars||{}).reduce((sum,n)=>sum+n,0);}
function boxCount(profile){return Math.floor(totalStars(profile)/releaseConfig.starBox.step);}
function shareTitle(profile){
  return '我在《森林巴士站》'+(profile.streak?'拿下 '+profile.streak+' 连胜，':'')+'已通车 '+profile.cleared.length+' 站（'+totalStars(profile)+' ★），敢来接管早高峰吗？';
}
function journeyStats(level,state,stored){
  return {uses:Math.max(stored?.uses||0,state.bays.length-3),maxRelay:Math.max(stored?.maxRelay||0,state.streak||0),
    totalBoarded:level.lanes.reduce((n,l)=>n+l.length,0)-waitingCount(state)};
}
function lastBayCrisis(level,state){
  if(state.status!=='playing'||state.bays.filter(b=>b===null).length!==1)return false;
  return !state.lanes.some(lane=>{
    const head=passenger(level,lane[0]);
    if(!head)return false;
    return state.bays.some(b=>{
      if(!b)return false;
      const car=vehicle(level,b.id),remaining=car.cap-b.load;
      if(car.color!==head.color||remaining>lane.length)return false;
      for(let i=0;i<remaining;i++)if(passenger(level,lane[i]).color!==car.color)return false;
      return passenger(level,lane[remaining-1]).pair===undefined||
        (remaining>1&&passenger(level,lane[remaining-2]).pair===passenger(level,lane[remaining-1]).pair);
    });
  });
}

module.exports={starsFor,totalStars,boxCount,shareTitle,journeyStats,lastBayCrisis};
