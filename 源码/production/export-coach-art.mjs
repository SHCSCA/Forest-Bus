import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {busSkins,vehicleArtwork} from '../src/skins.mjs';
import {nativeMediaPath} from '../src/release-config.mjs';

const require = createRequire(import.meta.url);
const sharp = require('sharp');
const root = fileURLToPath(new URL('../', import.meta.url));
const nativeDir = path.join(root, 'production', 'wechat-art');
const masters = path.join(root, 'production', 'masters', 'v3411');
const fingerprintsFile = path.join(nativeDir, 'fingerprints.json');
const fingerprints = JSON.parse(await readFile(fingerprintsFile, 'utf8'));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

const sizes=[2,4,6];
const directions=['side','up','down'];
const artworkById=new Map(busSkins.filter(design=>design.color).map(design=>[design.id,design]));

function artworkBounds(pixels, {width, height, channels}) {
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * channels + 3] < 16) continue;
      minX = Math.min(x, minX); minY = Math.min(y, minY);
      maxX = Math.max(x, maxX); maxY = Math.max(y, maxY);
    }
  }
  if (maxX < 0) throw new Error('车皮原画没有可见轮廓');
  const left = Math.max(0, minX - 2), top = Math.max(0, minY - 2);
  return {left, top, width:Math.min(width, maxX + 3) - left, height:Math.min(height, maxY + 3) - top};
}

function isMatte(data,i,checker) {
  const r=data[i],g=data[i+1],b=data[i+2];
  const low=Math.min(r,g,b),high=Math.max(r,g,b);
  return data[i+3]<16||(checker?low>=137&&high-low<=17:low>=224&&high-low<=21);
}

function gaps(data,info,count,horizontal,checker) {
  const span=horizontal?info.width:info.height;
  const depth=horizontal?info.height:info.width;
  const ink=new Uint32Array(span);
  for(let x=0;x<span;x++)for(let y=0;y<depth;y++) {
    const i=(horizontal?y*info.width+x:x*info.width+y)*4;
    if(!isMatte(data,i,checker))ink[x]++;
  }
  const breaks=[0],cell=span/count;
  for(let i=1;i<count;i++){
    const expected=cell*i,extent=cell*.24;
    let best=Math.round(expected);
    for(let x=Math.ceil(expected-extent);x<=Math.floor(expected+extent);x++){
      if(ink[x]<ink[best]||ink[x]===ink[best]&&Math.abs(x-expected)<Math.abs(best-expected))best=x;
    }
    if(ink[best]>depth*.015)throw Error('原画包含重叠车身，无法按格切片');
    breaks.push(best);
  }
  return [...breaks,span];
}

function clearMatte(data,{width,height},checker){
  const count=width*height,queue=new Int32Array(count);
  let end=0;
  function enqueue(index){
    const i=index*4;
    if(!data[i+3]||!isMatte(data,i,checker))return;
    data[i+3]=0;queue[end++]=index;
  }
  for(let x=0;x<width;x++){enqueue(x);enqueue(x+(height-1)*width);}
  for(let y=1;y<height-1;y++){enqueue(y*width);enqueue(y*width+width-1);}
  for(let k=0;k<end;k++){
    const p=queue[k],x=p%width;
    if(x)enqueue(p-1);
    if(x<width-1)enqueue(p+1);
    if(p>=width)enqueue(p-width);
    if(p+width<count)enqueue(p+width);
  }
}

async function writeCoach(image,info,design,cap,direction){
  const artwork=vehicleArtwork(design,cap,direction);
  const max=direction==='side'?{2:146,4:210,6:184}[cap]:{2:108,4:128,6:170}[cap];
  const crop=image.extract(artworkBounds(await image.clone().raw().toBuffer(),info))
    .resize({width:max,height:max,fit:'inside',withoutEnlargement:true});
  const browser=await crop.clone().webp({quality:86,alphaQuality:95,effort:6}).toBuffer();
  // The PNG copies use the pixel density of the game's board and shop.
  const nativeMax=direction==='side'?{2:96,4:144,6:140}[cap]:{2:78,4:103,6:137}[cap];
  const native=await sharp(browser).resize({width:nativeMax,height:nativeMax,fit:'inside',withoutEnlargement:true})
    .png({palette:true,colours:direction==='side'?48:16,dither:0,effort:9,compressionLevel:9}).toBuffer();
  const sourceFile = path.join(root, 'assets', artwork);
  const nativeFile = path.join(nativeDir, nativeMediaPath(artwork));
  await mkdir(path.dirname(sourceFile), {recursive:true});
  await mkdir(path.dirname(nativeFile), {recursive:true});
  await writeFile(sourceFile, browser);
  await writeFile(nativeFile, native);
  fingerprints[artwork] = [digest(browser), digest(native)];
  console.log(artwork, browser.length, native.length);
}

async function sheet(filename,routes,checker=false){
  const original=sharp(path.join(masters,filename));
  const {data,info}=await original.clone().ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const xs=gaps(data,info,routes[0].length,true,checker);
  const ys=gaps(data,info,routes.length,false,checker);
  for(const [row,vehicles] of routes.entries())for(const [col,vehicle] of vehicles.entries()){
    if(!vehicle)continue;
    const [id,cap,direction]=vehicle;
    const bounds={left:xs[col],top:ys[row],width:xs[col+1]-xs[col],height:ys[row+1]-ys[row]};
    const part=await original.clone().extract(bounds).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    clearMatte(part.data,part.info,checker);
    await writeCoach(sharp(part.data,{raw:part.info}),part.info,artworkById.get(id),cap,direction);
  }
}

await sheet('四款巴士侧视原画.webp',['sakura','candy','lotus','lights']
  .map(id=>sizes.map(cap=>[id,cap,'side'])),true);
await sheet('红狐黄兔纵向原画.webp',sizes.map(cap=>['sakura','candy']
  .flatMap(id=>['up','down'].map(direction=>[id,cap,direction]))));
await sheet('水豚夜鸮纵向原画.webp',sizes.map(cap=>[
  ['lotus',cap,'up'],cap===6?null:['lotus',cap,'down'],cap===6?null:['lights',cap,'up'],['lights',cap,'down']
]));
await sheet('水豚夜鸮六座补图.webp',[[['lights',6,'up'],['lotus',6,'down']]]);
for(const cap of sizes)for(const direction of directions){
  const input=sharp(path.join(masters,'icebox-'+cap+'-'+direction+'.webp')).ensureAlpha();
  const info=(await input.clone().raw().toBuffer({resolveWithObject:true})).info;
  await writeCoach(input,info,artworkById.get('oak'),cap,direction);
}

for (const name of ['candy', 'oak']) delete fingerprints['line23/skins/' + name + '.webp'];
delete fingerprints['line23/coaches/flower-pavilion.webp'];
const sorted = Object.fromEntries(Object.entries(fingerprints).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0));
await writeFile(fingerprintsFile, JSON.stringify(sorted, null, 2) + '\n');
