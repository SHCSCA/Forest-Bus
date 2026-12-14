import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {findSkin,vehicleArtwork} from '../src/skins.mjs';
import {nativeMediaPath} from '../src/release-config.mjs';
import {storyPng} from './export-wechat-art.mjs';

const sharp=createRequire(import.meta.url)('sharp');
const manifest=new URL('wechat-art/fingerprints.json',import.meta.url);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const rows=['right','down','up'];
const columns=[[0,342,792,1254],[0,394,809,1254],[0,394,809,1254]];
const tops=[0,342,788,1254];
const jobs=[];
if(!process.argv.includes('--crest'))for(const color of ['red','blue','green','purple']){
  const design=findSkin('night-'+color);
  const sheet=sharp(fileURLToPath(new URL('masters/story/'+color+'.png',import.meta.url)));
  const alpha=await sheet.clone().extractChannel('alpha').raw().toBuffer();
  for(const [row,dir] of rows.entries())for(const [i,cap] of [2,4,6].entries()){
    const key=vehicleArtwork(design,cap,dir);
    const [x0,x1]=columns[row].slice(i,i+2),[y0,y1]=tops.slice(row,row+2);
    let left=x1,top=y1,right=x0,bottom=y0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(alpha[1254*y+x]>=128){
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    if(left<=x0||right>=x1-1||top<=y0||bottom>=y1-1||right-left<200)throw Error('Check atlas: '+key);
    jobs.push(async()=>{
      const bytes=await sheet.clone().extract({left,top,width:right-left+1,height:bottom-top+1})
        .webp({quality:96,alphaQuality:100,effort:6}).toBuffer();
      const png=await storyPng(sharp(bytes),key);
      for(const [path,src] of [['../assets/'+key,bytes],['wechat-art/'+nativeMediaPath(key),png]]){
        const file=new URL(path,import.meta.url);
        const {data,info:{width:w,height:h}}=await sharp(src).extractChannel('alpha').raw().toBuffer({resolveWithObject:true});
        if(!data.subarray(0,w).some(a=>a>=128)||!data.subarray(-w).some(a=>a>=128)||
          ![0,w-1].every(x=>Array.from({length:h},(_,y)=>data[w*y+x]).some(a=>a>=128)))throw Error('Padding: '+path);
        await mkdir(new URL('.',file),{recursive:true});await writeFile(file,src);
      }
      return [key,[digest(bytes),digest(png)],png.length];
    });
  }
}
jobs.push(async()=>{
  const key='vehicles/story/joint.webp';
  const file=fileURLToPath(new URL('masters/story/joint.png',import.meta.url));
  const web=await sharp(file).resize(448).webp({quality:95,alphaQuality:100,effort:6}).toBuffer();
  const png=await storyPng(sharp(web),key);
  for(const [path,src] of [['../assets/'+key,web],['wechat-art/'+nativeMediaPath(key),png]]){
    const target=new URL(path,import.meta.url);
    await mkdir(new URL('.',target),{recursive:true});await writeFile(target,src);
  }
  return [key,[digest(web),digest(png)],png.length];
});
const results=await Promise.all(jobs.map(fn=>fn()));
const prints=JSON.parse(await readFile(manifest,'utf8'));
for(const [key,hashes] of results)prints[key]=hashes;
await writeFile(manifest,JSON.stringify(prints,null,2)+'\n');
console.log('典藏与联名',results.length,'张，微信原图',results.reduce((n,item)=>n+item[2],0),'字节');
