'use strict';
const {mechanicCards}=require("./guide-catalog.js");
const {animalAudio}=require("./animal-audio-config.js");
const {rankConfig}=require("./rank-config.js");




const releaseConfig = Object.freeze({
  version: '3.4.18',
  animalAudio,
  mechanicCards,
  chapterBpms: Object.freeze([104,112,108,102,94]),
  pace: Object.freeze({recoil:75,driveMin:520,driveMax:950,doorPause:70,board:260,stagger:115,full:140,wave:1.25}),
  mainPackageLimit: Math.floor(2.75 * 1024 * 1024),
  totalPackageLimit: Math.floor(6.50 * 1024 * 1024),
  defaultVoiceStyle: 'human',
  friendScope: 'scope.WxFriendInteraction',
  snapshotKey: 'snapshot-v1',
  starBox: Object.freeze({step:15,tickets:50,undo:1}),
  timing: Object.freeze({preview:120,spotFade:200,paw:750,card:180,latch:40,flash:45,shake:120,
    pair:75,ticketFlight:565,ticketGap:34,ticketCount:7,vip:720,gate:180,gateCatch:130,gateRing:220,impact:260,rescue:950}),
  ...rankConfig,
  galleryPack: 'gallery',
  galleryRoot: 'packs/gallery/',
  galleryDecorFrom: 8,
  historyLimit: 30,
  snapshotBytes: 425_000,
  runBytes: 240_000,
  imageAttempts: 2,
  imageRetryMs: 1200,
  jpegQuality: 71,
  pngQuality: 65,
  pngDither: 0.12
});

function nativeMediaPath(key) {
  if (!key.endsWith('.webp')) return 'assets/' + key;
  // 车库是带透明边缘的前景，其他场景和手账照片使用 JPEG。
  const photo = key.startsWith('album/') || key.startsWith('decor/') || /^worlds\/[^/]+\.webp$/.test(key) || key.startsWith('line23/scenes/') || key.startsWith('line23/coaches/portraits/') ||
    (key.startsWith('scenes/') && key !== 'scenes/garage.webp');
  return 'assets/' + key.slice(0, -5) + (photo ? '.jpg' : '.png');
}

function isGalleryArt(key) {
  return key.startsWith('album/') || (key.startsWith('decor/') && parseInt(key.slice(6),10) >= releaseConfig.galleryDecorFrom);
}

function wechatAssetPath(key) {
  const pack=wechatAssetPack(key);
  return (pack ? 'packs/'+pack+'/' : '') + nativeMediaPath(key);
}

function wechatAssetPack(key) {
  // The finished paintings are fetched only once their station is complete.
  if(key==='worlds/lake-finished.webp'||key==='worlds/lake-overview.webp')return 'gallery';
  if(key==='worlds/sakura-finished.webp'||key==='scenes/route.webp')return 'line23';
  if(/^scenes\/(noon|sunset|night)\.webp$/.test(key))return 'stage-art';
  if(/^decor\/0[2-6]\.webp$/.test(key))return 'worlds';
  if (isGalleryArt(key)) return releaseConfig.galleryPack;
  if (key.startsWith('worlds/') && !key.endsWith('-preview.webp')) return 'worlds';
  if (key.startsWith('line23/')) return 'line23';
  if (key.startsWith('voice-dongbei/')) return 'voice-ext';
  return null;
}

function isWechatMediaFile(name) {
  return /\.(?:jpg|png|mp3)$/i.test(name);
}

module.exports={releaseConfig,nativeMediaPath,isGalleryArt,wechatAssetPath,wechatAssetPack,isWechatMediaFile};
