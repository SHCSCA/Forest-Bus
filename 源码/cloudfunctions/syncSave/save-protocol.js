'use strict';
const {saveFields,deviceIdValid}=require("./save-schema.js");
const {releaseConfig}=require("./release-config.js");
const {cleanSettings, copySave, mergeLegacyAssets, normalizeProfile}=require("./save-profile.js");
const {applySaveEvent}=require("./save-economy.js");
const {cleanRun, resolveRun, storageBytes}=require("./save-run.js");






function publicSave(record,device) {
  if(!record)return null;
  return {revision:record.revision,progress:record.progress,run:record.run,preferences:record.preferences,
    audio:record.audio,versions:record.versions,cursor:record.devices[device]||0,
    registered:Object.prototype.hasOwnProperty.call(record.devices,device)};
}

function commitSave(previous,request) {
  const {device,baseRevision,events,fields}=request;
  if(!deviceIdValid(device)||!Array.isArray(events)||events.length>releaseConfig.cloudBatch||
      !Number.isSafeInteger(baseRevision)||baseRevision<0||!fields||typeof fields!=='object')return {ok:false,error:'INVALID_REQUEST'};
  const revision=previous?.revision||0;
  if(revision!==baseRevision)return {ok:false,conflict:true,data:publicSave(previous,device)};
  const record=copySave(previous)||{revision:0,progress:normalizeProfile(request.seed),devices:{},
    versions:{run:0,preferences:0,audio:0},run:null,preferences:null,audio:null};
  if(previous && !(device in record.devices) && request.seed) {
    const legacy=normalizeProfile(request.seed);
    const walletUntouched=!record.progress.cleared.length&&!record.progress.owned.length&&!record.progress.days.length&&
      !record.progress.tickets&&!record.progress.memories.length&&!Object.values(record.progress.supplies).some(Boolean);
    if(walletUntouched){mergeLegacyAssets(legacy,record.progress);record.progress=legacy;}
    else mergeLegacyAssets(record.progress,legacy);
  }
  let cursor=record.devices[device]||0;
  const refused=[];
  for(const event of events) {
    if(!event||!Number.isSafeInteger(event.seq)||event.seq<1||event.seq>cursor+1)return {ok:false,error:'EVENT_GAP'};
    if(event.seq<=cursor)continue;
    if(!applySaveEvent(record.progress,event).ok)refused.push(event.seq);
    cursor=event.seq;
  }
  record.devices[device]=cursor;
  record.revision=revision+1;
  for(const key of saveFields) {
    const change=fields[key];
    if(!change)continue;
    if(!Number.isSafeInteger(change.base)||change.base<0||change.base>revision)return {ok:false,error:'INVALID_REVISION'};
    const value=key==='run'?cleanRun(change.value):cleanSettings(change.value,key==='audio');
    if(change.value!=null&&value===null)return {ok:false,error:'INVALID_FIELD'};
    if(key==='run'&&value?.id>record.progress.next)return {ok:false,error:'LOCKED_RUN'};
    if(change.base===record.versions[key])record[key]=value;
    else if(key==='run')record.run=resolveRun(record.run,value,record.progress);
    else continue;
    record.versions[key]=record.revision;
  }
  if(record.run && record.progress.cleared.includes(record.run.id)) {record.run=null;record.versions.run=record.revision;}
  if(storageBytes(record)>releaseConfig.snapshotBytes*2)return {ok:false,error:'RECORD_TOO_LARGE'};
  return {ok:true,record,data:publicSave(record,device),refused};
}


module.exports={publicSave,commitSave};
