import {boardSignature,compatibleRun,levelForRun,matchBoard} from './saved-board.mjs';
import {createSaveSession} from './save-session.mjs';
import {starsFor,totalStars,shareTitle,lastBayCrisis,journeyStats} from './journey.mjs';
import {mechanicAt,tutorialStep} from './tutorial.mjs';
import {bookEnd,bookFrame} from './guide-book.mjs';
import {clubRect} from './board-layout.mjs';
import {dayKey} from './game-date.mjs';
import {growthView,activeHonor,friendWear,heartReady,homeHearts} from './growth-model.mjs';
import {weeklyTrip,weekNote} from './growth-trips.mjs';
import {rankHeightForStage} from './rank-draw.mjs';
import {rankAnchor,rankBoard} from './rank-model.mjs';
import {releaseConfig} from './release-config.mjs';
import {guardGame,logGameError,reportFailure} from './diagnostics.mjs';
import {decorItems, memories, supplies} from './catalog.mjs';
import {decorAtStation} from './station-decor.mjs';
import {decorFocusTarget,decorShelf} from './decor-scene.mjs';
import {activeCars, chapters, dispatch, favor, initial, inspection, legal, magnet, openBay, passenger, pilotFirst, regularStops, shuffleQueue, undo, vehicle} from './core.mjs';
import {daily, solve} from './generator.mjs';
import {createAudio} from './audio.mjs';
import {area,bayPos,parkPos,queuePos,keyPoint} from './board-layout.mjs';
import {skin} from './paint-kit.mjs';
import {render} from './paint.mjs';
import {approach,intoPlace,paceConfig} from './traffic-motion.mjs';
import {clamp, makeStage, mapEnd, mapNode, rewardPosition, width} from './layout.mjs';
import {createParticles,smooth} from './effects.mjs';
import {castNotes, inventoryCount, landmarkRequirement, stationStars, stationWorlds, streakTier,worldComplete} from './station.mjs';
import {coffeeState,freeRetry,timedService,restoreTimer} from './energy.mjs';
import {findSkin,hasWorn,wearing,skinStatus,busSkins,coachTrip} from './skins.mjs';
import {createHomeCamera} from './panorama.mjs';
import {createHomeGuide,drawHomeGuide} from './home-guide.mjs';
import {createPerfGuard} from './perf-guard.mjs';
import {createWorldFx} from './world-fx.mjs';
import {worldArtLayout} from './world-art-layout.mjs';
import {dongbeiVoiceText} from './voice-ext.mjs';

import {createImageCache} from './image-cache.mjs';
import {createStationVista} from './station-vista.mjs';
import {readShareCard,recordText,challengeResult} from './share-cards.mjs';
import {oneHandPuzzle,oneHandResult} from './one-hand.mjs';
import {handInvitation} from './hand-paint.mjs';

const mapFriction=-Math.log(.92)/16.67;
const fxSampleSteps=[
  ['按键','pop',{},300],
  ...[1,2,3,4,5,6].map(seat=>['上客 '+seat+'/6','board',{slot:0,seat},seat===6?340:200]),
  ['双车接力','full',{slot:0,relay:0},280],
  ['双车接力','full',{slot:1,relay:1},320],
  ['双车接力','wave',{},500]
];
export function createGame(host,levels,voiceText={},voiceDurations={}) {
  const {canvas}=host, context=canvas.getContext('2d');
  let saves=createSaveSession(host,levels.length,levels),profile=saves.disk.progress;
  const au=createAudio({...host,get:k=>k==='audio'?saves.disk.audio:host.get(k),
    set:(k,v)=>k==='audio'?saves.field(k,v):host.set(k,v)}),getArt=createImageCache(host);
  getArt.cacheCanvas=host.cacheCanvas;
  const defaults={voiceStyle:releaseConfig.defaultVoiceStyle,reduce:host.quiet(),haptics:true};
  let prefs={...defaults,...saves.disk.preferences};
  const particles=createParticles();
  const panorama=createHomeCamera(),packStates={worlds:'idle',line23:'idle','voice-ext':'idle'};
  const homeGuide=createHomeGuide(host);
  const perf=createPerfGuard(host),worldFx=createWorldFx(perf);
  const stationVista=createStationVista();
  let boardIdleSince=null;
  let audibleStation=0;
  let homeActive=false,homeBackdrop=null,backdropSheet=null,backdropAttempted=false,lastFrameWasHome=false;
  let homeShowcase=false,posterMode=false,landmarkFx=null,switchTicket=0;
  let decorVisit=null;
  let fxSample=null;
  let runTimer=null,boardPauseAt=null,pausedAt=null;
  let run=saves.disk.run,lastSavedState=null;
  run=compatibleRun(run,levels);
  let level=levels[0],state=initial(level),screen='splash',panel=null,parentPanel=null;
  let visual,held,arrivals,boardedUntil,actions=[],history=[],end=0,nextPassengerAt=0,sequence=0,done=false,attemptId=0;
  let waveShown=false,practice=false,dailyKey='',weekStart='',magnetPick=false,adBusy=false,grant=null,rankCanvas=null;
  let lastAction=0,hudStarted=0,spoken=new Set(),idleRider=null,notice=null,caption=null;
  let lostSelection=null,riderReaction=null,clue=null;
  let hintIdleSince=0,autoHintTried=false;
  let toastData=null,shift=0,frozen=null,layout=null,t=0,frameBoxes=[];
  let pressed=null,released=null,panelSeen=null,panelAt=0,buffered=null,interstitialBusy=false;
  let petalAt=0,weatherAt=0,lastFullSlot=0;
  let stats=journeyStats(level,state),guide=null,crisis=false;
  let pendingCard=null,lastCard='',challenge=null,elapsedBefore=0;
  let hand=null;
  const timing=releaseConfig.timing;
  const splashAt=host.clock(),splashUntil=splashAt+1500;
  let events=host.get('recent-turns')||[];
  function advanceClock(){return (frozen??host.clock())-shift;}
  function fitCanvas() {
    const v=host.viewport();
    canvas.width=Math.round(v.width*v.dpr);
    canvas.height=Math.round(v.height*v.dpr);
    layout=makeStage(v);
    panorama.resize(layout);
    homeBackdrop=null;backdropAttempted=false;lastFrameWasHome=false;
    if(['map','guide'].includes(panel?.name)){
      panel.scroll=clamp(panel.scroll,0,scrollLimit());
      panel.velocity=0;
    }
  }
  function nudge(text,ms=1700) {toastData={text,until:t+ms};}
  function sharePayload(){
    if(hand?.id){
      const fallback='assets/share/'+(level.id>=151?'rain':level.id>=101?'sakura':'lake')+'.jpg';
      return {
        title:hand.outcome?.correct?'我选对了！这两辆巴士，你会先派哪一辆？':
          hand.outcome?'这一步难住我了，帮我选辆巴士吧！':hand.advanced?'同色车，选几座才走得通？':'只剩一个泊位，哪辆车能救场？',
        query:'from=hand&puzzle='+hand.id+'&v=1',
        imageUrl:host.shareCover?.('hand-'+hand.id,c=>handInvitation(c,getArt,hand),fallback)||fallback
      };
    }
    if(screen==='game'&&dailyKey)return {
      title:'森林巴士站 · '+dailyKey+' 每日加急，来试试同一题！',
      query:'from=daily&day='+dailyKey+'&v=1',imageUrl:'assets/share/lake.jpg'
    };
    const stop=screen==='game'&&level.id>0?level.id:Math.max(1,...profile.cleared);
    let title=shareTitle(profile,stop),query='from=station&stop='+stop;
    let coverStop=stop,memoryArt;
    if(panel?.name==='memory'){
      const [stop,name]=memories[panel.index];
      title='寄你一张森林明信片：'+name;query='memory='+stop;
      coverStop=stop;memoryArt='album/'+String(panel.index+1).padStart(2,'0')+'.webp';
    }else if(panel?.record){
      const {stars,uses,sec}=panel.record;
      title='来挑战森林巴士第 '+level.id+' 站 · '+recordText(panel.record);
      query='pk=1&stop='+level.id+'&stars='+stars+'&uses='+uses+'&sec='+sec;
    }
    const route=coverStop>=151?'rain':coverStop>=101?'sakura':'lake';
    const fallback='assets/share/'+route+'.jpg';
    const imageUrl=memoryArt?host.shareCover?.(memoryArt,getArt(memoryArt),fallback)||fallback:fallback;
    return {title,query,imageUrl};
  }
  function receiveCard(query){
    const card=readShareCard(query,memories,levels);
    if(!card){lastCard='';return;}
    const key=JSON.stringify(card);
    if(key===lastCard)return;
    lastCard=key;pendingCard=card;
    if(screen==='game')nudge('已收到好友卡片，回车站后查看。');
  }
  function openPendingCard(){
    if(!pendingCard||homeShowcase||posterMode||host.privacy?.needed||frozen!==null||adBusy||interstitialBusy)return;
    if(screen==='home'&&panel){
      if(panel.name==='rank')host.ranks(false);
      rankCanvas=null;panel=null;
    }
    if(panel)return;
    if(screen==='game'&&!dailyKey&&!practice&&state.status==='playing'&&!isAnimating()&&!preferRecoveredRun()){
      remember(true);
      if(!saves.localOK)return;
      toHome();
    }
    if(screen!=='home'||panel)return;
    const card=pendingCard;pendingCard=null;
    if(card.type==='hand')startHand(card.id,true);
    else if(card.type==='memory'){
      preloadPack('gallery',true);
      panel={name:'memory',index:card.index,received:true};
    }else begin(card.type==='daily'?daily(card.day):levels[card.stop-1],
      {isPractice:true,date:card.day,chapterScene:false,target:card});
  }
  function preloadPack(name,again=false){
    const state=packStates[name];
    if(state==='ready'||state==='loading'||state==='failed'&&!again)return;
    packStates[name]='loading';
    Promise.resolve().then(()=>host.loadSubpackage?.(name)).then(()=>{
      packStates[name]='ready';
      if(name==='voice-ext'&&prefs.voiceStyle==='dongbei')host.preloadVoice('dongbei');
    }).catch(error=>{packStates[name]='failed';logGameError('assets.pack',error,{name});});
  }
  function actualVoice(){return prefs.voiceStyle==='dongbei'&&host.kind==='wechat'&&packStates['voice-ext']!=='ready'?'human':prefs.voiceStyle;}
  function selectVoice(style){
    if(!['human','animal','dongbei'].includes(style))return;
    stopFxSample();
    const ticket=++switchTicket;
    const use=()=>{
      if(ticket!==switchTicket)return;
      stopFxSample();
      prefs.voiceStyle=style;saves.field('preferences',prefs,true);
      host.preloadVoice(style);broadcast('board',true);
      if(panel?.name==='dialect')panel=null;
    };
    if(style!=='dongbei'||host.kind!=='wechat'||packStates['voice-ext']==='ready'){use();return;}
    packStates['voice-ext']='loading';
    Promise.resolve().then(()=>host.loadSubpackage('voice-ext')).then(()=>{
      packStates['voice-ext']='ready';use();
    }).catch(error=>{
      packStates['voice-ext']='failed';logGameError('assets.pack',error,{name:'voice-ext'});
      if(ticket===switchTicket)nudge('方言包下载失败，点「东北老铁」可重试。',2800);
    });
  }
  function stopFxSample(){
    if(!fxSample)return;
    fxSample=null;au.stopEffects?.();
  }
  function advanceFxSample(){
    if(!fxSample)return;
    if(panel?.name!=='settings'||!au.config.fx||!au.config.fxLevel||!au.config.volume||host.privacy?.needed){stopFxSample();return;}
    if(t<fxSample.next)return;
    const cue=fxSampleSteps[fxSample.index++];
    if(!cue){fxSample=null;return;}
    const [label,sound,info,delay]=cue;
    fxSample.label=label;fxSample.next=t+delay;
    au.play(sound,info);
  }
  function openRank(){
    host.gameClub?.(null);
    const station=profile.cleared.length;
    host.publishRank(station,totalStars(profile));
    const info={station,stars:totalStars(profile),maxStop:levels.length,height:rankHeightForStage(layout),anchor:rankAnchor(host,station)};
    const current={name:'rank',info,mode:host.kind==='web'?'web':'loading'};
    current.board=rankBoard([],info,current.mode);panel=current;
    rankCanvas=host.ranks(true,info,mode=>{
      if(panel!==current)return;
      current.mode=mode;current.board=rankBoard([],info,mode);
    });
  }
  function remember(force=false) {
    if(screen!=='game'||practice)return;
    if(lastSavedState===state&&!force||!dailyKey&&preferRecoveredRun())return;
    lastSavedState=state;
    const current={id:level.id,board:boardSignature(level),state,history:history.slice(-releaseConfig.historyLimit),timestamp:Date.now(),
      stats:{...stats,elapsedMs:Math.round(elapsedBefore+(pausedAt??t)-hudStarted)}};
    if(runTimer)current.timer={remaining:runTimer.remaining,extensions:runTimer.extensions};
    if(dailyKey){
      if(dailyKey!==dayKey())return;
      return saves.act({kind:'dailyPause',run:{...current,day:dailyKey}}).ok;
    }
    run=current;
    saves.field('run',run);
  }
  function preferRecoveredRun(){
    const recovered=saves.disk.run;
    return recovered && recovered.id>level.id && !profile.cleared.includes(recovered.id);
  }
  function forget() {
    lastSavedState=null;
    if(preferRecoveredRun()){run=compatibleRun(saves.disk.run,levels);return;}
    run=null;saves.field('run',null,true);
  }
  function track(event,data={}) {
    if(practice)return;
    events.push({event,level:level.id,at:Math.round(t-hudStarted),tries:attemptId,moves:state.moves,...data});
    if(events.length>500)events=events.slice(-500);
    host.set('recent-turns',events);
  }
  function feedback(text,duration=1900,style) {notice={text,until:t+duration,style};}
  function broadcast(key,force=false) {
    const style=actualVoice();
    const line=(style==='dongbei'?dongbeiVoiceText:voiceText)[key];
    if(!line || (!force&&spoken.has(key)))return;
    const accepted=au.cue(key,force,style);
    // 被压低优先级的报站不能盖住正在显示的提示。
    if(!accepted&&au.config.voice&&au.config.volume&&au.config.voiceLevel)return;
    spoken.add(key);
    const timing=releaseConfig.animalAudio;
    const readingMs=timing.captionLeadMs+Array.from(line).length*timing.captionPerCharMs;
    caption={text:line,until:t+Math.max(timing.captionFloorMs,readingMs,(voiceDurations[style]?.[key]??voiceDurations[key]??0)+timing.captionTailMs)};
  }
  function syncVisual() {
    const carriers=activeCars(level,state);
    particles.reset();
    visual={queues:state.lanes.map(l=>[...l]),bays:state.bays.map(b=>b&&{...b}),stock:[...state.stock],gates:[...state.gates],
      visible:new Set(carriers.map(c=>c.id)),revealed:new Set(state.revealed),prefer:state.prefer,
      transit:[],wakes:[],crossing:[],vipLabels:[],gateFlips:[],flash:null,bump:null,relay:null,queueMotion:new Map(),revealAt:new Map(),garageAt:new Map(),
      riderSince:new Map(state.lanes.flatMap(lane=>lane.slice(0,level.dual?4:8)).map(id=>[id,t])),
      unlockAt:[],keyFlights:[],chainHint:null,unlockedKeys:new Set(state.unlockedKeys??[]),waveCount:state.wave?3:0,reward:null,particles:particles.pool};
    held=state.bays.map(b=>b?Infinity:0);
    arrivals=state.bays.map(()=>t);
    boardedUntil=state.bays.map(()=>t);
    actions=[];end=t;nextPassengerAt=t;
    waveShown=state.wave;
  }
  syncVisual();
  function displayStory(index,onClose) {
    au.hush();
    const endAt=t+(prefs.reduce?4400:5900);
    panel={name:'story',index,endAt,onClose,paused:false};
    const key=index===5?'night':chapters[index].voice;
    broadcast(key,true);
  }
  function closeStory() {
    const p=panel;
    if(p?.name!=='story')return;
    au.hush();
    panel=null; caption=null;hintIdleSince=t;
    track('story_end',{scene:p.index,skipped:t<p.endAt});
    p.onClose?.();
  }
  function begin(next,{isPractice=false,date='',resume=null,chapterScene=true,target=null,puzzle=null,weekly=''}={}) {
    abandonLostRun();
    attemptId++;buffered=null;pressed=null;lastFullSlot=0;
    level=resume?levelForRun(next,resume):next;
    practice=isPractice;dailyKey=date;weekStart=weekly;
    challenge=target;elapsedBefore=resume?.stats?.elapsedMs||0;
    hand=puzzle;
    state=hand?hand.state:resume?.state??initial(level);
    const timed=timedService(level,date,isPractice),savedTimer=resume?.timer;
    runTimer=timed?{...restoreTimer(savedTimer),last:t,lastSaved:t,lastSecond:null,warned:false,warningAt:-Infinity}:null;
    boardPauseAt=pausedAt=null;
    if(level.id>=101||hasWorn(profile.skins.equippedByColor))preloadPack('line23');
    if(homeShowcase){homeShowcase=false;au.tour?.(0);}
    history=resume?.history?.slice()??[];
    screen='game';panel=null;parentPanel=null;done=false;magnetPick=false;lostSelection=null;
    grant=null;adBusy=false;lastAction=t;hudStarted=t;idleRider=null;spoken=new Set();notice=null;caption=null;toastData=null;
    riderReaction=null;clue=null;hintIdleSince=t;autoHintTried=false;
    syncVisual();
    stats=journeyStats(level,state,resume?.stats);
    guide=tutorialStep(level,state);crisis=lastBayCrisis(level,state);
    au.hush();au.enter(level.theme);
    if(hand){guide=null;crisis=false;return;}
    track(resume?'resume':'start');
    const ch=chapters[level.theme];
    const newChapter=chapterScene&&!resume&&!date&&ch.first===level.id && (practice||!profile.seen.includes(ch.first));
    const showMechanic=()=>{
      const mechanic=!date&&mechanicAt(level.id);
      if(mechanic&&!profile.seenMechanics.includes(mechanic.id))panel={name:'mechanic',mechanic};
    };
    if(newChapter) {
      if(!practice)saves.act({kind:'seen',id:ch.first});
      displayStory(level.theme,()=>{if(level.type==='rush_boss')au.play('warning');showMechanic();});
    } else if([6,12,16,26].includes(level.id)&&!resume) {
      broadcast({6:'double',12:'vip',16:'mystery',26:'garage'}[level.id]);
    } else if(level.type==='rush_boss') {
      au.play('warning');
      if(!resume&&!runTimer)broadcast('rush');
    }
    if(level.id===6&&!resume)feedback('正式班次开始 · 留意双层巴士的车尾',2800);
    if(!newChapter)showMechanic();
    if(!panel&&!resume&&!practice&&hasWorn(profile.skins.equippedByColor)&&!prefs.seenRouteTip){
      feedback('按住车看路线，原地松开发车，滑开取消。',3300);
      prefs.seenRouteTip=true;saves.field('preferences',prefs);
    }
    remember();
  }
  function start() {
    homeGuide.depart();
    au.unlock();if(prefs.voiceStyle==='dongbei')preloadPack('voice-ext',true);
    host.preloadVoice(actualVoice());
    if(run) {
      const restart=run.restart;
      begin(levels[run.id-1],{resume:restart?null:run});
      if(restart)nudge('这一站的盘面已更新，从本站重新发车。',2300);
    }
    else begin(levels[profile.next-1]);
  }
  function toHome() {
    const showDialect=pausedAt===null&&!hand&&profile.cleared.includes(3)&&!prefs.dialectPromptSeen;
    if(screen==='game'&&state.status==='playing'){
      if(remember(true)===false){nudge('进度未能保存，请留在本局重试。');return;}
      if(!saves.localOK)return;
    }
    abandonLostRun();
    attemptId++;buffered=null;pressed=null;
    if(screen==='game'&&state.status==='lost'&&!practice&&!dailyKey)forget();
    screen='home';panorama.center();decorVisit=null;run=compatibleRun(saves.disk.run,levels);panel=null;parentPanel=null;grant=null;adBusy=false;
    actions=[];visual.transit=[];visual.crossing=[];
    notice=null;caption=null;riderReaction=null;clue=null;au.hush();au.stopEffects();au.station();
    if(hand||weekStart)practice=false;
    weekStart='';
    hand=null;boardPauseAt=pausedAt=null;runTimer=null;
    if(showDialect){prefs.dialectPromptSeen=true;saves.field('preferences',prefs,true);panel={name:'dialect'};}
  }
  function abandonLostRun() {
    if(screen==='game'&&(state.status==='lost'||boardPauseAt!==null)&&!practice&&!dailyKey&&!profile.cleared.includes(level.id)&&profile.streak){
      saves.act({kind:'resetStreak'});
    }
  }
  function vibrate(kind='light') {
    if(prefs.haptics)host.vibrate?.(kind);
  }
  function request(label,text,fn) {
    if(adBusy)return;
    if(!host.canReward){nudge('激励视频暂不可用，可继续调度或重来。');return;}
    parentPanel=panel;
    grant={fn,attempt:attemptId};
    panel={name:'ad',title:label,body:host.kind==='web'?'网页版补给演示。'+text:text};
    void receiveReward();
  }
  async function receiveReward() {
    if(adBusy||!grant)return;
    adBusy=true;
    const ticket=grant;
    au.hush();
    let ok=false;
    try{ok=await host.reward();}catch(error){logGameError('reward.video',error);}
    if(grant!==ticket||ticket.attempt!==attemptId)return;
    t=advanceClock();
    if(runTimer)runTimer.last=t;
    adBusy=false;
    panel=parentPanel;parentPanel=null;grant=null;
    if(ok)saves.batch(()=>{
      if(host.kind!=='web')saves.act({kind:'adWatch'});
      ticket.fn();
    });
    else nudge('播放未完成，补给未领取。');
    update();
  }
  function isAnimating() {
    return actions.length>0||visual.transit.length>0||visual.crossing.length>0;
  }
  function useSupply(key,title,body,fn) {
    if(!practice&&inventoryCount(profile,key)>0){
      saves.batch(()=>{if(saves.act({kind:'use',key}).ok)fn();});
      return;
    }
    request(title,body,fn);
  }
  function exchange(key) {
    const item=supplies[key],day=dayKey();
    if(!item)return;
    const count=profile.exchange.day===day?Number(profile.exchange.counts[key])||0:0;
    if(count>=item.limit){nudge('今天的兑换次数用完了。');return;}
    if(profile.tickets<item.price){nudge('还差 '+(item.price-profile.tickets)+' 张车票。');return;}
    if(!saves.act({kind:'exchange',day,key}).ok)return;
    au.play('decor');nudge(item.title+'已放进背包。');
  }
  function coffee(mode){
    const res=saves.act({kind:'energy',mode,at:Date.now()});
    if(res.ok){au.play('decor');return true;}
    if(mode==='buy')nudge(coffeeState(profile.energy,Date.now()).count===5?'咖啡已满。':'还需要 80 张车票。');
    return false;
  }
  function restartPaid(){
    const used=state.moves>0||state.status==='lost'||boardPauseAt!==null;
    if(used&&!freeRetry(level,practice)&&!coffee('spend')){
      panel={name:'coffee',back:panel};return;
    }
    if(!practice&&used&&!dailyKey&&!profile.cleared.includes(level.id)&&profile.streak)
      saves.act({kind:'resetStreak'});
    track('retry');begin(level,{isPractice:practice,date:dailyKey,chapterScene:false,target:challenge,weekly:weekStart});
  }
  function pauseGame(){
    if(screen!=='game'||hand||panel||magnetPick||adBusy||interstitialBusy||!saves.localOK||state.status!=='playing')return;
    updateTimer();
    if(panel||!saves.localOK)return;
    // 发车已在 apply 中完整结算。冻结表现层，取消尚未执行的道具请求。
    pausedAt=t;buffered=null;
    panel={name:'pause',protectedStop:!practice&&!dailyKey&&preferRecoveredRun()?saves.disk.run.id:0};
  }
  function resumeGame(){
    shift+=Math.max(0,t-pausedAt);
    pausedAt=null;t=advanceClock();
    if(runTimer)runTimer.last=t;
    hintIdleSince=t;released=null;panel=null;
  }
  function updateTimer(){
    if(!runTimer||screen!=='game')return;
    const delta=Math.max(0,t-runTimer.last);runTimer.last=t;
    if(panel||!saves.localOK||adBusy||interstitialBusy||state.status!=='playing'||boardPauseAt!==null)return;
    runTimer.remaining=Math.max(0,runTimer.remaining-delta);
    if(runTimer.remaining<=45000&&!runTimer.warned){runTimer.warned=true;runTimer.warningAt=t;broadcast('rush',true);}
    if(runTimer.remaining<=15000&&runTimer.remaining>0){
      const second=Math.ceil(runTimer.remaining/1000);
      if(runTimer.lastSecond!==second){runTimer.lastSecond=second;au.play('timer_tick');}
    }
    if(t-runTimer.lastSaved>=5000){runTimer.lastSaved=t;remember(true);}
    if(runTimer.remaining>0)return;
    boardPauseAt=t;runTimer.remaining=0;remember(true);
    panel={name:'timeout',lostAt:t};au.play('fail');track('timeout');
  }
  function extendTime(){
    if(!runTimer||boardPauseAt===null||runTimer.extensions>=2)return;
    request('加时救援','保留当前盘面和连胜，再发车 60 秒。',()=>{
      shift+=Math.max(0,t-boardPauseAt);t=advanceClock();boardPauseAt=null;
      runTimer.remaining=60000;runTimer.extensions++;runTimer.last=t;runTimer.lastSaved=t;
      runTimer.warned=false;runTimer.lastSecond=null;runTimer.warningAt=-Infinity;
      panel=null;remember(true);au.play('rescue');nudge('加时 60 秒 · 继续调度');
    });
  }
  const callCounts=new Map();
  let pendingReply=null;
  let boatPick=0,boatAt=-Infinity;
  function animalCall(color,volumeScale=1) {
    if(!castNotes[color])return;
    const index=callCounts.get(color)??0;
    const variants=releaseConfig.animalAudio.variants;
    const key=color+variants[index%variants.length];
    if(!au.chirp(key,volumeScale))return false;
    callCounts.set(color,index+1);
    return true;
  }
  function react(id,color) {
    const person=id===undefined?null:passenger(level,id);
    const key=person?.color??color;
    if(!castNotes[key]||riderReaction?.id===id&&riderReaction?.color===key&&t-riderReaction.at<360)return;
    riderReaction={id,color:key,at:t,until:t+2400};
    pendingReply=null;
    if(!animalCall(key)||panel)return;
    // 回应声跟随实际转身的同伴。
    const lane=id===undefined?['red','blue','yellow']:
      visual.queues.find(row=>row.includes(id))?.slice(0,level.dual?4:8)??[];
    const index=lane.indexOf(id??key);
    const neighbor=lane[index+1]??lane[index-1];
    if(index>=0&&neighbor!==undefined)pendingReply={at:t+1080,screen,id:id===undefined?null:neighbor,
      color:id===undefined?neighbor:passenger(level,neighbor)?.color};
  }
  function idleClue(complete) {
    if(level.id<1||level.id>15||state.status!=='playing')return;
    if(!complete||panel||adBusy||interstitialBusy||magnetPick||pressed){
      hintIdleSince=t;
      return;
    }
    if(guide||autoHintTried||clue?.until>t||t-hintIdleSince<(level.id<=3?4000:7000))return;
    autoHintTried=true;
    const move=solve(level,state,1200).route?.[0];
    if(!move)return;
    const car=vehicle(level,move.id);
    if(!car||(car.blind&&!state.revealed.includes(car.id))||(level.dual&&move.side!==state.prefer))return;
    clue={id:car.id,until:t+4200,auto:true};
  }
  function showClue() {
    if(state.status!=='playing'||magnetPick)return;
    if(isAnimating()){feedback('等这批乘客上完，再看线索。');return;}
    autoHintTried=true;
    const choice=solve(level,state,3250);
    const move=choice.route?.[0];
    if(move){
      const car=vehicle(level,move.id),hidden=car.blind&&!state.revealed.includes(car.id);
      if(!hidden){
        clue={id:car.id,until:t+3000};
        const target=level.dual&&move.side!==state.prefer?(move.side===0?'先选左队，再':'先选右队，再'):'';
        const result=dispatch(level,state,car.id,state.bays.indexOf(null),{side:move.side});
        const board=result.events.filter(e=>e.type==='board').length,opens=result.events[0]?.opened?.length??0;
        const why=opens?'能给后车让路。':board?'能让 '+board+' 位乘客上车。':'先预留这辆车的座位。';
        feedback(target+'看发亮的车，它'+why,3000);
        track('clue',{selected:true});
        return;
      }
    }
    const board=legal(level,state);
    const first=passenger(level,state.lanes[state.prefer][0]);
    const line=choice.result==='unsolved'?'这一步之后走不通了，试试撤回或重来。':
      first?.pair!==undefined?'给同色的双人票留两个空座。':'先看队首的颜色，再看哪辆车能让出路。';
    feedback(line,3000);
    track('clue',{selected:false,legal:board.length});
  }
  function queuePoint(id,side,index,when=t) {
    const motion=visual.queueMotion.get(id), p=queuePos(level,side,index,layout);
    if(!motion||when>=motion.until)return p;
    const from=queuePos(level,motion.side,motion.index,layout);
    const u=clamp((when-motion.at)/(motion.until-motion.at));
    return {x:from.x+(p.x-from.x)*smooth(u),y:p.y-(prefs.reduce?0:Math.abs(Math.sin(u*Math.PI*2))*(motion.shuffle?14:1.6))};
  }
  function moveQueues(next,shuffle=false) {
    const prior=new Map();
    visual.queues.forEach((lane,side)=>lane.slice(0,level.dual?5:9).forEach((id,index)=>{
      const from=queuePoint(id,side,index);
      const zero=queuePos(level,side,0,layout), one=queuePos(level,side,1,layout);
      prior.set(id,{side,index:(from.x-zero.x)/(one.x-zero.x)});
    }));
    visual.queues=next;
    visual.queueMotion.clear();
    const onStage=next.flatMap(lane=>lane.slice(0,level.dual?4:8));
    visual.riderSince=new Map(onStage.map(id=>[id,visual.riderSince.get(id)??t]));
    next.forEach((lane,side)=>lane.slice(0,level.dual?4:8).forEach((id,index)=>{
      const was=prior.get(id)??{side,index:index+1};
      if(was.index!==index||was.side!==side)
        visual.queueMotion.set(id,{...was,at:t,until:t+(shuffle?270:195),shuffle});
    }));
  }
  function enqueue(at,fn) {
    actions.push({at,fn,order:sequence++});
    end=Math.max(end,at);
  }
  function nextSlot() {return state.bays.findIndex((b,i)=>b===null&&(held[i]??0)<=t);}
  function playResult(step,oldState,rescued=false) {
    const result=step.state;
    let service=Math.max(t,nextPassengerAt);
    let lastDeparture=t;
    const incoming=step.events.find(e=>e.type==='depart'||e.type==='airlift');
    const pace=oldState.wave?paceConfig.wave:1;
    if (incoming) {
      const car=vehicle(level,incoming.car);
      const e=incoming;
      const clip=intoPlace(level,car,e.slot,e.type==='airlift'?'lift':'in',t,layout,prefs.reduce,pace);
      arrivals[e.slot]=clip.end+(prefs.reduce?0:paceConfig.doorPause/pace);
      boardedUntil[e.slot]=clip.end;held[e.slot]=Infinity;
      visual.transit.push(clip);
      if(e.type==='airlift'){
        au.play('magnet');
        if(!prefs.reduce){
          const from=clip.point(t,layout);
          particles.emit('rainbow',from.x,from.y,t,{flight:clip});
          particles.emit('music',from.x,from.y-17,t,{count:3});
        }
      }else {au.play('depart',{cap:car.cap});vibrate();}
      enqueue(clip.end,()=>{
        visual.bays[e.slot]={id:e.car,load:0,landed:t};
        if(level.id%4===3&&oldState.moves<=1&&['red','blue','yellow'].includes(car.color))broadcast(car.color);
      });
      if(e.opened.length)enqueue(t+(clip.end-clip.begin)*.40,()=>{
        visual.flash={ids:e.opened,at:t,until:t+650};
        if(!prefs.reduce)for(const id of e.opened){
          const opened=vehicle(level,id);
          if(!visual.visible.has(id))continue;
          const p=parkPos(level,opened,layout);
          particles.emit('unseal',p.x,p.y-10,t,{count:5,seed:e.slot});
        }
        au.play('path');
      });
    }
    const leaves=step.events.filter(e=>e.type==='leave');
    const together=new Map();
    for(const e of step.events) {
      const car=e.car?vehicle(level,e.car):null;
      switch(e.type) {
        case 'board': {
          const span=(prefs.reduce?135:paceConfig.board)/pace;
          const gap=(prefs.reduce?90:paceConfig.stagger)/pace;
          const pushAt=together.get(e.pair)??Math.max(service,arrivals[e.slot]??t,(boardedUntil[e.slot]??t)+gap-span);
          if(e.pair!==undefined)together.set(e.pair,pushAt);
          const stopAt=pushAt+span;
          const soundAt=stopAt+(e.pairIndex===1?timing.pair:0);
          boardedUntil[e.slot]=soundAt;
          enqueue(pushAt,()=>{
            const lane=visual.queues[e.side];
            const i=lane.indexOf(e.id);
            if(i!==-1) {
              const from=queuePoint(e.id,e.side,Math.min(i,7));
              const next=visual.queues.map(items=>[...items]);
              next[e.side].splice(i,1);
              moveQueues(next);
              visual.crossing.push({...e,from,at:pushAt,end:stopAt});
            }
          });
          enqueue(soundAt,()=>{
            const bay=visual.bays[e.slot];
            if(bay?.id===e.car){bay.load=e.seat;bay.boarded=t;}
            const p=bayPos(e.slot,layout);
            if(!prefs.reduce){
              particles.emit('punch',p.x-18,p.y-21,t,{seed:e.seat});
              particles.emit('music',p.x+19,p.y-19,t,{seed:e.seat});
            }

            au.play('board',e);
            if(e.vip){au.play('vip');visual.vipLabels.push({slot:e.slot,at:soundAt});}
          });
          service=pushAt+gap+(e.pairIndex===1?timing.pair:0);
          break;
        }
        case 'leave': {
          const closeAt=boardedUntil[e.slot]??t;
          const fire=closeAt+(prefs.reduce?45:paceConfig.full)/pace;
          const clip=intoPlace(level,car,e.slot,'out',fire,layout,prefs.reduce,pace);
          held[e.slot]=clip.readyAt;
          const high=leaves.indexOf(e)>0;
          enqueue(closeAt,()=>{
            const bay=visual.bays[e.slot];
            if(bay?.id===e.car){bay.closeAt=closeAt;bay.leaveAt=fire;}
          });
          enqueue(fire,()=>{
            if(visual.bays[e.slot]?.id===e.car)visual.bays[e.slot]=null;
            lastFullSlot=e.slot;
            visual.transit.push(clip);
            if(car.cap===6)au.play('latch',{slot:e.slot});
          });
          const release=clip.releaseAt;
          enqueue(release,()=>{
            const doubleDeck=car.cap===6,pos=bayPos(e.slot,layout);
            vibrate(doubleDeck?'medium':'light');
            if(!prefs.reduce){
              if(doubleDeck)visual.shakeAt=release;
              const slots=hand?.skins?.equippedByColor??profile.skins.equippedByColor;
              const special=(hand?.design?hand.trialTier:activeHonor(profile))||wearing(slots,'crown')||
                ((hand?.design||!friendWear(profile)[car.color])&&findSkin(slots[car.color])?.story);
              if(!special)particles.emit(doubleDeck?'confetti':'stars',pos.x,pos.y-(doubleDeck?17:12),release,
                {count:doubleDeck?12:car.cap===4?6:4,seed:e.slot});
            }
            au.play('full',{slot:e.slot,answer:high,relay:leaves.indexOf(e)});
            if(rescued&&e===leaves[0]){visual.rescueAt=release;visual.rescuePending=false;au.play('rescue');}
            if(level.id===1&&oldState.moves===0)broadcast('full');
          });
          lastDeparture=Math.max(lastDeparture,clip.end);
          end=Math.max(end,clip.end);
          break;
        }
        case 'gate':
          visual.gateFlips=e.lights.map((open,index)=>({from:visual.gates[index],open,at:t}));
          visual.gates=e.lights;
          enqueue(t+timing.gateCatch,()=>au.play('gate',{open:e.lights[0]}));
          break;
        case 'reveal':
          enqueue(t+(incoming?190:30),()=>{
            visual.revealed.add(e.car);visual.revealAt.set(e.car,t);au.play('reveal');
            const pos=parkPos(level,car,layout);
            if(!prefs.reduce)particles.emit('spark',pos.x,pos.y-9,t,{count:7,color:'#f6d391',seed:e.car.length});
            if(level.id===16)broadcast('mystery');
          });break;
        case 'garage':
          enqueue(t+(incoming?175:45),()=>{
            visual.visible.add(e.car);visual.stock[e.garage]++;visual.garageAt.set(e.car,t);au.play('garage');
            if(level.id===26)broadcast('garage');
          });break;
        case 'unlock':
          held[e.slot]=t;arrivals[e.slot]=t;boardedUntil[e.slot]=t;
          enqueue(t,()=>{
            visual.bays[e.slot]=null;visual.unlockAt[e.slot]=t;au.play('unlock');broadcast('unlockbay');
            const pos=bayPos(e.slot,layout);
            if(!prefs.reduce)particles.emit('spark',pos.x,pos.y,t,{count:6,color:'#efcc72',seed:e.slot});
          });break;
        case 'unlockChain': {
          const target=vehicle(level,e.lockedCar);
          if(!car||!target)break;
          const b=parkPos(level,target,layout);
          const flight={keyId:e.keyId,from:keyPoint(level,car,layout),to:{x:b.x,y:b.y-8},at:t+160,until:t+500};
          if(!prefs.reduce)visual.keyFlights.push(flight);
          enqueue(prefs.reduce?t:flight.until+35,()=>{
            visual.unlockedKeys.add(e.keyId);visual.chainBreak={x:b.x,y:b.y-8,at:t};
            au.play('unlock_chain');feedback('咔哒！铁链锁已解开',1800,'chain');
            if(!prefs.reduce)particles.emit('spark',b.x,b.y-8,t,{count:12,color:'#ffdb76',seed:e.keyId});
          });
          break;
        }
        case 'magnet':
        case 'shuffle': {
          const ready=Math.max(service,...boardedUntil);
          enqueue(ready,()=>{
            const lanes=e.lanes.map(l=>[...l]);
            if(!prefs.reduce){
              // 跟随前移最远的乘客，起点在屏外时从栏杆入口出现。
              const cap=level.dual?4:8;
              let travel=-1,from,to;
              lanes.forEach((lane,side)=>lane.slice(0,cap).forEach((id,index)=>{
                const previousSide=visual.queues.findIndex(q=>q.includes(id));
                if(previousSide<0)return;
                const origin=Math.min(cap-1,visual.queues[previousSide].indexOf(id));
                const p=queuePoint(id,previousSide,origin),q=queuePos(level,side,index,layout);
                const distance=Math.abs(q.x-p.x);
                if(distance>travel){travel=distance;from=p;to=q;}
              }));
              if(from&&to){
                particles.emit('rainbow',from.x,from.y-13,t,{to:{x:to.x,y:to.y-13}});
                particles.emit('music',to.x,to.y-23,t,{count:3});
              }
            }
            moveQueues(lanes,true);au.play(e.type);
          });
          service=ready+(prefs.reduce?20:270);
          break;
        }
        case 'wave':
          enqueue(lastDeparture-80,()=>{
            waveShown=state.wave;
            if(waveShown)visual.waveCount=Math.max(3,state.streak);
            au.play('wave');broadcast('greenwave');
          });
          break;
        case 'relay':
          enqueue(lastDeparture-110,()=>{
            visual.relay={slots:e.slots,at:t,until:t+960,wave:result.wave};
            if(!result.wave)au.play('wave');
            track('relay',{cars:e.count});
          });break;
      }
    }
    visual.prefer=result.prefer;
    if(incoming) {
      const g=vehicle(level,incoming.car).garage;
      if(g!==undefined && !step.events.some(e=>e.type==='garage')) enqueue(t+160,()=>{visual.stock[g]++;});
    }
    nextPassengerAt=service;
    if(buffered)buffered.until=Math.max(buffered.until,end+300);
    actions.sort((a,b)=>a.at-b.at||a.order-b.order);
  }
  function apply(step,{ownHistory=false}={}) {
    if(step.reason)return;
    const previous=state,wasCrisis=crisis,priorGuide=guide;
    if(ownHistory){history.push(previous);if(history.length>releaseConfig.historyLimit)history.shift();}
    state=step.state;done=false;lastAction=t;panel=null;notice=null;idleRider=null;clue=null;riderReaction=null;
    hintIdleSince=t;autoHintTried=false;
    const e=step.events[0],leaves=step.events.filter(item=>item.type==='leave').length;
    if(step.events.some(item=>['undo','shuffle','airlift','magnet','unlock'].includes(item.type)))stats.uses++;
    stats=journeyStats(level,state,stats);stats.maxRelay=Math.max(stats.maxRelay,leaves);
    guide=tutorialStep(level,state);
    if(priorGuide?.kind==='spot'&&e?.type==='depart')visual.spotFade={guide:priorGuide,at:t};
    if(priorGuide?.kind==='borrow'&&state.left.includes(priorGuide.car.id)&&state.status==='playing')guide=priorGuide;
    crisis=lastBayCrisis(level,state);
    track(e?.type??'side',e?.car?{car:e.car}:undefined);
    if(e?.type==='undo') {syncVisual();au.play('undo');}
    else{
      const rescued=wasCrisis&&leaves>0&&e?.type==='depart'&&state.bays.includes(null)&&
        step.events.some(item=>item.type==='board'&&item.car===e.car&&previous.lanes[item.side][0]===item.id);
      if(rescued)visual.rescuePending=true;
      playResult(step,previous,rescued);
    }
    if(!state.wave){waveShown=false;visual.waveCount=0;}
    else if(waveShown)visual.waveCount=Math.max(3,state.streak);
    remember();
  }
  function magnetTarget(car,board) {
    if(!car)return false;
    const block=inspection(level,state,car,board);
    return Boolean(block&&block.cause!=='lock');
  }
  function hasMagnetTarget() {
    const board=activeCars(level,state);
    return board.some(car=>magnetTarget(car,board));
  }
  function tool(name) {
    if(screen!=='game'||state.status==='won')return;
    if(isAnimating()){
      const arrival=Math.max(t,end,...visual.transit.map(clip=>clip.end));
      buffered={name,attempt:attemptId,until:arrival+300};
      return;
    }
    if(name==='undo') {
      const previous=history[history.length-1];
      if(!previous){nudge('先发一辆车，再试撤回。');return;}
      useSupply('undo','撤回上一手','把车辆、车库和车票还原到这次发车之前。',()=>{history.pop();apply(undo(level,state,previous));});
    } else if(name==='shuffle') {
      const result=shuffleQueue(level,state);
      if(result.reason){nudge('先等一辆车进站，再调整候车次序。');return;}
      useSupply('shuffle','洗牌队列',supplies.shuffle.detail,()=>apply(result));
    } else if(!state.bays.includes(null)) {
      const result=magnet(level,state);
      if(result.reason)return;
      useSupply('magnet','磁铁送客','让一辆半载车接齐乘客，腾出泊位。',()=>apply(result));
    } else if(hasMagnetTarget()) {
      lostSelection=panel?.name==='lost'?panel:null;
      panel=null;magnetPick=true;feedback('点停车场里一辆被挡住的车。');
    } else nudge('当前车场没有被困车辆。');
  }
  function startHand(id,fromFriend=false){
    const puzzle=oneHandPuzzle(levels,id);
    if(puzzle&&host.shareCover)getArt('scenes/morning.webp');
    if(puzzle)begin(puzzle.level,{isPractice:true,puzzle:{...puzzle,step:0,fromFriend}});
  }
  function openHandBook(id){
    if(screen==='game')toHome();
    preloadPack('line23',true);
    const advanced=id>68,first=advanced?69:1;
    panel={name:'handBook',advanced,page:Math.floor((id-first)/16)};
  }
  function testDrive(design){
    // 只换本局绘图用的穿戴表。每条试驾路线都能让目标车从空车到满座离站。
    const [stop,id]=coachTrip(design,panel.cap);
    const next=levels[stop-1];
    const skins={...profile.skins,equippedByColor:{...profile.skins.equippedByColor,[design.color]:design.id}};
    if(design.story){
      if(panel.trialJoint)skins.equippedByColor.all='crown';
      else delete skins.equippedByColor.all;
    }
    begin(next,{isPractice:true,puzzle:{design,back:panel,state:initial(next),choices:[id],skins,trialTier:design.story?panel.trialTier:0}});
  }
  function takeHand(id){
    if(hand.outcome||!hand.choices.includes(id)||isAnimating())return;
    const move=dispatch(level,state,id);
    if(move.reason)return;
    hand.outcome=hand.design?{correct:true}:oneHandResult(hand,id);
    if(hand.id&&hand.outcome.correct){
      const stamp=dayKey(),award=saves.act({kind:'oneHand',id:hand.id,stamp});
      if(award.ok)hand.solvedOn=stamp;
      if(award.weekly)hand.weekNote=weekNote(growthView(profile).weekly);
      hand.unlocks=award.unlocked;
      hand.repeat=award.duplicate;
    }
    apply(move);guide=null;crisis=false;
  }
  function handDone(){
    if(!hand.outcome||done)return;
    done=true;
    if(hand.step&&hand.step<hand.follow.length){hand.ready=true;return;}
    au.play(hand.outcome.correct?'success':'blocked');
    panel={name:'handDone'};
  }
  function chooseVehicle(id) {
    if(hand){takeHand(id);return;}
    clue=null;hintIdleSince=t;
    const car=vehicle(level,id);
    if(car?.lockKey&&!visual.unlockedKeys.has(car.lockKey)){
      const key=activeCars(level,state).find(v=>v.keyId===car.lockKey);
      feedback(key?'需先发走钥匙车。':'等金钥匙飞到锁芯。',1000);
      if(key){visual.chainHint={car:id,keyCar:key.id,at:t,until:t+260};au.play('chain_rattle');vibrate();}
      return;
    }
    if(guide?.kind==='spot'&&guide.car.id!==id)return;
    if(magnetPick) {
      if(!magnetTarget(car))return;
      useSupply('magnet','磁铁直通','把这辆被挡住的巴士吊到空泊位。',()=>{
        magnetPick=false;lostSelection=null; apply(magnet(level,state,id),{ownHistory:true});
      });
      return;
    }
    if(state.status!=='playing')return;
    const slot=nextSlot();
    if(slot<0 || visual.transit.filter(p=>p.kind!=='out').length>=3) {
      feedback('等一辆车离开泊位，就能接着发。',1000);
      return;
    }
    const result=dispatch(level,state,id,slot);
    if(result.reason){
      if(result.reason==='vehicle'||result.reason==='gate'){
        const closeup=visual.bump?.id===id&&t-visual.bump.at<1450&&result.reason==='vehicle';
        visual.bump={id,other:result.blocked?.id,at:t,direction:car.dir,cell:result.blocked,closeup};
        au.play('blocked');vibrate('medium');
        feedback(result.reason==='gate'?'道闸是红灯，先发别处一辆车。':'这辆车的出口被挡住了。',1250);
        track('blocked',{car:id,why:result.reason});
      }
      return;
    }
    apply(result,{ownHistory:true});
    if(state.moves===1)broadcast('board');
    if(state.bays.filter(Boolean).length===state.bays.length-1 && state.moves>1)broadcast('lastbay');
  }
  function awards() {
    if(weekStart&&practice&&weekStart===growthView(profile).weekly.start)
      return saves.act({kind:'weekReplay',stamp:dayKey(),id:level.id,uses:stats.uses});
    if(practice)return {};
    let settlement;
    saves.batch(()=>{
      const event={kind:dailyKey?'daily':'win',id:level.id,day:dailyKey,stamp:dayKey(),uses:stats.uses,vip:state.vip,wave:state.waveEarned};
      settlement=saves.act(event);
      if(!dailyKey)forget();
      else if(settlement.ok)saves.act({kind:'dailyPause',clear:dailyKey});
      if(!dailyKey&&level.id===85)preloadPack('line23');
    });
    if(!dailyKey&&settlement.ok)host.publishRank(profile.cleared.length,totalStars(profile));
    return settlement;
  }
  function maybeInterstitial(afterWin=false) {
    if(!host.canInterstitial||interstitialBusy||practice||dailyKey||level.id<=15||adBusy)return;
    if(Date.now()-profile.adAt<180_000 || afterWin&&profile.normalWins%3!==0)return;
    saves.act({kind:'adTime',at:Date.now()});
    interstitialBusy=true;
    void Promise.resolve().then(()=>host.interstitial()).catch(reportFailure('ad.interstitial',false)).finally(()=>{interstitialBusy=false;});
  }
  function result() {
    if(done || state.status==='playing')return;
    done=true;
    if(state.status==='lost'){
      au.play('fail');broadcast('jam',true);
      const rider=state.lanes.map(l=>passenger(level,l[0])).filter(Boolean).map(p=>skin[p.color].name);
      const choices=[];
      if(state.cause==='bays'&&state.bays.length<5)choices.push(['openbay','bay']);
      const magnetWorks=state.bays.includes(null)?hasMagnetTarget():!magnet(level,state).reason;
      if(magnetWorks)choices.push(['magnet','magnet']);
      const rescue=choices.find(([,key])=>!practice&&inventoryCount(profile,key)>0)??(host.canReward?choices[0]:null);
      const detail=state.cause==='bays'?'泊位都满了，'+rider.join('和')+'还在队首等车。':'剩下的车现在都出不去。试着换个让路顺序。';
      panel={name:'lost',detail,rescue:rescue?.[0]??null,
        rider:passenger(level,state.lanes[state.prefer][0])?.color??'red',line:0,lostAt:t};
      track('loss',{cause:state.cause});
      return;
    }
    const firstClear=!practice&&!dailyKey&&!profile.cleared.includes(level.id);
    const record=!dailyKey&&(!practice||challenge)?{stars:starsFor(stats.uses),uses:stats.uses,sec:Math.min(999999,Math.max(1,Math.round((elapsedBefore+t-hudStarted)/1000)))}:null;
    const previous=profile.tickets;
    const {reward:earned=0,blueprint=0,weekly}=awards();
    track('win',{earned,wave:state.waveEarned});
    au.play('success');
    const display=()=>{
      panel={name:'win',reward:earned,blueprint,double:false,rating:starsFor(stats.uses),record,firstChoice:firstClear&&level.id===5,
        weekTrip:!!weekStart,weekNote:weekly?weekNote(growthView(profile).weekly):'',
        comparison:challenge?.type==='pk'&&record?challengeResult(record,challenge):''};
      if(host.recommend?.canGuide&&firstClear&&earned>0&&level.id>=5&&
        ([5,15,100,150,200].includes(level.id)||[3,5].includes(profile.streak)))
        panel.recommend=saves.act({kind:'recommendPrompt',at:Date.now()}).ok;
      broadcast('clear',true);
      if(earned>0 && !practice && profile.normalWins%3===0)maybeInterstitial(true);
    };
    const celebrate=()=>level.id===regularStops?displayStory(5,display):display();
    if(earned&&!prefs.reduce){
      const pos=bayPos(lastFullSlot,layout), target=rewardPosition(layout);
      const start=t,lastHit=start+timing.ticketFlight+timing.ticketGap*(timing.ticketCount-1);
      visual.reward={at:start,until:lastHit+150,previous,amount:earned,hits:0,bounceAt:-Infinity};
      particles.emit('reward',pos.x,pos.y,start,{count:timing.ticketCount,to:target,color:'#f4cf79'});
      for(let i=0;i<timing.ticketCount;i++){
        const at=start+timing.ticketFlight+timing.ticketGap*i;
        enqueue(at,()=>{au.ticketTick(i);visual.reward.hits=i+1;visual.reward.bounceAt=at;});
      }
      enqueue(visual.reward.until,celebrate);
    } else celebrate();
  }
  function showMap() {
    if(screen==='game'&&state.status==='playing')remember();
    const back=panel?.name==='win'||panel?.name==='lost'||panel?.name==='growth'?panel:null;
    const near=screen==='game'&&level.id>0?level.id:profile.next;
    panel={name:'map',free:practice,back,scroll:clamp(mapNode(near).y-122,0,mapEnd(layout,levels.length)),velocity:0,scrollAt:t};
  }
  function scrollLimit(){return panel?.name==='guide'?bookEnd(layout,profile):mapEnd(layout,levels.length);}
  function glideMap() {
    if(!['map','guide'].includes(panel?.name)||!panel.velocity)return;
    const decay=Math.exp(-mapFriction*Math.max(0,t-panel.scrollAt));
    panel.scrollAt=t;
    const limit=scrollLimit();
    panel.scroll=clamp(panel.scroll+panel.velocity*(1-decay)/mapFriction,0,limit);
    panel.velocity*=decay;
    if(panel.scroll===0||panel.scroll===limit||Math.abs(panel.velocity)<.02)panel.velocity=0;
  }
  function panelExit() {
    if(panel?.name==='pause'){resumeGame();return;}
    if(panel?.name==='growth'&&panel.gift){panel.gift=false;return;}
    if(panel?.name==='growth'&&panel.shopDetail){panel=panel.back;return;}
    if(panel?.name==='growth'&&(panel.receipt||panel.carPage)){panel.receipt=null;panel.carPage=false;return;}
    if(panel?.name==='handDone'){
      if(hand.design)handle('endDrive');else openHandBook(hand.id);
      return;
    }
    if(panel?.name==='settings')stopFxSample();
    if(panel?.name==='mechanic'){handle('mechanicOK');return;}
    if(panel?.name==='rank'){host.ranks(false);rankCanvas=null;}
    if(panel?.name==='ad'){if(!adBusy)handle('cancelAd');return;}
    if(panel?.name==='lost'&&panel.rescue&&t-panel.lostAt<800)return;
    if(['win','lost','timeout'].includes(panel?.name)){toHome();return;}
    panel=panel?.back??null;
  }
  function visitDecor(id){
    if(screen!=='home')return;
    const world=profile.activeWorld;
    const placement=decorFocusTarget(profile,id,world);
    if(!placement)return;
    const back=panel?.name==='decorPreview'?panel.back:panel;
    if(back?.name!=='shop')return;
    panel=null;
    decorVisit={id,back,at:t,until:t+(prefs.reduce?2600:3050)};
    homeGuide.suspend();
    panorama.locateDecor(placement,t,prefs.reduce);
  }
  function retryStorage(){
    if(!saves.readOnly){
      nudge(saves.write()?'本次进度已保存':'仍未写入，请保留游戏并检查可用空间',3100);
      return;
    }
    // 读失败、格式异常或多窗口冲突时，决不把当前的临时状态写回。
    const next=createSaveSession(host,levels.length,levels,{requireExisting:true});
    if(next.readOnly){nudge('暂时无法读取，请保留游戏数据，稍后再试',3100);return;}
    attemptId++;pressed=null;actions=[];buffered=null;held=[];lastSavedState=null;
    saves=next;profile=next.disk.progress;prefs={...defaults,...next.disk.preferences};
    au.halt();au.restore(next.disk.audio||{});au.station();
    panel=null;parentPanel=null;screen='home';hand=null;practice=false;dailyKey='';challenge=null;
    run=compatibleRun(next.disk.run,levels);boardPauseAt=pausedAt=null;runTimer=null;
    homeBackdrop=null;lastFrameWasHome=false;panorama.center();
    if(next.localOK)nudge('已读取本机进度 · 第 '+(run?.id||profile.next)+' 站',3400);
  }
  function shopFriend(){
    if(panel?.name!=='shop'||panel.tab!=='skins')return -1;
    return homeHearts(profile).partners.findIndex(p=>p.color===(panel.color||'red'));
  }
  function handle(action,value) {
    if(host.privacy?.needed){
      if(action==='privacyRead')host.privacy.readContract();
      if(action==='privacyAgree'||action==='privacyNo')host.privacy.decide(action==='privacyAgree');
      return;
    }
    if(!saves.localOK){if(action==='retryStorage')retryStorage();return;}
    hintIdleSince=t;
    if(action!=='homeRider'&&action!=='rider')pendingReply=null;
    if(decorVisit&&action!=='returnDecor')decorVisit=null;
    switch(action) {
      case 'challengeHub':panel={name:'challengeHub'};break;
      case 'growth':{
        if(screen==='game')toHome();
        const back=panel?.name==='challengeHub'?panel:panel?.name==='shop'?{...panel,back:null}:null;
        panel={name:'growth',tab:0,friend:0,back};
        handle('growthTab',Number.isInteger(value)?value:0);break;
      }
      case 'growthTab':{
        if(panel?.name!=='growth')break;
        panel.shopDetail=false;
        panel.tab=value;panel.gift=false;panel.reply=false;panel.receipt=null;panel.carPage=false;
        const g=growthView(profile);
        if(value===2){
          panel.stop=Math.max(0,g.milestones.filter(m=>m.done).length-1);
          preloadPack('worlds',true);
        }
        if(value===1||value===3)preloadPack('line23',true);
        if(value===3)panel.tier=g.wornTier||Math.max(1,g.honorLevel);
        break;
      }
      case 'friend':{
        if(panel?.name!=='growth'||panel.gift)break;
        if(panel.tab===0){
          panel.reply=panel.friend===value?!panel.reply:false;panel.greet=t;
          animalCall(growthView(profile).partners[value].color,.8);
        }
        panel.friend=value;break;
      }
      case 'giftOpen':{
        if(panel?.name!=='growth'||panel.tab!==0)break;
        const friend=growthView(profile).partners[panel.friend];
        if(friend&&friend.level===friend.max){panel.gift=true;panel.openAt=t;au.play('decor');}
        break;
      }
      case 'giftClose':if(panel?.name==='growth')panel.gift=false;break;
      case 'heartClaim':{
        const index=shopFriend();
        if(index<0&&(panel?.name!=='growth'||panel.tab!==0||panel.receipt||panel.gift))break;
        const a=growthView(profile).partners[index<0?panel.friend:index];
        if(!a?.claimable||a.color!==value||(index>=0&&a.level!==a.max))break;
        const r=saves.act({kind:'heartClaim',color:a.color});
        if(!r.ok){nudge(r.full?(supplies[r.item]?.title||'车票')+'已满，使用一些后再领':'未能领取，请重试');break;}
        if(!r.duplicate){
          if(index>=0)panel={name:'growth',tab:0,friend:index,back:panel,shopDetail:true};
          panel.receipt=r;panel.carPage=false;panel.openAt=t;
          boatPick=panel.friend;boatAt=t;au.play('success');
        }
        break;
      }
      case 'friendCar':{
        if(panel?.name!=='growth'){
          if(shopFriend()!==value||value<0)break;
          panel={name:'growth',tab:0,friend:value,back:panel,shopDetail:true};
        }
        panel.receipt=null;panel.carPage=true;panel.cap=4;panel.dir='right';break;
      }
      case 'friendWear':{
        const index=shopFriend();
        if(index<0&&(panel?.name!=='growth'||!panel.carPage))break;
        const target=index<0?panel.friend:index;
        const a=growthView(profile).partners[target];
        if(!a?.skinOwned||a.color!==value)break;
        if(saves.act({kind:'friendWear',color:a.color,on:!a.skinOn}).ok){
          au.play('decor');boatPick=target;boatAt=t;
          nudge(a.skinOn?'已恢复原穿戴':'已穿上伙伴专属车皮');
        }
        break;
      }
      case 'growthStop':panel.stop=value;break;
      case 'honorTier':panel.tier=value;break;
      case 'honorWear':{
        if(panel?.name!=='growth'||panel.tab!==3)break;
        const g=growthView(profile);
        const on=panel.tier!==g.wornTier;
        if(saves.act({kind:'honor',on,tier:panel.tier}).ok){
          au.play('decor');
          nudge(on?'发车特效已开启 · '+g.honors[panel.tier-1].name:'已关闭荣誉特效');
        }
        break;
      }
      case 'weekTrip':{
        if(panel?.name!=='growth'||panel.tab!==1)break;
        const w=growthView(profile).weekly;
        if(weeklyTrip(profile,w).action==='weekTrip'&&profile.cleared.includes(value)&&!w.keys.includes('s'+value))
          begin(levels[value-1],{isPractice:true,chapterScene:false,weekly:w.start});
        break;
      }
      case 'handBook':{
        const back=panel?.name==='growth'||panel?.name==='challengeHub'?panel:panel?.name==='handBook'?panel.back:null;
        openHandBook(Number.isInteger(value)?value:hand?.id||1);
        if(back)panel.back=back;
        break;
      }
      case 'handPage':panel.page=value;break;
      case 'handStart':startHand(value,!!hand?.fromFriend&&hand.id===value);break;
      case 'handGift':
        if(panel?.name==='handDone'&&hand?.outcome?.correct&&hand.id&&hand.solvedOn===dayKey()&&
            (!profile.giftDay||profile.giftDay<hand.solvedOn))panel={name:'handGift',back:panel};
        break;
      case 'takeGift':{
        if(panel?.name!=='handGift'||!hand?.outcome?.correct||!hand.id)break;
        const at=Date.now();
        if(hand.solvedOn!==dayKey(at)){panel=panel.back;nudge('新的一天啦，再答对一题就能领补给。');break;}
        const result=saves.act({kind:'handGift',at,day:hand.solvedOn,id:hand.id,item:value});
        if(!result.ok){nudge('已满，请改选其他补给。');break;}
        panel=panel.back;
        if(!result.duplicate&&saves.localOK){
          au.play('ticket',{index:2});
          nudge(value==='coffee'?'已补充 1 杯咖啡':'已领取 1 张'+supplies[value].title);
        }
        break;
      }
      case 'handStep':{
        if(!hand?.outcome?.correct||!hand.follow?.[hand.step]||isAnimating())break;
        const move=dispatch(level,state,hand.follow[hand.step]);
        if(move.reason)break;
        hand.ready=false;hand.step++;apply(move);guide=null;crisis=false;break;
      }
      case 'drive':if(panel?.name==='skinPreview'&&findSkin(panel.id)?.color)testDrive(findSkin(panel.id));break;
      case 'endDrive':{
        if(!hand?.design)break;
        const back=hand.back;toHome();panel=back;break;
      }
      case 'seeSkins':{
        if(screen==='game')toHome();
        panel={name:'shop',tab:'skins',color:value||'red',page:0,back:panel?.name==='growth'?panel:null};
        preloadPack('line23',true);break;
      }
      case 'skinColor':panel.color=value;break;
      case 'gameClub':nudge(host.kind==='wechat'?'当前微信暂时无法打开游戏圈。':'在微信小游戏里可打开游戏圈。');break;
      case 'guide':panel={name:'guide',back:panel,scroll:0,velocity:0,scrollAt:t};break;
      case 'replayHomeGuide':
        if(screen==='home'&&panel?.name==='guide'){
          panel=null;panorama.center();homeGuide.replay();
        }
        break;
      case 'mechanicOK':{
        const m=panel.mechanic;
        if(!practice)saves.act({kind:'mechanic',id:m.id});
        panel=null;visual.mechanicHint={mechanic:m,at:t,until:t+m.duration};break;
      }
      case 'voiceStyle':selectVoice(value??(prefs.voiceStyle==='human'?'animal':'human'));break;
      case 'worldSelect':
        if(saves.act({kind:'worldSelect',id:value}).ok){panorama.center();landmarkFx=null;}
        break;
      case 'homeZoom':
        homeGuide.zoom();
        panorama.setMode(panorama.state.mode==='overview'?'medium':'overview',t,prefs.reduce);
        break;
      case 'homeDetail':homeGuide.zoom();panorama.setMode('detail',t,prefs.reduce);break;
      case 'worldPanel':panel={name:'world',back:panel};preloadPack('worlds',true);break;
      case 'worldBuildHint': {
        const missing=landmarkRequirement(profile.activeWorld,value)-profile.cleared.length;
        nudge(missing>0?'再首通 '+missing+' 个主线站点即可建设。':'建设需要 1 张蓝图。');
        break;
      }
      case 'worldBuild':
        if(saves.act({kind:'worldBuild',id:value}).ok){
          const index=profile.activeWorld-1;
          const slot=stationWorlds[index].slotPairs.findIndex(pair=>pair.includes(value));
          panorama.focus(worldArtLayout[index].slotCenters[slot]);
          landmarkFx={world:profile.activeWorld,id:value,at:t};
          panel=null;au.play('decor');nudge('蓝图施工完成');
        }
        else nudge('还没有可用于这处地标的蓝图券。');
        break;
      case 'worldEffect':
        if(saves.act({kind:'worldEffect',id:value}).ok)au.play('decor');
        else nudge('星数或车票还不足。');
        break;
      case 'worldShowcase':
        if(worldComplete(profile,profile.activeWorld)){
          panel=null;homeShowcase=true;panorama.setMode('medium',t,prefs.reduce);au.tour?.(profile.activeWorld);
        }
        break;
      case 'worldExitShowcase':homeShowcase=false;panorama.setMode('overview',t,prefs.reduce);au.tour?.(0);break;
      case 'worldPoster':
        if(!posterMode&&screen==='home'){
          const previous=panel;panel=null;toastData=null;posterMode=true;paint();
          Promise.resolve().then(()=>host.savePoster?.()).catch(reportFailure('poster.save',false)).then(ok=>{
            posterMode=false;panel=previous;
            if(!ok)nudge('暂时无法打开海报，请稍后重试。');
            else if(host.kind==='web')nudge('纪念海报已保存。');
          });
        }
        break;
      case 'worldPackRetry':preloadPack('worlds',true);break;
      case 'linePackRetry':preloadPack('line23',true);break;
      case 'claimTrail':case 'skinEquip':case 'skinBuy':{
        const selected=findSkin(value);
        if(!selected)return;
        if(action==='claimTrail'){
          if(panel?.name!=='chooseTrail'||panel.id!==value)return;
          panel=panel.back;
        }else if(skinStatus(profile,value).choice){
          panel={name:'chooseTrail',id:value,back:panel};break;
        }
        const partner=selected.color&&friendWear(profile)[selected.color];
        const equipped=!partner&&wearing(profile.skins.equippedByColor,value);
        const mode=action==='skinBuy'?'buy':equipped?'remove':'equip';
        let result;
        saves.batch(()=>{
          result=saves.act({kind:'skin',mode,id:value});
          if(result.ok&&partner)saves.act({kind:'friendWear',color:selected.color,on:false});
        });
        if(result.ok){
          if(!equipped)preloadPack('line23',true);
          au.play('decor');
          nudge((equipped?'已卸下':'已穿戴')+' · '+selected.name);
        }else nudge('暂未达到解锁条件。');
        break;
      }
      case 'coffeePanel':panel={name:'coffee',back:panel};break;
      case 'coffeeBuy':coffee('buy');break;
      case 'coffeeReward':
        if(coffeeState(profile.energy,Date.now()).count<5)request('咖啡补给','补充 3 杯早班咖啡。',()=>coffee('reward'));
        else nudge('咖啡已满。');
        break;
      case 'coffeeInfinite':request('咖啡畅玩','15 分钟重来免扣咖啡。',()=>coffee('infinite'));break;
      case 'extendTime':extendTime();break;
      case 'starBox':{
        const res=saves.act({kind:'starBox',index:profile.starBoxes+1});
        const box=releaseConfig.starBox;
        nudge(res.ok?'星级礼盒 · '+box.tickets+' 张车票和 '+box.undo+' 张撤回券':'每集满 '+box.step+' 颗星可领取一次');
        if(res.ok)au.play('vip');break;
      }
      case 'rankSettings':if(!host.openRankSettings?.())nudge('当前微信版本暂时无法打开设置');break;
      case 'play':start();break;
      case 'home':toHome();break;
      case 'map':showMap();break;
      case 'mapMode':panel.free=value;break;
      case 'mapChapter':
        panel.velocity=0;
        panel.scroll=clamp(mapNode(chapters[value].first).y-31,0,mapEnd(layout,levels.length));break;
      case 'mapLine':
        panel.velocity=0;panel.scroll=clamp(mapNode([1,101,151][value]).y-31,0,mapEnd(layout,levels.length));break;
      case 'pilotMap':
        panel.free=true;panel.velocity=0;
        panel.scroll=clamp(mapNode(pilotFirst).y-31,0,mapEnd(layout,levels.length));break;
      case 'pickLevel':{
        const free=panel.free;
        if(levels[value-1]&&(free||value<=profile.next||profile.cleared.includes(value)))
          begin(levels[value-1],{isPractice:free,resume:!free&&run?.id===value&&!run.restart?run:null});
        break;
      }
      case 'settings':panel={name:'settings'};au.hush();break;
      case 'suggestions':
        if(panel?.name==='settings'){
          stopFxSample();
          if(host.kind==='wechat')saves.act({kind:'slips'});
          panel={name:'suggestions',back:panel};
        }
        break;
      case 'sendIdea':
        nudge(host.kind==='wechat'?'如未打开，请从微信右上角菜单反馈。':'请在微信小游戏内提交建议。',2400);
        break;
      case 'enterReceipt':
        if(panel?.name==='suggestions')panel={name:'receipt',code:'',back:panel};
        break;
      case 'digit':
        if(panel?.name==='receipt'){
          panel.code=value==='del'?panel.code.slice(0,-1):(panel.code+value).slice(0,6);
          panel.error='';
        }
        break;
      case 'claimReceipt':{
        if(panel?.name!=='receipt'||panel.code.length!==6)break;
        const r=saves.act({kind:'receipt',code:panel.code,at:Date.now()});
        if(r.ok&&!r.duplicate){
          panel=panel.back;au.play('decor');
          nudge(saves.localOK?'谢谢你的建议，咖啡 +1':'咖啡 +1，存档失败，请检查本机空间。');
        }else panel.error=r.full?'咖啡已满，消耗后可凭原码领取。':r.duplicate?'这份回执已兑换。':'回执与本机建议票不符，请核对。';
        break;
      }
      case 'recommend':
        if(panel?.name==='settings'||panel?.name==='win'&&panel.recommend&&!profile.recommend.done){
          const origin=panel;
          host.recommend?.open(result=>{
            if(result?.isRecommended===true)saves.act({kind:'recommendDone'});
          }).then(ok=>{
            if(!ok&&panel===origin)nudge('暂时无法打开推荐，请稍后再试。');
          });
        }
        break;
      case 'previewFx':
        if(panel?.name!=='settings')break;
        if(fxSample){stopFxSample();break;}
        if(!au.config.fx||!au.config.fxLevel){nudge('请开启操作音效并调高音效音量');break;}
        if(!au.config.volume){nudge('调高下方音量后即可试听');break;}
        au.hush();fxSample={index:0,next:t+70,label:'按键'};break;
      case 'toggle':
        if(value==='reduce'||value==='haptics'){prefs[value]=!prefs[value];saves.field('preferences',prefs);}
        else {
          au.configChange(value,!au.config[value]);

        }
        break;
      case 'volume':case 'musicLevel':case 'voiceLevel':case 'fxLevel':{
        if(panel?.name!=='settings')break;
        const level=clamp(Math.round((au.config[action]+value)*100)/100);
        au.configChange(action,level);
        if(action==='voiceLevel'&&level&&au.config.voice&&au.config.volume&&!au.speaking()){
          stopFxSample();broadcast('board',true);
        }
        break;
      }
      case 'skip':closeStory();break;
      case 'pauseStory':
        if(panel.paused){panel.endAt=t+panel.left;panel.paused=false;broadcast(panel.index===5?'night':chapters[panel.index].voice,true);}
        else {panel.left=Math.max(0,panel.endAt-t);panel.paused=true;au.hush();}
        break;
      case 'close':panelExit();break;
      case 'daily':panel={name:'dailyIntro',back:panel?.name==='challengeHub'?panel:null};break;
      case 'dailyStart':{
        if(panel?.name!=='dailyIntro')break;
        const date=dayKey(),next=daily(date),paused=profile.dailyPause;
        const saved=paused?.day===date?matchBoard(paused,next):null;
        begin(next,{date,resume:saved?.restart?null:saved});
        if(saved?.restart)nudge('今日题面已更新，本班免费重新发车。');
        break;
      }
      case 'shop':panel={name:'shop',page:0,tab:'decor',back:panel};break;
      case 'shopPage':{
        const count=decorShelf(profile.activeWorld).length;
        panel.page=clamp(panel.page+value,0,Math.ceil(count/5)-1);break;
      }
      case 'shopTab':
        panel.tab=value;panel.page=0;
        if(value==='skins')preloadPack('line23',true);
        break;
      case 'exchange':exchange(value);break;
      case 'placeDecor':case 'removeDecor':{
        const placed=action==='placeDecor';
        const result=saves.act({kind:'placeDecor',id:value,placed});
        if(result.ok&&!result.duplicate){
          au.play('decor');
          if(placed)visitDecor(value);
          else nudge('已收起 · '+decorItems[value-1][0]);
        }
        break;
      }
      case 'locateDecor':visitDecor(value);break;
      case 'returnDecor':
        if(decorVisit){panel=decorVisit.back;decorVisit=null;toastData=null;}
        break;
      case 'previewDecor':panel={name:'decorPreview',id:value,back:panel};break;
      case 'previewSkin':
        if(findSkin(value))panel={name:'skinPreview',id:value,cap:6,dir:'right',back:panel,pair:value==='crown',
          trialJoint:wearing(profile.skins.equippedByColor,'crown'),trialTier:activeHonor(profile)};
        break;
      case 'trialLayer':
        if(panel?.name!=='skinPreview'||!findSkin(panel.id)?.story||prefs.reduce)break;
        if(value==='honor')panel.trialTier=(panel.trialTier+1)%4;
        if(value==='pair')panel.trialJoint=!panel.trialJoint;
        break;
      case 'nextColor':{
        const current=panel?.name==='skinPreview'&&findSkin(panel.id);
        if(current?.color){
          const group=busSkins.filter(d=>d.series===current.series);
          const next=group[(group.indexOf(current)+1)%group.length];
          panel.id=next.id;
          if(panel.back?.tab==='skins')panel.back.color=next.color;
        }
        break;
      }
      case 'nextFinish':{
        const current=panel?.name==='skinPreview'&&findSkin(panel.id);
        if(current?.color){
          const series={trail:'dessert',dessert:'night',night:'trail'}[current.series];
          panel.id=busSkins.find(s=>s.color===current.color&&s.series===series).id;
        }
        break;
      }
      case 'badgePair':
        if(panel?.name==='skinPreview'&&panel.id==='crown')panel.pair=!panel.pair;
        break;
      case 'compareSeats':
        if(panel?.name==='skinPreview'||panel?.carPage)panel.cap=panel.cap%6+2;
        break;
      case 'compareDir':
        if(panel?.name==='skinPreview'||panel?.carPage)panel.dir=({right:'down',down:'left',left:'up',up:'right'})[panel.dir];
        break;
      case 'purchase':{
        if(!decorAtStation(value,profile.activeWorld))return;
        const price=decorItems[value-1][1];
        if(profile.owned.includes(value))return;
        if(value===15&&!profile.cleared.includes(100)){nudge('开完第 100 站，再来挂全员合影。');return;}
        if(profile.tickets<price){nudge('还差 '+(price-profile.tickets)+' 张车票。');return;}
        const before=stationStars(profile.owned);
        if(!saves.act({kind:'decor',id:value}).ok)return;
        au.play('decor');visitDecor(value);
        const after=stationStars(profile.owned);
        if(after>before){
          nudge(after+' 星车站 · 通关奖励加 '+(after*5)+'%',2200);
        }
        break;
      }
      case 'rider':{
        const side=visual.queues.findIndex(lane=>lane.includes(value));
        if(side>=0&&level.dual&&side!==state.prefer)handle('side',side);
        react(value);break;
      }
      case 'stationScene':stationVista.play(value,t);break;
      case 'homeRider':react(undefined,value);break;
      case 'boat':{
        if(!onHomeScene())break;
        const list=homeHearts(profile).partners;
        if(value!==boatPick)break;
        if(list[boatPick].claimable){
          handle('growth',0);panel.friend=boatPick;
        }else{
          boatPick=(boatPick+1)%list.length;
          boatAt=t;animalCall(list[boatPick].color,.72);
        }
        break;
      }
      case 'joke':
        if(panel?.name==='lost'){panel.line=(panel.line+1)%3;react(undefined,panel.rider);}
        break;
      case 'diary':
        toastData=null;
        panel=panel?.name==='memory'?panel.back:{name:'diary',page:profile.cleared.some(id=>id>=101)?1:0,back:panel?.name==='growth'?panel:null};
        break;
      case 'diaryPage':panel.page=value;break;
      case 'memory':{
        const [stop]=memories[value]??[];
        if(!profile.cleared.includes(stop))return;
        const reward=saves.act({kind:'memory',id:stop}).reward||0;
        if(reward)au.play('shutter');
        panel={name:'memory',index:value,reward,back:panel};
        break;
      }
      case 'rank':openRank();break;
      case 'share':{
        const payload=sharePayload();
        if(!host.share(payload.title,payload))nudge('当前环境暂时无法分享。');
        break;
      }
      case 'car':chooseVehicle(value);break;
      case 'clue':showClue();break;
      case 'side':
        if(!actions.length&&!visual.transit.length)apply(favor(level,state,value));
        else nudge('等这批乘客上完，再切换队伍。');
        break;
      case 'pause':pauseGame();break;
      case 'pauseHome':
        if(panel?.name==='pause')toHome();
        break;
      case 'restart':
        if(panel?.name==='pause')panel={name:'restart',back:panel};
        else if(panel?.name==='lost'||panel?.name==='timeout')saves.batch(restartPaid);
        break;
      case 'restartYes':
        if(panel?.name!=='restart'||pausedAt===null)break;
        if(value==='infinite'&&profile.energy.infiniteUntil<=Date.now()){
          nudge('无限咖啡已到期，请重新确认。');break;
        }
        saves.batch(restartPaid);break;
      case 'openbay': {
        if(value>state.bays.length){nudge('先打开第 '+(state.bays.length+1)+' 个泊位。');return;}
        if(state.status==='won')return;
        if(value===state.bays.length)useSupply('bay','开启扩展泊位',supplies.bay.detail,()=>apply(openBay(level,state)));
        break;
      }
      case 'magnet':case 'shuffle':case 'undo':tool(action);break;
      case 'cancelMagnet':magnetPick=false;notice=null;panel=lostSelection;lostSelection=null;break;
      case 'reward':void receiveReward();break;
      case 'cancelAd':panel=parentPanel;parentPanel=null;grant=null;break;
      case 'double':{
        const target=panel;
      if(target?.name!=='win'||practice||!target.reward||target.double)return;
      const key=dailyKey?'d'+dailyKey:'s'+level.id;
        request('双倍车票','将本关获得的车票再领一份。',()=>{
          if(target.double)return;
        const result=saves.act({kind:'double',key});
        if(result.ok&&!result.duplicate){target.double=true;au.play('vip');}
        });
        break;
      }
      case 'next':
        if(level.id>0&&level.id<levels.length){track('next');begin(levels[level.id]);}
        break;
    }
  }
  function data() {
    if(panel!==panelSeen){panelSeen=panel;panelAt=t;}
    const ready=state.bays.map((b,i)=>b===null && (held[i]??0)<=t).map((ok,i)=>ok?i:-1).filter(i=>i>=0);
    return {
      t,hudStarted,level,state,screen,panel,practice,visual,hand,profile:hand?.skins?{...profile,skins:hand.skins}:profile,guide,crisis,stats:{...stats},preview:previewCar(),privacy:host.privacy,levels,savedRun:run,saveStatus:saves.status,saveBlocked:!saves.localOK,kind:host.kind,rankCanvas,magnetPick,
      riderReaction:riderReaction?.until>t?riderReaction:null,clue:clue?.until>t?clue:null,
      honor:hand?.design?hand.trialTier||0:activeHonor(profile),
      friends:hand?.design?null:friendWear(profile),
      heartReady:screen==='home'?heartReady(profile):0,boatPick,boatAt,
      streak:!practice&&!dailyKey?streakTier(profile.streak):0,
      streakRider:!practice&&!dailyKey&&profile.streak>=3&&!profile.cleared.includes(level.id)?level.lanes[0][0]?.id:null,
      exchangeCounts:profile.exchange.day===dayKey()?profile.exchange.counts:{},
      freeUndo:profile.undoVoucher&&!practice,adBusy,audio:au.config,prefs,reduce:prefs.reduce,cacheCanvas:host.cacheCanvas,
      stage:layout,canReward:host.canReward,canRecommend:!!host.recommend,press:pressed?.hit??null,release:released,buffered:buffered?.name??null,
      panelAge:t-panelAt,splashAge:t-splashAt,queuePoint,
      panoramaOffset:panorama.offset,homeCamera:screen==='home'?panorama.state:null,homeGuide:homeGuide.step,
      homeProjection:screen==='home'?panorama.projection(posterMode):null,
      homeShowcase,posterMode,landmarkFx,decorVisit:decorVisit?.until>t?decorVisit:null,
      worldFx,stationVista,homeTime:worldFx.time,homeFps:perf.fps,fxSample:fxSample?.label??'',
      homePackState:packStates.worlds,linePackState:packStates.line23,
      voicePackState:packStates['voice-ext'],coffee:coffeeState(profile.energy,Date.now()),
      timer:runTimer?{...runTimer}:null,boardPauseAt,pausedAt,
      dayExpired:pausedAt!==null&&dailyKey&&dailyKey!==dayKey(),
      dailyResume:screen==='home'&&profile.dailyPause?.day===dayKey()
        ?{remaining:profile.dailyPause.timer.remaining,lost:profile.dailyPause.state.status==='lost'}:null,
      challengeText:challenge?.type==='pk'?'好友纪录：'+recordText(challenge):challenge?'好友分享 · 独立试玩':'',
      notice:notice?.until>t?notice.text:'',chainNotice:notice?.style==='chain'?clamp((notice.until-t)/320):0,
      caption:caption?.until>t?caption.text:'',lastBay:ready.length===1?ready[0]:-1,
      waiting:Math.max(0,(t-lastAction)/1000),toast:toastData?.until>t?toastData.text:''
    };
  }
  function paint() {
    if(!layout)return;
    const {x,y,scale,dpr}=layout;
    const v=data();
    let cameraHint=null;
    if(onHomeScene()&&!posterMode&&frozen===null&&!v.decorVisit)cameraHint=homeGuide.update(v.homeCamera,t,pressed||panorama.dragging);
    else homeGuide.suspend();
    const underOverlay=screen==='home'&&(panel||host.privacy?.needed);
    const audible=screen==='home'&&!underOverlay&&!v.reduce&&!v.posterMode&&frozen===null&&worldComplete(profile,profile.activeWorld)?profile.activeWorld:0;
    if(audible!==audibleStation){au.clearVista();audibleStation=audible;}
    if(audible)v.vistaCue=au.vistaCue;
    if(!underOverlay){
      homeBackdrop=null;backdropAttempted=false;
      if(screen!=='home'&&backdropSheet&&backdropSheet.width>1){backdropSheet.width=1;backdropSheet.height=1;}
    }
    else if(!backdropAttempted&&host.cacheCanvas){
      // Cache only the visible viewport of this modal, never a second full world.
      backdropAttempted=true;
      const density=Math.min(1.5,dpr*scale);
      const w=Math.round(width*density),h=Math.round(layout.h*density);
      const backdrop=backdropSheet??host.cacheCanvas(w,h);
      backdropSheet=backdrop;
      if(backdrop&&backdrop.width!==w)backdrop.width=w;
      if(backdrop&&backdrop.height!==h)backdrop.height=h;
      const paper=backdrop?.getContext('2d');
      if(paper){
        paper.setTransform(1,0,0,1,0,0);
        if(lastFrameWasHome){
          paper.drawImage(canvas,x*dpr,y*dpr,width*scale*dpr,layout.h*scale*dpr,0,0,backdrop.width,backdrop.height);
        }else{
          paper.setTransform(backdrop.width/width,0,0,backdrop.height/layout.h,0,0);
          render(paper,{...v,panel:null,privacy:null,toast:'',decorVisit:null},getArt);
        }
        homeBackdrop=backdrop;
      }
    }
    lastFrameWasHome=screen==='home'&&!underOverlay&&!cameraHint&&!v.decorVisit&&!v.toast;
    context.setTransform(dpr,0,0,dpr,0,0);
    context.fillStyle='#d8c6a1';context.fillRect(0,0,layout.width,layout.height);
    context.setTransform(dpr*scale,0,0,dpr*scale,dpr*x,dpr*y);
    context.save();context.beginPath();context.rect(0,0,width,layout.h);context.clip();
    v.homeBackdrop=homeBackdrop;
    if(underOverlay&&!homeBackdrop)v.worldFx=null;
    frameBoxes=render(context,v,getArt);
    drawHomeGuide(context,v,cameraHint);
    context.restore();
    host.gameClub?.(saves.localOK&&screen==='home'&&!panel&&!homeShowcase&&!posterMode&&!panorama.dragging&&!host.privacy?.needed&&frozen===null?clubRect(layout):null);
    if(host.feedbackButton){
      const b=saves.localOK&&panel?.name==='suggestions'&&v.panelAge>=timing.card&&frozen===null&&!host.privacy?.needed&&frameBoxes.find(b=>b.action==='sendIdea');
      host.feedbackButton(b?{left:Math.round(x+scale*b.x),top:Math.round(y+scale*b.y),width:Math.round(scale*b.w),height:Math.round(scale*b.h)}:null);
    }
    if(host.privacy?.needed&&screen!=='splash')host.privacy.exposed();
  }
  function wakeBoard() {
    boardIdleSince=null;
    perf.setIdle(false);
  }
  function paceFrame(presented) {
    const playing=screen==='game'&&!panel&&!host.privacy?.needed&&frozen===null&&
      !adBusy&&!interstitialBusy&&boardPauseAt===null&&state.status==='playing';
    const busy=playing&&(pressed||magnetPick||isAnimating()||visual.keyFlights.length||
      visual.vipLabels.length||visual.flash?.until>t||visual.relay?.until>t||
      visual.mechanicHint?.until>t||riderReaction?.until>t||runTimer?.remaining<=15000);
    perf.setActive(homeActive||playing);
    if(!playing||busy)wakeBoard();
    else {
      // Ambient motion keeps running at 30 fps; active turns and urgent timers keep the learned rate.
      boardIdleSince??=t;
      perf.setIdle(t-boardIdleSince>=750);
    }
    if(presented)perf.sample(t);
  }
  let recommendationPreloaded=false;
  function update(presented=false) {
    t=advanceClock();
    advanceFxSample();
    glideMap();
    if(pendingReply&&t>=pendingReply.at){
      const reply=pendingReply;
      pendingReply=null;
      if(!panel&&screen===reply.screen&&t-reply.at<250&&(screen==='home'||
         state.status==='playing'&&visual.queues.some(lane=>lane.includes(reply.id))))
        animalCall(reply.color,.57);
    }
    if(screen==='splash'){
      getArt('scenes/home.webp');
      if(t>=splashUntil){
        screen='home';
        if(host.kind==='web'&&host.initialBook==='supplies'){
          handle('shop');handle('shopTab','supplies');
        }else if(host.kind==='web'&&host.initialBook==='friends')handle('growth');
        else if(host.kind==='web'&&findSkin(host.initialSkin)){
          const current=findSkin(host.initialSkin);
          panel={name:'shop',page:0,tab:'skins',color:current.color||'yellow'};
          preloadPack('line23',true);
          if(!host.startInShop){
            handle('previewSkin',current.id);
            if(current.story||current.series==='dessert')panel.cap=4;
          }
        }
        if(saves.localOK&&profile.cleared.length)host.publishRank(profile.cleared.length,totalStars(profile));
        if(saves.status==='recovered')nudge('已从本机备份恢复 · 第 '+(run?.id||profile.next)+' 站',3600);
      }
    }
    if(!saves.localOK){if(runTimer)runTimer.last=t;paint();return;}
    openPendingCard();
    const active=screen==='home'&&!panel&&!host.privacy?.needed&&frozen===null;
    if(active!==homeActive){
      homeActive=active;worldFx.reset();
      if(!active)panorama.cancel();
      else {
        // 回站后由还有礼物的伙伴接船，提示与点开后的领取页始终对应。
        const {count,partners}=homeHearts(profile);
        if(count&&!partners[boatPick].claimable)boatPick=partners.findIndex(a=>a.claimable);
      }
    }
    if(active){
      if(!recommendationPreloaded&&host.recommend&&t>=splashUntil+1100){
        recommendationPreloaded=true;
        host.recommend.preload();
      }
      worldFx.step(t,prefs.reduce);
      panorama.step(t,prefs.reduce,homeShowcase);
    }
    if(screen==='home'){
      if(!panel&&t>=splashUntil+1100)preloadPack('worlds');
      if(hasWorn(profile.skins.equippedByColor)||profile.cleared.includes(85))preloadPack('line23');
    }
    updateTimer();
    if(screen==='game'&&boardPauseAt===null&&pausedAt===null) {
      while(actions.length&&actions[0].at<=t){
        const action=actions.shift();try{action.fn();}catch(error){logGameError('game.feedback',error,{at:action.at});}
      }
      visual.vipLabels=visual.vipLabels.filter(f=>t<f.at+timing.vip);
      // 车离屏后只保留短暂的余光，既不占用泊位，也不阻塞下一步与结算。
      if(visual.wakes.length)visual.wakes=visual.wakes.filter(f=>!prefs.reduce&&t<f.end+210);
      visual.transit=visual.transit.filter(f=>{
        if(t<f.end)return true;
        if(!prefs.reduce&&f.kind==='out'&&t<f.end+210)visual.wakes.push(f);
        return false;
      });
      visual.crossing=visual.crossing.filter(f=>t<f.end);
      visual.keyFlights=visual.keyFlights.filter(f=>t<f.until+35);
      const onScene=panel?.name==='story';
      if(onScene&&!panel.paused&&t>=panel.endAt)closeStory();
      const complete=!isAnimating();
      if(complete&&buffered&&!adBusy&&!panel) {
        const next=buffered;buffered=null;
        if(next.attempt===attemptId&&t<=next.until)tool(next.name);
      }
      if(complete&&!panel&&!adBusy){if(hand)handDone();else result();}
      if(!hand)idleClue(complete);
      if(complete&&!panel && state.status==='playing' && t-lastAction>2100){
        const id=visual.queues[visual.prefer][0];
        if(id!==undefined && idleRider!==id){idleRider=id;au.play('idle');}
      }
      if(waveShown&&!prefs.reduce&&t>=petalAt){
        const seed=t*.0016;
        const x=width*(.5+.47*Math.sin(seed*2.4));
        particles.emit('petal',x,layout.road-65,t,{seed,count:2});
        petalAt=t+124;
      }
      if(!prefs.reduce&&t>=weatherAt){
        particles.emit('weather',18+(Math.sin(t*.00079)+1)*162,layout.road-149,t,{seed:t*.01,scene:level.theme,color:level.theme>=3?'#fff0c6':'#f8e4ab'});
        weatherAt=t+142;
      }
    }
    paceFrame(presented);
    if(screen==='game'){
      // 只有实际调度才带入节奏。开局、停手和连发都保持主旋律音量与底拍。
      const playing=!panel&&!adBusy&&boardPauseAt===null&&state.status==='playing';
      const active=playing&&state.moves>0&&(t-lastAction<4000||isAnimating());
      au.mode(active&&waveShown,active&&state.bays.filter(Boolean).length===state.bays.length-1,
        active&&state.moves>=2,!playing);
    }
    au.tick();
    paint();
  }
  function previewCar(){
    if(pressed?.hit?.action!=='car'||screen!=='game'||panel||magnetPick||t-pressed.at<timing.preview)return null;
    const id=pressed.hit.value;
    if(guide?.kind==='spot'&&id!==guide.car.id)return null;
    const car=activeCars(level,state).find(v=>v.id===id);
    if(!car)return null;
    const blocked=inspection(level,state,car)??(car.lockKey&&!visual.unlockedKeys.has(car.lockKey)?{cause:'lock'}:null);
    const slot=nextSlot();
    if(!blocked&&slot<0)return null;
    return {car,blocked,slot,age:t-pressed.at-timing.preview,path:blocked?null:approach(level,car,slot,false,layout)};
  }
  function locate(x,y) {
    for(let i=frameBoxes.length-1;i>=0;i--){
      const b=frameBoxes[i];
      if(x<b.x||x>b.x+b.w||y<b.y||y>b.y+b.h)continue;
      if(!panel&&screen==='game'&&guide?.kind==='spot'&&
        (b.action==='car'&&b.value!==guide.car.id||['openbay','magnet','shuffle','undo','rider','clue'].includes(b.action)))return;
      return b;
    }
  }
  function onHomeScene(){return saves.localOK&&screen==='home'&&!panel&&!homeShowcase&&!host.privacy?.needed;}
  function sceneHit(hit){return !hit||hit.action==='stationScene'||hit.action==='homeRider'||hit.action==='boat';}
  function input(rawX,rawY,phase='tap',delta=0) {
    t=advanceClock();
    if(runTimer&&panel)runTimer.last=t;
    if(!layout||screen==='splash'||frozen!==null||adBusy||interstitialBusy)return false;
    if(screen==='game')wakeBoard();
    const x=(rawX-layout.x)/layout.scale,y=(rawY-layout.y)/layout.scale;
    const book=panel?.name==='guide'?bookFrame(layout):null;
    const canScroll=book?y>=book.top&&y<=book.end:panel?.name==='map'&&y>=layout.mapTop&&y<=layout.mapBottom;
    if(phase==='wheel') {
      if(!canScroll)return false;
      panel.velocity=0;
      panel.scroll=clamp(panel.scroll+delta/layout.scale,0,scrollLimit());
      update();return true;
    }
    if(phase==='cancel'){pressed=null;panorama.end();panorama.endPinch();paint();return false;}
    if(phase==='pinchstart'||phase==='pinchmove'||phase==='pinchend'){
      pressed=null;
      if(!onHomeScene())return false;
      if(phase==='pinchstart'){decorVisit=null;panorama.startPinch(x,y,delta/layout.scale,t);}
      else {
        const previousZoom=panorama.state.zoom;
        panorama.pinchTo(x,y,delta/layout.scale);
        if(panorama.state.zoom!==previousZoom)homeGuide.zoom();
        if(phase==='pinchend')panorama.endPinch();
      }
      paint();return true;
    }
    if(phase==='down'){
      const braking=canScroll&&panel.velocity!==0;
      if(canScroll)panel.velocity=0;
      pressed={x,y,at:t,hit:braking?null:locate(x,y),map:canScroll?panel:null,drag:false,lastY:y,lastAt:t,velocity:0};
      pressed.panoramic=onHomeScene()&&sceneHit(pressed.hit);
      if(pressed.panoramic)panorama.begin(x,y,t);
      au.unlock();paint();return true;
    }
    if(phase==='move'){
      if(pressed?.panoramic&&panorama.move(x,y)){decorVisit=null;homeGuide.drag();pressed.drag=true;pressed.hit=null;paint();}
      if(pressed?.hit?.action==='car'&&locate(x,y)?.value!==pressed.hit.value){pressed.hit=null;paint();}
      if(pressed?.map&&pressed.map===panel&&(pressed.drag||Math.abs(y-pressed.y)>6)){
        const distance=pressed.lastY-y;
        const instantaneous=clamp(distance/Math.max(8,t-pressed.lastAt),-3,3);
        pressed.velocity=pressed.velocity*.4+instantaneous*.6;
        pressed.lastY=y;pressed.lastAt=t;
        pressed.drag=true;pressed.hit=null;
        panel.scroll=clamp(panel.scroll+distance,0,scrollLimit());
        paint();
      }
      return true;
    }
    const hit=locate(x,y),first=pressed;
    pressed=null;
    if(phase==='up'&&first?.panoramic&&panorama.end())first.drag=true;
    if(phase==='up'&&first?.drag&&first.map&&first.map===panel){
      panel.velocity=!prefs.reduce&&t-first.lastAt<=80?first.velocity:0;
      panel.scrollAt=t;
    }
    if(phase==='up'&&(first?.drag||first?.hit?.action!==hit?.action||first?.hit?.value!==hit?.value)){
      paint();return false;
    }
    if(onHomeScene()&&sceneHit(hit)&&hit?.action!=='boat'&&(phase==='tap'||first?.panoramic)){
      const paintedStation=!hit&&frameBoxes.some(box=>box.action==='stationScene')?profile.activeWorld:0;
      const priorMode=panorama.state.mode;
      const scene=panorama.tap(x,y,t,prefs.reduce,paintedStation);
      if(priorMode!==panorama.state.mode)homeGuide.zoom();
      if(!hit){
        if(scene)stationVista.play(scene,t);
        update();return true;
      }
    }
    if(!hit){paint();return false;}
    released={...hit,at:t};
    au.unlock();
    if(hit.action!=='car')vibrate();
    if(!['car','homeRider','rider','stationScene','previewFx'].includes(hit.action))au.play('pop');
    handle(hit.action,hit.value);
    update();return true;
  }
  const safeUpdate=guardGame('game.frame',update);
  let loopGeneration=0;
  function startLoop(){
    const generation=++loopGeneration;
    function frame(){
      if(generation!==loopGeneration||frozen!==null)return;
      safeUpdate(true);host.frame(frame);
    }
    host.frame(frame);
  }
  host.input(guardGame('game.input',input,false));
  host.setupSharing?.(sharePayload,receiveCard);
  host.resize(guardGame('game.resize',()=>{fitCanvas();paint();}));
  host.hidden(guardGame('game.visibility',hidden=>{
    if(hidden){pressed=null;decorVisit=null;stopFxSample();panorama.cancel();homeGuide.suspend();host.gameClub?.(null);host.feedbackButton?.(null);}
    if(hidden && frozen===null){
      loopGeneration++;homeActive=false;worldFx.reset();perf.setActive(false);
      pendingReply=null;frozen=host.clock();au.pause(true);if(screen==='game'&&state.status==='playing')remember(true);saves.write();
    }
    else if(!hidden&&frozen!==null){shift+=host.clock()-frozen;frozen=null;wakeBoard();au.pause(false);paint();startLoop();}
  }));
  host.keyboard(guardGame('game.keyboard',key=>{
    if(screen==='splash')return;
    if(screen==='game'&&frozen===null)wakeBoard();
    if(host.privacy?.needed){if(key==='Escape')host.privacy.decide(false);return;}
    if(!saves.localOK)return;
    if(key==='Escape'){
      if(panel?.name==='story')closeStory();
      else if(panel)panelExit();
      else if(magnetPick)handle('cancelMagnet');
      else if(hand)handle(hand.design?'endDrive':'handBook');
      else if(screen==='game'){t=advanceClock();pauseGame();}
      else if(onHomeScene()){decorVisit=null;panorama.setMode('overview',t,prefs.reduce);}
    } else if((key==='Enter'||key===' ')&&screen==='home'&&!panel)start();
  }));
  fitCanvas();safeUpdate();startLoop();
  for(const color of ['blue','red','yellow']) {
    getArt('cast/rig-'+color+'-stand.webp');
    for(const pose of castNotes[color].poses)getArt('cast/'+color+'-'+pose+'.webp');
  }
  return {view:data,update,targets:()=>frameBoxes.map(box=>({...box}))};
}
