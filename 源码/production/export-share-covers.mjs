import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const sharp=require('sharp');
const root=fileURLToPath(new URL('../',import.meta.url));
const output=path.join(root,'wechat/assets/share');
await mkdir(output,{recursive:true});
const routes=[
  ['lake','森光湖畔','scenes/morning','red','red-ticket','blue-phone','#366955'],
  ['sakura','樱花温泉线','line23/scenes/sakura','yellow','red-ticket','yellow-stand','#97585b'],
  ['rain','雨季萤火线','line23/scenes/rain','blue','green-tea','purple-stand','#455b69']
];
const load=key=>loadImage(path.join(root,'assets',key+'.webp'));
for(const [id,name,background,color,first,second,ink] of routes){
  const [scene,bus,a,b]=await Promise.all([background,'vehicles/4-right-'+color,'cast/'+first,'cast/'+second].map(load));
  const canvas=createCanvas(400,320),c=canvas.getContext('2d');
  c.fillStyle='#fbefd8';c.fillRect(0,0,400,320);
  const w=384,h=w*scene.height/scene.width;
  c.drawImage(scene,8,8,w,h);
  function place(image,x,feet,width){
    const height=width*image.height/image.width;
    c.drawImage(image,x-width/2,feet-height,width,height);
  }
  place(bus,262,202,153);
  place(b,119,202,76*b.width/b.height);place(a,80,206,70*a.width/a.height);
  c.fillStyle=ink;c.fillRect(8,8+h,384,3);
  c.textBaseline='middle';c.textAlign='center';c.fillStyle=ink;
  c.font='bold 30px "Microsoft YaHei", sans-serif';c.fillText(name,200,251);
  c.font='16px "Microsoft YaHei", sans-serif';c.fillText('森林巴士站',200,289);
  c.fillRect(74,288,68,1);c.fillRect(258,288,68,1);
  const jpg=await sharp(canvas.toBuffer('image/png')).resize(280,224).jpeg({quality:50,mozjpeg:true}).toBuffer();
  await writeFile(path.join(output,id+'.jpg'),jpg);
}
