import {cp, mkdir, readFile, readdir, rm, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {Script} from 'node:vm';
import {execFileSync} from 'node:child_process';
import {minify} from 'terser';
import {checkReleaseSave} from './production/release-save-check.mjs';
import {checkIdentity} from './production/verify-upload.mjs';
import {encodeLevel,lazyLevels} from './src/codec.mjs';
import {bossStops,vipLimits} from './src/catalog.mjs';
import {releaseConfig} from './src/release-config.mjs';
import {startShowcase} from './production/showcase-start.mjs';
import {packageWechatMedia} from './production/package-wechat-media.mjs';
import {fileURLToPath} from 'node:url';
import {logGameError} from './src/diagnostics.mjs';
import wechatSettings from './wechat/settings.js';

process.on('uncaughtExceptionMonitor',error=>logGameError('build',error));

const root=path.dirname(fileURLToPath(import.meta.url));
const args=process.argv.slice(2);
const trial=args.includes('--trial')||args.includes('--release');
const destinations=args.filter(arg=>arg!=='--trial'&&arg!=='--release');
if(destinations.length>1||destinations.some(arg=>arg.startsWith('--'))) {
  throw Error('使用方法：node build.mjs [输出目录] [--trial|--release]');
}
const dest=path.resolve(destinations[0]??path.join(root,'dist'));
const assetRoot=path.join(root,'assets');
const read=(name)=>readFile(path.join(root,name),'utf8');
const main=JSON.parse(await read('production/levels.json'));
const pilot=JSON.parse(await read('production/pilot.json'));
const branches=JSON.parse(await read('production/line23.json'));
const content=[...main,...pilot,...branches];
const voiceText=JSON.parse(await read('production/voice-text.json'));
const voiceDurations={animal:JSON.parse(await read('production/voice-durations.json')),human:JSON.parse(await read('production/human-durations.json')),
  dongbei:JSON.parse(await read('production/dongbei-durations.json'))};
if(main.length!==100||pilot.length!==20||branches.length!==80||content.some(({level},i)=>level.id!==i+1))
  throw Error('关卡表必须按顺序包含第 1 至 200 站');
const overrides=[
  ['FOREST_WECHAT_APP_ID',/^wx[0-9a-f]{16}$/i],
  ['FOREST_WECHAT_REWARDED_AD',/^adunit-[0-9a-f]{16}$/i],
  ['FOREST_WECHAT_INTERSTITIAL_AD',/^adunit-[0-9a-f]{16}$/i]
].map(([key,pattern])=>{
  const value=process.env[key]?.trim()??'';
  if(trial&&key==='FOREST_WECHAT_APP_ID')checkIdentity(value);
  if(value&&!pattern.test(value))throw Error('Invalid value for '+key);
  return value;
});
const observedVip=content.map(({level})=>Math.min(9,level.lanes.flat().filter(person=>person.vip).length)).join('');
const observedBoss=content.filter(({level})=>level.type==='rush_boss').map(({level})=>level.id);
if(observedVip!==vipLimits||String(observedBoss)!==String(bossStops))throw Error('经济规则与关卡配置不一致');
await mkdir(dest,{recursive:true});
const imports=()=>/^import\s*\{([^}]+)\}\s*from\s*['"]\.\/([\w-]+)\.mjs['"];?/gm;
const bundled=new Map();
const pending=new Set();
async function include(name) {
  if(bundled.has(name))return;
  if(pending.has(name))throw Error('Circular game module dependency at '+name);
  pending.add(name);
  const source=await read('src/'+name+'.mjs');
  for(const [, , dependency] of source.matchAll(imports()))await include(dependency);
  bundled.set(name,wrap(name,source));
  pending.delete(name);
}
function wrap(name,source) {
  const names=[];
  const dependencies=[];
  const js=source.replace(imports(),(_,spec,dep)=>{dependencies.push({spec,dep});return '';})
    .replace(/^export ((?:const|function) (\w+))/gm,(_,declaration,id)=>{names.push(id);return declaration;});
  if(/^(import|export) /m.test(js))throw Error('Unsupported import or export in '+name);
  const webImports=dependencies.map(({spec,dep})=>'const {'+spec+'}=modules['+JSON.stringify(dep)+'];').join('\n');
  const wxImports=dependencies.map(({spec,dep})=>'const {'+spec+'}=require("./'+dep+'.js");').join('\n');
  const api='{'+names.join(',')+'}';
  return {
    dependencies:dependencies.map(it=>it.dep),
    web:'modules['+JSON.stringify(name)+']=(()=>{\n'+webImports+'\n'+js+'\nreturn '+api+';\n})();\n',
    wechat:"'use strict';\n"+wxImports+'\n'+js.replace(/\r\n/g,'\n')+'\nmodule.exports='+api+';\n'
  };
}
await include('platform');
await include('game');
await include('codec');
const fieldSets=[];
const fieldIndexes=new Map();
const packed=content.map(({level})=>{
  const [board,...extra]=encodeLevel(level);
  const fields=Object.keys(board),signature=JSON.stringify(fields);
  if(!fieldIndexes.has(signature)){
    fieldIndexes.set(signature,fieldSets.length);
    fieldSets.push(fields);
  }
  return [fieldIndexes.get(signature),Object.values(board),...extra];
});
const restored=lazyLevels(packed,fieldSets);
for(const [index,{level}] of content.entries()){
  if(JSON.stringify(restored[index])!==JSON.stringify(level))throw Error('Lossy station codec at '+level.id);
}
const gameData='const levels=modules.codec.lazyLevels('+JSON.stringify(packed)+','+JSON.stringify(fieldSets)+');\nconst voiceText='+JSON.stringify(voiceText)+';\n'+
  'const voiceDurations='+JSON.stringify(voiceDurations)+';\n';
const shared="'use strict';\nconst modules={};\n"+Array.from(bundled.values(),module=>module.web).join('\n')+gameData;
// 两端使用普通脚本，构建时检查模块导出已全部转换。
new Script(shared,{filename:'forest-bus-web.js'});
async function list(directory) {
  const nested=await readdir(directory,{withFileTypes:true});
  const files=[];
  for(const entry of nested) {
    const source=path.join(directory,entry.name);
    if(entry.isDirectory()) files.push(...await list(source));else files.push(source);
  }
  return files.sort();
}
const files=await list(assetRoot);
const media={};
let bytes=0;
for(const entry of files) {
  const ext=path.extname(entry),asset=await readFile(entry);
  const mime={'.webp':'image/webp','.mp3':'audio/mpeg'}[ext];
  if(!mime)throw Error('Unsupported asset '+entry);
  bytes+=asset.byteLength;
  media[path.relative(assetRoot,entry).split(path.sep).join('/')]='data:'+mime+';base64,'+asset.toString('base64');
}
const canvas='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#263b30"><title>森林巴士站 '+releaseConfig.version+'</title><style>html,body{margin:0;width:100%;height:100%;background:#263b30;overflow:hidden;overscroll-behavior:none}canvas{display:block;width:100%;height:100%;touch-action:none;-webkit-tap-highlight-color:transparent}canvas:focus{outline:0}</style></head><body><canvas aria-label="森林巴士站 '+releaseConfig.version+'，按回车发车。地图和声音设置在画面上。" tabindex="0">请使用支持 Canvas 的浏览器试玩森林巴士站。</canvas>';
const webGame=shared+'const media='+JSON.stringify(media)+';';
const webPath=path.join(dest,'森林巴士站_'+releaseConfig.version+'试玩.html');
const showcasePath=path.join(dest,'森林巴士站_'+releaseConfig.version+'_满建全景预览.html');
const page=(shell,init)=>shell+'<script>(()=>{'+webGame+init+'})();</script></body></html>';
await writeFile(webPath,page(canvas,'modules.game.createGame(modules.platform.webHost(document.querySelector("canvas"),media),levels,voiceText,voiceDurations);'));
await writeFile(showcasePath,page(canvas.replace('</title>', ' · 满建全景预览</title>'),
  '('+startShowcase.toString()+')(modules,media,levels,voiceText,voiceDurations);'));
const wxPath=path.join(dest,'微信小游戏');
await mkdir(wxPath,{recursive:true});
await cp(path.join(root,'wechat'),wxPath,{recursive:true,dereference:true});
await packageWechatMedia(root,files,wxPath);
for(const id of ['sakura','oak','candy','lotus','lights'])
  await rm(path.join(wxPath,'packs/line23/assets/line23/coaches/portraits',id+'.jpg'),{force:true});
for(const name of ['coach-config','release-config','guide-catalog','animal-audio-config'])
  await rm(path.join(wxPath,'open-data',name+'.js'),{force:true});
// 复用旧输出目录时只清理已经退役的生成文件。
for(const key of ['lake-dawn','sakura-night']){
  await rm(path.join(wxPath,'packs','worlds','assets','worlds',key+'.jpg'),{force:true});
}
await rm(path.join(wxPath,'assets','props','dock-bar.webp'),{force:true});
for(const skin of ['candy','oak']){
  await rm(path.join(wxPath,'packs','line23','assets','line23','skins',skin+'.png'),{force:true});
}
await rm(path.join(wxPath,'packs','line23','assets','line23','coaches','flower-pavilion.png'),{force:true});
for(const color of ['red','blue','yellow','green','purple']){
  await rm(path.join(wxPath,'assets','foley',color+'.mp3'),{force:true});
}
for(const name of ['wechat-driver','wechat-driver-button','driver-card','save-sync','save-schema','save-protocol']){
  await rm(path.join(wxPath,'modules',name+'.js'),{force:true});
}
for(const file of Object.keys(voiceText))await rm(path.join(wxPath,'assets','voice',file+'.mp3'),{force:true});
for(const file of files.filter(entry=>path.dirname(entry)===path.join(assetRoot,'calls'))) {
  const retired='voice/'+path.basename(file);
  if(!(retired in media))await rm(path.join(wxPath,'assets',retired),{force:true});
}
const [overrideId,rewardedAdUnitId,interstitialAdUnitId]=overrides;
const config=JSON.parse(await read('wechat/project.config.json'));
const packLimits={gallery:.80,worlds:2.50,line23:.50,'voice-ext':.25,'stage-art':.20};
const includeAssets=['assets',...Object.keys(packLimits).map(name=>'packs/'+name+'/assets')];
config.packOptions={...config.packOptions,include:includeAssets.map(value=>({type:'folder',value}))};
let projectDefaults={};
try {projectDefaults=JSON.parse(await read('../project.config.json'));}
catch(error){if(error.code!=='ENOENT')throw error;}
const appid=overrideId||projectDefaults.appid||config.appid;
delete projectDefaults.cloudfunctionRoot;
delete config.cloudfunctionRoot;
await writeFile(path.join(wxPath,'project.config.json'),JSON.stringify({...config,appid}));
await writeFile(path.join(dest,'project.config.json'),JSON.stringify({...config,...projectDefaults,appid,
  miniprogramRoot:'微信小游戏/',packOptions:config.packOptions},null,2)+'\n');
await writeFile(path.join(wxPath,'settings.js'),'module.exports='+JSON.stringify({...wechatSettings,cloudEnvId:'',rewardedAdUnitId,interstitialAdUnitId})+';\n');
// 仅压缩模块的局部变量和空白，保留函数名、属性、导出及公共调用约定。
async function compactModule(text){
  const {code}=await minify(text,{compress:false,mangle:true,keep_fnames:true,format:{comments:false}});
  new Script(code);
  return code+'\n';
}
async function writeModules(directory,roots){
  await mkdir(directory,{recursive:true});
  const visited=new Set();
  async function emit(name){
    if(visited.has(name))return;
    visited.add(name);
    await include(name);
    const module=bundled.get(name);
    for(const dep of module.dependencies)await emit(dep);
    await writeFile(path.join(directory,name+'.js'),directory.endsWith('modules')?await compactModule(module.wechat):module.wechat);
  }
  for(const name of roots)await emit(name);
}
await writeModules(path.join(wxPath,'modules'),['platform','game','codec']);
await writeModules(path.join(wxPath,'open-data'),['rank-model','rank-draw','diagnostics']);
const wechatScript="'use strict';\n"+'const modules={codec:require("./modules/codec.js"),game:require("./modules/game.js"),platform:require("./modules/platform.js")};\n'+
  gameData+'const platform=typeof GameGlobal!=="undefined"?GameGlobal:globalThis;\nmodules.game.createGame(modules.platform.wechatHost(wx,platform,require("./settings.js")),levels,voiceText,voiceDurations);';
await writeFile(path.join(wxPath,'game.js'),wechatScript);
let packageSize=0;
const packSizes=Object.fromEntries(Object.keys(packLimits).map(name=>[name,0]));
for(const file of await list(wxPath)){
  const bytes=(await stat(file)).size;
  const relative=path.relative(wxPath,file).split(path.sep).join('/');
  const pack=relative.startsWith('packs/')?relative.split('/')[1]:null;
  if(pack&&pack in packSizes)packSizes[pack]+=bytes;else packageSize+=bytes;
}
for(const [key,mib] of Object.entries(packLimits)){
  if(packSizes[key]>mib*1024*1024)throw Error('微信分包超出体积预算：'+key+' '+packSizes[key]);
}
const totalSize=packageSize+Object.values(packSizes).reduce((sum,value)=>sum+value,0);
if(totalSize>releaseConfig.totalPackageLimit)throw Error('微信总包超出体积预算：'+totalSize);
if(packageSize>releaseConfig.mainPackageLimit)throw Error('微信主包超出体积预算：'+packageSize);
// 所有构建均启动真实微信产物验证历史存档，体验包和正式包使用同一门槛。
execFileSync(process.execPath,[path.join(root,'production/save-recovery-check.mjs')]);
execFileSync(process.execPath,[path.join(root,'production/growth-model-check.mjs')]);
execFileSync(process.execPath,[path.join(root,'production/heart-reward-check.mjs')]);
const saves=await checkReleaseSave(dest);
// 只清理旧构建生成的自包含试玩页，保留同目录的其他文档。
for(const previousVersion of ['3.2.2','3.2.3']) {
  const previousWeb=path.join(dest,'森林巴士站_'+previousVersion+'试玩.html');
  let previousHtml;
  try { previousHtml=await readFile(previousWeb,'utf8'); }
  catch(error) { if(error.code!=='ENOENT')throw error; }
  if(previousHtml?.includes('<title>森林巴士站 '+previousVersion+'</title>')&&
      previousHtml.includes('modules.game.createGame(modules.platform.webHost('))await rm(previousWeb);
}
console.log(JSON.stringify({webPath,wxPath,assets:files.length,bytes,packageSize,gallerySize:packSizes.gallery,packSizes,totalSize,saveUpgrades:saves.versions}));
