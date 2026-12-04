// Render the shipped WeChat entry and JPEG/PNG assets with disposable device storage.
// Run: node production/station-shadow-scenes.mjs <WeChat project> <output directory> [comparison.jpg]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {decorShelf} from '../src/decor-scene.mjs';

const require=createRequire(import.meta.url);
const {createCanvas,Image,GlobalFonts,loadImage}=require('@napi-rs/canvas');
const project=path.resolve(process.argv[2]),output=path.resolve(process.argv[3]);
fs.mkdirSync(output,{recursive:true});
const font=path.join(process.env.WINDIR??'','Fonts','msyh.ttc');
if(fs.existsSync(font))GlobalFonts.registerFromPath(font,'Microsoft YaHei');
const entry=path.join(project,'game.js'),prefix='modules.game.createGame(';
const body=fs.readFileSync(entry,'utf8');
assert.equal(body.split(prefix).length,2);
const program=new vm.Script(body.replace(prefix,'globalThis.inspected='+prefix),{filename:entry});
const imageSource=Object.getOwnPropertyDescriptor(Image.prototype,'src');
const indices=n=>Array.from({length:n},(_,i)=>i+1);
const names=['lake','sakura'];
const packaged=createRequire(entry),shadowModule=path.join(project,'modules','station-reflections.js');
let observe=null;
if(fs.existsSync(shadowModule)){
  const mod=packaged(shadowModule),draw=mod.drawStationReflections;
  mod.drawStationReflections=function(c,...rest){
    if(!observe)return draw(c,...rest);
    const before=c.getImageData(0,0,390,844).data;
    draw(c,...rest);
    const after=c.getImageData(0,0,390,844).data;
    const mask=new Uint8Array(390*844);
    for(let i=0;i<mask.length;i++){
      const f=i*4;mask[i]=Math.max(...[0,1,2].map(k=>Math.abs(before[f+k]-after[f+k])));
    }
    observe(mask);observe=null;
  };
}

async function station(world,built,cleared,placed=[],owned=[],reduce=true){
  const canvas=createCanvas(390,844),events={},reads=[],errors=[];
  let created=false,now=0,frame;
  const snapshot={schema:3,run:null,audio:{volume:0},preferences:{reduce,haptics:false,dialectPromptSeen:true},
    progress:{schema:3,cleared:indices(cleared),builtLandmarks:{world1:world===1?built:[],world2:world===2?built:[]},
      next:Math.min(200,cleared+1),blueprints:8,owned,placedDecor:placed,activeWorld:world}};
  const key='forest-bus-v3.';
  const store=new Map([[key+'snapshot-v1',snapshot],[key+'home-guide-overview',true],[key+'home-guide-detail',true]]);
  const wx={
    createCanvas(){if(!created){created=true;return canvas;}return createCanvas(1,1);},
    createImage(){
      const image=new Image();
      Object.defineProperty(image,'src',{set(name){
        try{
          imageSource.set.call(image,fs.readFileSync(path.join(project,name)));
          reads.push(image.decode().catch(e=>{errors.push(name+': '+e.message);}));
        }catch(e){errors.push(name+': '+e.message);throw e;}
      }});
      return image;
    },
    getWindowInfo:()=>({windowWidth:390,windowHeight:844,pixelRatio:1,safeArea:{top:47,bottom:810}}),
    getMenuButtonBoundingClientRect:()=>({left:302,top:53,bottom:85}),
    loadSubpackage:({success})=>success(),getStorageSync:n=>structuredClone(store.get(n)),setStorageSync:(n,v)=>store.set(n,structuredClone(v)),
    onHide(){},onShow(){},onTouchStart:fn=>events.down=fn,onTouchMove:fn=>events.move=fn,onTouchEnd:fn=>events.up=fn
  };
  const js={wx,require:packaged,GameGlobal:{performance:{now:()=>now},requestAnimationFrame:fn=>frame=fn}};
  program.runInNewContext(js);const game=js.inspected;
  function advance(ms=80){now+=ms;frame(now);}
  async function settle(){
    for(let i=0;i<7;i++){advance(50);await new Promise(resolve=>setImmediate(resolve));await Promise.all(reads.splice(0));}
    assert.deepEqual(errors,[]);
  }
  function touch(phase,x,y){
    const {stage}=game.view(),finger={identifier:1,clientX:stage.x+stage.scale*x,clientY:stage.scale*y};
    events[phase]({changedTouches:[finger]});
  }
  function tap(x,y){touch('down',x,y);touch('up',x,y);}
  function press(action,value){
    const box=game.targets().find(b=>b.action===action&&(value===undefined||b.value===value));
    assert.ok(box,'missing '+action+' '+value+' on '+game.view().panel?.name);tap(box.x+box.w/2,box.y+box.h/2);
  }
  function zoomRight(){
    press('homeDetail');advance(850);
    const {homeCamera:camera,homeProjection:p}=game.view(),cx=2240*(1-.5/2.3),cy=700;
    const x=310-(cx-camera.x)*p.scale,y=380-(cy-camera.y)*p.scale;
    touch('down',310,380);touch('move',x,y);touch('up',x,y);
    const near=game.view().homeCamera;
    assert.equal(near.zoom,2.3);assert.ok(Math.abs(near.x-cx)<1&&Math.abs(near.y-cy)<1);
  }
  function save(name){fs.writeFileSync(path.join(output,name+'.png'),canvas.toBuffer('image/png'));}
  function shadow(){
    let mask;
    observe=value=>mask=value;
    advance(90);assert.ok(mask,'actual home frame must composite water reflections');
    return mask;
  }
  function wardrobe(id,action){
    press('shop');
    const shelf=decorShelf(game.view().profile.activeWorld);
    const page=Math.floor(shelf.findIndex(item=>item.id===id)/5),from=game.view().panel.page??0;
    for(let i=from;i<page;i++)press('shopPage',1);
    for(let i=from;i>page;i--)press('shopPage',-1);
    press(action,id);
    if(action==='placeDecor')press('returnDecor');
    press('close');
    if(action==='placeDecor')press('homeZoom');
  }
  advance(1516);advance(1250);await settle();
  assert.equal(game.view().screen,'home');assert.equal(game.view().homePackState,'ready');
  assert.deepEqual([...game.view().profile.builtLandmarks['world'+world]],built);
  assert.equal(game.view().profile.activeWorld,world);
  return {game,canvas,press,zoomRight,save,advance,settle,shadow,wardrobe};
}

for(const world of [1,2]){
  const name=names[world-1];
  for(const count of [0,5,10]){
    const g=await station(world,indices(count),(world-1)*100+(count===0?9:count*10));
    const file=name+'-'+count;
    assert.equal(g.game.view().homeCamera.zoom,1);
    g.save(file+'-wide');
    g.zoomRight();await g.settle();g.save(file+'-near');
  }
}
console.log('Two WeChat stations rendered from isolated 0/5/10-landmark saves at 1× and 2.3×.');
if(process.argv[4]){
  const sheet=createCanvas(1226,944),c=sheet.getContext('2d');
  c.fillStyle='#f6f3e8';c.fillRect(0,0,sheet.width,sheet.height);
  function title(text,x,y,px,weight='normal',color='#26453c'){
    c.font=weight+' '+px+'px "Microsoft YaHei",sans-serif';c.fillStyle=color;c.fillText(text,x,y);
  }
  title('森光湖畔 · 建设与水中倒影',20,40,29,'bold');
  title('1× 全景',20,76,19);
  title('2.3× 近景 · 右岸码头',20,513,19);
  const counts=[0,5,10],labels=['空站 · 第 10 站','已建 5 / 10','满建 · 10 / 10'];
  for(let i=0;i<counts.length;i++){
    const x=20+398*i,base='lake-'+counts[i];
    title(labels[i],x,112,21,'bold');
    const wide=await loadImage(path.join(output,base+'-wide.png'));
    const near=await loadImage(path.join(output,base+'-near.png'));
    c.drawImage(wide,0,235,390,354,x,123,390,354);
    c.drawImage(near,0,208,390,400,x,528,390,400);
  }
  fs.writeFileSync(path.resolve(process.argv[4]),sheet.toBuffer('image/jpeg',94));
}
if(fs.existsSync(shadowModule)){
  function changed(a,b,region,game){
    const v=game.view(),s=v.stage,p=v.homeProjection;
    const [x1,y1,x2,y2]=region;
    const x=qx=>Math.max(0,Math.min(390,Math.round(s.x+s.scale*p.x(4*qx))));
    const y=qy=>Math.max(0,Math.min(844,Math.round(s.scale*(p.top+p.y(4*qy)))));
    let count=0;
    for(let j=y(y1);j<y(y2);j++)for(let i=x(x1);i<x(x2);i++)if(Math.abs(a[j*390+i]-b[j*390+i])>=2)count++;
    return count;
  }
  const features=[
    [1,'stone bridge',[1,6],[265,233,452,305]],[1,'clock tower',[7,8],[430,217,556,305]],
    [2,'red bridge',[1,8],[92,253,262,320]],[2,'station window',[3,5],[222,251,310,319]],
    [2,'river terrace',[4,9],[345,277,534,362]]
  ];
  for(const world of [1,2]){
    const blank=await station(world,[],world*100),bare=blank.shadow();
    for(const [,label,built,water] of features.filter(f=>f[0]===world)){
      const occupied=await station(world,built,world*100);
      const count=changed(bare,occupied.shadow(),water,occupied.game);
      console.log(label,count);
      assert.ok(count>=10,label+' must visibly alter actual water pixels');
      if(label==='clock tower'||label==='river terrace'){
        blank.zoomRight();occupied.zoomRight();await blank.settle();await occupied.settle();
        assert.ok(changed(blank.shadow(),occupied.shadow(),water,occupied.game)>=25,label+' must remain registered in the close view');
        blank.press('homeZoom');await blank.settle();
      }
    }
  }
  const owned=[2,12,13,15,16,28];
  const g=await station(2,indices(10),200,[],owned);
  const blank=g.shadow();
  for(const [id,water] of [[2,[380,277,477,355]],[16,[380,277,477,355]],[12,[385,257,489,325]],[13,[125,237,264,294]]]){
    g.wardrobe(id,'placeDecor');await g.settle();
    const on=g.shadow(),count=changed(blank,on,water,g.game);
    console.log('equipped',id,count);
    assert.ok(count>=5,'equipping '+id+' must change visible water pixels');
    g.wardrobe(id,'removeDecor');await g.settle();
    assert.equal(changed(blank,g.shadow(),water,g.game),0,'removing '+id+' must clear its reflected light');
  }
  for(const id of [15,28]){
    g.wardrobe(id,'placeDecor');await g.settle();
    assert.equal(changed(blank,g.shadow(),[0,185,560,400],g.game),0,'inland decoration '+id+' must not cast a river reflection');
    g.wardrobe(id,'removeDecor');await g.settle();
  }
  const final=await station(1,indices(9),200);
  final.press('worldPanel');final.press('worldBuild',10);
  assert.equal(final.game.view().profile.builtLandmarks.world1.length,10);
  final.press('homeZoom');await final.settle();
  const full=final.shadow();final.press('worldSelect',2);await final.settle();
  const bare2=await station(2,[],200);
  assert.equal(changed(bare2.shadow(),final.shadow(),[0,186,560,407],final.game),0,'world switch retained a lake reflection');
  final.press('worldSelect',1);await final.settle();
  assert.equal(changed(full,final.shadow(),[0,186,560,407],final.game),0,'return to the finished lake altered its water');
  const flowing=await station(2,indices(10),200,[12,13],owned,false),first=flowing.shadow();
  for(let i=0;i<12;i++)flowing.advance(72);
  assert.ok(changed(first,flowing.shadow(),[125,236,267,295],flowing.game)>0,'equipped bridge lights must ripple over time');
  console.log('9→10, lake/sakura switching and equipment checked against the composited water layer.');
}
