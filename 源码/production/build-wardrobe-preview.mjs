import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {releaseConfig} from '../src/release-config.mjs';

function startDemo(modules,media,levels,voiceText,voiceDurations,mode){
  const host=modules.platform.webHost(document.querySelector('canvas'),media);
  const full=mode==='finished',sakura=mode==='sakura';
  const ids=n=>Array.from({length:n},(_,i)=>i+1);
  const progress={schema:3,activeWorld:sakura?2:1,cleared:ids(full?200:sakura?100:10),tickets:1800,
    owned:full?ids(28):sakura?[2,12,13,16]:[1,2,5],
    placedDecor:full?[1,2,5,7,8,9,10,12,13,14,15,23,25,26,27,28]:sakura?[2,12,13]:[1,5],
    lakeParasol:!sakura,lakeBlossom:full,builtLandmarks:{world1:full?ids(10):[],world2:full?ids(10):[]},
    worldFx:full?['sunrays','water','lanterns','petals','fireflies','aurora']:[]};
  const memory=new Map([['snapshot-v1',{schema:3,progress,run:null,preferences:{dialectPromptSeen:true,haptics:false},audio:null}],
    ['home-guide-overview',true],['home-guide-detail',true]]);
  const read=key=>memory.has(key)?structuredClone(memory.get(key)):null;
  const isolated={...host,readSaveKey:read,get:read,set(key,value){memory.set(key,structuredClone(value));return true;},
    canReward:false,publishRank(){},ranks(){return null;}};
  modules.game.createGame(isolated,levels,voiceText,voiceDurations);
}

const dest=path.resolve(process.argv[2]??'dist');
const version=releaseConfig.version;
const html=await readFile(path.join(dest,'森林巴士站_'+version+'试玩.html'),'utf8');
const entry='modules.game.createGame(modules.platform.webHost(document.querySelector("canvas"),media),levels,voiceText,voiceDurations);';
assert.ok(html.includes(entry),'缺少游戏启动入口');
const embedded=html.replace(entry,'('+startDemo.toString()+')(modules,media,levels,voiceText,voiceDurations,"__FOREST_STAGE__");');
const payload=JSON.stringify(embedded).replaceAll('<','\\u003c');
const title='森林巴士站 '+version+' · 装扮验收';
const page=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#e6efe6;color:#253f33;font:15px/1.4 "Microsoft YaHei",sans-serif}main{display:grid;justify-items:center;gap:9px;padding:8px 6px}nav{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}button{border:1px solid #88a08c;background:#fff9ed;color:#264637;border-radius:9px;padding:7px 11px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}button[aria-pressed="true"]{background:#2d6956;color:#fff8eb;border-color:#2d6956}iframe{width:min(100%,390px);height:min(844px,calc(100dvh - 56px));background:#52725f;border:1px solid #a1b49f;border-radius:18px;box-shadow:0 4px 19px #2e51302a}button:focus-visible{outline:2px solid #8e5426;outline-offset:2px}@media(max-width:420px){iframe{border-radius:13px}}
</style><main><nav aria-label="验收存档"><button data-stage="lake" aria-pressed="true">第 11 站 · 森光</button><button data-stage="sakura" aria-pressed="false">第 101 站 · 樱川</button><button data-stage="finished" aria-pressed="false">双站满建</button></nav><iframe title="森林巴士站装扮实时试玩" sandbox="allow-scripts"></iframe></main>
<script id="game" type="application/json">${payload}</script><script>
const markup=JSON.parse(document.getElementById('game').textContent);
const frame=document.querySelector('iframe');
function load(stage){frame.srcdoc=markup.replace('__FOREST_STAGE__',stage);for(const button of document.querySelectorAll('button[data-stage]'))button.setAttribute('aria-pressed',String(button.dataset.stage===stage));}
document.querySelector('nav').addEventListener('click',event=>{const key=event.target.closest('button')?.dataset.stage;if(key)load(key);});load('lake');
</script></html>`;
const output=path.join(dest,'森林巴士站_'+version+'_装扮即时落地验收.html');
await writeFile(output,page);
console.log(output);
