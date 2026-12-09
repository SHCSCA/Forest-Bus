'use strict';
const {rankConfig}=require("./rank-config.js");
const {dayKey}=require("./game-date.js");



const companions=[
  ['早起阿橘','狐','#b96a45'],['松林邮差','兔','#aa8140'],['晚班猫头鹰','鸮','#75638f'],
  ['溪边咖啡师','熊','#507799'],['候车慢慢','豚','#618670'],['小站检票员','兔','#a57844'],
  ['蓝熊通勤客','熊','#536c93'],['夜读团子','鸮','#79698a'],['风铃车长','狐','#aa624e'],['沿溪散步','豚','#62846c']
];
const offsets=[1,-1,2,4,-2,7,12,18];
const localOffsets=[-24,-8,-1,0,1,7,20];
function rankAnchor(host,station,time=Date.now()) {
  const day=dayKey(time), previous=host.get('rank-day');
  if(previous?.day===day&&Number.isInteger(previous.station))return previous;
  const value={day,station};host.set('rank-day',value);return value;
}
function rankBoard(real,info,mode='available') {
  const limit=rankConfig.rankRows, max=info.maxStop||rankConfig.totalStops;
  const station=Math.max(0,Math.min(max,Number(info.station)||0));
  const offline=mode==='local'||mode==='web';
  const rows=new Map();
  for(const user of offline?[]:real||[]) {
    if(!user.id||!Number.isInteger(user.station)||user.station<0||user.station>max)continue;
    const previous=rows.get(user.id);
    if(!previous||previous.station<user.station)rows.set(user.id,{...user,real:true});
  }
  const selfId=info.selfId||'self';
  const row=rows.get(selfId),open=info.openDataSelf;
  const me={id:selfId,real:true,self:true,name:row?.name||open?.name||'我',
    station:Math.max(row?.station||0,station),stars:Math.max(row?.stars||0,Number(info.stars)||0),
    avatar:row?.avatar||open?.avatar||''};
  rows.set(selfId,me);
  const list=[...rows.values()];
  const friends=list.length-1;
  const anchor=info.anchor||{day:dayKey(),station};
  const seed=Math.floor(Date.parse(anchor.day+'T00:00:00Z')/86400000)||0;
  const count=Math.max(0,limit-list.length);
  for(let i=0;i<count;i++){
    const [name,tag,color]=companions[(seed+3*i)%companions.length];
    const offset=offsets[i]+(i>2&&offsets[i]>0?(seed+i)%2:0);
    // 两端为其他搭子预留站数，避免开局或通关时挤成同分。
    const progress=offline
      ? Math.min(max,Math.max(i,Math.min(max-(count-1-i),anchor.station+localOffsets[i])))
      : Math.max(1,Math.min(max,Math.max(0,anchor.station)+offset));
    list.push({id:'bot'+i,name,tag,color,real:false,station:progress});
  }
  list.sort((a,b)=>b.station-a.station||Number(b.real)-Number(a.real)||Number(!!b.self)-Number(!!a.self)||
    (a.id<b.id?-1:a.id>b.id?1:0));
  const notes={loading:'正在读取同玩好友',failed:'好友数据暂未载入',denied:'不同意也不影响玩 · 可随时开启好友榜',web:'本机试玩 · 虚拟搭子陪跑',local:'本机战绩 · '+me.stars+' 颗星'};
  const subtitle=notes[mode]||(friends?friends+' 位微信好友上榜':'暂无同玩好友 · 虚拟搭子陪跑');
  return {rows:list.slice(0,limit),myRank:list.findIndex(p=>p.self)+1,station:me.station,identity:me,subtitle};
}


module.exports={rankAnchor,rankBoard};
