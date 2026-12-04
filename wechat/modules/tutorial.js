'use strict';
const {releaseConfig}=require("./release-config.js");
const {activeCars,inspection,passenger}=require("./core.js");



const mechanicCards=releaseConfig.mechanicCards;
function mechanicAt(id){return mechanicCards.find(m=>m.id===id);}
function tutorialStep(level,state){
  if(level.id<1||level.id>3||state.status!=='playing')return null;
  const board=activeCars(level,state),blocked=c=>inspection(level,state,c,board);
  const head=passenger(level,state.lanes[state.prefer][0]);
  if(!head)return null;
  const matching=board.filter(c=>c.color===head.color);
  if(level.id===1&&state.moves<=1){
    const first=state.moves===0;
    const car=matching.find(c=>c.cap===4&&!blocked(c))||matching.find(c=>!blocked(c));
    if(car)return {kind:first?'spot':'next',car,text:first?'点同色红车！':'队首换黄兔了，派黄车'};
  }
  if(level.id===2&&state.moves===0){
    const car=matching.find(c=>!blocked(c)),other=matching.find(c=>blocked(c));
    if(car)return {kind:'arrow',car,other,text:'看车头箭头，前方没车才能开'};
  }
  if(level.id===3&&state.moves===0){
    for(const target of matching){
      const hit=blocked(target),car=hit&&board.find(c=>c.id===hit.id);
      if(car&&car.color!==target.color&&!blocked(car))return {kind:'borrow',car,text:'先挪开挡路车，借泊位暂存'};
    }
  }
  return null;
}

module.exports={mechanicCards,mechanicAt,tutorialStep};
