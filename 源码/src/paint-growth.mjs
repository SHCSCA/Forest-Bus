import {supplyIcon} from './supply-art.mjs';
import {worldArtLayout} from './world-art-layout.mjs';
import {label,skin,rect,round,line,oval,pictogram,cover,art} from './paint-kit.mjs';
import {bookHeader,bookButton,ink,inkSoft,leaf,hairline} from './book-ui.mjs';
import {actor,bus} from './paint-sprites.mjs';
import {castNotes} from './station.mjs';
import {growthView,partnerCarNames} from './growth-model.mjs';
import {weeklyTrip} from './growth-trips.mjs';
import {honorPin,honorTrail} from './honor.mjs';
import {collectorTrail} from './collector-trail.mjs';
import {vehicleSkin,wearing} from './skins.mjs';
import {jointWake} from './joint-crest.mjs';
import {keepsakeIcon} from './keepsake.mjs';
import {chapters} from './core.mjs';

const center={align:'center',bold:true},right={align:'right',bold:true};
const tints=['#f9e1d2','#e0ebf4','#fcebc2','#e1ecd5','#efe4f4'];
const levels=['初见','点头之交','老熟人','好朋友','知心好友','最佳搭档'];
const lines=[
 ['你也在等早班车吗？','上车啦，慢慢来。','今天也坐靠窗那边？','车窗边给你留了座。','下次一起看晚霞吧。','小凳给你，坐会儿吧。'],
 ['你也喜欢喝咖啡？','这颗星星真亮！','今晚去数星星吗？','再攒几颗星就出发！','你来啦，我点了两杯。','今天我请你喝咖啡。'],
 ['一起挑第一辆车吧。','第一题就选对啦！','你的眼力可真好。','我来帮你盖个章。','这一站，换你考我！','这枚邮戳只给你。'],
 ['想坐着新车去泡温泉。','这颜色像春天的茶。','坐哪辆都听你的。','茶叶带好，出发吧。','泉水正暖，快来呀。','茶泡好了，等你呢。'],
 ['嘘，夜班刚开始。','同色车可别看花眼。','又见面啦，夜班搭子。','月亮在给我们带路。','一起送走末班车吧。','给你留了一小片月光。']
];
const letters=[
 ['赶早班车的日子里，你总是站着等大家。','下次坐一会儿吧，我替你看着车。'],
 ['杯子帮你暖好了，咖啡也加了奶。','今天的第一班车，我们一起坐吧。'],
 ['每一张票根上，都藏着一段旅行。','这一枚兔耳印，留给我们的下一站。'],
 ['车站旁的温泉又冒起了白雾。','等你收了班，就来喝杯热茶吧。'],
 ['你送走最后一辆车时，月亮刚好升起来。','把它夹在书里，明天再接着读。']
];
const pages=[
 '湖边的小站刚开张，红狐赶上了第一班车。',
 '薄雾散去，湖边的温泉冒出了第一串泡泡。',
 '花房撑起了玻璃屋顶，连雨天也是暖的。',
 '湖畔的钟楼响了，第一百站，欢迎回家。',
 '从湖畔到温泉，大家都来拍这张大合照。'
];

function sheet(c,y,h){
  rect(c,20,y+2,335,h,19,'#af90671a');
  rect(c,20,y,335,h,19,'#fffefa');
}
function heart(c,x,y,r,on=true){
  c.save();c.translate(x,y);c.scale(r,r);
  c.beginPath();c.moveTo(0,.91);c.bezierCurveTo(-2,-.26,-.62,-1.53,0,-.62);
  c.bezierCurveTo(.62,-1.53,2,-.26,0,.91);c.closePath();
  c.fillStyle=on?'#e67768':'#e9ded0';c.fill();
  if(on)oval(c,-.46,-.43,.18,.11,'#fff2d8');c.restore();
}
function glint(c,x,y,r){
  c.beginPath();c.moveTo(x,y-r);c.quadraticCurveTo(x,y,x+r*.77,y);
  c.quadraticCurveTo(x,y,x,y+r);c.quadraticCurveTo(x,y,x-r*.77,y);
  c.quadraticCurveTo(x,y,x,y-r);c.fillStyle='#dea75b';c.fill();
}
function spot(c,x,y,r,tint){
  const g=c.createLinearGradient(x,y-r,x,y+r);
  g.addColorStop(0,tint);g.addColorStop(1,'#fff9ee');
  oval(c,x,y,r,r,g);
  glint(c,x-r*.85,y-r*.52,r*.11);glint(c,x+r*.81,y-r*.38,r*.07);
}
function portrait(c,media,i,color,x,y,selected){
  const img=art(c,media,'cast/'+color+'-stand.webp');
  c.save();
  if(selected){oval(c,x,y,26,26,leaf);oval(c,x,y,24,24,'#fffdf8');}
  oval(c,x,y,22,22,tints[i]);c.clip();
  if(img?.width){
    const h=[107,108,88,104,105][i],w=h*img.width/img.height;
    c.drawImage(img,x-w*.5-[3,1,0,0,0][i],y-19,w,h);
  }else actor(c,media,color,x,y+23,42);
  c.restore();
}
function bottom(c,v,y,text,action,value){
  bookButton(c,v,text,24,y,327,44,action,value);
}
const cars=partnerCarNames;
const rewards=['车票 ×20','撤回券','洗牌券','磁铁券','泊位券'];
const goals=['主线通车','收集星星','答对解谜题','收集常规车皮','同色进阶答对'];
function rewardIcon(c,j,x,y,size){
  if(j)return supplyIcon(c,['','undo','shuffle','magnet','bay'][j],x,y,size);
  c.save();c.translate(x,y);c.rotate(-.24);c.scale(size/40,size/40);
  rect(c,-17,-11,34,23,4,'#ce883f','#854728',1.6);
  rect(c,-17,-13,34,22,4,'#ffda85','#854728',1.6);
  rect(c,-13,-10,18,16,2,'#ffeab1','#d59649',1);
  for(let k=-10;k<=5;k+=5)line(c,9,k,9,k+2,'#ac602e',1.4);
  heart(c,-4,-2,5);c.restore();
}
function skinBus(c,media,v,a,x,y,w,h,cap=4,dir='right',detail=false){
  bus(c,media,{color:a.color,cap,dir},x,y,w,h,{friend:true,plain:true,
    equipped:detail?v.profile.skins.equippedByColor:null,shineAt:v.reduce?undefined:v.t});
}
function friends(c,media,v,g,y,end,foot){
  const {panel:p,hitboxes:h}=v,i=p.friend,a=g.partners[i],full=a.level===a.max;
  g.partners.forEach((f,j)=>{
    const cx=55+66*j;
    portrait(c,media,j,f.color,cx,y+32,i===j);
    if(f.claimable){
      oval(c,cx+18,y+16,6,6,'#fffdf5');oval(c,cx+18,y+16,4.5,4.5,'#e27847');
    }
    h.push({x:cx-31,y:y+2,w:62,h:60,action:'friend',value:j});
  });
  const rowH=Math.min(240,(end-y)*.5),row=end-rowH;
  const cy=(row+y+62)/2,hero=row-y-66,ht=Math.min(hero*.87,210);
  const hop=v.reduce?0:Math.sin(Math.min(1,(v.t-(p.greet??-500))/460)*Math.PI);
  spot(c,97,cy,Math.min(72,ht*.48),tints[i]);
  oval(c,97,cy+ht*.488,ht*.20,ht*.038,'#5a41281c');
  actor(c,media,a.color,97,cy+ht*.5-hop*6,ht,castNotes[a.color].poses[p.reply?2:1],false,hop,.055*hop);
  label(c,a.name,181,cy-36,23,ink,{serif:true,bold:true});
  label(c,levels[a.level],181+25*a.name.length+5,cy-34,12,leaf,{bold:true});
  for(let j=0;j<5;j++)heart(c,191+j*27,cy-3,10,j<a.level);
  label(c,p.reply?castNotes[a.color].tap:lines[i][a.level],181,cy+30,13,'#6d5c4d',{max:175});
  h.push({x:20,y:y+64,w:335,h:hero,action:'friend',value:i});
  sheet(c,row,rowH);
  const title=full?'五颗心已集齐':goals[i]+' · 距下颗心还差 '+(a.target-a.value)+' '+a.unit;
  label(c,title,38,row+rowH*.106,14.5,ink,{bold:true,max:211});
  label(c,a.value+' / '+a.target+' '+a.unit,336,row+rowH*.106,12.6,leaf,right);
  rect(c,38,row+rowH*.19,298,6,4,'#efeae1');
  if(a.value)rect(c,38,row+rowH*.19,298*Math.min(1,a.value/a.target),6,4,'#78a88a');
  for(let j=0;j<5;j++){
    const x=63+j*62.3,on=j<a.level,claimed=j<a.claimed;
    if(on&&!claimed)rect(c,x-28,row+.246*rowH,56,.37*rowH,13,'#fff1d8');
    rewardIcon(c,j,x,row+rowH*.346,Math.min(36,rowH*.17));
    label(c,rewards[j],x,row+rowH*.475,11.5,on?ink:inkSoft,center);
    label(c,claimed?'已领取':on?'可领取':(j+1)+' 心',x,row+rowH*.556,10.5,claimed?leaf:on?'#b34f22':inkSoft,{align:'center',bold:on});
  }
  line(c,38,row+rowH*.66,336,row+rowH*.66,hairline);
  const sy=row+rowH*.822;
  skinBus(c,media,v,a,79,sy,86,Math.min(55,rowH*.26));
  label(c,cars[i],132,sy-9,14,ink,{bold:true,max:107});
  label(c,a.skinOn?'已穿戴':a.skinOwned?'查看专属车皮':full?'满心 · 待领取':'5 心专属 · 预览',132,sy+11,11.5,leaf);
  h.push({x:22,y:row+rowH*.67,w:212,h:rowH*.33,action:'friendCar',value:i});
  line(c,236,sy-18,236,sy+18,hairline);
  keepsakeIcon(c,i,292,sy-9,Math.min(36,rowH*.17));
  label(c,a.keepsake,292,sy+15,11.5,full?leaf:inkSoft,{align:'center',max:105});
  if(full)h.push({x:239,y:row+rowH*.67,w:114,h:rowH*.33,action:'giftOpen',value:i});
  const route=[['继续主线','play'],['去路线图摘星','map'],['去一步解谜','handBook',1],['去收集车皮','seeSkins','green'],['去同色进阶','handBook',69]][i];
  if(a.claimable)bottom(c,v,foot,'领取 '+a.claimable+' 份奖励'+(full?'和专属车皮':''),'heartClaim',a.color);
  else if(full)bottom(c,v,foot,a.skinOn?'查看专属车皮':'试穿专属车皮','friendCar',i);
  else bottom(c,v,foot,...route);
}
function receipt(c,media,v,g,y,end,foot){
  const {receipt:r,friend:i,openAt}=v.panel,a=g.partners[i],h=end-y;
  const u=v.reduce?1:Math.min(1,(v.t-openAt)/500),lift=15*(1-u)**3;
  c.save();c.translate(0,lift);sheet(c,y,h);
  label(c,a.name+'的心意已收下',187.5,y+h*.105,21,ink,{...center,serif:true});
  const cy=y+h*.36,radius=Math.min(h*.18,85);
  spot(c,187.5,cy,radius,tints[i]);
  if(r.skin)skinBus(c,media,v,a,187.5,cy,260,Math.min(142,h*.31));
  else actor(c,media,a.color,187.5,cy+radius,radius*2,castNotes[a.color].poses[1]);
  for(let j=0;j<5;j++)heart(c,127.5+30*j,y+h*.596,9+(j>=r.from-1&&j<r.to?3*Math.sin(u*Math.PI):0),j<a.level);
  label(c,r.skin?'解锁专属车皮 · '+cars[i]:'第 '+(r.from===r.to?r.to:r.from+' 至 '+r.to)+' 颗心的奖励',187.5,y+h*.69,16,leaf,center);
  for(let j=r.from;j<=r.to;j++){
    const x=187.5+(j-(r.from+r.to)/2)*62;
    rewardIcon(c,j-1,x,y+h*.813,Math.min(40,h*.105));
    label(c,rewards[j-1]+(j===1?'':' ×1'),x,y+h*.91,11.5,ink,center);
  }
  c.restore();
  if(r.skin)bottom(c,v,foot,'去试穿 · '+cars[i],'friendCar',i);
  else bottom(c,v,foot,'收好啦','close',null);
}
function friendCar(c,media,v,g,y,end,foot){
  const {friend:i,cap,dir}=v.panel,a=g.partners[i],h=end-y,cy=y+h*.365;
  sheet(c,y,h);
  label(c,cars[i],187.5,y+h*.092,22,ink,{...center,serif:true});
  label(c,a.name+'的满心专属车皮',187.5,y+h*.166,13,leaf,center);
  spot(c,187.5,cy,Math.min(101,h*.163),tints[i]);
  skinBus(c,media,v,a,187.5,cy,268,Math.min(h*.30,175),cap,dir,true);
  bookButton(c,v,cap+' 座 · 换车型',62,y+h*.578,118,36,'compareSeats',null,'minor');
  bookButton(c,v,'转个方向',195,y+h*.578,118,36,'compareDir',null,'minor');
  for(let j=0;j<5;j++)heart(c,127.5+j*30,y+h*.766,10,j<a.level);
  label(c,a.skinOwned?(a.skinOn?'已穿戴 · 卸下后恢复之前的车皮':'穿戴后会替换同色车辆的外观'):goals[i]+'  '+a.value+' / '+a.goals[4]+' '+a.unit,187.5,y+h*.881,14,ink,center);
  if(a.skinOwned)bottom(c,v,foot,a.skinOn?'卸下专属车皮':'穿上'+cars[i],'friendWear',a.color);
  else if(a.level===5)bottom(c,v,foot,'领取奖励和专属车皮','heartClaim',a.color);
  else if(v.panel.shopDetail)bottom(c,v,foot,'去看'+a.name+'的好感进度','growthTab',0);
  else bottom(c,v,foot,'返回伙伴页','close',null);
}
function present(c,media,v,g,y,end,foot){
  const i=v.panel.friend,a=g.partners[i],h=end-y;
  const u=v.reduce?1:Math.min(1,(v.t-v.panel.openAt)/380),rise=12*(1-u)**3;
  c.save();c.translate(0,rise);
  sheet(c,y,h);
  label(c,'来自'+a.name+'的礼物',187.5,y+h*.09,15,leaf,center);
  const cy=y+h*.365,r=Math.min(99,h*.224);
  spot(c,187.5,cy,r,tints[i]);oval(c,167,cy+r*.95,r*.83,r*.068,'#75503514');
  actor(c,media,a.color,146,cy+r*.99,r*1.94,castNotes[a.color].poses[1]);
  keepsakeIcon(c,i,227,cy+r*.42,r*(1+.1*Math.sin(Math.PI*u)));
  label(c,a.keepsake,187.5,y+h*.67,23,ink,{...center,serif:true});
  letters[i].forEach((l,j)=>label(c,l,187.5,y+h*.774+23*j,13,'#6b5b50',{align:'center',max:295}));
  for(let j=0;j<5;j++)heart(c,149.5+j*19,y+h*.925,6.3);
  c.restore();bottom(c,v,foot,'收好纪念卡','giftClose');
}
function weekly(c,media,v,g,y,end,foot){
  const a=g.weekly,idx=['route','hand','stars','advanced'].indexOf(a.kind);
  const rowH=Math.min(221,(end-y)*.459),row=end-rowH,hero=row-y;
  const until=new Date(Date.parse(a.start+'T00:00:00Z')+6*86400000).toISOString().slice(5,10);
  const color=['green','yellow','blue','purple'][idx];
  label(c,a.name,187.5,y+hero*.115,22,ink,{...center,serif:true});
  label(c,a.start.slice(5).replace('-','.')+' — '+until.replace('-','.')+'    周一换新',187.5,y+hero*.115+27,12,inkSoft,{align:'center'});
  const base=row-hero*.1,ht=Math.min(156,hero*.596);
  spot(c,220,base-ht*.48,ht*.595,tints[[3,2,1,4][idx]]);
  oval(c,187.5,base,119,6,'#b7996933');
  actor(c,media,color,270,base,ht,castNotes[color].poses[1],true);
  bus(c,media,{color,cap:4,dir:'right'},153,base-ht*.315,180,ht*.66,
    {friend:v.friends?.[color],equipped:v.profile.skins.equippedByColor,plain:true,shineAt:v.reduce?undefined:v.t});
  sheet(c,row,rowH);
  label(c,a.task,187.5,row+rowH*.14,14.5,ink,{...center,max:302});
  const cy=row+rowH*.36;
  line(c,88,cy,286,cy,'#e7e6d9',3);
  if(a.value>=2)line(c,88,cy,88+(a.value-1)*99.5,cy,'#8dbc9a',3);
  a.keys.concat(['','','']).slice(0,3).forEach((key,i)=>{
    const x=88+i*99.5,n=Number(key.slice(1));
    const text=!key?'待盖章':key[0]==='s'?'第 '+n+' 站':key[0]==='d'?'每日加急':n>68?'进阶 '+(n-68):'入门 '+n;
    oval(c,x,cy,15,15,key?'#488668':'#efece3');
    if(key){line(c,x-6,cy,x-1,cy+5,'#fffef8',2.4);line(c,x-1,cy+5,x+7,cy-5,'#fffef8',2.4);}
    else label(c,i+1,x,cy,14,inkSoft,center);
    label(c,text,x,cy+27,12,key?leaf:inkSoft,{align:'center'});
  });
  line(c,38,row+rowH*.64,337,row+rowH*.64,hairline);
  const prize=g.honors.find(h=>!h.done)??g.honors[2],cy2=row+rowH*.819;
  honorPin(c,73,cy2,13,1+g.honors.indexOf(prize),v.reduce?undefined:v.t);
  label(c,a.done?'本周印章已收好':'完成三次，收获一枚周章',115,cy2-10,14,ink,{bold:true});
  label(c,'累计 '+g.stamps+' 枚  ·  '+(prize.done?'已集齐三款发车特效':prize.target+' 枚解锁'+prize.name),115,cy2+12,12,inkSoft);
  label(c,'›',320,cy2,23,leaf,center);
  v.hitboxes.push({x:24,y:row+rowH*.65,w:327,h:rowH*.35,action:'growthTab',value:3});
  const route=weeklyTrip(v.profile,a);
  bottom(c,v,foot,route.label,route.action,route.value);
}
// 五个故事场景只在纪念页合成，不建设也不替换玩家自己的车站。
function keepsake(c,media,pos,y,h){
  const theme=pos===4?'sakura-night':'lake-dawn',key='worlds/'+theme;
  const img=art(c,media,key+'-base.webp');
  if(!img?.width)cover(c,art(c,media,key+'-preview.webp'),24,y,327,h);
  else{
    const scale=Math.max(327/2240,h/1260);
    c.save();c.translate(187.5-1120*scale,y+h/2-630*scale);c.scale(scale,scale);
    c.drawImage(img,0,0,2240,1260);
    const sakura=pos===4;
    const tiers=[[0,0,0,0,0],[2,0,0,0,0],[2,2,1,0,0],[2,2,2,2,2],[2,2,2,2,2]][pos];
    tiers.forEach((tier,i)=>{
      if(!tier)return;
      const [x,z]=worldArtLayout[+sakura].slots[i][tier-1];
      const patch=art(c,media,'worlds/slots/'+(sakura?'sakura':'lake')+'-0'+(i+1)+'-'+tier+'.webp');
      if(patch?.width)c.drawImage(patch,x,z,patch.width,patch.height);
    });
    c.restore();
  }
  for(let i=0;i<=pos;i++){
    const color=['red','blue','yellow','green','purple'][i],x=187.5+(i-pos*.5)*44;
    oval(c,x,y+h-7,20,4,'#46291355');
    actor(c,media,color,x,y+h-7,Math.min(79,h*.37),castNotes[color].poses[1],i>2);
  }
}
function album(c,media,v,g,y,end,foot){
  const pos=v.panel.stop,a=g.milestones[pos],num=g.milestones.filter(s=>s.done).length;
  const height=end-y,photoH=Math.min(313,height*.548);
  const photoY=y+height*.058;
  c.save();round(c,24,photoY,327,photoH,17);c.clip();
  rect(c,24,photoY,327,photoH,0,'#f0e6d0');
  if(a.done)keepsake(c,media,pos,photoY,photoH);
  else{
    cover(c,art(c,media,'scenes/'+chapters[pos].look+'.webp'),24,photoY,327,photoH);
    rect(c,24,photoY,327,photoH,0,'#362b24a6');
    pictogram(c,'lock',187.5,photoY+photoH*.5-22,'#fffdf5',18);
    label(c,'再通车 '+(a.target-v.profile.cleared.length)+' 站，解锁这张合影',187.5,photoY+photoH/2+11,15,'#fffdf5',center);
  }
  c.restore();
  label(c,a.name,187.5,photoY+photoH+30,21,ink,{...center,serif:true});
  label(c,a.done?pages[pos]:'主线每多通一站，就离下一张合影近一步。',187.5,photoY+photoH+58,12.8,inkSoft,{align:'center',max:323});
  const cy=end-Math.min(84,height*.157);
  line(c,52,cy,323,cy,'#dccfb9',2);
  if(num>1)line(c,52,cy,52+67.75*(num-1),cy,'#7aa285',2);
  g.milestones.forEach((a,j)=>{
    const x=52+j*67.75,on=pos===j;
    if(on){oval(c,x,cy,12,12,leaf);oval(c,x,cy,10.4,10.4,'#fffdf8');}
    oval(c,x,cy,on?7:5.8,on?7:5.8,a.done?'#498765':'#c5b79d');
    label(c,a.target+' 站',x,cy+26,12.4,on?leaf:inkSoft,{align:'center',bold:on});
    v.hitboxes.push({x:x-31,y:cy-18,w:62,h:59,action:'growthStop',value:j});
  });
  bottom(c,v,foot,'打开通勤手账','diary');
}
function honor(c,media,v,g,y,end,foot){
  const tier=v.panel.tier,t=v.reduce?undefined:v.t,chosen=g.honors[tier-1];
  const height=end-y,listH=Math.min(236,height*.434),top=end-listH,hero=top-y;
  const color=g.partners[v.panel.friend].color;
  label(c,chosen.name,187.5,y+hero*.126,21,ink,{...center,serif:true});
  label(c,v.reduce?'已开启减少动态，发车特效暂停显示':'满载发车时出现 · 五色通用',187.5,y+hero*.126+26,12,inkSoft,{align:'center'});
  const equipped=v.profile.skins.equippedByColor,pair=wearing(equipped,'crown');
  const collector=!v.reduce&&!v.friends?.[color]&&vehicleSkin(equipped,color)?.story;
  const cy=y+hero*.56,carH=Math.min(hero*.47,collector?72:104),w=carH*1.8;
  const now=(t??0)+1400,cx=v.reduce?187.5:(collector?269:224)+5*Math.sin(now*.0027);
  const track=at=>({x:cx-(now-at)*w*(collector?.00153:.00057),y:cy+(collector?0:carH*.13),dx:1,dy:0});
  oval(c,cx,cy+carH*.43,w*.47,carH*.075,'#c6af8138');
  if(collector)collectorTrail(c,color,track,now,0,w,{preview:true,pair,tier});
  else if(!v.reduce){
    honorTrail(c,track,now,0,w,tier,{joint:pair});
    if(pair)jointWake(c,track,now,0,w,{amount:3});
  }
  bus(c,media,{color,cap:4,dir:'right'},cx,cy,w,carH,
    {plain:true,friend:v.friends?.[color],equipped:v.profile.skins.equippedByColor,shineAt:t});
  g.partners.forEach((p,j)=>{
    const x=85.5+j*51,cy=top-hero*.105,on=p.color===color;
    if(on){oval(c,x,cy,15.7,15.7,skin[p.color].line);oval(c,x,cy,14,14,'#fffefa');}
    oval(c,x,cy,10.8,10.8,skin[p.color].base);
    if(on){line(c,x-4.5,cy,x-1,cy+4,'white',2);line(c,x-1,cy+4,x+5,cy-4,'white',2);}
    v.hitboxes.push({x:x-23,y:cy-21,w:46,h:42,action:'friend',value:j});
  });
  const pitch=listH/3;
  sheet(c,top,listH);
  g.honors.forEach((a,i)=>{
    const row=top+pitch*i,on=i+1===tier,cy=row+pitch/2;
    if(i)line(c,39,row,337,row,hairline);
    if(on)rect(c,20,cy-12,4,24,2,leaf);
    honorPin(c,66,cy,Math.min(13,pitch*.211),i+1,t);
    label(c,a.name,111,cy,15,on?leaf:ink,{bold:on});
    const status=a.done?(i+1===g.wornTier?'已开启':'已获得'):g.stamps+' / '+a.target+' 枚周章';
    label(c,status,335,cy,12.6,a.done?leaf:inkSoft,{align:'right',bold:on});
    v.hitboxes.push({x:20,y:row,w:335,h:pitch,action:'honorTier',value:i+1});
  });
  if(chosen.done)bottom(c,v,foot,(tier===g.wornTier?'关闭':'开启')+' · '+chosen.name,'honorWear');
  else bottom(c,v,foot,'去做周任务','growthTab',1);
}
const tabs=[['伙伴',0],['周主题',1],['纪念册',2],['荣誉特效',3]];
export function growthPage(c,media,v){
  const g=growthView(v.profile),tab=v.panel.tab;
  const top=bookHeader(c,v,'车站成长簿',tabs,'growthTab',tab);
  const gap=Math.max(0,v.stage.dock-top-24-600)*.5;
  const draw=v.panel.gift?present:v.panel.receipt?receipt:v.panel.carPage?friendCar:[friends,weekly,album,honor][tab];
  draw(c,media,v,g,top+12+gap,v.stage.dock-17-gap,v.stage.dock+1);
}
