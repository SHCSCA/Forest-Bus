'use strict';
const {releaseConfig}=require("./release-config.js");
const {stationWorlds,stationEffects}=require("./station.js");
const {decorItems}=require("./catalog.js");
const {busSkins}=require("./skins.js");





// Preview a fully built station without touching player progress or sending
// demonstration scores to WeChat. Only the preview's own hints persist.
function stationShowcaseHost(host){
  const cleared=Array.from({length:releaseConfig.totalStops},(_,index)=>index+1);
  const allIds=items=>items.map((_,index)=>index+1);
  const progress={
    schema:3,activeWorld:1,cleared,blueprints:0,
    builtLandmarks:Object.fromEntries(stationWorlds.map(world=>['world'+world.id,allIds(world.landmarks)])),
    stars:Object.fromEntries(cleared.map(id=>[id,3])),owned:allIds(decorItems),lakeParasol:true,lakeBlossom:true,
    placedDecor:[1,2,5,7,8,9,10,12,13,14,15,23,25,26,27,28],
    worldFx:stationEffects.map(effect=>effect.id),skins:{unlocked:busSkins.map(skin=>skin.id)}
  };
  const snapshot={schema:3,progress,run:null,preferences:{dialectPromptSeen:true,haptics:false},audio:null};
  const memory=new Map([[releaseConfig.snapshotKey,snapshot]]);
  const copy=value=>value==null?null:JSON.parse(JSON.stringify(value));
  const hint=key=>key==='home-guide-overview'||key==='home-guide-detail';
  const read=key=>hint(key)?host.get('showcase-'+key):copy(memory.get(key));
  return {...host,readSaveKey:read,get:read,
    set(key,value){
      if(hint(key))return host.set('showcase-'+key,value);
      memory.set(key,copy(value));return true;
    },
    publishRank(){},ranks(){return null;},openRankSettings(){return false;},
    canReward:false,canInterstitial:false
  };
}

module.exports={stationShowcaseHost};
