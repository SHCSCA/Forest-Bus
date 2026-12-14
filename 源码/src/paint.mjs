import {drawTutorialLayer,drawMechanicHint,drawPreview} from './tutorial-paint.mjs';
import {drawSituation} from './event-paint.mjs';
import {handControls,handBoard,handBook,handResultCard,handGiftCard,dailyIntro,challengeHub} from './hand-paint.mjs';
import {drawBook,drawMechanic} from './guide-book.mjs';
import {paintRankPanel} from './rank-draw.mjs';
import {paintPrivacyCard} from './privacy-card.mjs';
import {decorItems,memories} from './catalog.mjs';
import {chapters,regularStops,vehicle} from './core.mjs';
import {growthPage} from './paint-growth.mjs';
import {growthView} from './growth-model.mjs';
import {honorPin} from './honor.mjs';
import {supplyIcon} from './supply-art.mjs';
import {clamp,rewardPosition,width} from './layout.mjs';
import {easeOutBack,smooth} from './effects.mjs';
import {releaseConfig} from './release-config.mjs';
import {findSkin,hasWorn,vehicleArtwork,skinStatus,skinRequirement,coachTrip} from './skins.mjs';
import {castNotes,inventoryCount} from './station.mjs';
import {line,cream,themePaper,button,hitList,oval,titles,paper,contain,warm,wood,label,art,pictogram,rect,lines,cover,hint,round,forest} from './paint-kit.mjs';
import {headline,actor,bus} from './paint-sprites.mjs';
import {motion,yard,crowd,ticket,road,bayMeters} from './paint-yard.mjs';
import {home,worldPanel} from './paint-home.mjs';
import {decorStatus} from './decor-scene.mjs';
import {coffeePrice,freeRetry,rechargeMs} from './energy.mjs';
import {pageTop,pageFooter,mapPage,shopPage,drawDecorThumbnail,drawSkinArtwork,skinControl,photo,diaryPage} from './paint-pages.mjs';

const privacyArt={rect,label,wood,button};
const storyText=[
  ['第一张车票','蓝熊的会议快开始了。红狐折起小凳，给第一班车让出车门。','blue','phone','red','ticket'],
  ['溪边的新线路','水豚带着热茶来了。黄兔把文件夹往怀里一抱，往前给它让了一个位置。','green','tea','yellow','perk'],
  ['林子里的备用车','午铃一响，车库门抬了起来。还有下一辆车，在里面等自己的班次。','yellow','perk','blue','sip'],
  ['纸灯笼亮了','队伍已经拐过围栏。红狐看了眼表，又把折凳打开了。','red','sit','blue','phone'],
  ['星夜总站','今天还有最后几班车。猫头鹰打了个哈欠，抬头看看谁先上车。','purple','yawn','yellow','perk'],
  ['最后一张票也打了孔','末班车绕进星光。红狐把折凳收起来。明早，同一站再见。','red','unfold','purple','blink']
];

function gameBoard(c,media,view) {
  const {level,visual,state,hitboxes,practice,stage,t}=view,chapter=chapters[level.theme];
  const scene=level.id>=151?'rain':level.id>=101?'sakura':null;
  if(!scene||view.linePackState!=='ready'||!cover(c,art(c,media,'line23/scenes/'+scene+'.webp'),0,0,375,stage.road))
    headline(c,chapter,media,0,stage.road);
  const fade=c.createLinearGradient(0,stage.road-89,0,stage.road);
  fade.addColorStop(0,'#f3e3c200');fade.addColorStop(1,themePaper[level.theme]);
  c.fillStyle=fade;c.fillRect(0,stage.road-89,375,89);
  c.fillStyle='#28221e31';c.fillRect(0,0,375,stage.headerY+46);
  const headW=Math.min(238,Math.max(139,stage.capLeft-21));
  const reward=view.visual.reward,fly=reward&&view.t<reward.until;
  const timerVisible=view.timer&&state.status==='playing';
  const timerW=headW<198?63:84;
  const headerTextW=timerVisible?headW-timerW-26:headW-19-(fly?76:0);
  wood(c,11,stage.headerY,headW,46);
  const hand=view.hand;
  const mode=hand&&(hand.design?'试驾 · '+hand.design.name:hand.advanced?'同色进阶 · 第 '+(hand.id-68)+' 题':'解谜入门 · 第 '+hand.id+' 题');
  const daily=level.id===0,station=String(level.id).padStart(2,'0')+' 站';
  const compact=timerVisible&&headerTextW<13*(level.title.length+3.5);
  const title=mode||(daily?'每日加急':compact?station:station+' · '+level.title);
  const titleSize=timerVisible?(headerTextW<60?12:title.length>=13?12.5:13.8):13.8;
  label(c,title,23,stage.headerY+17,titleSize,warm,{bold:true,max:headerTextW});
  const count=visual.queues.reduce((n,l)=>n+l.length,0);
  const category=level.id>0&&level.id<=5?'训练 '+level.id+'/5':level.id>=151?'雨季萤火线':level.id>=101?'樱花温泉线':practice?'自由试玩':titles[level.type];
  const queue=count+' 位候车';
  const hintLine=daily?'':compact?level.title:category;
  const timedNote=hintLine&&headerTextW>hintLine.length*11+59?hintLine+'   ':'';
  const details=hand?level.id+' 站 · '+level.title+'   '+queue:
    view.challengeText||((view.timer||daily?timedNote:chapter.clock+'   '+category+'   ')+queue);
  label(c,details,23,stage.headerY+34,view.timer?10.8:10.1,'#735434',{max:headerTextW});
  const controls=stage.controlsY;
  if(timerVisible)drawTimer(c,view,headW,timerW);
  if(hand)handControls(c,view);
  else {
    if((scene||hasWorn(view.profile.skins.equippedByColor))&&view.linePackState==='failed')
      button(c,hitboxes,'重试素材',87,controls+1,68,25,'linePackRetry');
    button(c,hitboxes,'',183,controls,39,30,'clue',null,'cream','clue');
    button(c,hitboxes,'',229,controls,39,30,'map',null,'cream','map');
    button(c,hitboxes,'',275,controls,39,30,'settings',null,'cream','sound');
    if(view.magnetPick)button(c,hitboxes,'',321,controls,39,30,'cancelMagnet',null,'cream','close');
    else{
      button(c,hitboxes,'',321,controls,39,30,'pause');
      pauseMark(c,340.5,controls+15,warm);
    }
  }
  if(view.streak){
    rect(c,17,controls+1,69,25,7,view.streak>=5?'#e7b562':'#f5e0a7','#8f6239',.8);
    pictogram(c,'crown',30,controls+13,'#925727',6.2);
    label(c,view.profile.streak+' 连胜',60,controls+13,10.2,'#62442c',{align:'center',bold:true});
  }
  if(fly){
    const {x,y}=rewardPosition(stage);
    const age=t-reward.at;
    const total=reward.previous+Math.round(reward.amount*reward.hits/releaseConfig.timing.ticketCount);
    const bounce=1+.15*(1-clamp((t-reward.bounceAt)/110));
    c.save();c.globalAlpha=clamp(age/90)*clamp((reward.until-t)/110);
    rect(c,x-34,y-10,68,20,5,'#ffedb1','#775a3f',.8);
    c.translate(x,y);c.scale(bounce,bounce);c.translate(-x,-y);
    pictogram(c,'ticket',x-22,y,'#956831',5.7);
    label(c,total,x+23,y,10,'#5c452e',{align:'right',bold:true});c.restore();
  }
  crowd(c,media,view);
  if(!hand&&!view.panel&&(view.caption||view.notice)) {
    const max=341,cy=stage.cueY;
    if(view.chainNotice){
      c.save();c.globalAlpha=view.chainNotice;
      wood(c,77,cy,221,26,7);
      label(c,view.notice,187.5,cy+13,11.2,'#513b2b',{align:'center',bold:true,max:207});
      c.restore();
    }else{
      const note=view.caption||view.notice;
      const second=view.caption&&view.notice;
      rect(c,17,cy,max,second?28:25,7,'#fff6dfec','#86664c',.8);
      label(c,note,17+max/2,cy+(second?8:13),second?10.2:11.2,'#513b2b',{align:'center',bold:true,max:max-14});
      if(second)label(c,view.notice,17+max/2,cy+21,9.7,'#77523b',{align:'center',max:max-14});
    }
  }
  c.save();
  if(!view.reduce&&visual.shakeAt!==undefined){
    const k=clamp((view.t-visual.shakeAt)/120);
    c.translate(2*(1-k)*Math.sin(k*Math.PI*5),1.3*(1-k)*Math.sin(k*Math.PI*4));
  }
  road(c,media,view);yard(c,media,view);motion(c,media,view);bayMeters(c,view);
  c.restore();
  if(view.magnetPick){
    rect(c,102,stage.yardTop+3,171,16,4,'#6c4a39');
    label(c,'点一辆被挡住的车',187.5,stage.yardTop+11,9.7,paper,{align:'center',bold:true});
  }
  if(hand){
    handBoard(c,view);
    if(!view.panel)drawPreview(c,view);
    return;
  }
  drawToolDock(c,media,view);
  if(!view.panel){drawSituation(c,view);drawMechanicHint(c,view);drawTutorialLayer(c,view);drawPreview(c,view);}
}

function pauseMark(c,x,y,color){
  for(const dx of [-3.7,3.7])rect(c,x+dx-2,y-6.5,4,13,1.4,color);
}
function clockText(remaining){
  const seconds=Math.ceil(remaining/1000);
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
function drawTimer(c,v,headW,w){
  const {remaining,warningAt}=v.timer, urgent=remaining<=15000,amber=remaining<=45000;
  const value=clockText(remaining);
  const x=headW+2-w,y=v.stage.headerY+23,small=w<80;
  const ink=urgent?'#a32c28':amber?'#965019':'#25604e';
  const pulse=v.reduce?0:urgent?.5+.5*Math.cos(v.t*Math.PI/500):Math.sin(Math.PI*clamp((v.t-warningAt)/380));
  c.save();c.translate(x,y);
  if(pulse>.01)rect(c,-2,-16,w+4,32,11,null,'#e17437',1.6*pulse);
  rect(c,0,-14,w,28,9,ink);
  label(c,'剩余',small?12:16,.5,small?9:10.5,'#ffefd0',{align:'center',bold:true});
  label(c,value,small?41.5:55,0,small?12.8:16.5,'#fffef5',{align:'center',bold:true,max:small?37:50});
  c.restore();
}

function urgentEdge(c,v){
  if(!v.timer||v.timer.remaining>15000||v.state.status!=='playing')return;
  const h=v.stage.h,alpha=v.reduce ? .28 : .16+.14*(.5+.5*Math.sin(v.t*Math.PI/500));
  const edge=c.createRadialGradient(187.5,h/2,Math.min(h/2,145),187.5,h/2,Math.hypot(187.5,h/2));
  edge.addColorStop(0,'rgba(171,29,23,0)');edge.addColorStop(1,'rgba(171,29,23,'+alpha+')');
  c.fillStyle=edge;c.fillRect(0,0,375,h);
}

function drawToolDock(c,media,view) {
  const {stage,hitboxes,profile}=view,dock=stage.dock;
  const plank=art(c,media,'props/dock-wood.webp'),tile=art(c,media,'props/btn-tile.webp');
  c.fillStyle='#886344';c.fillRect(0,dock,width,stage.h-dock);
  if(plank)c.drawImage(plank,0,dock-7,width,88);else wood(c,0,dock+6,width,58,7);
  const tools=[['undo','撤回'],['shuffle','洗牌'],['magnet','磁铁']];
  for(const [index,[key,title]] of tools.entries()){
    const x=width/2+(index-1)*96,y=dock+30;
    const pressed=view.press?.action===key,scale=pressed ? .95 : 1;
    c.save();c.translate(x,y+(pressed?3:0));c.scale(scale,scale);
    if(tile)c.drawImage(tile,-34,-27,68,54);else wood(c,-34,-27,68,54,10);
    supplyIcon(c,key,0,-7.5,27);
    label(c,view.buffered===key?'已候用':title,0,12,9.5,warm,{align:'center',bold:true});
    const amount=view.practice?0:inventoryCount(profile,key),bx=27,by=-20;
    oval(c,bx+1,by+1,10,10,'#785936');
    oval(c,bx,by,10,10,amount?'#427251':view.canReward?'#c39443':'#987854');
    c.strokeStyle='#f2d89f';c.lineWidth=.9;c.beginPath();c.arc(bx,by,9.5,0,Math.PI*2);c.stroke();
    if(amount||!view.canReward)label(c,amount,bx,by,9.8,'#fff9e8',{align:'center',bold:true});
    else{
      pictogram(c,'video',bx,by,'#fff8db',5.9);
      for(const dx of [-3,0,3])for(const dy of [-3,3])c.fillRect(bx+dx-.4,by+dy,.8,.8);
    }
    c.restore();hitboxes.push({x:x-34,y:y-27,w:68,h:54,action:key,value:null});
  }
}
function card(c,v,title,body,actions,options={}) {
  const h=options.h??306, x=21, y=(v.stage.h-h)/2, w=333;
  wood(c,x,y,w,h,14);
  if(options.close)button(c,v.hitboxes,'',x+w-47,y+14,30,29,'close',null,'cream','close');
    label(c,title,x+21,y+39,23,warm,{bold:true,serif:true,max:options.titleMax??w-(options.share?116:49)});
  if(options.share)button(c,v.hitboxes,options.share,x+w-94,y+23,75,29,'share');
  if(options.rating){
    for(let i=0;i<3;i++){
      const lit=i<options.rating,xStar=x+w/2+(i-1)*39;
      label(c,lit?'★':'☆',xStar,y+(i===1?77:81),i===1?34:28,lit?'#ad721b':'#937d5e',{align:'center',bold:true});
    }
  }
  if(body)lines(c,body,x+21,y+(options.rating?116:74),options.rider?186:285,12,'#594332',19);
  if(options.rider){
    const model=castNotes[options.rider],r=v.riderReaction;
    const jump=r&&!v.reduce?4*Math.sin(Math.PI*clamp((v.t-r.at)/220)):0;
    oval(c,x+263,y+172,26,5,'#88624365');
    const pose=options.rider==='red'&&!v.reduce&&v.panelAge<285?'unfold':model.poses[2];
    actor(c,v.media,options.rider,x+263,y+170-jump,110,pose,true,v.reduce?0:Math.sin(v.t*.004));
    v.hitboxes.push({x:x+218,y:y+56,w:90,h:120,action:'joke'});
  }
  for(const [i,a] of actions.entries()){
    const position=y+h-22-(actions.length-i)*44;
    if(a.visible===false)continue;
    const size=a.small?220:w-38;
    button(c,v.hitboxes,a.label,x+(w-size)/2,position,size,35,a.action,a.value,a.kind??(i===0?'main':'cream'),a.icon);
  }
}
function pauseMenu(c,v){
  const y=v.stage.h/2-155,cx=187.5,daily=v.level.id===0;
  const {protectedStop}=v.panel;
  const saves=!v.practice&&!protectedStop&&!v.dayExpired;
  const caption=v.practice?'试玩进度不保存，主线不受影响。':
    protectedStop?'保留第 '+protectedStop+' 站的进度，本次重玩不保存。':
    v.dayExpired?'已过零点，离开后本班结束。':
    daily?'回站保留盘面和余时，今天可继续。':'回站保留进度和连胜，不扣咖啡。';
  const info=v.practice?(v.challengeText?'好友试玩':'自由试玩'):daily?'每日加急':'第 '+v.level.id+' 站';
  const detail=info+'   ·   已走 '+v.state.moves+' 步'+(v.timer?'   ·   剩余 '+clockText(v.timer.remaining):'');
  wood(c,27,y,321,310,16);
  oval(c,cx-59,y+42,13,13,'#3b765a');
  pauseMark(c,cx-59,y+42,paper);
  label(c,'暂停调度',cx+18,y+42,23,warm,{align:'center',bold:true,serif:true});
  rect(c,50,y+69,275,32,13,'#fffaec','#ddc9a5',.8);
  label(c,detail,cx,y+85,13,forest,{align:'center',bold:true,max:257});
  label(c,caption,cx,y+121,12.4,'#68513b',{align:'center',max:276});
  button(c,v.hitboxes,'继续调度',50,y+145,275,42,'close',null,'main','play');
  button(c,v.hitboxes,saves?'保存并回车站':'返回车站',50,y+197,275,42,'pauseHome');
  button(c,v.hitboxes,'重新开始',93,y+252,189,35,'restart',null,'cream','undo');
}
function confirmRestart(c,v){
  const used=v.state.moves>0,free=!used||freeRetry(v.level,v.practice),infinite=!free&&v.coffee.infiniteUntil>Date.now();
  const cost=free?'本次免费':infinite?'无限咖啡生效中':'需 1 杯咖啡';
  const risk=used&&!v.practice&&v.level.id>0&&!v.profile.cleared.includes(v.level.id)&&v.profile.streak;
  const body='重新开始会重置当前盘面，'+cost+'。'+(risk?'\n将中断当前 '+risk+' 连胜'+(risk>=3?'并失去金冠。':'。'):'');
  // 二次确认与上屏的重开按钮错位，弹窗出现阶段不接受连续点按。
  const ready=v.panelAge>=300;
  card(c,v,'重新开始本班？',body,[
    {label:'返回暂停菜单',action:'close'},
    {label:free||infinite?'确认免费重开':'确认扣 1 杯咖啡重开',action:ready?'restartYes':null,
      value:infinite?'infinite':null,kind:ready?'cream':'silent'}
  ],{h:236});
}
function settings(c,v) {
  const {audio,hitboxes,prefs}=v,h=467,y=(v.stage.h-h)/2;
  card(c,v,'车站设置',null,[],{h,close:true});
  button(c,hitboxes,'玩法说明',46,y+55,v.canRecommend?86:132,33,'guide');
  if(v.canRecommend)button(c,hitboxes,'推荐游戏',140,y+55,86,33,'recommend');
  button(c,hitboxes,'提建议',v.canRecommend?234:187,y+55,v.canRecommend?86:132,33,'suggestions',null,'main');
  label(c,'报站配音',47,y+105,13,warm,{bold:true});
  const styles=[['温柔女声','human'],['动物站铃','animal'],[v.voicePackState==='loading'?'下载中':v.voicePackState==='failed'?'重试方言':'东北老铁','dongbei']];
  styles.forEach(([text,key],i)=>button(c,hitboxes,text,46+i*92,y+115,89,30,'voiceStyle',key,prefs.voiceStyle===key?'main':'cream'));
  const rows=[['背景音乐','music',audio.music],['车站报站','voice',audio.voice],['上客与接力音效','fx',audio.fx],['乘客叫声','calls',audio.calls],['减少动态','reduce',prefs.reduce],['操作震动','haptics',prefs.haptics]];
  rows.forEach(([text,key,value],i)=>{
    const rowY=y+156+i*32+(i>2?17:0);
    if(key==='music'||key==='voice'){
      const name=key+'Level',level=audio[name];
      label(c,text,48,rowY+14,13,warm,{bold:true});
      button(c,hitboxes,'－',127,rowY,34,27,name,-.1);
      label(c,Math.round(level*100)+'%',185,rowY+14,12,value?forest:hint,{align:'center',bold:true});
      button(c,hitboxes,'＋',209,rowY,34,27,name,.1);
      button(c,hitboxes,value?'开启':'关闭',251,rowY,69,27,'toggle',key,value?'main':'cream');
      return;
    }
    if(key==='fx'){
      label(c,text,48,rowY+8,13,warm,{bold:true});
      label(c,v.fxSample?'正在试听 · '+v.fxSample:'按键 · 逐座上客 · 双车接力',48,rowY+25,10,hint,{max:126});
      const available=audio.fx&&audio.volume>0;
      button(c,hitboxes,v.fxSample?'停止':'试听',182,rowY,61,29,'previewFx',null,available?'cream':'silent');
    }else label(c,text,48,rowY+12,13,warm,{bold:true});
    button(c,hitboxes,value?'开启':'关闭',251,rowY,69,26,'toggle',key,value?'main':'cream');
  });
  label(c,'总音量',48,y+386,13,warm,{bold:true});
  label(c,Math.round(audio.volume*100)+'%',185,y+386,12,warm,{align:'center',bold:true});
  button(c,hitboxes,'－',228,y+370,42,29,'volume',-.1);
  button(c,hitboxes,'＋',277,y+370,42,29,'volume',.1);
  label(c,'水豚录音：斯坦·鲁尔曼 · 知识共享署名 4.0',187.5,y+419,10,hint,{align:'center'});
  label(c,'森林巴士站 '+releaseConfig.version+'   ·   '+(v.saveStatus==='recovered'?'本机备份已恢复':'进度保存在本机'),187.5,y+441,10,hint,{align:'center'});
}

function suggestions(c,v){
  const {hitboxes,profile,panel,stage}=v,center={align:'center',bold:true};
  if(panel.name==='receipt'){
    const h=386,y=(stage.h-h)/2;
    card(c,v,'兑换感谢咖啡','请输入开发者回复的 6 位回执码。',[],{h,close:true});
    rect(c,46,y+93,282,42,8,'#fff9ec','#ab8564');
    label(c,panel.code.padEnd(6,'·').split('').join('  '),187.5,y+114,20,warm,center);
    label(c,panel.error||'每份回执可领 1 杯，满杯时可稍后再领。',187.5,y+152,11,panel.error?'#962f20':hint,center);
    ['1','2','3','4','5','6','7','8','9','退格','0','领取'].forEach((s,i)=>{
      const claim=i===11,off=claim&&panel.code.length<6;
      button(c,hitboxes,s,46+i%3*96,y+169+Math.floor(i/3)*50,90,41,off?null:claim?'claimReceipt':'digit',i===9?'del':s,off?'silent':claim?'main':'cream');
    });
    return;
  }
  const slips=profile.slips,n=slips.filter(i=>i<0).length;
  if(v.kind!=='wechat'){
    card(c,v,'站长信箱','请在微信小游戏中打开「车站设置 → 提建议」。\n在微信反馈页写下想法，请勿填写个人信息。\n离线试玩不会发送反馈。',[{label:'返回设置',action:'close'}],{h:250,close:true});return;
  }
  const h=380,y=(stage.h-h)/2;
  card(c,v,'站长信箱','哪一站玩得不顺？想加点什么？\n请在微信反馈页写下建议，勿填个人信息。',[],{h,close:true});
  rect(c,41,y+118,293,139,9,'#fff4d9','#ac865a');
  label(c,'建议票',54,y+138,14,warm,{bold:true});
  label(c,'本机已领 '+n+' / 3 杯',319,y+138,11,hint,{align:'right'});
  slips.forEach((num,i)=>{
    rect(c,52+i*92,y+154,86,34,6,num<0?'#e2ebd2':'#f9deaa');
    label(c,num<0?'已兑换':num,95+i*92,y+171,14,num<0?'#416041':warm,center);
  });
  const tip=v.saveStatus==='failed'?'本机存档异常，请恢复后再使用建议票。':n===3?'感谢你的 3 条建议，仍可继续反馈。':'每条建议请附一个不同的票号。开发者确认后\n会回复回执码，每码可领 1 杯咖啡。';
  lines(c,tip,54,y+210,266,11.5,hint,19);
  button(c,hitboxes,'去微信提交建议',42,y+272,291,39,'sendIdea',null,'main');
  button(c,hitboxes,n===3?'返回设置':'已有回执，领取咖啡',42,y+321,291,36,n===3?'close':'enterReceipt');
}

function story(c,media,v) {
  const index=v.panel.index, chapter=chapters[Math.min(index,4)], script=storyText[index];
  const lift=(v.stage.h-667)/2;
  c.save();c.translate(0,lift);
  wood(c,17,118,341,405,13);
  c.save();c.beginPath();c.rect(25,126,325,224);c.clip();
  cover(c,art(c,media,'scenes/'+chapter.look+'.webp'),25,126,325,224);
  const bob=v.reduce?0:Math.sin(v.t*.003)*2;
  actor(c,media,script[2],190,340+bob,129,script[3]);
  actor(c,media,script[4],272,338-bob,111,script[5]);
  c.restore();
  label(c,chapter.clock,42,368,12,'#826048',{bold:true});
  label(c,script[0],42,395,22,warm,{serif:true,bold:true,max:271});
  lines(c,script[1],42,419,285,12.5,'#6a4d34',18);
  button(c,v.hitboxes,'跳过',225,467,105,32,'skip',null,'main');
  button(c,v.hitboxes,v.panel.paused?'继续播放':'暂停',44,467,109,32,'pauseStory');
  for(const box of v.hitboxes)box.y+=lift;
  c.restore();
}
function splash(c,media,v) {
  const h=v.stage.h;
  c.fillStyle='#234738';c.fillRect(0,0,375,h);
  if(cover(c,art(c,media,'scenes/home.webp'),0,0,375,h)) {
    c.fillStyle='#24483be0';c.fillRect(0,0,375,h);
  }
  const y=h/2;
  rect(c,33,y-130,309,257,17,'#f6ecd0','#ba8956',2);
  label(c,'健康游戏忠告',187.5,y-76,26,'#493526',{bold:true,align:'center',serif:true});
  const lines=['抵制不良游戏，拒绝盗版游戏。','注意自我保护，谨防受骗上当。',
    '适度游戏益脑，沉迷游戏伤身。','合理安排时间，享受健康生活。'];
  lines.forEach((line,i)=>label(c,line,187.5,y-29+i*29,14,'#594631',{align:'center'}));
  rect(c,87,y+91,201,3,1.5,'#dfc6a4');
  rect(c,87,y+91,201*clamp(v.splashAge/1500),3,1.5,'#538261');
}

export function render(context,v,media) {
  const c=context;v.media=media;v.hitboxes=hitList(v);
  if(v.screen==='splash'){splash(c,media,v);return v.hitboxes;}
  if(v.saveBlocked){
    const [title,message,action]={
      read:['暂时读不到存档','已暂停写入，避免覆盖原进度。\n请检查存储权限和可用空间，不要清理游戏数据。','重新读取存档'],
      damaged:['存档未通过校验','暂时找不到完整的本机副本。已暂停写入。\n请保留游戏数据，切勿清缓存或卸载。','重新检查副本'],
      future:['请先更新游戏','此存档来自更新的版本，已暂停写入。\n请关闭当前页面，用最新版本打开。','重新检查版本'],
      changed:['存档已在别处更新','已暂停写入。请先关闭其他游戏窗口。\n重新读取会放弃当前窗口未保存的操作，回到车站。','读取最新存档并回站'],
      failed:['进度还没保存好','请保持游戏开启，腾出手机空间后重试。\n不要清理游戏数据，退出可能丢失本次操作。','重试保存']
    }[v.saveStatus];
    c.fillStyle='#25483e';c.fillRect(0,0,width,v.stage.h);
    card(c,v,title,message,[{label:action,action:'retryStorage'}],{h:247});
    if(v.toast)label(c,v.toast,187.5,v.stage.h/2+153,12,'#fff6dc',{align:'center',max:322});
    if(v.privacy?.needed){v.hitboxes=hitList(v);paintPrivacyCard(c,v,privacyArt);}
    return v.hitboxes;
  }
  if(v.screen==='home'){
    if(v.homeBackdrop)c.drawImage(v.homeBackdrop,0,0,375,v.stage.h);
    else home(c,media,v);
  }
  else {
    const freeze=v.boardPauseAt??v.pausedAt;
    gameBoard(c,media,freeze!=null?{...v,t:freeze}:v);
    if(v.pausedAt==null)urgentEdge(c,v);
  }
  const panel=v.panel;
  if(panel){
    // 弹窗显示期间拦截底层点击。
    v.hitboxes=hitList(v);
    const cardPanel=['settings','suggestions','receipt','mechanic','story','memory','win','lost','ad','tip','pause','restart','decorPreview','skinPreview','coffee','timeout','dialect','handDone','handGift','chooseTrail'].includes(panel.name);
    const center=v.stage.h/2;
    const timeoutRescue=panel.name==='timeout'&&v.canReward&&v.timer.extensions<2;
    const showImmediately=v.reduce||panel.name==='timeout'&&!timeoutRescue;
    const fade=showImmediately?1:clamp(v.panelAge/releaseConfig.timing.card);
    const spring=showImmediately?1:.91+.09*easeOutBack(fade);
    if(cardPanel) {
      c.save();c.globalAlpha=fade;
      c.fillStyle='#20352dbd';c.fillRect(0,0,375,v.stage.h);
      c.globalAlpha=.28+fade*.72;
      c.translate(187.5,center);c.scale(spring,spring);c.translate(-187.5,-center);
    }
    if(panel.name==='map')mapPage(c,media,v);
    else if(panel.name==='challengeHub')challengeHub(c,media,v);
    else if(panel.name==='handBook')handBook(c,media,v);
    else if(panel.name==='dailyIntro')dailyIntro(c,media,v);
    else if(panel.name==='growth')growthPage(c,media,v);
    else if(panel.name==='handDone')handResultCard(c,v);
    else if(panel.name==='handGift')handGiftCard(c,v);
    else if(panel.name==='chooseTrail'){
      card(c,v,'领取'+findSkin(panel.id).name+'？','第 5 站可先选红、蓝中的一款。\n第 20 站通关后，另一款也会自动解锁。',[
        {label:'确认领取并穿戴',action:'claimTrail',value:panel.id},
        {label:'再看看',action:'close'}
      ],{h:247,close:true});
    }
    else if(panel.name==='shop')shopPage(c,media,v);
    else if(panel.name==='diary')diaryPage(c,media,v);
    else if(panel.name==='settings')settings(c,v);
    else if(panel.name==='suggestions'||panel.name==='receipt')suggestions(c,v);
    else if(panel.name==='world')worldPanel(c,media,v);
    else if(panel.name==='dialect')card(c,v,'换个报站口味？','要不要试听「东北老铁」报站？',[{label:'试听东北老铁',action:'voiceStyle',value:'dongbei'}, {label:'下次再说',action:'close',kind:'cream'}],{h:246});
    else if(panel.name==='coffee'){
      const now=Date.now(),infinite=Math.max(0,v.coffee.infiniteUntil-now),refill=Math.max(0,v.coffee.updatedAt+rechargeMs-now);
      const details=infinite?'无限咖啡还剩 '+Math.ceil(infinite/60000)+' 分钟。':v.coffee.count===5?'咖啡已满。':'下一杯约 '+Math.ceil(refill/60000)+' 分钟后恢复。';
      const actions=[{label:coffeePrice+' 车票 · 换 1 杯',action:'coffeeBuy'}];
      if(v.canReward)actions.push({label:(v.kind==='web'?'演示 · ':'看视频 · ')+'补 3 杯',action:'coffeeReward'},
        {label:(v.kind==='web'?'演示 · ':'看视频 · ')+'15 分钟无限咖啡',action:'coffeeInfinite'});
      card(c,v,'早班咖啡 '+v.coffee.count+'/5',details+'\n通关不扣咖啡，自由试玩和第 1–5 站重开免费。',actions,{h:300,close:true});
    } else if(panel.name==='timeout'){
      const available=timeoutRescue;
      const canLeave=!available||v.t-panel.lostAt>=800;
      const actions=[];
      if(available)actions.push({label:(v.kind==='web'?'演示':'看视频')+' · 加时 60 秒',action:'extendTime',icon:'play'});
      actions.push({label:'扣 1 杯咖啡重来',action:'restart',kind:available?'cream':'main',visible:canLeave},
        {label:'返回车站',action:'home',kind:'cream',visible:canLeave});
      card(c,v,'本班调度超时',available?'蓝熊还在等你。加时会保留盘面和连胜。':v.timer.extensions>=2?'本班的两次加时已经用完。':'暂时没有可用的加时视频。',actions,{h:337,rider:'blue'});
    }
    else if(panel.name==='guide')drawBook(c,v);
    else if(panel.name==='mechanic')drawMechanic(c,v);
    else if(panel.name==='story')story(c,media,v);
    else if(panel.name==='rank')paintRankPanel(c,v,pageTop,pageFooter,button,media);
    else if(panel.name==='memory'){
      const [n,name,,,,,quote]=memories[panel.index];
      const back=panel.received?{label:v.profile.cleared.length?'继续我的旅程':'去坐第一班车',action:'play'}:{label:'返回手账',action:'diary'};
      card(c,v,name,'第 '+n+' 站'+(panel.received?' · 好友寄来的明信片':panel.reward?' · 获得 '+panel.reward+' 张车票'+(n===100?'和磁铁券':''):''),[back],{h:389,share:v.kind==='wechat'?'寄给朋友':false});
      const y=center-102,w=265,h=181;
      rect(c,48,y-6,w+12,h+24,5,'#fff6dc','#a88962');
      c.save();c.beginPath();c.rect(54,y,w,h);c.clip();
      photo(c,media,panel.index,54,y,w,h);
      if(panel.reward&&!v.reduce&&v.panelAge<720){
        c.fillStyle=v.panelAge<120?'#fff8e0':'#8e7049';
        c.globalAlpha=v.panelAge<120?1-v.panelAge/140:.70*(1-clamp((v.panelAge-120)/600));
        c.fillRect(54,y,w,h);
      }
      c.restore();
      if(!panel.received&&(!panel.reward||v.reduce||v.panelAge>=550)){
        c.save();c.translate(290,y+h+7);c.rotate(-.12);
        rect(c,-26,-9,52,18,3,'#af4c3f','#8a342b');
        label(c,'已通车',0,0,9,'#fff1cf',{bold:true,align:'center'});c.restore();
      }
      label(c,quote,width/2,y+h+33,11.2,warm,{align:'center',max:271});
    } else if(panel.name==='skinPreview') {
      const design=findSkin(panel.id);
      const control=skinControl(v.profile,panel.id,v.friends?.[design.color]);
      const caption=design.rarity+' · '+design.collection+' · '+skinRequirement(v.profile,design,v.friends?.[design.color]);
      const actions=control.action?[{...control,value:panel.id}]:design.advanced?
        [{label:'去挑战解锁',action:'handBook',value:design.intro?1:69}]:[{label:'返回',action:'close'}];
      const h=design.color?504:432,y=center-h/2;
      card(c,v,design.name,caption,actions,{h,close:true,titleMax:design.color?116:235});
      if(design.color){
        button(c,v.hitboxes,'换色',166,y+15,51,29,'nextColor');
        button(c,v.hitboxes,'同色换款',223,y+15,77,29,'nextFinish');
      }
      if(!drawSkinArtwork(c,media,design,45,y+94,285,design.color?130:183,v.reduce?undefined:v.t,panel))
        label(c,v.linePackState==='failed'?'素材加载失败，返回后可重试':'正在载入车皮插画…',width/2,y+156,12,hint,{align:'center'});
      if(design.story&&!v.reduce){
        label(c,'发车试搭',57,y+112,12,'#fff8e9',{bold:true});
        const tier=panel.trialTier||0;
        const title=tier?growthView(v.profile).honors[tier-1].name:'荣誉关';
        for(const [x,w,text,key,on] of [[126,104,title+'  ›','honor',tier],[235,86,panel.trialJoint?'联名开':'联名关','pair',panel.trialJoint]]){
          rect(c,x,y+99,w,27,13,on?'#fff2cd':'#373550cb','#fff9ec8c');
          label(c,text,x+w*.5,y+112.5,12,on?'#704422':'#fff8ed',{align:'center',bold:true});
          v.hitboxes.push({x,y:y+95,w,h:36,action:'trialLayer',value:key});
        }
      }
      if(design.color){
        const {dir,cap}=panel,car={dir,cap,color:design.color};
        const ready=!design.artwork||art(c,media,vehicleArtwork(design,cap,dir))?.width;
        for(let i=0;i<2;i++){
          const x=114+i*147;
          rect(c,x-69,y+232,138,104,7,'#f4ebd6','#d2bd96');
          label(c,i?'试穿':'原车',x,y+247,12,warm,{align:'center',bold:true});
          if(!i||ready)bus(c,media,car,x,y+294,cap===2?62:cap===4?85:106,68,{equipped:i?design.id:null,shineAt:v.reduce?undefined:v.t});
          else label(c,'等待素材',x,y+294,12,hint,{align:'center'});
        }
        button(c,v.hitboxes,cap+' 座 · 换车型',45,y+344,138,34,'compareSeats');
        button(c,v.hitboxes,'转动预览',192,y+344,138,34,'compareDir');
        const [stop,id]=coachTrip(design,cap);
        const way={left:'左',right:'右',up:'上',down:'下'}[vehicle(v.levels[stop-1],id).dir];
        button(c,v.hitboxes,ready?'免费试驾 · 第 '+stop+' 站 · '+cap+' 座向'+way:'重新载入素材',45,y+390,285,35,ready?'drive':'linePackRetry',null,'main');
      }else{
        label(c,'行驶时飘落花瓣和嫩叶，可与五色车皮叠加',187.5,y+298,12,warm,{align:'center',max:280});
        button(c,v.hitboxes,panel.pair?'查看原车叠加':'查看典藏叠加',45,y+318,285,37,'badgePair');
      }
    } else if(panel.name==='decorPreview') {
      const [name,price]=decorItems[panel.id-1];
      const owned=v.profile.owned.includes(panel.id),status=decorStatus(v.profile,panel.id);
      const ready=!owned&&v.profile.tickets>=price&&(panel.id!==15||v.profile.cleared.includes(regularStops));
      const caption=(owned?(status.on?'已摆上':'已收藏'):price+' 张车票')+' · '+status.area;
      const replace=Boolean(status.occupant&&status.occupant!==panel.id&&ready);
      card(c,v,name,caption,[
        {label:ready?(replace?'兑换并替换':'兑换并摆上'):status.on?'去看看':'返回',
          action:ready?'purchase':status.on?'locateDecor':'close',value:panel.id}
      ],{h:374,close:true});
      drawDecorThumbnail(c,media,panel.id,66,center-87,243,151);
      if(replace){
        const current=decorItems[status.occupant-1][0];
        label(c,'会替换「'+current+'」',width/2,center+79,12,'#975628',{align:'center',bold:true,max:282});
        label(c,'原装扮仍在收藏里，可重新摆放',width/2,center+97,10.5,'#744e36',{align:'center'});
      }else if(!owned&&!ready)label(c,'还差 '+Math.max(0,price-v.profile.tickets)+' 张车票',width/2,center+86,11,'#975628',{align:'center'});
    } else if(panel.name==='pause')pauseMenu(c,v);
    else if(panel.name==='restart')confirmRestart(c,v);
    else if(panel.name==='win') {
      const title=panel.weekTrip?'周主题 · 重温完成':v.practice?'本次试玩发车完毕':v.level.id===0?'每日加急 · 全部送达':v.level.id===v.levels.length?'两百站 · 全线通车':v.level.id===100?'百站归巢':'本班次全部送达';
      const bonus=panel.reward+(panel.double?panel.reward:0);
      const body=v.practice?'站台上的乘客都已上车。':(panel.reward?'获得 '+bonus+' 张车票'+(v.state.waveEarned?'，含顺风绿波加成。':'。'):'本班次已经领过车票。');
      const actions=[];
      if(v.practice&&v.challengeText)actions.push({label:v.savedRun||v.profile.cleared.length?'继续我的旅程':'开我的第 1 站',action:'play'});
      if(v.level.id>0&&v.level.id<v.levels.length&&!v.practice)actions.push({label:'下一站',action:'next'});
      else if(panel.weekTrip)actions.push({label:'返回周主题',action:'growth',value:1});
      else actions.push({label:v.practice?'回站点地图':'回车站',action:v.practice?'map':'home'});
      if(panel.reward&&!panel.double&&!v.practice&&v.canReward)actions.push({label:v.kind==='web'?'演示双倍车票':'看视频 · 双倍车票',action:'double',icon:'ticket'});
      if(!actions.some(choice=>choice.action==='home'))actions.push({label:'返回车站',action:'home'});
      const pick=panel.firstChoice&&skinStatus(v.profile,'trail-red').choice;
      if(pick)actions.splice(1,0,{label:'免费领一款 · 红蓝车皮二选一',action:'seeSkins',value:'red',kind:'hot'});
      const recommend=panel.recommend&&!v.profile.recommend.done;
      if(recommend)actions.push({label:'喜欢这站？推荐给朋友',action:'recommend',kind:'cream'});
      const streak=v.streak?' · '+v.profile.streak+' 连胜':'';
      const milestone=panel.reward&&v.streak&&v.profile.streak===3?'\n下一站起，六座巴士将戴上金冠。':
        panel.reward&&v.streak&&v.profile.streak===5?'\n六座巴士的金冠升级，下一站会闪星光。':'';
      const blueprint=panel.blueprint>0?'\n+'+panel.blueprint+' 车站蓝图券':'';
      const relay=v.stats.maxRelay>=2?v.stats.maxRelay+' 车连发 · ':'';
      const result=panel.comparison?'本次 '+panel.record.stars+' 星 · '+panel.record.uses+' 道具 · '+panel.record.sec+' 秒':body;
      const share=v.kind==='wechat'&&v.level.id===0?'分享同题':v.kind==='wechat'&&panel.record?(panel.comparison?'回敬战报':'邀友挑战'):!v.practice?'分享战绩':false;
      const summary=panel.weekNote||(panel.weekTrip?'未新增周进度，请查看当周任务':relay+'送走 '+v.stats.totalBoarded+' 位森系通勤客');
      card(c,v,panel.comparison||title,result+streak+milestone+blueprint+'\n'+summary,actions,{h:369+(recommend?44:0)+(pick?44:0),rating:panel.rating,share});
      if(panel.weekTrip&&panel.weekNote){
        const g=growthView(v.profile),cy=center+18;
        rect(c,42,cy-28,290,56,9,'#fff1d2','#c99858');
        honorPin(c,80,cy,13,Math.max(g.honorLevel,1),v.reduce?undefined:v.t);
        label(c,g.weekly.done?'本周印章已集齐':'本周已完成 '+g.weekly.value+' / 3',122,cy-10,14,forest,{bold:true});
        label(c,'累计 '+g.stamps+' 枚周章  ·  '+(g.honorName||'首枚解锁嫩芽微风'),122,cy+11,11,hint);
      }
    } else if(panel.name==='lost'){
      const actions=[];
      if(panel.rescue){
        const key=panel.rescue==='openbay'?'bay':'magnet';
        const amount=v.practice?0:inventoryCount(v.profile,key);
        const lead=amount?'使用券 · ':v.kind==='web'?'演示 · ':'看视频 · ';
        actions.push(panel.rescue==='openbay'
          ?{label:lead+'开临时泊位',action:'openbay',value:v.state.bays.length,kind:'main',icon:'play'}
          :{label:lead+'磁铁救援',action:'magnet',kind:'main',icon:'play'});
      }
      const secondaryReady=!panel.rescue||v.t-panel.lostAt>=800;
      actions.push({label:freeRetry(v.level,v.practice)?'免费再来一局':'扣 1 杯咖啡重来',action:'restart',kind:panel.rescue?'cream':'main',small:!!panel.rescue,visible:secondaryReady},
        {label:'返回车站',action:'home',kind:'cream',small:true,visible:secondaryReady});
      const actor=castNotes[panel.rider];
      const quote=[actor[v.state.cause],actor.tap,'这班再调一下，我在这儿等你。'][panel.line];
      const atRisk=v.streak>=3&&!v.profile.cleared.includes(v.level.id);
      const streak=atRisk?'\n重来将中断'+v.profile.streak+'连胜并失去金冠！':'';
      card(c,v,'站台堵住了',panel.detail+'\n“'+quote+'”'+streak,actions,{h:368,rider:panel.rider});
      label(c,'点角色再听一句',284,center-3,9,'#80623e',{align:'center'});
    } else if(panel.name==='ad'){
      card(c,v,panel.title,panel.body,[{label:'等待返回车站',kind:'silent'}],{h:232});
    } else if(panel.name==='tip'){
      card(c,v,panel.title,panel.body,[{label:'知道了',action:'close'}],{h:232});
    }
    if(cardPanel){
      c.restore();
      for(const box of v.hitboxes){
        box.x=187.5+(box.x-187.5)*spring;
        box.y=center+(box.y-center)*spring;
        box.w*=spring;
        box.h*=spring;
      }
    }
  }
  if(v.caption&&panel&&['story','win','lost'].includes(panel.name)&&!panel.paused){
    const y=Math.max(v.stage.headerY+7,v.stage.h/2-243);
    rect(c,32,y,311,23,7,'#344537ef','#c8ac80');
    label(c,v.caption,width/2,y+12,11,'#fff6e5',{align:'center',bold:true,max:293});
  }
  if(v.toast&&!['shop','growth','challengeHub','dailyIntro','handBook'].includes(panel?.name)){
    const y=panel?77:135;
    rect(c,20,y,335,23,6,'#304e3ce9');
    label(c,v.toast,187.5,y+12,11.6,'#fff2cf',{align:'center',bold:true,max:315});
  }
  if(v.privacy?.needed){v.hitboxes=hitList(v);paintPrivacyCard(c,v,privacyArt);}
  return v.hitboxes;
}
