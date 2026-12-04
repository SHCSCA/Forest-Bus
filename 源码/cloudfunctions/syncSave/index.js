'use strict';

const cloud=require('wx-server-sdk');
const {createHash}=require('node:crypto');
const {releaseConfig}=require('./release-config.js');
const {deviceIdValid}=require('./save-schema.js');
const {commitSave,publicSave}=require('./save-protocol.js');
const {logGameError}=require('./diagnostics.js');

function missingDocument(error) {
  const message=String(error?.errMsg||error?.message||'');
  return ['DOCUMENT_NOT_FOUND','DATABASE_DOCUMENT_NOT_FOUND'].includes(error?.code) ||
    /(?:document|doc)(?: with _id [\w-]+)?\s+(?:does not exist|not (?:found|exists?))\b/i.test(message);
}
async function read(ref) {
  try { const result=await ref.get();return result.data||null; }
  catch(error) {if(missingDocument(error))return null;throw error;}
}

exports.main=async function(event={}) {
  try {
    cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});
    const {OPENID,APPID}=cloud.getWXContext();
    if(!OPENID||!APPID||!deviceIdValid(event.device))return {ok:false,error:'INVALID_IDENTITY'};
    const owner=createHash('sha256').update(APPID+'|'+OPENID).digest('hex');
    const db=cloud.database({throwOnNotFound:false});
    const ref=scope=>scope.collection(releaseConfig.saveCollection).doc(OPENID);
    if(event.action==='load')return {ok:true,owner,data:publicSave(await read(ref(db)),event.device)};
    if(event.action!=='commit'||owner!==event.owner)return {ok:false,error:'INVALID_REQUEST'};
    return await db.runTransaction(async transaction=>{
      const doc=ref(transaction);
      const result=commitSave(await read(doc),event);
      if(!result.ok)return result;
      const {record,...receipt}=result;
      delete record._id;delete record._openid;
      await doc.set({data:record});
      return receipt;
    });
  } catch(error) {
    logGameError('cloud.handler',error);
    return {ok:false,error:'CLOUD_UNAVAILABLE'};
  }
};

