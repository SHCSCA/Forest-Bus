'use strict';

function logGameError(event, error, details = {}) {
  const message = error?.errMsg || error?.message || (typeof error==='string'?error:'平台未提供错误详情');
  console.error('[森林巴士站]', { level: 'error', event, message, ...details });
}
function guardGame(event,fn,fallback){
  return (...args)=>{
    try{return fn(...args);}
    catch(error){logGameError(event,error);return fallback;}
  };
}
function reportFailure(event,fallback){
  return error=>{logGameError(event,error);return fallback;};
}

module.exports={logGameError,guardGame,reportFailure};
