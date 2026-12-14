import {vehicle} from './core.mjs';
import {area,parkPos,parkSize} from './board-layout.mjs';
import {findSkin,busSkins} from './skins.mjs';
import {bookHeader,bookButton,ink,inkSoft,leaf,hairline} from './book-ui.mjs';
import {bus,actor} from './paint-sprites.mjs';
import {dayKey} from './game-date.mjs';
import {emblem} from './challenge-icons.mjs';
import {icon} from './home-hud.mjs';
import {supplyIcon} from './supply-art.mjs';
import {honorPin} from './honor.mjs';
import {growthView} from './growth-model.mjs';
import {button,label,line,wood,rect,oval,skin,hint,warm,forest,arrow,pressScale,cover} from './paint-kit.mjs';

const center={align:'center',bold:true};
const colorName={red:'红',yellow:'黄',blue:'蓝',green:'绿',purple:'紫'};
const tags=['#235f58','#84492d'];
function route(advanced){
  return advanced?{start:69,count:33,name:'同色进阶'}:{start:1,count:68,name:'解谜入门'};
}
function todo(solved,first,count,after=first-1){
  for(let i=1;i<=count;i++){
    const id=first+(after-first+i)%count;
    if(!solved.includes(id))return id;
  }
}
function carName(car){
  return colorName[car.color]+'车 '+car.cap+'座';
}

function dailyContinue(saved){
  if(!saved)return '';
  if(saved.lost||!saved.remaining)return '查看未完成班次';
  const t=Math.ceil(saved.remaining/1000);
  return '继续调度  ·  '+String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
}

export function challengeHub(c,media,v){
  const {stage,profile,hitboxes:h}=v;
  const top=bookHeader(c,v,'车站挑战',[],'',null);
  label(c,'加急班次每天零点换新  ·  周一开启新主题',187.5,top-22,12,inkSoft,{align:'center'});
  const g=growthView(profile),week=g.weekly,done=profile.days.includes(dayKey());
  const prize=busSkins.find(s=>s.story&&!profile.skins.unlocked.includes(s.id));
  const intro=prize?.intro,show=prize||findSkin('night-yellow');
  const needed=prize&&(intro||prize.advanced)-profile.oneHand.filter(id=>intro?id<=68:id>68).length;
  const rows=[
    ['daily',null,'每日加急',dailyContinue(v.dailyResume)||'3 分钟内送走全部乘客',done?'今日车票已领取':'今日首通至少领 20 张车票','#ffdfb5','#9c5129'],
    ['handBook',prize&&!intro?69:1,'一步解谜',profile.giftDay>=dayKey()?'选对下一辆车，不耗体力':'答对领每日补给，不耗体力',prize?'再答对 '+needed+' 道'+(intro?'入门':'进阶')+'题领典藏车皮':'已集齐五款典藏车皮','#f9ded5','#a04d3e'],
    ['growth',1,'周主题',week.name+'  '+week.value+' / '+week.target,week.done?'本周已集章，查看荣誉特效':'集周章，解锁发车特效','#d8ecdc',leaf]
  ];
  const room=stage.dock+40-top,dy=Math.min(192,room/3.18),height=dy-16;
  rows.forEach(([action,value,title,desc,reward,tint,color],i)=>{
    const y=top+room/2+(i-1)*dy,scale=pressScale(h,action,value);
    c.save();c.translate(187.5,y);c.scale(scale,scale);c.translate(-187.5,0);
    rect(c,20,2-height/2,335,height,21,'#75553714');
    rect(c,20,-height/2,335,height,21,'#fffefa',hairline);
    const r=Math.min(45,height*.38),t=c.createLinearGradient(0,-r,0,r);
    t.addColorStop(0,tint);t.addColorStop(1,'#fff9ec');oval(c,81,0,r,r,t);
    if(!i){
      actor(c,media,'red',69,r,r*2.1,'ticket');
      c.save();c.translate(101,6);c.scale(1.45,1.45);emblem(c);c.restore();
    }else if(i===1){
      bus(c,media,{color:show.color,cap:4,dir:'right'},81,2,99,58,{plain:true,equipped:{[show.color]:show.id},shineAt:v.reduce?undefined:v.t});
    }else honorPin(c,81,0,19,Math.min(3,g.honorLevel+1),v.reduce?undefined:v.t);
    const gap=Math.min(29,height*.22);
    label(c,title,144,-gap,19,ink,{bold:true,serif:true});
    label(c,desc,144,1,13,inkSoft,{max:176});
    label(c,reward,144,gap,12.5,color,{bold:true,max:180});
    line(c,330,-5,335,0,'#ae9880',1.8);line(c,335,0,330,5,'#ae9880',1.8);
    c.restore();h.push({x:20,y:y-height/2,w:335,h:height,action,value});
  });
}

export function dailyIntro(c,media,v){
  const done=v.profile.days.includes(dayKey()),{stage}=v;
  const head=bookHeader(c,v,'每日加急',[],'',null),h=Math.min(540,stage.dock-head),y=head+(stage.dock-head-h)*.5;
  label(c,'每天零点换新题  ·  不影响主线进度',187.5,head-22,12,inkSoft,{align:'center'});
  const base=y+h*.344,r=Math.min(h*.28,143),time=v.reduce?0:v.t/1000;
  const tint=c.createLinearGradient(0,base-r,0,base);
  tint.addColorStop(0,'#ffebc1');tint.addColorStop(1,'#fffaef');
  oval(c,188,base-r*.44,r*.69,r*.63,tint);
  oval(c,188,base,r*1.04,7,'#dcc8a957');
  actor(c,media,'red',190+r*.55,base,r,'stand',true);
  bus(c,media,{color:'green',dir:'right',cap:4},188-r*.27,base-r*.32,1.53*r,.78*r,{plain:true});
  c.save();c.translate(188-r*.82,base-r*(.88+.024*Math.sin(3*time)));c.scale(1.45,1.45);emblem(c);c.restore();
  label(c,'3 分钟内送走全部乘客',187.5,y+h*.45,22,ink,{...center,serif:true});
  label(c,'按队首乘客的颜色派车，车坐满就会出发。',187.5,y+h*.525,12.5,inkSoft,{align:'center'});
  const cy=y+h*.695;
  rect(c,26,cy-h*.108,323,h*.216,17,done?'#e3efe2':'#fbeaca');
  label(c,done?'今日车票已领取':'今日首通至少得 20 张车票',187.5,cy-h*.035,17,done?leaf:'#99512d',center);
  label(c,done?'可以再玩，重复通关不再发票':'接送贵宾、触发顺风绿波还能多拿车票',187.5,cy+h*.038,12,done?leaf:'#935a3c',{align:'center'});
  label(c,'开局免费，派车或超时后重开消耗 1 杯咖啡',187.5,y+h*.90,12,inkSoft,{align:'center'});
  bookButton(c,v,dailyContinue(v.dailyResume)||(done?'再玩一次 · 开始计时':'开始计时  ·  03:00'),24,stage.dock+1,327,44,'dailyStart');
}

export function handBook(c,media,v){
  const {profile,hitboxes:h,stage,panel:{advanced,page}}=v;
  const {start,count}=route(advanced),solved=profile.oneHand;
  const tally=adv=>solved.filter(id=>(id>68)===adv).length;
  const tabs=[false,true].map(adv=>{
    const r=route(adv);
    return [r.name+'  '+tally(adv)+'/'+r.count,r.start];
  });
  const top=bookHeader(c,v,'一步解谜',tabs,'handBook',start);
  const day=Math.floor((Date.now()+28800000)/86400000),daily=start+day%count;
  const y=top+13,room=stage.dock-y,brief=Math.min(151,room*.32);
  label(c,advanced?'两辆同色车，选几座才不会堵？':'只剩一个空位，该派哪辆车？',187.5,y+13,17,ink,{...center,serif:true});
  label(c,profile.giftDay>=dayKey()?'今日补给已领取，明天再来吧':'每天答对一题，咖啡、撤回券、泊位券任选一份',187.5,y+38,12,inkSoft,{align:'center',max:318});
  const track=advanced?'advanced':'intro';
  const pool=busSkins.filter(d=>d[track]).sort((a,b)=>a[track]-b[track]);
  const prize=pool.find(d=>!profile.skins.unlocked.includes(d.id)),show=prize||pool[0];
  const py=y+(brief+50)*.5,space=brief-50;
  rect(c,20,y+50,335,space,15,advanced?'#efe9f5':'#f9e7d6');
  bus(c,media,{color:show.color,cap:4,dir:'right'},81,py,105,Math.min(space*.86,59),{plain:true,equipped:{[show.color]:show.id},shineAt:v.reduce?undefined:v.t});
  label(c,prize?'再答对 '+Math.max(0,prize[track]-tally(advanced))+' 道新题解锁':advanced?'进阶车皮已集齐':'已获得入门奖励',146,py-11,12,inkSoft,{max:197});
  label(c,prize||!advanced?show.name:'去装扮看看吧',146,py+10,16,ink,{bold:true});
  const pages=Math.ceil(count/16),grid=y+brief+53,dy=Math.min(86,(stage.dock-grid-40)/4);
  bookButton(c,v,solved.includes(daily)?'重温今日题':'今日推荐',20,grid-42,104,32,'handStart',daily,'minor');
  label(c,(page+1)+' / '+pages,178,grid-26,12,inkSoft,center);
  for(const [i,text] of ['上页','下页'].entries()){
    const p=page+(i?1:-1),enabled=p>=0&&p<pages;
    bookButton(c,v,text,237+62*i,grid-42,56,32,enabled?'handPage':null,p,enabled?'minor':'muted');
  }
  for(let i=0;i<16;i++){
    const index=16*page+i,id=start+index;
    if(index>=count)break;
    const x=20+i%4*86,t=grid+Math.floor(i/4)*dy,ok=solved.includes(id);
    const picked=v.press?.action==='handStart'&&v.press.value===id;
    rect(c,x,t,77,dy-7,11,picked?'#f7d796':ok?'#dcecdf':'#fffefb',ok?'#b2d2be':hairline);
    label(c,String(index+1).padStart(2,'0'),x+38.5,t+(dy-7)*.5,17,ok?leaf:ink,center);
    if(ok){
      oval(c,x+63,t+12,6,6,'#3e8165');
      line(c,x+60,t+12,x+62,t+14,'#fff',1.5);line(c,x+62,t+14,x+66,t+10,'#fff',1.5);
    }
    h.push({x,y:t,w:77,h:dy-7,action:'handStart',value:id});
  }
  label(c,'不耗体力  ·  每题只计一次  ·  不影响主线',187.5,grid+dy*4+14,12,inkSoft,{align:'center'});
  const next=todo(solved,start,count),foot=stage.dock+1;
  bookButton(c,v,'查看车皮',20,foot,114,44,'seeSkins',show.color,'minor');
  bookButton(c,v,next?'挑战第 '+(next-start+1)+' 题':'从头再玩',144,foot,211,44,'handStart',next||start);
}

export function handControls(c,v){
  const {hand,stage,hitboxes:h}=v,y=stage.controlsY;
  const trial=hand.design;
  button(c,h,trial?'返回试穿':'题库',15,y,85,30,trial?'endDrive':'handBook',null,'cream','back');
  if(!trial&&v.kind==='wechat')button(c,h,'邀好友同题',107,y,93,30,'share');
  button(c,h,'',265,y,39,30,'settings',null,'cream','sound');
  button(c,h,'回车站',309,y,53,30,'home');
}

export function handBoard(c,v){
  const {level,hand,stage,hitboxes:h}=v,trial=hand.design;
  for(let i=h.length-1;i>=0;i--){
    const {action,value}=h[i];
    if(action==='openbay'||action==='side'||action==='car'&&(hand.outcome||!hand.choices.includes(value)))h.splice(i,1);
  }
  const follow=hand.ready?hand.follow[hand.step]:null;
  const prompt=trial?'试驾不扣车票，也不会自动穿戴':hand.step?'通关演示 · '+hand.step+' / '+hand.follow.length:
    hand.advanced?'只用三个泊位，先派哪辆才能通关？':'只剩一个泊位，哪辆能让三车满载？';
  rect(c,17,stage.cueY,341,25,7,'#fff7e5f5','#86664c');
  label(c,(hand.fromFriend&&!hand.step?'好友同题 · ':'')+prompt,187.5,stage.cueY+13,12,warm,{...center,max:320});
  rect(c,0,stage.dock,375,stage.h-stage.dock,0,'#e9d2a8','#8c704f');
  if(hand.outcome&&!follow){
    if(!v.panel)label(c,'正在调度…',187.5,stage.dock+27,14,forest,center);
    return;
  }
  const choices=follow?[follow]:hand.choices;
  choices.forEach((id,i)=>{
    const car=vehicle(level,id),a=area(level,stage),p=parkPos(level,car,stage);
    const {w,h:height}=parkSize(a,car),x=p.x-w/2,y=p.y-height/2;
    const fill=tags[i],letter=i?'B':'A';
    rect(c,x,y,w,height,6,null,'#fffbdc',4);
    rect(c,x,y,w,height,6,null,fill,2.2);
    if(!trial&&!follow){
      oval(c,x+5,y+height-5,9,9,'#fffbe7');
      oval(c,x+5,y+height-5,7.7,7.7,fill);
      label(c,letter,x+5,y+height-4.6,11,'white',center);
    }
    const wide=trial||follow,bx=wide?21:13+i*179,bw=wide?333:170,by=stage.dock+8;
    const text=(follow?'下一步 · ':trial?'试驾 · ':'')+carName(car);
    const action=follow?'handStep':'car';
    rect(c,bx,by+2,bw,42,9,'#442d1e');
    rect(c,bx,by,bw,42,9,v.press?.value===id?'#564027':fill,'#fff8d8');
    if(!wide){
      oval(c,bx+22,by+21,11,11,'#fffbea');
      label(c,letter,bx+22,by+21,14,fill,center);
    }
    oval(c,bx+(wide?87:49),by+21,6.5,6.5,'#fffbea');
    oval(c,bx+(wide?87:49),by+21,5.6,5.6,skin[car.color].base);
    label(c,text,bx+(wide?164:93),by+21,15,'#fffbea',center);
    arrow(c,bx+(wide?245:146),by+21,car.dir,10,'#fffbea');
    h.push({x:bx,y:by,w:bw,h:42,action,value:id});
  });
}

// 邀请卡只使用出题时的两个选项，不带答案、玩家身份或个人进度。
export function handInvitation(c,media,hand){
  const cars=hand.choices.map(id=>vehicle(hand.level,id));
  if(cars.some(car=>!media('vehicles/'+car.cap+'-'+(car.dir==='left'?'right':car.dir)+'-'+car.color+'.webp')))return false;
  const bg=media('scenes/morning.webp')||media('scenes/home.webp');
  if(!cover(c,bg,0,0,400,320))return false;
  const mist=c.createLinearGradient(0,0,0,320);
  mist.addColorStop(0,'#fff9e8f5');mist.addColorStop(.41,'#fff7dd55');mist.addColorStop(1,'#67413088');
  c.fillStyle=mist;c.fillRect(0,0,400,320);
  label(c,'森林巴士站   ·   好友同题',200,28,16,forest,center);
  label(c,hand.advanced?'两辆同色车，先派几座？':'只剩一个泊位，先派哪辆？',200,68,28,warm,{...center,max:367});
  cars.forEach((car,i)=>{
    const cx=106+i*188,color=tags[i];
    rect(c,cx-86,137,172,160,20,'#44271055');
    rect(c,cx-86,133,172,160,20,'#fffaf0','#e5c597',2);
    oval(c,cx,135,23,23,color);label(c,i?'B':'A',cx,136,26,'white',center);
    bus(c,media,car,cx,206,146,84,{plain:true});
    label(c,carName(car),cx-13,268,20,color,center);
    arrow(c,cx+46,268,car.dir,12,color);
  });
  return true;
}

export function handGiftCard(c,v){
  const h=v.hitboxes,y=(v.stage.h-350)/2;
  wood(c,21,y,333,350,14);
  button(c,h,'',307,y+14,30,29,'close',null,'cream','close');
  label(c,'今日解谜补给',43,y+35,21,forest,{bold:true,serif:true});
  label(c,'答对啦！以下任选一份，每天可领一次。',43,y+67,12,hint);
  const items=[
    ['coffee','咖啡 ×1','体力 '+v.coffee.count+' / 5',v.coffee.count>=5],
    ['undo','撤回券 ×1','撤回上一步调度',v.profile.supplies.undo>=10000],
    ['bay','扩展泊位券 ×1','使用后本关多一个泊位',v.profile.supplies.bay>=10000]
  ];
  items.forEach(([key,title,desc,full],i)=>{
    const cy=y+124+i*78;
    rect(c,38,cy-34,299,68,13,'#fff9ec','#dac195');
    if(key==='coffee')icon(c,key,70,cy+2,25);
    else supplyIcon(c,key,70,cy,44);
    label(c,title,103,cy-10,14,warm,{bold:true});
    label(c,desc,103,cy+12,11,hint,{max:141});
    button(c,h,full?'已满':'领取',254,cy-17,70,34,full?null:'takeGift',key,full?'silent':'main');
  });
}

export function handResultCard(c,v){
  const {hand,hitboxes:h,profile}=v;
  const {correct,boarded,departed,reason}=hand.outcome;
  const {name,start,count}=route(hand.advanced);
  const unlocked=findSkin(hand.unlocks?.[0]),trial=hand.design;
  const complete=hand.step>0;
  const gift=!trial&&correct&&hand.solvedOn===dayKey()&&!(profile.giftDay>=hand.solvedOn);
  const height=trial?235:gift?419:374,y=(v.stage.h-height)/2;
  wood(c,21,y,333,height,14);
  button(c,h,'',307,y+14,30,29,'close',null,'cream','close');
  label(c,trial?'试驾完成':complete?'全站已送达':correct?'这一步选对了！':'再想一想',43,y+36,22,correct?forest:'#91452e',{bold:true,serif:true});
  if(trial){
    label(c,trial.name+'  ·  '+trial.rarity,43,y+77,14,warm,{bold:true});
    label(c,'已完成一次接送，原穿戴与存档保持不变。',43,y+103,11,hint);
    button(c,h,'返回试穿',41,y+127,293,36,'endDrive',null,'main');
    button(c,h,'回车站',41,y+172,293,36,'home');return;
  }
  const next=todo(profile.oneHand,start,count,hand.id);
  rect(c,41,y+64,293,48,8,correct?'#dce8cb':'#f6d3ad');
  label(c,complete?'已演示全部 '+hand.step+' 手后续':boarded+' 人上车   ·   '+departed+' 辆满载发车',187.5,y+88,16,forest,center);
  label(c,reason,187.5,y+136,13,warm,{...center,max:286});
  const note=correct?hand.repeat?'这题已答对过，进度不重复累计。':'已点亮「'+name+'」第 '+(hand.id-start+1)+' 题。':
    hand.advanced?'按三泊位、无道具规则，这条路线无法通关。':'看清队首乘客和已经停靠的两辆车。';
  label(c,hand.weekNote||note,187.5,y+160,11.4,hint,{align:'center',max:285});
  if(unlocked)button(c,h,'新车皮 · '+unlocked.name+'  去穿戴',41,y+179,293,33,'seeSkins',unlocked.color,'hot');
  else {
    const n=profile.oneHand.filter(id=>(id>68)===hand.advanced).length;
    rect(c,46,y+191,202,9,5,'#d4bf94');
    if(n)rect(c,46,y+191,202*n/count,9,5,'#4e865c');
    label(c,n+' / '+count,326,y+196,12,forest,{align:'right',bold:true});
  }
  const advance=next||(hand.advanced?1:69);
  if(gift)button(c,h,'领取今日补给 · 三选一',41,y+223,293,36,'handGift',null,'hot');
  const controls=y+(gift?45:0);
  button(c,h,correct?(next?'下一题':hand.advanced?'挑战入门题':'挑战同色进阶'):'原题再试',41,controls+225,293,37,'handStart',correct?advance:hand.id,'main');
  const demo=correct&&!complete&&hand.follow.length;
  button(c,h,demo?'看后续走法':'返回题库',41,controls+272,142,34,demo?'handStep':'handBook');
  button(c,h,v.kind==='wechat'?(correct?'邀好友试这题':'请好友帮我选'):'回车站',192,controls+272,142,34,v.kind==='wechat'?'share':'home');
  if(hand.weekNote)button(c,h,'查看本周进度',192,controls+315,142,35,'growth',1);
  button(c,h,v.savedRun||profile.cleared.length?'继续我的旅程':'开我的第 1 站',41,controls+315,hand.weekNote?142:293,35,'play');
}
