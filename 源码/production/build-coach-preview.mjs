import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {releaseConfig} from '../src/release-config.mjs';
import {logGameError} from '../src/diagnostics.mjs';

function startPreview(modules,media,levels,voiceText,voiceDurations,compare,challenge,parade,bunny,story){
  const host=modules.platform.webHost(document.querySelector('canvas'),media);
  const designs=modules.skins.busSkins.filter(design=>design.color);
  const station=story?levels[60]:bunny?levels[27]:compare?levels[32]:levels.find(level=>new Set(level.vehicles.filter(car=>!car.blind).map(car=>car.color)).size===5);
  const cleared=Array.from({length:station.id-1},(_,index)=>index+1);
  const progress={cleared,next:station.id,seen:[...cleared,station.id],seenMechanics:[...cleared,station.id],
    skins:{unlocked:modules.skins.busSkins.map(s=>s.id),equippedByColor:Object.fromEntries(designs.filter(s=>s.series==='dessert').map(s=>[s.color,s.id]))}};
  if(bunny)progress.skins={unlocked:['night-yellow'],equippedByColor:{yellow:'night-yellow'}};
  if(compare){
    progress.streak=5;
    progress.skins.equippedByColor={yellow:'candy',green:'trail-green',blue:'night-blue',purple:'lights'};
  }
  // 试玩穿戴和过关只写入此页面的内存。
  const snapshot={schema:3,progress:challenge?{}:progress,run:null,preferences:{dialectPromptSeen:true,haptics:false},audio:null};
  const memory=new Map([['snapshot-v1',snapshot],['home-guide-overview',true],['home-guide-detail',true]]);
  const read=key=>memory.has(key)?structuredClone(memory.get(key)):null;
  const preview={...host,readSaveKey:read,get:read,set(key,value){memory.set(key,structuredClone(value));return true;},
    canReward:false,canInterstitial:false,publishRank(){}};
  if(challenge)preview.setupSharing=(_,receive)=>receive({from:'hand',puzzle:'1',v:'1'});
  if(parade)preview.initialSkin='night-purple';
  if(bunny)preview.initialSkin='night-yellow';
  if(story){
    progress.skins.equippedByColor=Object.fromEntries(designs.filter(s=>s.story).map(s=>[s.color,s.id]));
    const preset=location.hash.slice(1);
    preview.startInShop=!preset||preset==='shop';
    preview.initialSkin=preview.startInShop?'night-yellow':modules.skins.findSkin(preset)?.id||'night-red';
  }
  modules.game.createGame(preview,levels,voiceText,voiceDurations);
}

async function build(){
  const dir=path.resolve(process.argv[2]??'dist'),name='森林巴士站_'+releaseConfig.version;
  const input=await readFile(path.join(dir,name+'试玩.html'),'utf8');
  const entry='modules.game.createGame(modules.platform.webHost(document.querySelector("canvas"),media),levels,voiceText,voiceDurations);';
  if(!input.includes(entry))throw Error('找不到试玩页启动入口');
  const parade=process.argv.includes('--parade'),compare=parade||process.argv.includes('--compare33'),challenge=process.argv.includes('--hand');
  const bunny=process.argv.includes('--bunny');
  const story=process.argv.includes('--story');
  const title=story?'奶油童话与森樱联名':bunny?'典藏垂耳兔试驾':parade?'动态车皮试驾':challenge?'一手挑战':compare?'第33站车身对照':'奶油甜品屋车皮试玩';
  const result=input.replace(entry,()=> '('+startPreview.toString()+')(modules,media,levels,voiceText,voiceDurations,'+compare+','+challenge+','+parade+','+bunny+','+story+');')
    .replace('</title>',' · '+title+'</title>');
  const file=path.join(dir,name+'_'+title+'.html');
  await writeFile(file,result);
  console.log(file);
}

build().catch(error=>{logGameError('preview.coaches',error);process.exitCode=1;});
