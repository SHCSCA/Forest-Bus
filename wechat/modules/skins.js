'use strict';

const busSkins = Object.freeze([
  {id:'sakura',name:'蜜桃小狐狸巴士',driver:'红狐',color:'red',artwork:'line23/coaches/maple-carriage.webp',
    tint:'#f4dfbc',requirement:'第 100 站或 180 星',stop:100,stars:180},
  {id:'oak',name:'冰块木匣冷饮车',driver:'蓝熊',color:'blue',artwork:'line23/coaches/icebox.webp',
    tint:'#dcecf0',requirement:'480 星',stars:480},
  {id:'candy',name:'黄兔耳巴士',driver:'黄兔',color:'yellow',artwork:'line23/coaches/paper-courier.webp',
    tint:'#f5e8b9',requirement:'520 车票或 10 次激励视频',price:520,ads:10},
  {id:'lotus',name:'绿水豚观景巴士',driver:'水豚',color:'green',artwork:'line23/coaches/bath-barrel.webp',
    tint:'#e5eacd',requirement:'5 次激励视频',ads:5},
  {id:'lights',name:'紫猫头鹰长厢车',driver:'猫头鹰',color:'purple',artwork:'line23/coaches/moonship.webp',
    tint:'#e7deef',requirement:'300 星或 360 车票',stars:300,price:360},
  {id:'crown',name:'森樱双站联名',driver:'双站联名',
    tint:'#f2ddd5',requirement:'第 200 站或 15 次激励视频',stop:200,ads:15}
]);

const skinsById=new Map(busSkins.map(design=>[design.id,design]));
function findSkin(id) { return skinsById.get(id); }
function vehicleSkin(equipped,color) {
  const design=findSkin(equipped);
  return design&&(design.color===color||design.id==='crown')?design:null;
}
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

module.exports={busSkins,findSkin,vehicleSkin,vehicleArtwork,skinStatus};
