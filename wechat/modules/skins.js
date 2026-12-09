'use strict';
const {releaseConfig}=require("./release-config.js");


const busSkins=releaseConfig.coaches.designs;
const skinsById=new Map(busSkins.map(design=>[design.id,design]));
function findSkin(id) { return skinsById.get(id); }

function slot(design){return design.color??'all';}

function equippedSlots(source,unlocked){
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

function wearing(slots,id){
  const design=findSkin(id);
  return Boolean(design&&(typeof slots==='string'?slots===id:slots?.[slot(design)]===id));
}

function setWorn(slots,design,on){
  if(on)slots[slot(design)]=design.id;
  else delete slots[slot(design)];
}

function hasWorn(slots){return Boolean(slots&&Object.keys(slots).length);}

function vehicleSkin(slots,color){
  const id=typeof slots==='string'?slots:slots?.[color]??slots?.all;
  const design=findSkin(id);
  return design&&(design.color===color||design.id==='crown')?design:null;
}
function coachPortrait(design){return 'line23/coaches/portraits/'+design.id+'.webp';}

function vehicleArtwork(design,cap,direction) {
  if(!design?.artwork)return null;
  const view=direction==='up'||direction==='down'?direction:'side';
  return cap===4&&view==='side'?design.artwork:design.artwork.replace('.webp','-'+cap+'-'+view+'.webp');
}

function skinStatus(profile,id) {
  const skin=findSkin(id);
  if (!skin) return {available:false,owned:false,price:0};
  const stars=Object.values(profile.stars??{}).reduce((sum,count)=>sum+(Number(count)||0),0);
  const owned=Boolean(profile.skins?.unlocked?.includes(id));
  const available=owned || Boolean(skin.stop&&profile.cleared.includes(skin.stop)) ||
    Boolean(skin.stars&&stars>=skin.stars) || Boolean(skin.ads&&(profile.adWatchTotal??0)>=skin.ads);
  return {available,owned,price:skin.price??0};
}

module.exports={busSkins,findSkin,equippedSlots,wearing,setWorn,hasWorn,vehicleSkin,coachPortrait,vehicleArtwork,skinStatus};
