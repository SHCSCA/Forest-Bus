import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {nativeMediaPath} from '../src/release-config.mjs';
import {jpegSettings} from './export-wechat-art.mjs';

const sharp=createRequire(import.meta.url)('sharp');
const root=fileURLToPath(new URL('../',import.meta.url));
const nativeRoot=path.join(root,'production','wechat-art');
const masters=path.join(root,'production','masters','v348');
const registry=path.join(nativeRoot,'fingerprints.json');
const fingerprints=JSON.parse(await readFile(registry,'utf8'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

async function save(name,bytes){
  const key='worlds/'+name+'.webp';
  const native=await sharp(bytes).jpeg(jpegSettings(key)).toBuffer();
  const nativeFile=path.join(nativeRoot,nativeMediaPath(key));
  await mkdir(path.dirname(nativeFile),{recursive:true});
  await writeFile(path.join(root,'assets',key),bytes);
  await writeFile(nativeFile,native);
  fingerprints[key]=[digest(bytes),digest(native)];
  console.log(key,bytes.length,native.length);
}

async function surroundings(station,state){
  // The 16:9 core occupies portrait rows 796..1403. Each state has its own
  // registered sky and banks. Only the natural 29-pixel seams overlap its core.
  const source=path.join(masters,station+'-'+state+'-portrait.webp');
  const {width,height}=await sharp(source).metadata();
  if(width!==1080||height!==2340)throw Error('Unregistered portrait: '+source);
  const sky=await sharp(source).extract({left:0,top:0,width,height:825}).png().toBuffer();
  const water=await sharp(source).extract({left:0,top:1375,width,height:965}).png().toBuffer();
  const atlas=await sharp({create:{width,height:1790,channels:3,background:'#fff'}})
    .composite([{input:sky,left:0,top:0},{input:water,left:0,top:825}]).removeAlpha().png().toBuffer();
  const name=station+'-surround'+(state==='base'?'-base':'');
  for(const [suffix,size] of [['',780],['-preview',120]]){
    await save(name+suffix,await sharp(atlas).resize(size).webp({quality:88,effort:5}).toBuffer());
  }
}

for(const station of ['lake','sakura']){
  for(const state of ['base','done'])await surroundings(station,state);
  const empty=path.join(masters,station+'-base-core.webp');
  const finish=path.join(masters,station+'-done-core.webp');
  const core=station==='lake'?'lake-dawn':'sakura-night';
  await save(core+'-base',await sharp(empty).webp({quality:78,effort:6}).toBuffer());
  await save(core+'-preview',await sharp(empty).resize(384,216,{fit:'cover'}).webp({quality:77,effort:6}).toBuffer());
  await save(station+'-finished',await sharp(finish).webp({quality:92,effort:6}).toBuffer());
  await save(station+'-overview',await sharp(finish).resize(1120,630,{fit:'cover',position:'centre'})
    .sharpen({sigma:.63,m1:.37,m2:.9,x1:2,y2:5,y3:6}).webp({quality:92,effort:5}).toBuffer());
}
await writeFile(registry,JSON.stringify(fingerprints,null,2)+'\n');
