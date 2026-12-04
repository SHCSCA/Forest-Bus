'use strict';

const saveFields=['run','preferences','audio'];

function deviceIdValid(id) {
  return typeof id==='string' && /^d[0-9a-z]{12,55}$/.test(id);
}


module.exports={saveFields,deviceIdValid};
