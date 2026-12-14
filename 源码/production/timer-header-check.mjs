import assert from 'node:assert/strict';
import {deck,surface,debounce} from './game-surface.mjs';
import {chapters} from '../src/core.mjs';
import {timedService} from '../src/energy.mjs';

const screens=[
  [320,568,224,20,568],
  [375,667,0,0,667],
  [390,844,296,47,810],
  [320,568,168,20,568] // 压缩极限：模拟菜单左侧可用宽度不足 200 逻辑像素。
];
const ids=deck.map(d=>d.level.id);
const timed=deck.filter(({level})=>timedService(level,'')).map(({level})=>level.id);
assert.deepEqual(timed,ids.filter(id=>id>=15&&id%5===0));
assert.equal(timed.length,38);
let checks=0;

async function launch(screen,mode){
  const [width,height,left,top,bottom]=screen;
  const menu=left?{left,top:top+4,right:left+86,bottom:top+36}:null;
  const share=mode==='shared',hand=mode==='intro'||mode==='advanced';
  const profile={next:typeof mode==='number'&&mode>0?mode:1,seen:ids,seenMechanics:ids};
  const g=surface({width,height,kind:'wechat',viewport:{safeArea:{top,bottom},menu},profile,
    preferences:{reduce:left===168},overrides:share?{setupSharing(make,receive){
      receive({from:'daily',day:'2026-12-14',v:'1'});
    }}:{}});
  g.tick(1900);
  if(mode===0){g.tap('challengeHub');g.tap('daily');g.tick(240);g.tap('dailyStart');}
  else if(hand){
    g.tap('challengeHub');g.tap('handBook');
    if(mode==='advanced')g.tap('handBook',69);
    g.tap('handStart',mode==='advanced'?69:1);
  }else if(!share)g.tap('play');
  await debounce();
  const {stage,level}=g.view(),tag=width+'×'+height+' '+mode+' ';
  if(typeof mode==='number')assert.equal(level.id,mode);
  assert.equal(g.view().panel,null,tag+'开场不应有弹窗');
  const c=g.host.canvas.getContext('2d'),write=c.fillText.bind(c),rows=[];
  // 按真实 Canvas 当前变换，将局部坐标还原到木牌上，包含胶囊和安全区缩放。
  c.fillText=(value,x,y,max)=>{
    const m=c.getTransform();
    const xx=(m.a*x+m.c*y+m.e-stage.x)/stage.scale,yy=(m.b*x+m.d*y+m.f-stage.y)/stage.scale;
    if(yy>=stage.headerY&&yy<stage.headerY+46){
      const w=Math.min(c.measureText(value).width,max??Infinity),l=xx-(c.textAlign==='center'?w/2:0);
      rows.push({value,x:xx,y:yy,l,r:l+w});
    }
    if(max===undefined)write(value,x,y);else write(value,x,y,max);
  };
  function frame(ms,seconds){
    rows.length=0;g.tick(ms);checks++;
    const {timer,visual}=g.view(),caption=rows.map(r=>r.value).join('|');
    const info=tag+caption,count=visual.queues.reduce((n,l)=>n+l.length,0);
    const clocks=caption.match(/\d\d:\d\d/g)||[];
    const right=Math.min(249,stage.capLeft-10);
    for(const row of rows)assert.ok(row.l>=15&&row.r<=right-4,info+' 超出木牌内边界');
    assert.ok(caption.includes(count+' 位候车')||share,info);
    if(hand){
      assert.equal(timer,null);
      assert.equal(rows[0].value,(mode==='advanced'?'同色进阶':'解谜入门')+' · 第 1 题');
      assert.equal(clocks.length,0);
      assert.ok(g.target('handBook')&&!g.target('clue'));
      return;
    }
    if(level.id===0){
      assert.equal(rows[0].value,'每日加急');
      assert.equal(caption.match(/每日/g)?.length,1,info);
      assert.ok(!caption.includes('轻松班次'),info);
    }else assert.ok(rows[0].value.startsWith(String(level.id).padStart(2,'0')+' 站'),info);
    if(seconds===undefined){
      assert.equal(timer,null);
      assert.ok(!caption.includes('剩余'));
      assert.deepEqual(clocks,share?[]:[chapters[level.theme].clock]);
      return;
    }
    assert.equal(timer.remaining,seconds*1000,info);
    const mmss=[Math.floor(seconds/60),seconds%60].map(x=>String(x).padStart(2,'0')).join(':');
    assert.deepEqual(clocks,[mmss],info+' 同屏只显示倒计时');
    assert.equal(rows.length,4,info);
    const [title,sub,prefix,digits]=rows;
    assert.equal(prefix.value,'剩余');
    assert.equal(digits.value,mmss);
    assert.ok(Math.max(title.r,sub.r)+5<=prefix.l&&prefix.r+1<=digits.l,info+' 标题、说明与计时数字不可相叠');
    assert.ok(Math.abs(digits.y-stage.headerY-23)<.1);
    const x=Math.round(stage.x+(prefix.x-8)*stage.scale),y=Math.round((prefix.y-7)*stage.scale);
    const [r,b]=c.getImageData(x,y,1,1).data;
    if(seconds>45)assert.ok(b>r,info+' 正常时为绿色');
    else if(seconds>15)assert.ok(r>b&&b>55,info+' 末45秒为橙色');
    else if(seconds)assert.ok(r>b*2,info+' 末15秒为红色');
    const buttons=['clue','map','settings','pause'].map(k=>g.target(k));
    assert.ok(buttons.every(b=>b&&b.y===stage.controlsY&&b.y>=stage.headerY+46&&b.y>=stage.capBottom));
    for(let i=1;i<buttons.length;i++)assert.ok(buttons[i].x>=buttons[i-1].x+buttons[i-1].w);
  }
  return {g,frame};
}

const real=Date.now;
try{
  Date.now=()=>Date.parse('2026-12-14T06:00:00Z');
  for(const screen of screens){
    for(const id of [14,199,'intro','advanced','shared']) (await launch(screen,id)).frame(1);
    for(const id of timed){
      const {frame}=await launch(screen,id);
      frame(0,180);frame(150000,30);frame(15000,15);
    }
    const {frame,g}=await launch(screen,0);
    frame(6000,174);
    g.photo(screen[0]+'-'+screen[2]+'-每日');
    g.tap('settings');g.tick(1000);
    assert.equal(g.view().timer.remaining,174000);
    g.tap('close');
    frame(129000,45);frame(15000,30);
    for(let sec=29;sec>0;sec--)frame(1000,sec);
    g.photo(screen[0]+'-'+screen[2]+'-末秒');
    g.tick(1000);
    assert.equal(g.view().timer.remaining,0);
    assert.equal(g.view().panel.name,'timeout');
  }
}finally{Date.now=real;}
console.log('计时标题通过 '+checks+' 帧 Canvas 验证，含 38 个限时站、每日末 30 秒、暂停、超时、普通站、好友及两类一手题。');
