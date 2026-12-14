import assert from 'node:assert/strict';
import {createCanvas,deck,media,surface} from './game-surface.mjs';
import {bus} from '../src/paint-sprites.mjs';
import {motion,road} from '../src/paint-yard.mjs';
import {busSkins} from '../src/skins.mjs';
import {colors,initial} from '../src/core.mjs';
import {parkSize,area} from '../src/board-layout.mjs';
import {makeStage} from '../src/layout.mjs';
import {intoPlace} from '../src/traffic-motion.mjs';
import {honorTrail} from '../src/honor.mjs';
import {growthView} from '../src/growth-model.mjs';

const tiers=[1,2,3],names=['嫩芽微风','银月流光','金翼星河'];
const load=k=>media.get(k);
load.cacheCanvas=createCanvas;
const c=createCanvas(228,228).getContext('2d');
const pixels=(ctx,...area)=>Buffer.from(ctx.getImageData(...area).data.buffer);
let frames=0,partners=0,loaded=0,moving=0;
let heads=0,rider;
const drawImage=c.drawImage.bind(c);
c.drawImage=(img,...args)=>{
  if(img===rider&&args.length===8)heads++;
  drawImage(img,...args);
};

// 不仅检查车身外轮廓。静止画面的方向、座位数、原车窗、装饰和乘客都要逐像素相同。
for(const height of [667,812])for(const stop of [28,200])for(const cap of [2,4,6]){
  const grid=area(deck[stop-1].level,makeStage({width:375,height,dpr:2}));
  for(const dir of ['up','down','left','right'])for(const color of colors){
    const car={color,cap,dir},{w,h}=parkSize(grid,car);
    for(const d of [null,...busSkins.filter(s=>s.color===color),{friend:true}]){
      const info=[height,stop,cap,dir,color,d?.id|| (d?.friend?'伙伴':'原车')].join('/');
      function draw(honor,occupied=false){
        c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,228,228);
        c.setTransform(2,0,0,2,114,114);
        heads=0;rider=load('cast/'+color+'-stand.webp');
        bus(c,load,car,0,0,w,h,{equipped:{[color]:d?.id,all:'crown'},friend:d?.friend,
          shineAt:1250,load:occupied?cap:undefined,honor});
        if(occupied)assert.equal(heads,cap,'必须实际画出全部乘客 '+info);
        return pixels(c,0,0,228,228);
      }
      const ref=draw(0);
      const boarded=d&&height===667&&stop===28&&['right','left'].includes(dir)?draw(0,true):null;
      for(const tier of tiers){
        assert.ok(draw(tier).equals(ref),'静止时多出贴片 '+info+' / '+tier);
        if(d?.friend)partners++;else frames++;
        if(boarded){
          assert.ok(draw(tier,true).equals(boarded),'车窗或乘客被遮挡 '+info);
          loaded++;
        }
      }
    }
  }
}
assert.deepEqual([frames,partners,loaded],[2880,720,360]);

// 不带其他装饰的独立轨迹，检查每档都有自己的动态、未启程和停稳时没有残留。
const trail=createCanvas(360,240).getContext('2d');
const straight=at=>({x:85+.32*at,y:116,dx:.32,dy:0});
function sample(tier,at,options,track=straight){
  trail.clearRect(0,0,360,240);
  honorTrail(trail,track,at,0,66,tier,options);
  return pixels(trail,0,0,360,240);
}
const empty=Buffer.alloc(360*240*4);
for(const joint of [false,true]){
  const distinct=[];
  for(const tier of tiers){
    const at=430;
    const shot=sample(tier,at,{joint});
    assert.ok(!shot.equals(empty),'荣誉特效缺失 '+tier);
    assert.ok(!shot.equals(sample(tier,at+87,{joint})),'发车特效应随行程变化');
    assert.ok(distinct.every(other=>!other.equals(shot)),'不同档位的特效不能雷同');
    distinct.push(shot);
    assert.ok(sample(tier,0,{joint}).equals(empty));
    assert.ok(sample(tier,at,{joint,reduce:true}).equals(empty),'减少动态应关闭特效');
    assert.ok(sample(tier,at,{joint},()=>({x:150,y:110,dx:0,dy:0})).equals(empty),'停稳后不能有荣誉特效');
  }
}

// 复用实际入位/发车路径，确认接入点只在满载离站。包含普通、伙伴和叠加双站联名。
const stage=makeStage(),level=deck[27].level,board=createCanvas(375,667).getContext('2d');
const render=fn=>{board.clearRect(0,0,375,667);fn();return pixels(board,0,0,375,667);};
for(const cap of [2,4,6]){
  const car=level.vehicles.find(v=>v.cap===cap);
  const ordinary=[];
  for(const joint of [false,true])for(const friend of [false,true]){
    const equippedByColor={[car.color]:'trail-'+car.color,...(joint?{all:'crown'}:{})};
    const visual={transit:[],bays:[{id:car.id,load:cap,landed:0}],unlockAt:[],particles:[],crossing:[],revealed:new Set(),vipLabels:[]};
    const view={stage,level,visual,t:1800,state:initial(level),profile:{supplies:{},skins:{equippedByColor}},friends:{[car.color]:friend}};
    const stopped=honor=>render(()=>road(board,load,{...view,honor,hitboxes:[]}));
    const parked=stopped(0);
    for(const tier of tiers)assert.ok(stopped(tier).equals(parked),'候车泊位不应贴章');
    for(const kind of ['in','out']){
      const clip=intoPlace(level,car,0,kind,100,stage,false,1);
      const t=clip.begin+(clip.end-clip.begin)*.64;
      const paint=(honor,reduce=false)=>render(()=>motion(board,load,{...view,t,honor,reduce,visual:{...visual,transit:[clip]}}));
      const off=paint(0),reduced=paint(0,true),seen=[];
      for(const tier of tiers){
        assert.ok(paint(tier,true).equals(reduced),'减少动态时仍显示荣誉尾迹');
        const on=paint(tier);
        if(kind==='in'){assert.ok(on.equals(off),'入位时不应播放荣誉特效');continue;}
        assert.ok(!on.equals(off),'满载离站缺少荣誉动效');
        assert.ok(seen.every(previous=>!on.equals(previous)),'发车档位未生效');
        // 用减弱动态帧定位车身，再比较相同时间的两张动图。完全不透明的像素不能变化。
        // 部分素材带极轻的透明度，允许其背后的普通尾烟透出，差值不得超过透明份额。
        let solid=0;
        for(let i=3;i<reduced.length;i+=4)if(reduced[i]>=248){
          const allowed=reduced[i]===255?0:256-reduced[i];
          for(let j=0;j<4;j++)assert.ok(Math.abs(on[i-j]-off[i-j])<=allowed,'尾迹不能盖住满载车辆');
          solid++;
        }
        assert.ok(solid>1000,'实局验证缺少车体');
        if(!friend){
          if(joint)assert.ok(!on.equals(ordinary[tier]),'开启荣誉时联名效果不应丢失');
          else ordinary[tier]=on;
        }
        seen.push(on);
        moving++;
      }
    }
  }
}
assert.equal(moving,36);

// 游戏入口实际打开周主题，检查不同解锁档位的静态巴士和发车特效入口。
const realNow=Date.now;
try{
  Date.now=()=>Date.parse('2027-04-05T12:00:00+08:00');
  let reference;
  for(const count of [0,1,4,12]){
    const weeks={};
    for(let i=0;i<count;i++)weeks[new Date(Date.UTC(2026,11,14+i*7)).toISOString().slice(0,10)]=i%2?['h69','h70','h71']:['s1','s2','s3'];
    const g=surface({kind:'wechat',profile:{cleared:[1,2,3],oneHand:[69,70,71],growth:{weeks,honorOn:true}}});
    g.tick(1800);g.tap('growth');g.tap('growthTab',1);g.tick(350);
    const data=growthView(g.view().profile);
    assert.equal(data.stamps,count);
    assert.deepEqual(data.honors.map(x=>x.name),names);
    const ctx=g.host.canvas.getContext('2d');
    const hero=()=>pixels(ctx,48,178,185,164);
    const photo=hero();g.tick(750);
    assert.ok(photo.equals(hero()),'周主题巴士静止时不应播放荣誉尾迹');
    if(reference)assert.ok(photo.equals(reference),'周主题巴士不应随周章档位多出装饰');
    reference=photo;
    // 顶部页签之外，直接点周主题最下方的周章说明也应进入特效预览页。
    for(const phase of ['down','up'])g.point(187,554,phase);
    assert.equal(g.view().panel.tab,3);
    const labels=[],text=ctx.fillText.bind(ctx);
    ctx.fillText=(content,...args)=>{labels.push(content);text(content,...args);};
    g.tick(300);
    assert.ok(labels.includes('荣誉特效'));
    assert.ok(names.every(label=>labels.includes(label)));
    for(const tier of tiers){
      g.tap('honorTier',tier);
      assert.equal(!!g.target('honorWear'),data.honorLevel>=tier);
    }
  }
}finally{Date.now=realNow;}
console.log('荣誉特效通过，共 '+frames+' 组原车与常规车、'+partners+' 组伙伴车、'+loaded+' 组满员车逐像素相同，'+moving+' 组满载发车与四档周章验证通过。');
