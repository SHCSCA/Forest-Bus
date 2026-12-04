'use strict';
const {logGameError}=require("./diagnostics.js");


function createWechatPrivacy(wx) {
  const requests=new Map();
  let contractFailed=false;
  try {
    wx.onNeedPrivacyAuthorization?.(resolve=>{
      if(!requests.has(resolve))requests.set(resolve,false);
      contractFailed=false;
    });
  }catch(error){logGameError('privacy.listen',error);}

  function respond(resolve,event) {
    try {resolve({event});}
    catch(error){logGameError('privacy.response',error,{eventType:event});}
  }

  function exposed() {
    for(const [resolve,seen] of requests){
      if(seen)continue;
      requests.set(resolve,true);respond(resolve,'exposureAuthorization');
    }
  }

  function decide(allow) {
    // 每个微信请求都单独回执，只响应已向玩家展示的请求。
    for(const [resolve,seen] of [...requests]){
      if(!seen)continue;
      requests.delete(resolve);respond(resolve,allow?'agree':'disagree');
    }
  }

  function readContract() {
    const failed=error=>{contractFailed=true;logGameError('privacy.contract',error);};
    try {
      if(!wx.openPrivacyContract)throw Error('当前微信版本无法打开隐私指引');
      wx.openPrivacyContract({fail:failed,success:()=>{contractFailed=false;}});
    }catch(error){failed(error);}
  }

  return {get needed(){return requests.size>0;},get contractFailed(){return contractFailed;},
    exposed,decide,readContract};
}

module.exports={createWechatPrivacy};
