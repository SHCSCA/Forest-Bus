// 本地美术与玩法验收。用内存 Map 替代所有游戏存储，审核样例不会进入微信工程。
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {releaseConfig} from '../src/release-config.mjs';

function preview(modules,media,levels,voiceText,voiceDurations,all,books,hearts,each){
  const host=modules.platform.webHost(document.querySelector('canvas'),media);
  const ids=n=>Array.from({length:n},(_,i)=>i+1);
  const story=modules.skins.busSkins.filter(s=>s.story);
  const colors=Object.fromEntries(story.map(s=>[s.color,s.id]));
  const progress={cleared:ids(all?200:60),next:all?200:61,tickets:360,
    oneHand:all?ids(101):[1,2,3,4,5,70,71],seen:ids(200),seenMechanics:ids(200),
    skins:{unlocked:modules.skins.busSkins.map(s=>s.id),equippedByColor:{...colors,all:'crown'}}};
  const weeks={},day=modules['game-date'].dayKey;
  for(let i=0;i<=(all?12:0);i++){
    const w=modules['growth-model'].growthView(progress,day(Date.now()-i*604800000)).weekly;
    const keys=w.kind==='hand'?['h2','h3','h1']:w.kind==='advanced'?['h70','h71','h69']:['s2','s3','s1'];
    weeks[w.start]=keys.slice(0,i?3:2);
  }
  progress.growth={weeks,honorOn:all};
  if(hearts){
    if(!all){
      Object.assign(progress,{cleared:ids(11),next:12,oneHand:ids(2),tickets:216,
        skins:{unlocked:['trail-yellow','trail-green','trail-red'],equippedByColor:{}}});
      delete progress.growth;
    }else if(each){
      progress.activeWorld=2;
      progress.builtLandmarks={world1:ids(10),world2:ids(10)};
      const table=x=>Object.fromEntries(story.map(d=>[d.color,x]));
      progress.hearts={claimed:table(5),worn:table(true)};
    }else{
      progress.activeWorld=2;
      progress.builtLandmarks={world1:ids(10),world2:ids(10)};
      progress.growth.honorOn=false;
    }
  }
  const snapshot={schema:3,progress,run:null,preferences:{dialectPromptSeen:true,haptics:false,seenRouteTip:true},audio:null};
  const memory=new Map([['snapshot-v1',snapshot],['home-guide-overview',true],['home-guide-detail',true]]);
  const read=key=>memory.has(key)?structuredClone(memory.get(key)):null;
  modules.game.createGame({...host,initialBook:books?(all?'friends':'supplies'):null,readSaveKey:read,get:read,
    set(key,value){memory.set(key,structuredClone(value));return true;},
    canReward:false,canInterstitial:false,share:()=>false,publishRank(){}},levels,voiceText,voiceDurations);
}

const input=path.resolve(process.argv[2]||'dist/growth-review');
const out=path.resolve(process.argv[3]||input);
const source=await readFile(path.join(input,'森林巴士站_'+releaseConfig.version+'试玩.html'),'utf8');
const entry='modules.game.createGame(modules.platform.webHost(document.querySelector("canvas"),media),levels,voiceText,voiceDurations);';
if(!source.includes(entry))throw new Error('未找到游戏入口');
await mkdir(out,{recursive:true});
const books=process.argv.includes('--books');
const hearts=process.argv.includes('--hearts');
for(const i of (hearts?[0,1,2]:[0,1])){
  const all=i>0;
  const title=hearts?['01 湖畔初遇与双挑战','02 老玩家满心补领','03 樱川花船与五色专属'][i]:
    books?(all?'满心礼物与成长簿':'调度补给'):(all?'全荣誉试穿':'成长簿试玩');
  const result=source.replace(entry,()=> '('+preview.toString()+')(modules,media,levels,voiceText,voiceDurations,'+[all,books,hearts,i===2].join(',')+');')
    .replace('</title>',' · '+title+' · 临时样例，刷新重置</title>');
  await writeFile(path.join(out,title+'.html'),result);
}
