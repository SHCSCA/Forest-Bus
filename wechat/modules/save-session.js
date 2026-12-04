'use strict';
const {releaseConfig}=require("./release-config.js");
const {logGameError}=require("./diagnostics.js");
const {cleanSettings,normalizeProfile}=require("./save-profile.js");
const {applySaveEvent}=require("./save-economy.js");
const {cleanRun,storageBytes}=require("./save-run.js");






function createSaveSession(host,count) {
  const key=releaseConfig.snapshotKey,fields=['progress','run','preferences','audio'];
  let raw,readable=true,localOK=true,depth=0,futureVersion=false,backup;
  try {
    raw=(host.readSaveKey||host.get).call(host,key);
    futureVersion=Number.isInteger(raw?.schema)&&raw.schema>3;
    if(raw&&(![1,2,3].includes(raw.schema)||!raw.progress||typeof raw.progress!=='object'))throw Error('本机存档格式无法识别');
  }catch(error){
    logGameError('save.read',error);raw=null;backup=host.get('progress');
    readable=!futureVersion&&!!backup&&Array.isArray(backup.cleared);
    localOK=false;
  }
  // 旧版的离线交易早已计入进度，迁移时直接读取结余，避免重复发奖。
  const value=name=>raw?raw[name]:name==='progress'&&backup?backup:host.get(name);
  const disk={schema:3,progress:normalizeProfile(value('progress'),count),run:cleanRun(value('run'),count),
    preferences:cleanSettings(value('preferences')),audio:cleanSettings(value('audio'),true)};
  const dirty=new Set(raw?.schema===3?[]:fields);
  const decorUpgrade=raw?.schema===3&&(!Array.isArray(raw.progress.placedDecor)||
    typeof raw.progress.lakeParasol!=='boolean'||typeof raw.progress.lakeBlossom!=='boolean');
  const constructionUpgrade=raw?.schema===3&&(!Array.isArray(raw.progress.cleared)||
    raw.progress.cleared.length!==disk.progress.cleared.length||raw.progress.blueprints!==disk.progress.blueprints);
  if(decorUpgrade||constructionUpgrade)dirty.add('progress');
  function write(){
    if(!readable||!dirty.size)return localOK;
    try {
      if(storageBytes(disk)>releaseConfig.snapshotBytes||host.set(key,disk)===false)throw Error('本机存档未能写入');
      for(const name of [...dirty]){
        if(host.set(name,disk[name])===false)throw Error('本机备份未能写入');
        dirty.delete(name);
      }
      localOK=true;
    }catch(error){localOK=false;logGameError('save.write',error);}
    return localOK;
  }
  function changed(name){dirty.add(name);if(!depth)write();}
  function act(event){
    const result=applySaveEvent(disk.progress,event,count);
    if(result.ok&&!result.duplicate)changed('progress');
    return result;
  }
  if(decorUpgrade||constructionUpgrade)write();
  return {disk,act,write,get localOK(){return localOK;},
    field(name,value){disk[name]=name==='run'?cleanRun(value,count):cleanSettings(value,name==='audio');changed(name);},
    batch(fn){depth++;try{return fn();}finally{if(--depth===0)write();}}};
}

module.exports={createSaveSession};
