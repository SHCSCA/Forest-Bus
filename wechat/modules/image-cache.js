'use strict';
const {releaseConfig}=require("./release-config.js");
const {logGameError}=require("./diagnostics.js");



function createImageCache(host) {
  const images = new Map();
  return function getArt(key) {
    let entry = images.get(key);
    if (!entry || (entry.retryAt !== null &&
        host.clock() >= entry.retryAt)) {
      entry = { image: null, attempt: (entry?.attempt || 0) + 1, retryAt: null };
      images.set(key, entry);
      const current = entry;
      let source;
      function failed(error) {
        if (images.get(key) !== current || current.retryAt !== null) return;
        current.image = null;
        current.retryAt = host.clock() + releaseConfig.imageRetryMs * (current.attempt < releaseConfig.imageAttempts ? 1 : 25);
        logGameError('image.load', error, { key, platform: host.kind, attempt: current.attempt });
      }
      function assign(source) {
        if (!source) throw new Error('未找到图片资源');
        current.image = typeof source === 'string' ? host.image() : source;
        if (typeof source === 'string') {
          // 先绑定错误回调，兼容读取本地文件时同步报告失败的宿主。
          current.image.onerror = failed;
          current.image.src = source;
        }
      }
      try {
        source = host.loadArt ? host.loadArt(key) : host.load(key);
        if(source && typeof source.then==='function')source.then(assign).catch(failed);else assign(source);
      } catch (error) {
        failed(error);
      }
    }
    return entry.image?.width && entry.image.height ? entry.image : null;
  };
}

module.exports={createImageCache};
