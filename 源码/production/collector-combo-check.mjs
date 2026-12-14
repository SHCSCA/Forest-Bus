import assert from 'node:assert/strict';
import {createCanvas,deck,media} from './game-surface.mjs';
import {motion} from '../src/paint-yard.mjs';
import {bus} from '../src/paint-sprites.mjs';
import {colors,initial} from '../src/core.mjs';
import {intoPlace} from '../src/traffic-motion.mjs';
import {makeStage} from '../src/layout.mjs';
import {findSkin,vehicleArtwork} from '../src/skins.mjs';

// 将每帧平移、转向，使车头朝右。在车尾以外单独取样，车身本身的不同不能被算成尾迹。
const stage=makeStage(),width=316,height=140,cx=248,cy=70;
const c=createCanvas(width,height).getContext('2d'),load=k=>media.get(k);
const draw=c.drawImage.bind(c);
let rider,art,heads,drawn,frames=0,comparisons=0,minRetained=1;
c.drawImage=(img,...args)=>{
  if(img===rider&&args.length===8)heads++;
  if(img===art)drawn=true;
  draw(img,...args);
};

function check(color,cap,kind,fraction){
  const match=v=>v.color===color&&v.cap===cap;
  const level=deck.find(row=>row.level.vehicles.some(match)).level;
  const car=level.vehicles.find(match),id='night-'+color;
  const clip=intoPlace(level,car,0,kind,100,stage,false,1),out=kind==='out';
  const t=clip.begin+(clip.end-clip.begin)*fraction,p=clip.point(t,stage);
  const info=[color,cap,kind,fraction].join('/');
  const visual={transit:[clip],particles:[],crossing:[],revealed:new Set()};
  const view={t,stage,level,visual,state:initial(level)};
  const half=Math.ceil(Math.max(clip.w,clip.h)/2)+3;
  // 车辆转弯时尾迹会延伸至侧后方，取车尾和两侧，排除整块车身包围盒。
  const isWake=(x,y)=>x<cx-half||x<cx&&Math.abs(y-cy)>half;
  rider=load('cast/'+color+'-stand.webp');
  art=load(vehicleArtwork(findSkin(id),cap,p.rot));
  assert.ok(art&&rider,info+' 无匹配的典藏素材或乘客');

  function sample(tier,joint=false,reduce=false,collector=true,bodyOnly=false){
    const equippedByColor={...(collector?{[color]:id}:{}),...(joint?{all:'crown'}:{})};
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,width,height);
    c.translate(cx,cy);c.rotate(-Math.atan2(p.dy,p.dx));c.translate(-p.x,-p.y);
    heads=0;drawn=false;
    if(bodyOnly){
      // 选择直道中段，已离开停车位，未开始靠站、上客或刹车。
      bus(c,load,car,p.x,p.y,clip.w,clip.h,{rot:p.rot,load:out?cap:0,exclusive:true,
        lean:reduce?0:p.lean,shineAt:reduce?undefined:t,equipped:equippedByColor});
    }else{
      motion(c,load,{...view,reduce,honor:tier,profile:{skins:{equippedByColor}}});
      frames++;
    }
    if(collector){
      assert.ok(drawn,info+' 应使用典藏车身');
      if(out)assert.equal(heads,cap,info+' 必须显示每位乘客');
    }
    return Buffer.from(c.getImageData(0,0,width,height).data.buffer);
  }
  const body=sample(0,false,false,true,true),reduced=sample(0,false,true,true,true);
  const solo=sample(0);
  const slices=[];
  const solid=[];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=4*(y*width+x);
    if(body[i+3]>=248)solid.push(i);
    if(isWake(x,y)&&body[i+3]===0&&solo[i+3]>=40)slices.push(i);
  }
  assert.ok(solid.length>300,info+' 缺少可核验的车身');
  assert.ok(slices.length>20,info+' 独立典藏尾迹缺失');
  function tail(data){
    const bytes=Buffer.allocUnsafe(cx*height*4);
    let end=0;
    for(let y=0;y<height;y++){
      const start=y*width*4,len=4*(Math.abs(y-cy)>half?cx:cx-half);
      end+=data.copy(bytes,end,start,start+len);
    }
    return bytes.subarray(0,end);
  }
  const original=[],paired=[];
  for(const joint of [false,true])for(const tier of [0,1,2,3]){
    const tag=info+' 荣誉 '+tier+' 联名 '+joint;
    const pixels=tier===0&&!joint?solo:sample(tier,joint);
    assert.ok(sample(tier,joint,true).equals(reduced),tag+' 减少动态时仍显示尾迹');
    // 车尾光带和车身叠合时允许透出的透明份额及 8 位预乘色通道的 1 级舍入。
    for(const i of solid){
      const allow=256-body[i+3];
      for(let n=0;n<4;n++)if(Math.abs(body[i+n]-pixels[i+n])>allow)
        assert.fail(tag+' 特效遮挡了车身或乘客');
    }
    // 直道上前方应为空；拐弯入位时，历史路径可在车旁，但不能穿过车头正前方。
    const front=out?cy:Math.floor(clip.h/2);
    for(let y=cy-front;y<cy+front;y++)for(let x=cx+half;x<width;x++)
      if(pixels[4*(y*width+x)+3]>0)assert.fail(tag+' 尾迹越过车头');
    const track=tail(pixels),set=joint?paired:original;
    if(tier){
      if(out)assert.ok(set.every(v=>!v.equals(track)),tag+' 荣誉层不见或档位相同');
      else assert.ok(set[0].equals(track),tag+' 荣誉提前出现');
    }
    if(joint){
      assert.ok(!original[tier].equals(track),tag+' 联名没有独立效果');
      const without=tail(sample(tier,true,false,false));
      assert.ok(!track.equals(without),tag+' 典藏尾迹被联名替换');
      comparisons++;
    }
    // 同帧原本可见的典藏主尾迹不能在叠加后大面积消失，也不能只剩零星装饰。
    let retained=0;
    for(const i of slices)if(pixels[i+3]>=solo[i+3]*.55)retained++;
    minRetained=Math.min(minRetained,retained/slices.length);
    assert.ok(retained>=slices.length*.75,tag+' 典藏主尾迹保留不足 '+retained+'/'+slices.length);
    set.push(track);
  }
  return paired[3];
}
for(const cap of [2,4,6])for(const kind of ['in','out']){
  const previous=[];
  for(const color of colors){
    const before=check(color,cap,kind,.57),after=check(color,cap,kind,.68);
    assert.ok(!before.equals(after),[color,cap,kind,'尾迹没有随行程变化'].join(' '));
    if(kind==='out')assert.ok(previous.every(v=>!v.equals(after)),color+' 叠加后不同典藏的尾迹雷同');
    previous.push(after);
  }
}
assert.equal(comparisons,240);

// 两辆入位车从停车区驶出，第三辆满载离站。其余轨迹留在取样区之外，
// 验证低粒子预算下最后绘制的一辆仍保留三层识别元素。
let crowded=0;
const board=createCanvas(375,667).getContext('2d');
for(const color of colors)for(const cap of [2,4,6]){
  const match=v=>v.color===color&&v.cap===cap;
  const level=deck.find(row=>row.level.vehicles.some(match)).level,car=level.vehicles.find(match);
  const clip=intoPlace(level,car,0,'out',100,stage,false,1);
  const t=clip.begin+(clip.end-clip.begin)*.67,p=clip.point(t,stage);
  const transit=level.vehicles.filter(v=>v!==car)
    .map((v,i)=>intoPlace(level,v,(i%2)+1,'in',t-145,stage,false,1))
    .filter(leg=>leg.point(t,stage).y>390).slice(0,2);
  assert.equal(transit.length,2);transit.push(clip);
  const visual={transit,particles:[],crossing:[],revealed:new Set()};
  function paint(joint,honor,collector=true){
    const equippedByColor=Object.fromEntries(colors.map(key=>[key,'night-'+key]));
    if(!collector)delete equippedByColor[color];
    if(joint)equippedByColor.all='crown';
    board.clearRect(0,0,375,667);
    motion(board,load,{stage,level,visual,state:initial(level),t,honor,profile:{skins:{equippedByColor}}});
    return Buffer.from(board.getImageData(0,p.y-48,Math.floor(p.x-clip.w*.65),96).data.buffer);
  }
  for(const tier of [1,2,3]){
    const triple=paint(true,tier),tag=[color,cap,tier].join('/');
    assert.ok(!triple.equals(paint(false,tier)),tag+' 多车联名丢失');
    assert.ok(!triple.equals(paint(true,0)),tag+' 多车荣誉丢失');
    assert.ok(!triple.equals(paint(true,tier,false)),tag+' 多车典藏丢失');
    crowded++;
  }
}
assert.equal(crowded,45);
console.log('典藏尾迹叠加通过', {frames,comparisons,minRetained,crowded});
