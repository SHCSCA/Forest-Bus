'use strict';
const {animalAudio}=require("./animal-audio-config.js");


const releaseConfig = Object.freeze({
  version: '3.2.5',
  animalAudio,
  mainPackageLimit: 2_750_000,
  totalStops: 120,
  galleryPack: 'gallery',
  galleryRoot: 'packs/gallery/',
  galleryDecorFrom: 8,
  historyLimit: 30,
  snapshotBytes: 425_000,
  runBytes: 240_000,
  cloudDebounceMs: 3000,
  cloudRetryMs: 8000,
  cloudTimeoutMs: 15000,
  cloudBatch: 40,
  cloudFunction: 'syncSave',
  saveCollection: 'player_saves',
  driverProfile: Object.freeze({
    scope: 'scope.userInfo',
    language: 'zh_CN',
    buttonText: '使用微信头像和昵称',
    invitationKey: 'driver-invitation-seen',
    nameLimit: 32,
    lookupTimeoutMs: 8000
  }),
  rankRows: 8,
  rankWidth: 600,
  rankHeight: 640,
  imageAttempts: 2,
  imageRetryMs: 1200,
  jpegQuality: 71,
  pngQuality: 65,
  pngDither: 0.12
});

function nativeMediaPath(key) {
  if (!key.endsWith('.webp')) return 'assets/' + key;
  // 车库是带透明边缘的前景，其他场景和手账照片使用 JPEG。
  const photo = key.startsWith('album/') || (key.startsWith('scenes/') && key !== 'scenes/garage.webp');
  return 'assets/' + key.slice(0, -5) + (photo ? '.jpg' : '.png');
}

function isGalleryArt(key) {
  return key.startsWith('album/') || (key.startsWith('decor/') && parseInt(key.slice(6),10) >= releaseConfig.galleryDecorFrom);
}

function wechatAssetPath(key) {
  return (isGalleryArt(key) ? releaseConfig.galleryRoot : '') + nativeMediaPath(key);
}

function isWechatMediaFile(name) {
  return /\.(?:jpg|png|mp3)$/i.test(name);
}

module.exports={releaseConfig,nativeMediaPath,isGalleryArt,wechatAssetPath,isWechatMediaFile};
