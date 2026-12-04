'use strict';

function dayKey(time=Date.now()) {
  return new Date(time + 8*3600000).toISOString().slice(0,10);
}

function validDay(value) {
  return typeof value==='string' && /^20\d{2}-\d{2}-\d{2}$/.test(value) &&
    Date.parse(value+'T00:00:00Z')>=0 && new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
}


module.exports={dayKey,validDay};
