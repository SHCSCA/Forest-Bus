import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {busSkins,vehicleArtwork} from '../src/skins.mjs';
import {nativeMediaPath} from '../src/release-config.mjs';
import {logGameError} from '../src/diagnostics.mjs';
import {region,roofFrames,sideFrames} from './dessert-atlas.mjs';

const sharp=createRequire(import.meta.url)('sharp');
const root=fileURLToPath(new URL('../',import.meta.url));
const nativeDir=path.join(root,'production','wechat-art');
const masters=path.join(root,'production','masters','v3412');
const manifest=path.join(nativeDir,'fingerprints.json');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const fit=(image,max)=>image.resize({width:max,height:max,fit:'inside',withoutEnlargement:true});
const sidePixels={2:146,4:210,6:196},roofPixels={2:108,4:128,6:170};
const sideNative={2:90,4:116,6:132},roofNative={2:78,4:88,6:110};

async function writePair(fingerprints,key,browser,native){
  const file=path.join(root,'assets',key),copy=path.join(nativeDir,nativeMediaPath(key));
  await Promise.all([mkdir(path.dirname(file),{recursive:true}),mkdir(path.dirname(copy),{recursive:true})]);
  await Promise.all([writeFile(file,browser),writeFile(copy,native)]);
  fingerprints[key]=[digest(browser),digest(native)];
}

async function exportViews(fingerprints,design,row,sides,roofs){
  for(const cap of [2,4,6]){
    const seat=cap/2-1;
    for(const direction of ['side','up','down']){
      const side=direction==='side';
      const bounds=side?sideFrames[row][seat]:roofFrames[row][seat*2+Number(direction==='down')];
      const cropped=await (side?sides:roofs).clone().extract(region(bounds)).png().toBuffer();
      const picture=sharp(cropped);
      const browser=await fit(picture.clone(),(side?sidePixels:roofPixels)[cap]).webp({quality:88,alphaQuality:95,effort:6}).toBuffer();
      const detailed=side&&cap>=4;
      const native=await fit(picture.clone(),(side?sideNative:roofNative)[cap])
        .png({palette:true,colours:detailed?64:16,quality:detailed?28:100,dither:0,effort:9,compressionLevel:9}).toBuffer();
      await writePair(fingerprints,vehicleArtwork(design,cap,direction),browser,native);
    }
  }
}

async function exportAll(){
  const fingerprints=JSON.parse(await readFile(manifest,'utf8'));
  const sides=sharp(path.join(masters,'甜品巴士座型侧面.webp'));
  const roofs=sharp(path.join(masters,'甜品巴士纵向座型.webp'));
  const designs=busSkins.filter(design=>design.series==='dessert');
  for(const [row,design] of designs.entries()){
    await exportViews(fingerprints,design,row,sides,roofs);
  }
  const keys=Object.keys(fingerprints).sort();
  await writeFile(manifest,JSON.stringify(Object.fromEntries(keys.map(key=>[key,fingerprints[key]])),null,2)+'\n');
  console.log('已导出商店和实局共用的四十五张甜品车皮及微信素材校验值。');
}

exportAll().catch(error=>{logGameError('art.coach.export',error);process.exitCode=1;});
