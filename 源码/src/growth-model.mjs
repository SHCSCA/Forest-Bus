import {dayKey,validDay} from './game-date.mjs';
import {totalStars} from './journey.mjs';
import {busSkins} from './skins.mjs';

export const partnerCarNames=['枫糖野餐车','云朵咖啡车','蜂蜜邮差车','柚香温泉车','月光书屋车'];
const friends=[
  ['red','红狐','主线通车','站',[1,5,25,100,200],'折叠小凳'],
  ['blue','蓝熊','收集星星','星',[3,15,60,240,600],'随行咖啡杯'],
  ['yellow','黄兔','答对解谜','题',[1,5,20,50,101],'金色邮戳'],
  ['green','水豚','收集车皮','件',[1,3,6,10,15],'温泉茶盘'],
  ['purple','猫头鹰','同色进阶','题',[1,3,8,16,33],'月光书签']
];
const stops=[[5,'五站初行'],[20,'林间邮路'],[50,'湖畔半程'],[100,'湖畔总站'],[200,'双站通车']];
const outfits=[[1,'嫩芽微风'],[4,'银月流光'],[12,'金翼星河']];
const themes=[
  ['route','森林通车周','通关主线或每日加急，共 3 个不同关卡'],
  ['hand','一步解谜周','答对 3 道不同的解谜题'],
  ['stars','双星专列周','主线 3 个不同站各获至少 2 星'],
  ['advanced','同色接力周','答对 3 道不同的同色进阶题']
];
function theme(stamp){
  // dayKey 已按北京时间切日。1970-01-01 是星期四，偏移三天后以周一分组。
  const week=Math.floor((Date.parse(stamp+'T00:00:00Z')/86400000+3)/7);
  const start=new Date((week*7-3)*86400000).toISOString().slice(0,10);
  const [kind,name,task]=themes[week%themes.length];
  return {start,kind,name,task};
}
function seals(g){
  let total=0;
  for(const start in g?.weeks)if(g.weeks[start].length===3)total++;
  return total;
}
export function activeHonor(p){
  if(!p.growth?.honorOn)return 0;
  const count=seals(p.growth);
  for(let i=outfits.length;i>0;i--)if(count>=outfits[i-1][0])return p.growth.tier||i;
  return 0;
}
function eligible(p,kind,key,start){
  if(typeof key!=='string')return false;
  const id=Number(key.slice(1));
  if(kind==='hand'||kind==='advanced')
    return key==='h'+id&&p.oneHand.includes(id)&&(kind==='hand'||id>68);
  if(key==='s'+id)return p.cleared.includes(id);
  const day=key.slice(1);
  return kind==='route'&&key[0]==='d'&&p.days.includes(day)&&theme(day).start===start;
}

// 每周最多留三份成功记录，完整的一组就是一枚周章。好感和里程碑从已有进度还原。
export function cleanGrowth(p,g){
  const weeks={};
  for(const [start,keys] of Object.entries(g?.weeks||{})){
    if(!validDay(start)||!Array.isArray(keys))continue;
    const week=theme(start);
    if(start!==week.start)continue;
    const keep=[...new Set(keys.filter(k=>eligible(p,week.kind,k,start)))].slice(0,3);
    if(keep.length)weeks[start]=keep;
  }
  if(Object.keys(weeks).length){
    const n=seals({weeks}),clean={weeks,honorOn:g.honorOn===true&&n>0};
    if(clean.honorOn&&Number.isInteger(g.tier)&&n>=outfits[g.tier-1]?.[0])clean.tier=g.tier;
    return clean;
  }
}

function scores(p){
  return [p.cleared.length,totalStars(p),p.oneHand.length,
    busSkins.filter(s=>s.color&&p.skins.unlocked.includes(s.id)).length,p.oneHand.filter(id=>id>68).length];
}
const empty=Object.freeze({}),pending=new WeakMap();
export function friendWear(p){return p.hearts?.worn||empty;}
export function resetHeartReady(p){pending.delete(p);}
export function homeHearts(p){
  if(!pending.has(p)){
    const partners=growthView(p).partners;
    pending.set(p,{partners,count:partners.reduce((n,r)=>n+r.claimable,0)});
  }
  return pending.get(p);
}
export function heartReady(p){return homeHearts(p).count;}
export function cleanHearts(p,h){
  if(!h)return;
  const claimed={},worn={},values=scores(p);
  for(const [color,n] of Object.entries(h.claimed||{})){
    const i=friends.findIndex(row=>row[0]===color);
    if(i<0||!Number.isInteger(n)||!(values[i]>=friends[i][4][n-1]))continue;
    claimed[color]=n;
  }
  for(const [color,on] of Object.entries(h.worn||{}))if(claimed[color]===5&&on===true)worn[color]=true;
  if(Object.keys(claimed).length)return {claimed,worn};
}

export function growthView(p,stamp=dayKey()){
  const week=theme(validDay(stamp)?stamp:dayKey()),g=p.growth,stamps=seals(g);
  const keys=g?.weeks[week.start]||[];
  const weekly={...week,value:keys.length,target:3,done:keys.length===3,keys:[...keys]};
  const values=scores(p);
  const partners=friends.map(([color,name,task,unit,goals,keepsake],i)=>{
    const value=values[i],level=goals.filter(n=>value>=n).length,max=goals.length;
    const claimed=p.hearts?.claimed?.[color]||0;
    return {color,name,task,unit,value,goals:[...goals],level,max,target:goals[Math.min(level,max-1)],keepsake,
      claimed,claimable:level-claimed,skinOwned:claimed===max,skinOn:friendWear(p)[color]===true};
  });
  const milestones=stops.map(([target,name])=>({target,name,done:values[0]>=target}));
  const honors=outfits.map(([target,name])=>({target,name,done:stamps>=target}));
  const honorLevel=honors.filter(h=>h.done).length,honorName=honors[honorLevel-1]?.name||'';
  return {partners,milestones,weekly,stamps,honors,honorLevel,honorName,honorOn:g?.honorOn===true,wornTier:activeHonor(p)};
}

export function wearHonor(p,on,tier){
  const n=seals(p.growth);
  if(typeof on!=='boolean'||!n||tier!==undefined&&(!Number.isInteger(tier)||!(n>=outfits[tier-1]?.[0])))return {ok:false};
  // 穿最高档时随进度升级。主动选回早先款式时，固定在所选款。
  const fixed=on&&tier&&n>=outfits[tier]?.[0]?tier:undefined;
  if(p.growth.honorOn===on&&p.growth.tier===fixed)return {ok:true,duplicate:true};
  if(fixed)p.growth.tier=fixed;
  else delete p.growth.tier;
  p.growth.honorOn=on;
  return {ok:true};
}

export function recordWeek(p,op,result){
  const replay=op.kind==='weekReplay',miss=replay?{ok:false}:result;
  if(!result.ok||!op.stamp||op.stamp!==dayKey())return miss;
  if(replay&&!Number.isInteger(op.id))return miss;
  const {start,kind}=theme(op.stamp);
  if((replay||kind==='stars')&&(!Number.isSafeInteger(op.uses)||op.uses<0))return miss;
  if(kind==='stars'&&op.uses>1)return miss;
  if(op.kind==='daily'&&op.day!==op.stamp)return miss;
  const key=op.kind==='oneHand'?'h'+op.id:op.kind==='daily'?'d'+op.day:'s'+op.id;
  if(!eligible(p,kind,key,start))return miss;
  const g=p.growth??={weeks:{},honorOn:false},keys=g.weeks[start]??=[];
  if(keys.includes(key)||keys.length===3)return replay?{...result,duplicate:true}:result;
  keys.push(key);
  return {...result,weekly:true};
}
