'use strict';

function logGameError(event, error, details = {}) {
  const message = error?.errMsg || error?.message || String(error);
  console.error('[森林巴士站]', { level: 'error', event, message, ...details });
}

module.exports={logGameError};
