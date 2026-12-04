import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdir, readFile, rename, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {decorItems} from '../src/catalog.mjs';
import {stationOrnaments, drawStationOrnament} from '../src/station-ornaments.mjs';
import {lakeDecorations, drawLakeDecor} from '../src/vista-lake.mjs';
import {sakuraDecorations, drawSakuraDecor} from '../src/vista-sakura.mjs';
import {drawSceneMotion, getMovingTargets} from '../src/vista-motion.mjs';

// Each camera is in the finished painting's original 1376 × 768 coordinates.
// wash is the amount of warm paper showing through behind the actual small prop.
// Fixtures painted on the scenery keep their crisp substrate at its original location.
const cameras = new Map([
  [1,  [1, 763, 525, 76, .53]],
  [2,  [2, 1052, 540, 87, .61]],
  [3,  [1, 234, 354, 76, .50]],
  [4,  [2, 777, 505, 89, .58]],
  [6,  [1, 765, 535, 57, .54]],
  [7,  [1, 296, 546, 94, .10]],
  [8,  [1, 486, 574, 60, .12]],
  [9,  [1, 756, 287, 88, .29]],
  [10, [1, 1259, 296, 63, .00]],
  [11, [1, 764, 532, 59, .53]],
  [12, [2, 1071, 482, 67, .01]],
  [13, [2, 614, 511, 48, .00]],
  [14, [1, 804, 538, 68, .40]],
  [15, [2, 777, 516, 66, .53]],
  [16, [2, 1056, 541, 77, .60]],
  [17, [1, 234, 346, 84, .50]],
  [19, [1, 234, 343, 69, .50]],
  [22, [1, 234, 349, 81, .52]],
  [23, [1, 1278, 151, 49, .07]],
  [24, [2, 1057, 541, 61, .59]],
  [25, [1, 546, 131, 59, .09]],
  [26, [1, 859, 142, 45, .13]],
  [27, [1, 1221, 558, 32, .07]],
  [28, [2, 0, 0, 77, .00]]
]);

const require=createRequire(import.meta.url);
const lookup=[...(require.resolve.paths('sharp')||[]), process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES].filter(Boolean);
const sharp=require(require.resolve('sharp',{paths:lookup}));
const {createCanvas, loadImage}=require(require.resolve('@napi-rs/canvas',{paths:lookup}));
const root=fileURLToPath(new URL('../',import.meta.url));
const artFolder=path.join(root,'production','masters','v345');
const nativeFolder=path.join(root,'production','wechat-art');
const ratio=1260/768, trim=(1376*ratio-2240)/2;
const square=224, workingSize=square*2;
const projection={scale:1,x:x=>x,y:y=>y};
// The two ice cups occupy only a few pixels in the original lake painting.
// Their illustrated close-up preserves the café table, blue bear sign and cups.
const illustrations=new Map([[5,'cafe-table.jpg'],[18,'collection-18.png'],[20,'collection-20.png'],[21,'collection-21.png']]);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const sheetPath=process.argv[2] || path.join(artFolder,'装扮图鉴.jpg');
const sources=new Map();
for(const [key,file] of [
  ['worlds/lake-finished.webp','production/masters/v342/lake-finish.jpg'],
  ['worlds/sakura-finished.webp','production/masters/v342/sakura-finish.jpg'],
  ['worlds/fx/vista.webp','assets/worlds/fx/vista.webp']
]){
  sources.set(key,await loadImage(await readFile(path.join(root,file))));
}
const media=key=>sources.get(key);
const backdrop=[null,media('worlds/lake-finished.webp'),media('worlds/sakura-finished.webp')];
const props=[[],lakeDecorations,sakuraDecorations], painters=[null,drawLakeDecor,drawSakuraDecor];
const ornaments=[[],...stationOrnaments];
const motionCards=new Set([12,13,28]);

function halo(c,x,y,r,inner,outer) {
  const wash=c.createRadialGradient(x,y,0,x,y,r);
  wash.addColorStop(0,inner);wash.addColorStop(1,outer);
  c.fillStyle=wash;c.fillRect(x-r,y-r,r*2,r*2);
}

// Some real effects are barely a pixel on the game screen. Centre a few of the
// existing bulbs, flowers or smoke particles, and bring out their light in print.
function highlightDetails(c,id,time,options) {
  c.save();c.lineCap='round';c.lineJoin='round';
  if(id===8){
    c.translate(-trim,0);c.scale(ratio,ratio);
    for(const [x,y] of [[441,560],[456,566],[474,572],[492,576],[510,581],[530,586]]){
      halo(c,x,y,6,'#ffdf869e','#ffda7400');
      c.fillStyle='#947344';c.beginPath();c.ellipse(x,y-2.5,1.38,.8,.12,0,Math.PI*2);c.fill();
      c.strokeStyle='#ffedb0';c.lineWidth=.65;c.beginPath();
      c.moveTo(x-.73,y-.3);c.quadraticCurveTo(x-.3,y+2.1,x+.66,y+.6);c.stroke();
    }
  }else if(id===25){
    c.translate(-trim,0);c.scale(ratio,ratio);
    for(const [x,y] of [[529,127],[558,113],[573,139],[544,145]]){
      halo(c,x,y,10,'#fff3ca6a','#ffddc200');
      for(let i=0;i<5;i++){
        const a=i*2*Math.PI/5;
        c.save();c.translate(x+2.6*Math.cos(a),y+2.2*Math.sin(a));c.rotate(a);
        c.fillStyle=i%2?'#f2c9bc':'#f8d9c6';c.strokeStyle='#cb9c85';c.lineWidth=.24;
        c.beginPath();c.ellipse(0,0,2.4,1.58,0,0,2*Math.PI);c.fill();c.stroke();
        c.strokeStyle='#fff2da';c.lineWidth=.4;c.beginPath();c.moveTo(-.7,0);c.lineTo(1.45,-.31);c.stroke();
        c.restore();
      }
      c.fillStyle='#dfb263';c.beginPath();c.arc(x,y,1.12,0,2*Math.PI);c.fill();
    }
  }else if(id===28){
    const {x,y,pitch,size}=getMovingTargets(2,time,options).train;
    const sx=131*size/112,sy=82*size/112;
    const dx=(15-56)*sx,dy=(38-112*.64)*sy;
    const stackX=x+dx*Math.cos(pitch)-dy*Math.sin(pitch),stackY=y+dx*Math.sin(pitch)+dy*Math.cos(pitch);
    for(const [ox,oy,r] of [[6,-8,2.7],[17,-14,3.8],[29,-22,2.9],[43,-29,2.3]]){
      const cx=stackX+ox*size,cy=stackY+oy*size;
      halo(c,cx,cy,r*3,'#ffdf90c0','#ffe8aa00');
      c.beginPath();c.moveTo(cx,cy-r);
      c.quadraticCurveTo(cx+r*.22,cy-r*.17,cx+r*.78,cy);
      c.quadraticCurveTo(cx+r*.18,cy+r*.12,cx,cy+r);
      c.quadraticCurveTo(cx-r*.12,cy+r*.19,cx-r*.78,cy);
      c.quadraticCurveTo(cx-r*.16,cy-r*.12,cx,cy-r);
      c.fillStyle='#fff0ac';c.fill();
    }
  }
  c.restore();
}

// Watercolour granulation is applied to the real drawing, including its fine ink.
// The underlying painting keeps its own paper. Transparent pixels stay untouched.
function grainPigment(overlay,seed) {
  const pen=overlay.getContext('2d'),pixels=pen.getImageData(0,0,workingSize,workingSize),rgba=pixels.data;
  let state=seed*3989+1871;
  for(let y=0;y<workingSize;y++)for(let x=0;x<workingSize;x++){
    const i=(y*workingSize+x)*4;
    if(!rgba[i+3])continue;
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    const paper=(state/4294967296-.5)*4;
    const pooled=1.6*Math.sin(.047*x+.029*y+seed)+1.25*Math.sin(.019*y-.009*x)+Math.cos(.109*y+.06*x);
    const pigment=paper+pooled+2.2*(1-(.47*x+.53*y)/workingSize);
    rgba[i]+=pigment;rgba[i+1]+=pigment*.88;rgba[i+2]+=pigment*.71;
  }
  pen.putImageData(pixels,0,0);
}

async function renderSceneCard(id) {
  const [world,initialX,initialY,span,wash]=cameras.get(id);
  const time=id===28 ? 7900 : 1350;
  const options={phase:'back',selected:new Set([id]),effects:['lanterns','water'],reduce:false,
    performanceFrame:{actors:[],cues:[]},view:{cacheCanvas:createCanvas}};
  let x=initialX,y=initialY;
  if(id===28){
    const train=getMovingTargets(world,time,options).train;
    x=(train.x+trim)/ratio;
    y=train.y/ratio-10;
  }
  const canvas=createCanvas(workingSize,workingSize),c=canvas.getContext('2d');
  const scale=workingSize/span,left=x-span/2,top=y-span/2;
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  // The background and dynamic overlays receive the same camera. The separately
  // drawn ink stays sharp even for a bird-sized roof vane or a pair of ice cups.
  c.drawImage(backdrop[world],left,top,span,span,0,0,workingSize,workingSize);
  const base=canvas.toBuffer('image/png');
  if(wash>0){
    const softened=await sharp(base).blur(.45+wash*3).png().toBuffer();
    c.drawImage(await loadImage(softened),0,0);
    c.fillStyle=world===1?'#fff5d9':'#f6ddcd';
    c.globalAlpha=wash;c.fillRect(0,0,workingSize,workingSize);c.globalAlpha=1;
  }
  if(id===8||id===25){
    c.fillStyle=id===8?'rgba(92,106,109,.38)':'rgba(65,95,76,.30)';
    c.fillRect(0,0,workingSize,workingSize);
  }
  const overlay=createCanvas(workingSize,workingSize),pen=overlay.getContext('2d');
  pen.scale(scale/ratio,scale/ratio);pen.translate(trim-left*ratio,-top*ratio);
  const ornament=ornaments[world].find(entry=>entry.id===id);
  if(ornament)drawStationOrnament(pen,ornament,time);
  else if(motionCards.has(id))drawSceneMotion(pen,media,world,time,options);
  else{
    const entry=props[world].find(entry=>entry.id===id);
    if(!entry)throw new Error('缺少可摆放的装扮绘制方法 '+id);
    painters[world](pen,media,projection,entry,entry,time);
  }
  highlightDetails(pen,id,time,options);
  grainPigment(overlay,id);
  c.drawImage(overlay,0,0);
  return canvas.toBuffer('image/png');
}

const catalogKeys=Array.from({length:decorItems.length},(_,i)=>i+1);
if(catalogKeys.length!==28 || catalogKeys.some(id=>Number(cameras.has(id))+Number(illustrations.has(id))!==1))
  throw new Error('每一件装扮都需要一个对应的镜头或者一张收藏母版');
for(const group of stationOrnaments)for(const {id} of group){
  if(!cameras.has(id))throw new Error('缺少实景装扮镜头 '+id);
}

const results=[];
for(const id of catalogKeys){
  const input=illustrations.has(id)
    ? await readFile(path.join(artFolder,illustrations.get(id)))
    : await renderSceneCard(id);
  const pixels=await sharp(input).resize(square,square,{fit:'cover'}).removeAlpha().png().toBuffer();
  const web=await sharp(pixels).webp({quality:89,effort:6,smartSubsample:true}).toBuffer();
  const native=await sharp(pixels).jpeg({quality:86,chromaSubsampling:'4:4:4',mozjpeg:true}).toBuffer();
  results.push({id,stem:String(id).padStart(2,'0'),web,native});
}

const webDir=path.join(root,'assets','decor'),nativeDir=path.join(nativeFolder,'assets','decor');
await mkdir(webDir,{recursive:true});await mkdir(nativeDir,{recursive:true});
const fingerprintsPath=path.join(nativeFolder,'fingerprints.json');
const fingerprints=JSON.parse(await readFile(fingerprintsPath,'utf8'));
for(const {stem,web,native} of results) {
  await writeFile(path.join(webDir,stem+'.webp'),web);
  await writeFile(path.join(nativeDir,stem+'.jpg'),native);
  fingerprints['decor/'+stem+'.webp']=[digest(web),digest(native)];
}
await writeFile(fingerprintsPath+'.tmp',JSON.stringify(fingerprints,null,2)+'\n');
await rename(fingerprintsPath+'.tmp',fingerprintsPath);

// The proof reads the actual JPEG encodings, so it includes the WeChat colour conversion.
const columns=7,gap=15,thumb=175,rowHeight=216,padding=26;
const sheet=createCanvas(padding*2+columns*thumb+(columns-1)*gap,padding*2+4*rowHeight-gap);
const pen=sheet.getContext('2d');
pen.fillStyle='#faf6eb';pen.fillRect(0,0,sheet.width,sheet.height);
pen.textAlign='center';pen.textBaseline='middle';pen.font='16px "Microsoft YaHei", sans-serif';pen.fillStyle='#4d493e';
for(const {id,stem,native} of results){
  const col=(id-1)%columns,row=Math.floor((id-1)/columns);
  const x=padding+col*(thumb+gap),y=padding+row*rowHeight;
  pen.drawImage(await loadImage(native),x,y,thumb,thumb);
  pen.fillText(stem+'  '+decorItems[id-1][0],x+thumb/2,y+thumb+18);
}
await mkdir(path.dirname(path.resolve(sheetPath)),{recursive:true});
await writeFile(sheetPath,await sharp(sheet.toBuffer('image/png')).jpeg({quality:89,chromaSubsampling:'4:4:4'}).toBuffer());
const total=items=>items.reduce((n,{native})=>n+native.length,0);
console.log('28 件装扮已导出。微信图像 '+total(results)+' 字节，其中图鉴分包 '+total(results.slice(7))+' 字节。');
console.log(sheetPath);
