import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {findSkin,vehicleArtwork} from '../src/skins.mjs';
import {nativeMediaPath} from '../src/release-config.mjs';
import {bunnyPng} from './export-wechat-art.mjs';

// Master sheet in side, front, back order. Each rectangle ends at the
// outermost half-opaque pixel. Right-facing side is reused for left turns.
const sheet=new URL('masters/bunny/lop.png',import.meta.url);
const bounds={
  right:[[37,90,297,233],[361,81,430,242],[821,32,402,290]],
  down:[[77,433,259,341],[457,383,287,391],[874,355,287,419]],
  up:[[84,878,245,355],[465,832,273,401],[882,798,272,435]]
};
const require=createRequire(import.meta.url),sharp=require('sharp');
const hash=data=>createHash('sha256').update(data).digest('hex');
const index=new URL('wechat-art/fingerprints.json',import.meta.url);
const prints=JSON.parse(await readFile(index,'utf8'));
const bunny=findSkin('night-yellow');
let total=0;
for(const [dir,frames] of Object.entries(bounds))for(const [i,[left,top,width,height]] of frames.entries()){
  const key=vehicleArtwork(bunny,2+2*i,dir);
  const web=new URL('../assets/'+key,import.meta.url);
  const wx=new URL('wechat-art/'+nativeMediaPath(key),import.meta.url);
  const bytes=await sharp(fileURLToPath(sheet)).extract({left,top,width,height})
    .webp({quality:96,alphaQuality:100,effort:6}).toBuffer();
  const png=await bunnyPng(sharp(bytes),key);
  for(const [url,data] of [[web,bytes],[wx,png]]){
    const {data:alpha,info}=await sharp(data).extractChannel('alpha').raw().toBuffer({resolveWithObject:true});
    const {width:w,height:h}=info;
    if(!alpha.subarray(0,w).some(a=>a>=128)||!alpha.subarray(-w).some(a=>a>=128)||
       ![0,w-1].every(x=>Array.from({length:h},(_,y)=>alpha[y*w+x]).some(a=>a>=128)))
      throw Error('Padding on '+url);
    await mkdir(new URL('.',url),{recursive:true});
    await writeFile(url,data);
  }
  prints[key]=[hash(bytes),hash(png)];
  total+=png.length;
}
await writeFile(index,JSON.stringify(prints,null,2)+'\n');
console.log('垂耳兔 9 张微信贴图共',total,'字节');
