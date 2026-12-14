import {coachConfig} from './coach-config.mjs';

export const busSkins=coachConfig.designs;
const skinsById=new Map(busSkins.map(design=>[design.id,design]));
export function findSkin(id) { return skinsById.get(id); }

function slot(design){return design.color??'all';}

export function equippedSlots(source,unlocked){
  const result={};
  const owned=id=>unlocked.includes(id)&&findSkin(id);
  if(source.equippedByColor&&typeof source.equippedByColor==='object'){
    for(const design of busSkins){
      const key=slot(design);
      if(source.equippedByColor[key]===design.id&&owned(design.id))result[key]=design.id;
    }
  }else{
    // 旧档只展示过一款，保留当时实际穿戴的那款。
    const id=source.equipped??[source.equippedBody,source.equippedTop].find(owned);
    const design=owned(id);
    if(design)result[slot(design)]=id;
  }
  return result;
}

export function wearing(slots,id){
  const design=findSkin(id);
  return Boolean(design&&(typeof slots==='string'?slots===id:slots?.[slot(design)]===id));
}

export function setWorn(slots,design,on){
  if(on)slots[slot(design)]=design.id;
  else if(wearing(slots,design.id))delete slots[slot(design)];
}

export function hasWorn(slots){return Boolean(slots&&Object.keys(slots).length);}

export function vehicleSkin(slots,color){
  const id=typeof slots==='string'?slots:slots?.[color]??slots?.all;
  const design=findSkin(id);
  return design&&(design.color===color||design.id==='crown')?design:null;
}
// 同色各款按预览座位共用真实关卡，首步即可满载。朝向由原关卡决定。
const trialRoutes={
  red:{2:[48,'10'],4:[133,'5'],6:[166,'12']},
  blue:{2:[52,'11'],4:[169,'1'],6:[14,'4']},
  yellow:{2:[86,'17'],4:[28,'9'],6:[112,'3']},
  green:{2:[158,'6'],4:[142,'9'],6:[122,'12']},
  purple:{2:[61,'g0-0'],4:[61,'12'],6:[159,'10']}
};
export function coachTrip(design,cap){return trialRoutes[design.color][cap];}

export function vehicleArtwork(design,cap,direction) {
  if(!design?.artwork)return null;
  const view=direction==='up'||direction==='down'?direction:'side';
  return cap===4&&view==='side'?design.artwork:design.artwork.replace('.webp','-'+cap+'-'+view+'.webp');
}

export function validOneHand(id){return Number.isInteger(id)&&id>=1&&id<=101;}

function progress(profile,skin){
  const stars=skin.stars?Object.values(profile.stars??{}).reduce((sum,n)=>sum+n,0):0;
  const solved=profile.oneHand??[];
  const advanced=solved.reduce((n,id)=>n+(id>68?1:0),0);
  return {stars,advanced,intro:solved.length-advanced,ads:profile.adWatchTotal??0};
}

export function skinStatus(profile,id) {
  const skin=findSkin(id);
  if(!skin)return {available:false,owned:false,price:0};
  const unlocked=profile.skins?.unlocked??[],cleared=profile.cleared??[];
  const owned=unlocked.includes(id);
  const {stars,advanced,intro,ads}=progress(profile,skin);
  const earned=owned||Boolean((skin.stop&&cleared.includes(skin.stop))||(skin.stars&&stars>=skin.stars)||
    (skin.ads&&ads>=skin.ads)||(skin.advanced&&advanced>=skin.advanced)||(skin.intro&&intro>=skin.intro));
  // 通关第五站只开放选择。首款入账后，即使卸下，也要等第二十站才可领另一款。
  const choice=!earned&&skin.choice&&cleared.includes(5)&&!unlocked.includes('trail-red')&&!unlocked.includes('trail-blue');
  return {available:earned||Boolean(choice),owned,price:skin.price??0,choice:Boolean(choice)};
}

export function skinRequirement(profile,design,friend=false){
  const {owned,choice}=skinStatus(profile,design.id);
  if(owned)return !friend&&wearing(profile.skins.equippedByColor,design.id)?'已穿戴':'已拥有';
  if(choice)return '红蓝任选一款';
  const {stars,advanced,intro,ads}=progress(profile,design);
  const cleared=profile.cleared??[],next=design.choice&&!cleared.includes(5)?5:design.stop;
  const p=(n,max)=>Math.min(n,max)+'/'+max;
  return [
    next&&('主线'+p(cleared.length,next)+'站'+(next===5?'·红蓝任选':'')),
    design.advanced&&'进阶'+p(advanced,design.advanced),
    design.intro&&'入门'+p(intro,design.intro),
    design.stars&&p(stars,design.stars)+'星',
    design.price&&p(profile.tickets??0,design.price)+'票',
    design.ads&&'视频'+p(ads,design.ads)
  ].filter(Boolean).join(' 或 ');
}
