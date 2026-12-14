import {createGameClub,createFeedbackEntry,createRecommendation,wechatRanks} from './wechat-services.mjs';
import {createWechatPrivacy} from './wechat-privacy.mjs';
import {guardGame,logGameError,reportFailure} from './diagnostics.mjs';
import {releaseConfig,wechatAssetPack,wechatAssetPath} from './release-config.mjs';
import {connectVista,moveAudioParam} from './vista-sound.mjs';
import {stationShowcaseHost} from './station-showcase.mjs';

const prefix='forest-bus-v3.';
function decodeAudio(audio,data) {
  return new Promise((resolve,reject)=>{
    try {audio.decodeAudioData(data,resolve,reject)?.then?.(resolve,reject);}
    catch(error){reject(error);}
  });
}
// 延迟触发的报站复用已解锁的音频通道，解码失败时交给原生播放器。
function playClip(context,load,mediaFallback,volume,end,pan) {
  let active=true,source,gain,media,route;
  const disconnect=()=>{source?.disconnect();gain?.disconnect();route?.close();source=gain=route=null;};
  const finish=()=>{
    if(!active)return;
    active=false;
    disconnect();
    end?.();
  };
  const fallback=()=>{
    if(!active)return;
    try {media=mediaFallback(finish,volume);}
    catch(error){logGameError('audio.fallback',error);finish();}
  };
  if(context) {
    Promise.resolve().then(load).then(buffer=>{
      if(!active)return;
      if(!buffer){fallback();return;}
      source=context.createBufferSource();gain=context.createGain();
      source.buffer=buffer;gain.gain.value=volume;
      if(pan!==undefined)route=connectVista(context,gain,pan);
      source.connect(gain);
      if(!route)gain.connect(context.destination);
      source.onended=finish;source.start();
    }).catch(error=>{disconnect();logGameError('audio.decode',error);fallback();});
  } else fallback();
  function stop(){
    if(!active)return;
    active=false;
    if(source){source.onended=null;try{source.stop();}catch(error){logGameError('audio.stop',error);}}
    disconnect();media?.stop();
  }
  function setMix(value,nextPan){
    if(!active)return;
    volume=value;pan=nextPan;
    if(gain){
      const t=context.currentTime;
      moveAudioParam(gain.gain,volume,t);route?.move(pan,t);
    }
    media?.setVolume(volume);
  }
  // 报站和叫声的宿主接口返回停止函数，保留它对已播及待解码片段的调音能力。
  stop.setVolume=setMix;
  return {stop,setMix};
}
function framePacer(request,clock){
  let duration=1000/60,next=0;
  return {
    setFps(fps){duration=1000/fps;next=0;},
    frame(fn){
      function due(timestamp){
        const t=Number.isFinite(timestamp)?timestamp:clock();
        if(t+1<next){request(due);return;}
        next=Math.max(next+duration,t+duration-1);
        fn(t);
      }
      return request(due);
    }
  };
}
// Releasing the last finger after a pinch must not trigger a car or UI tap.
function contactInput(send){
  const active=new Map();
  let pair=null,waitForRelease=false;
  function pinch(phase){
    const [a,b]=pair.map(id=>active.get(id));
    send((a.x+b.x)/2,(a.y+b.y)/2,phase,Math.hypot(a.x-b.x,a.y-b.y));
  }
  function dispatch(phase,changes){
    const previousCount=active.size;
    const points=changes.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&
      (phase==='down'?!active.has(p.id):active.has(p.id)));
    if(!points.length)return;
    for(const point of points)active.set(point.id,point);
    if(!waitForRelease){
      if(phase==='down'&&active.size>=2&&!pair){
        if(previousCount===1)send(0,0,'cancel');
        pair=Array.from(active.keys()).slice(0,2);
        pinch('pinchstart');
      }else if(pair){
        if(phase!=='down'&&points.some(p=>pair.includes(p.id))){
          pinch(phase==='up'?'pinchend':'pinchmove');
          if(phase==='up'){pair=null;waitForRelease=true;}
        }
      }else{
        const point=points[0];
        send(point.x,point.y,phase);
      }
    }
    if(phase==='up')for(const point of points)active.delete(point.id);
    if(!active.size)waitForRelease=false;
  }
  return {
    dispatch,
    has(id){return active.has(id);},
    missing(touches){return Array.from(active.values()).filter(p=>!touches.some(t=>t.id===p.id));},
    cancel(id){
      if(!active.size||id!==undefined&&!active.has(id))return;
      if(id!==undefined&&pair&&!pair.includes(id)){active.delete(id);return;}
      if(!waitForRelease)send(0,0,'cancel');
      pair=null;
      if(id===undefined)active.clear();else active.delete(id);
      waitForRelease=active.size>0;
    }
  };
}
export function webHost(canvas,media) {
  const root=canvas.ownerDocument,win=root.defaultView;
  const locale=(key)=>prefix+key;
  let audioContext,cancelTouch;
  const frames=framePacer(fn=>win.requestAnimationFrame(fn),()=>win.performance.now());
  const buffers=new Map();
  function bytes(path) {
    const value=media[path+'.mp3'];
    return value?Uint8Array.from(win.atob(value.slice(value.indexOf(',')+1)),ch=>ch.charCodeAt(0)).buffer:null;
  }
  function loadClip(path) {
    if(!audioContext)return null;
    if(!buffers.has(path)){
      const data=bytes(path);
      if(!data)return null;
      buffers.set(path,decodeAudio(audioContext,data).catch(error=>{buffers.delete(path);throw error;}));
    }
    return buffers.get(path);
  }
  function nativeClip(path,level,finish,rate=1){
    const value=media[path+'.mp3'];
    if(root.hidden||!value||!win.Audio){finish();return;}
    const player=new win.Audio(value);
    player.volume=level;if(rate!==1)player.playbackRate=rate;
    const failed=error=>{logGameError('audio.media',error,{path});finish();};
    player.onended=finish;player.onerror=failed;
    player.play()?.catch?.(failed);
    return {stop(){player.onended=null;player.onerror=null;player.pause();},setVolume(value){player.volume=value;}};
  }
  function playMedia(path,volume,end,pan) {
    return playClip(audioContext,()=>loadClip(path),(finish,level)=>nativeClip(path,level,finish),volume,end,pan);
  }
  const host={
    kind:'web',canvas,
    async loadSubpackage() {},
    load(path) { return media[path]; },
    image() { return new win.Image(); },
    viewport() {return {width:win.innerWidth,height:win.innerHeight,dpr:Math.min(2.5,win.devicePixelRatio||1)};},
    setFps:frames.setFps,frame:frames.frame,
    cacheCanvas(w,h){
      const surface=root.createElement?.('canvas');if(!surface)return null;
      surface.width=w;surface.height=h;return surface;
    },
    clock() {return win.performance.now();},
    hidden(fn) {root.addEventListener('visibilitychange',()=>{if(root.hidden)cancelTouch?.();fn(root.hidden);});},
    resize(fn) {win.addEventListener('resize',fn);},
    input(fn) {
      const contacts=contactInput(fn);
      cancelTouch=()=>contacts.cancel();
      const relay=(event,phase)=>{
        if(phase!=='down'&&!contacts.has(event.pointerId))return;
        const rect=canvas.getBoundingClientRect();
        contacts.dispatch(phase,[{id:event.pointerId,x:event.clientX-rect.left,y:event.clientY-rect.top}]);
      };
      canvas.addEventListener('pointerdown',e=>{
        if(e.button!==0||e.isPrimary===false&&e.pointerType!=='touch')return;
        canvas.setPointerCapture?.(e.pointerId);
        relay(e,'down');
      },{passive:true});
      canvas.addEventListener('pointermove',e=>relay(e,'move'),{passive:true});
      canvas.addEventListener('pointerup',e=>relay(e,'up'),{passive:true});
      for(const type of ['pointercancel','lostpointercapture'])
        canvas.addEventListener(type,e=>contacts.cancel(e.pointerId),{passive:true});
      win.addEventListener('blur',cancelTouch);
      canvas.addEventListener('wheel',e=>{
        const rect=canvas.getBoundingClientRect();
        if(fn(e.clientX-rect.left,e.clientY-rect.top,'wheel',e.deltaY))e.preventDefault();
      },{passive:false});
    },
    vibrate(kind) {
      try {win.navigator?.vibrate?.(kind==='medium'?24:9);}catch(error){logGameError('device.vibrate',error);}
    },
    keyboard(fn) {win.addEventListener('keydown',event=>fn(event.key));},
    readSaveKey(key){
      const text=win.localStorage.getItem(locale(key));
      if(text==null)return null;
      const snapshot=key.startsWith(releaseConfig.snapshotKey);
      try{return JSON.parse(text)??(snapshot?text:null);}
      catch(error){if(snapshot)return text;throw error;}
    },
    get(key){try{return this.readSaveKey(key);}catch(error){logGameError('storage.read',error,{key});return null;}},
    set(key,value){try{win.localStorage.setItem(locale(key),JSON.stringify(value));return true;}catch(error){logGameError('storage.write',error,{key});return false;}},
    quiet() {return win.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;},
    audioContext() {
      const Constructor=win.AudioContext||win.webkitAudioContext;
      if(!audioContext&&Constructor)audioContext=new Constructor();
      return audioContext;
    },
    sample(key,context) {
      const data=bytes('foley/'+key);
      return data?decodeAudio(context,data):null;
    },
    actionClip:nativeClip,
    preloadVoice(style=releaseConfig.defaultVoiceStyle) {
      if(audioContext)for(const path of ['voice-'+style+'/morning','voice-'+style+'/board','calls/blue'])loadClip(path)?.catch(reportFailure('audio.preload'));
    },
    voice(key,volume,end,style=releaseConfig.defaultVoiceStyle){return playMedia('voice-'+style+'/'+key,volume,end).stop;},
    call(key,volume,end){return playMedia('calls/'+key,volume,end).stop;},
    vistaClip(key,volume,pan,end){return playMedia('foley/vista-'+key,volume,end,pan);},
    canReward:true,
    reward:async()=>true, // UI identifies every Web reward as a simulation before activation.
    interstitial:async()=>false,
    ranks() {return null;},
    publishRank() {},
    savePoster() {
      if(!canvas.toBlob)return Promise.resolve(false);
      return new Promise(resolve=>canvas.toBlob(blob=>{
        if(!blob){resolve(false);return;}
        const url=win.URL.createObjectURL(blob),link=root.createElement('a');
        link.href=url;link.download='森林巴士站-全景纪念.png';link.click();
        win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);resolve(true);
      },'image/png'));
    },
    share(title) {
      if(!win.navigator?.share)return false;
      return guardGame('share.open',()=>{
        win.navigator.share({title:'森林巴士站',text:title}).catch(error=>{if(error?.name!=='AbortError')logGameError('share.open',error);});
        return true;
      },false)();
    }
  };
  return host;
}

export function wechatHost(wx,platform,config={}) {
  const canvas=wx.createCanvas();
  const now=()=>typeof platform.performance?.now==='function'?platform.performance.now():Date.now();
  let nativeRate=false,frameMs=1000/60;
  const request=fn=>platform.requestAnimationFrame?platform.requestAnimationFrame(fn):setTimeout(()=>fn(now()),frameMs);
  const frames=framePacer(request,now);
  const fs=wx.getFileSystemManager?.();
  let audio;
  let adActive=false, hidden=false, interrupted=false, cancelTouch;
  const voiceBuffers=new Map();
  const packs=new Map();
  const rewards=createRewardManager(wx,config.rewardedAdUnitId);
  const interstitialUnit=config.interstitialAdUnitId;
  let receiveShare;
  let lastCover;
  const host={
    kind:'wechat',canvas, canInterstitial:Boolean(interstitialUnit && wx.createInterstitialAd), canReward:Boolean(rewards),
    load:wechatAssetPath,
    loadArt(key){
      const pack=wechatAssetPack(key);
      return pack?host.loadSubpackage(pack).then(()=>wechatAssetPath(key)):wechatAssetPath(key);
    },
    loadSubpackage(name) {
      if(!wx.loadSubpackage)return Promise.reject(new Error('WeChat subpackages unavailable'));
      if(!packs.has(name))packs.set(name,new Promise((resolve,reject)=>
        wx.loadSubpackage({name,success:()=>resolve(),fail:reject})).catch(error=>{packs.delete(name);throw error;}));
      return packs.get(name);
    },
    savePoster() {
      if(!canvas.toTempFilePath||!wx.showShareImageMenu&&!wx.shareAppMessage)return Promise.resolve(false);
      return new Promise(resolve=>canvas.toTempFilePath({fileType:'png',
        success:({tempFilePath})=>{try{
          if(wx.showShareImageMenu)wx.showShareImageMenu({path:tempFilePath,success:()=>resolve(true),
            fail:e=>resolve(/cancel/i.test(e?.errMsg||'')?'cancel':false)});
          else resolve(host.share('来看看我的森林巴士站',{imageUrl:tempFilePath}));
        }catch(error){logGameError('poster.menu',error);resolve(false);}},
        fail:()=>resolve(false)}));
    },
    image() {return wx.createImage();},
    setFps(fps){
      frameMs=1000/fps;frames.setFps(fps);
      if(wx.setPreferredFramesPerSecond){
        try{wx.setPreferredFramesPerSecond(fps);nativeRate=true;}
        catch(error){nativeRate=false;logGameError('device.fps',error);}
      }
    },
    cacheCanvas(w,h){
      // 与模拟器和旧版基础库共用 createCanvas；第一个画布始终是屏幕主画布。
      try{
        const surface=wx.createCanvas();
        if(!surface||surface===canvas)return null;
        surface.width=w;surface.height=h;return surface;
      }catch(error){logGameError('device.canvas',error);return null;}
    },
    viewport() {
      const info=wx.getWindowInfo?.()||wx.getSystemInfoSync();
      let menu;
      try {menu=wx.getMenuButtonBoundingClientRect?.();}catch(error){logGameError('device.menu',error);}
      return {width:info.windowWidth,height:info.windowHeight,dpr:Math.min(2.5,info.pixelRatio||1),
        safeArea:info.safeArea,menu};
    },
    frame(fn){return nativeRate?request(fn):frames.frame(fn);},
    clock:now,
    hidden(fn){
      wx.onHide(()=>{hidden=true;cancelTouch?.();fn(true);});
      wx.onShow(res=>{
        hidden=false;
        if(!interrupted){resumeAudio();fn(false);}
        receiveShare?.(res?.query);
      });
      // 来电和切后台可能交错到达。最后一种中断结束后才恢复游戏与声音。
      if(wx.onAudioInterruptionEnd)wx.onAudioInterruptionBegin?.(()=>{
        interrupted=true;cancelTouch?.();if(!hidden)fn(true);
      });
      wx.onAudioInterruptionEnd?.(()=>{
        const wasInterrupted=interrupted;interrupted=false;resumeAudio(true);
        if(wasInterrupted&&!hidden)fn(false);
      });
    },
    resize(fn){wx.onWindowResize?.(fn);},
    input(fn) {
      const contacts=contactInput(fn);
      const points=list=>Array.from(list||[],t=>({id:t.identifier??0,x:t.clientX??t.x,y:t.clientY??t.y}));
      wx.onTouchStart(e=>{
        const started=points(e.changedTouches?.length?e.changedTouches:e.touches);
        if(!started.length||hidden||interrupted)return;
        if(!adActive)resumeAudio();
        if(wx.onTouchEnd)contacts.dispatch('down',started);
        else if(started.length===1)fn(started[0].x,started[0].y,'tap');
      });
      wx.onTouchMove?.(e=>contacts.dispatch('move',points(e.changedTouches?.length?e.changedTouches:e.touches)));
      wx.onTouchEnd?.(e=>{
        const ended=e.changedTouches?.length?points(e.changedTouches):contacts.missing(points(e.touches));
        contacts.dispatch('up',ended);
      });
      cancelTouch=()=>contacts.cancel();
      wx.onTouchCancel?.(e=>{
        if(!e?.changedTouches?.length){cancelTouch();return;}
        for(const point of points(e.changedTouches))contacts.cancel(point.id);
      });
    },
    vibrate(kind) {
      const failed=reportFailure('device.vibrate');
      try {wx.vibrateShort?.({type:kind,fail:failed})?.catch?.(failed);}catch(error){failed(error);}
    },
    keyboard(){},
    readSaveKey(key){
      const name=prefix+key,value=wx.getStorageSync(name);
      if(value!==''&&value!=null)return value;
      if((key===releaseConfig.snapshotKey||key===releaseConfig.snapshotKey+'-backup'||key==='progress')&&
        wx.getStorageInfoSync?.()?.keys?.includes(name))throw Error('本机存档未能读取');
      return null;
    },
    get(key){try{return this.readSaveKey(key);}catch(error){logGameError('storage.read',error,{key});return null;}},
    set(key,value){try{wx.setStorageSync(prefix+key,value);return true;}catch(error){logGameError('storage.write',error,{key});return false;}},
    quiet(){return false;},
    audioBlocked(){return adActive||hidden||interrupted;},
    audioContext(){audio=audio||wx.createWebAudioContext?.();return audio;},
    sample(key){return fs&&audio?decode('foley/'+key):null;},
    actionClip:nativeClip,
    preloadVoice(style=releaseConfig.defaultVoiceStyle){if(fs&&audio)for(const path of ['voice-'+style+'/morning','voice-'+style+'/board','calls/blue'])decode(path).catch(reportFailure('audio.preload'));},
    voice(key,volume,end,style=releaseConfig.defaultVoiceStyle){return playMedia('voice-'+style+'/'+key,volume,end).stop;},
    call(key,volume,end){return playMedia('calls/'+key,volume,end).stop;},
    vistaClip(key,volume,pan,end){return playMedia('foley/vista-'+key,volume,end,pan);},
    reward:()=>rewards ? withAd(rewards.show) : Promise.resolve(false),
    interstitial:()=>interstitialUnit && wx.createInterstitialAd ? withAd(()=>showInterstitial(wx,interstitialUnit)) : Promise.resolve(false),
    gameClub:createGameClub(wx),
    feedbackButton:createFeedbackEntry(wx),
    recommend:createRecommendation(wx),
    privacy:createWechatPrivacy(wx),
    ...(config.friendRanking === true ? wechatRanks(wx) : {
      ranks(show,info,onMode){if(show)onMode?.('local');return null;},
      publishRank(){},
      openRankSettings(){return false;}
    }),
    setupSharing(payload,receive){
      receiveShare=receive;
      guardGame('share.menu',()=>wx.showShareMenu?.({menus:['shareAppMessage','shareTimeline']}))();
      guardGame('share.friend',()=>wx.onShareAppMessage?.(payload))();
      guardGame('share.timeline',()=>wx.onShareTimeline?.(payload))();
      receive(guardGame('share.launch',()=>wx.getLaunchOptionsSync?.()?.query)());
    },
    shareCover(key,image,fallback){
      const draw=typeof image==='function';
      if(!draw&&!image?.width)return fallback;
      if(lastCover?.key===key)return lastCover.path;
      return guardGame('share.cover',()=>{
        const paper=host.cacheCanvas(400,320);
        if(!paper?.toTempFilePathSync)return fallback;
        const ctx=paper.getContext('2d');
        ctx.fillStyle='#fbefd8';ctx.fillRect(0,0,400,320);
        if(draw){
          if(!image(ctx))return fallback;
        }else{
          const scale=Math.min(400/image.width,320/image.height);
          const w=image.width*scale,h=image.height*scale;
          ctx.drawImage(image,(400-w)/2,(320-h)/2,w,h);
        }
        const path=paper.toTempFilePathSync({fileType:'jpg',quality:.85});
        if(!path)return fallback;
        lastCover={key,path};return path;
      },fallback)();
    },
    share(title,options={}) {
      if(!wx.shareAppMessage)return false;
      try{wx.shareAppMessage({title,...options});return true;}
      catch(error){logGameError('share.open',error);return false;}
    }
  };
  function nativeClip(path,level,finish,rate=1) {
    if(hidden||adActive||interrupted){finish();return;}
    const player=wx.createInnerAudioContext?.();
    if(!player){finish();return;}
    let disposed=false;
    const dispose=()=>{if(!disposed){disposed=true;player.destroy?.();}};
    const done=()=>{if(!disposed){dispose();finish();}};
    try{
      player.onEnded(done);player.onError(error=>{logGameError('audio.media',error,{path});done();});
      player.src=host.load(path+'.mp3');player.volume=level;
      if(rate!==1&&'playbackRate' in player)player.playbackRate=rate;
      player.play();
    }catch(error){dispose();throw error;}
    return {stop:dispose,setVolume(value){if(!disposed)player.volume=value;}};
  }
  function playMedia(path,volume,end,pan) {
    return playClip(fs?audio:null,()=>decode(path),(finish,level)=>nativeClip(path,level,finish),volume,end,pan);
  }
  function resumeAudio(force=false) {
    if(!audio||adActive||hidden||interrupted||(!force&&audio.state==='running'))return;
    try {audio.resume?.()?.catch?.(reportFailure('audio.resume'));}catch(error){logGameError('audio.resume',error);}
  }
  function withAd(show) {
    if(adActive)return Promise.resolve(false);
    adActive=true;
    try {
      if(audio?.state!=='closed') Promise.resolve(audio?.suspend?.()).catch(reportFailure('audio.suspend')).finally(()=>{
        if(!adActive)resumeAudio(true);
      });
    }catch(error){logGameError('audio.suspend',error);}
    let result;
    try {result=Promise.resolve(show());}catch(error){logGameError('ad.show',error);result=Promise.resolve(false);}
    return result.catch(reportFailure('ad.show',false)).finally(()=>{
      adActive=false;
      // iOS 音频中断时，回前台和下一次点击也会重试。
      resumeAudio(true);
    });
  }
  function decode(key) {
    if(!fs||!audio)return Promise.reject(new Error('Voice playback unavailable'));
    if(!voiceBuffers.has(key)) voiceBuffers.set(key,new Promise((resolve,reject)=>{
      fs.readFile({
        filePath:host.load(key+'.mp3'),
        success:({data})=>decodeAudio(audio,data).then(resolve,reject),
        fail:reject
      });
    }).catch(error=>{voiceBuffers.delete(key);throw error;}));
    return voiceBuffers.get(key);
  }
  try{
    if(wx.getLaunchOptionsSync?.()?.query?.stationPreview==='full'&&
        wx.getAccountInfoSync?.()?.miniProgram?.envVersion==='develop')return stationShowcaseHost(host);
  }catch(error){logGameError('preview.launch',error);}
  return host;
}

function createRewardManager(wx,unit) {
  if(!unit||!wx.createRewardedVideoAd)return null;
  let ad,ready=false,loading,pending;
  function preload() {
    if(ready)return Promise.resolve(true);
    if(loading)return loading;
    if(!ad.load)return Promise.resolve(false);
    loading=Promise.resolve().then(()=>ad.load()).then(()=>{
      ready=true;return true;
    },error=>{
      logGameError('ad.load',error);ready=false;return false;
    }).finally(()=>{loading=null;});
    return loading;
  }
  function finish(request,awarded) {
    if(!request||pending!==request)return;
    pending=null;
    clearTimeout(request.timeout);
    request.presentError?.();
    request.resolve(awarded);
  }
  async function present(request) {
    if(pending!==request)return false;
    const failed=new Promise(resolve=>{request.presentError=()=>resolve(false);});
    let shown=false;
    try{
      const attempt=Promise.resolve(ad.show()).then(()=>true,reportFailure('ad.show',false));
      shown=await Promise.race([failed,attempt]);
    }catch(error){logGameError('ad.show',error);}
    request.presentError=null;
    request.shown=shown;
    return shown;
  }
  async function play(request) {
    if(!ready)await preload();
    if(pending!==request)return;
    ready=false;
    if(await present(request)||pending!==request)return;
    if(await preload()&&pending===request){
      ready=false;
      if(await present(request))return;
    }
    finish(request,false);
  }
  function show() {
    if(pending)return Promise.resolve(false);
    return new Promise(resolve=>{
      const request={resolve,shown:false};
      pending=request;
      request.timeout=setTimeout(()=>finish(request,false),240_000);
      void play(request).catch(error=>{logGameError('ad.play',error);finish(request,false);});
    });
  }
  try{
    ad=wx.createRewardedVideoAd({adUnitId:unit});
    ad.onLoad?.(()=>{ready=true;});
    ad.onError?.(error=>{
      logGameError('ad.reward',error);ready=false;
      if(pending?.shown)finish(pending,false);
      else pending?.presentError?.();
    });
    ad.onClose(event=>{
      if(!pending)return;
      ready=false;
      finish(pending,event?.isEnded===true);
      void preload();
    });
    void preload();
    return {show};
  }catch(error){
    logGameError('ad.create',error);return null;
  }
}

function showInterstitial(wx,unit) {
  return new Promise(resolve=>{
    let ad, ended=false, timeout;
    const onClose=()=>finish(true);
    const onError=error=>{logGameError('ad.interstitial',error);finish(false);};
    function finish(shown){
      if(ended)return;
      ended=true;
      clearTimeout(timeout);
      guardGame('ad.offClose',()=>ad?.offClose?.(onClose))();
      guardGame('ad.offError',()=>ad?.offError?.(onError))();
      guardGame('ad.destroy',()=>ad?.destroy?.())();
      resolve(shown);
    }
    try {
      ad=wx.createInterstitialAd({adUnitId:unit});
      ad.onClose?.(onClose);
      ad.onError?.(onError);
      timeout=setTimeout(onError,65_000);
      Promise.resolve(ad.show()).then(()=>{if(!ad.onClose)finish(true);},onError);
    } catch(error){onError(error);}
  });
}
