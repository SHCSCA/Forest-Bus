// 导出全部美术后执行一次。--check 仅在内存试算，日常构建无需运行本工具。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,renameSync,unlinkSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {nativeMediaPath,wechatAssetPack} from '../src/release-config.mjs';

const require=createRequire(import.meta.url);
const {losslessCompressPngSync}=require('@napi-rs/image');
const {PNG}=require('pngjs');
const source=fileURLToPath(new URL('../assets/',import.meta.url));
const native=fileURLToPath(new URL('wechat-art/',import.meta.url));
const manifest=path.join(native,'fingerprints.json');
const digest=data=>createHash('sha256').update(data).digest('hex');
const check=process.argv[2]==='--check';
if(process.argv.length!==(check?3:2))throw Error('用法：node production/optimize-native-png.mjs [--check]');

// 调色板、透明度表和压缩流可以重新排列。保留 IHDR 和全部附加块的原始字节与顺序。
function headers(data){
  const keep=[];
  for(let i=8;i<data.length;){
    const type=data.toString('ascii',i+4,i+8),end=i+12+data.readUInt32BE(i);
    if(!['PLTE','tRNS','IDAT'].includes(type))keep.push(data.subarray(i,end));
    i=end;
  }
  return Buffer.concat(keep);
}
function optimize(data,key){
  const before=PNG.sync.read(data);
  if(data[24]!==8)return data;
  const output=losslessCompressPngSync(data,{strip:false});
  if(output.length>=data.length||!headers(data).equals(headers(output)))return data;
  const after=PNG.sync.read(output);
  if(before.width!==after.width||before.height!==after.height||!before.data.equals(after.data))
    throw Error('PNG 尺寸或 RGBA 校验失败：'+key);
  return output;
}

const original=JSON.parse(readFileSync(manifest,'utf8'));
const updates=new Map(),savings={};
let total=0,saved=0,count=0;
for(const name of readdirSync(source,{recursive:true}).sort()){
  if(!name.endsWith('.webp'))continue;
  const key=name.split(path.sep).join('/'),relative=nativeMediaPath(key);
  if(!relative.endsWith('.png'))continue;
  const web=path.join(source,name),file=path.join(native,relative),data=readFileSync(file);
  assert.deepEqual(original[key],[digest(readFileSync(web)),digest(data)],'导出指纹不一致：'+key);
  const output=optimize(data,key);
  total+=data.length;count++;
  if(output===data)continue;
  updates.set(key,{web,file,data,output,hash:digest(output)});
  const pack=wechatAssetPack(key)||'main',diff=data.length-output.length;
  savings[pack]=(savings[pack]||0)+diff;saved+=diff;
}

// 合并到刚读取的清单，仅替换相应的第二个哈希。其他导出记录和原有排版均保持不变。
function revisedManifest(text){
  const latest=JSON.parse(text);
  for(const [key,item] of updates){
    assert.deepEqual(latest[key],original[key],'导出期间指纹发生变化：'+key);
    latest[key][1]=item.hash;
  }
  const revised=text.replace(/("([^"]+)"\s*:\s*\[\s*"[a-f0-9]{64}"\s*,\s*")[a-f0-9]{64}"/g,
    (match,prefix,key)=>updates.has(key)?prefix+updates.get(key).hash+'"':match);
  assert.deepEqual(JSON.parse(revised),latest,'指纹清单格式异常');
  return revised;
}
function replace(file,before,after){
  const temp=file+'.'+process.pid+'.tmp';
  writeFileSync(temp,after,{flag:'wx'});
  try{
    assert.ok(readFileSync(file).equals(before),'文件已被其他导出更新：'+file);
    renameSync(temp,file);
  }catch(error){unlinkSync(temp);throw error;}
}

// 先完成全量校验，遇到并发导出时放弃覆盖。提交阶段若出错，只撤回本次仍未被改动的文件。
revisedManifest(readFileSync(manifest,'utf8'));
for(const [key,{file,web,data}] of updates){
  assert.ok(readFileSync(file).equals(data)&&digest(readFileSync(web))===original[key][0],'素材发生变化：'+key);
}
if(!check&&updates.size){
  const written=[];
  try{
    for(const item of updates.values()){
      replace(item.file,item.data,item.output);
      written.push(item);
    }
    const current=readFileSync(manifest);
    replace(manifest,current,revisedManifest(current.toString('utf8')));
  }catch(error){
    for(const {file,data,output} of written.reverse()){
      if(readFileSync(file).equals(output))replace(file,output,data);
    }
    throw error;
  }
}
console.log(JSON.stringify({check,count,changed:updates.size,before:total,after:total-saved,saved,savings}));
