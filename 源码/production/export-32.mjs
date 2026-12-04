import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');

const [album,cast]=process.argv.slice(2);
if(!album||!cast)throw Error('Pass album and cast atlas PNG paths.');
const assets=new URL('../assets/',import.meta.url);
for(const name of ['album','cast'])await mkdir(new URL(name+'/',assets),{recursive:true});

async function exportGrid(path,cols,rows,items,maxSide,quality,alpha) {
  const master=await loadImage(path);
  const sw=master.width/cols,sh=master.height/rows;
  for(const [i,out] of items.entries()){
    const source=createCanvas(Math.floor(sw),Math.floor(sh)),ctx=source.getContext('2d');
    ctx.drawImage(master,(i%cols)*sw,Math.floor(i/cols)*sh,sw,sh,0,0,source.width,source.height);
    const data=ctx.getImageData(0,0,source.width,source.height);
    let x=3,y=3,w=source.width-6,h=source.height-6;
    if(alpha){
      let left=source.width,top=source.height,right=0,bottom=0;
      for(let j=0;j<source.width*source.height;j++){
        const a=j*4+3;
        if(data.data[a]<40){data.data[a]=0;continue;}
        if(data.data[a]<170)continue;
        const px=j%source.width,py=Math.floor(j/source.width);
        left=Math.min(left,px);right=Math.max(right,px);top=Math.min(top,py);bottom=Math.max(bottom,py);
      }
      if(right<=left||bottom<=top)throw Error('Empty sprite '+out);
      ctx.putImageData(data,0,0);
      x=Math.max(0,left-2);y=Math.max(0,top-2);
      w=Math.min(source.width,right+3)-x;h=Math.min(source.height,bottom+3)-y;
    }
    const scale=maxSide/Math.max(w,h);
    const dest=createCanvas(Math.round(w*scale),Math.round(h*scale));
    const dc=dest.getContext('2d');
    dc.drawImage(source,x,y,w,h,0,0,dest.width,dest.height);
    await writeFile(new URL(out,assets),await dest.encode('webp',quality));
  }
}

await exportGrid(album,3,3,Array.from({length:9},(_,i)=>'album/0'+(i+1)+'.webp'),352,74,false);
await exportGrid(cast,2,2,['blue-walk','purple-walk','yellow-juggle','green-nod'].map(x=>'cast/'+x+'.webp'),184,82,true);
