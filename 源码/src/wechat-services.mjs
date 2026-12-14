import {releaseConfig} from './release-config.mjs';
import {guardGame,logGameError} from './diagnostics.mjs';

export function createRecommendation(wx){
  if(typeof wx.createPageManager!=='function')return;
  const sdk=guardGame('recommend.version',()=>wx.getAppBaseInfo?.()?.SDKVersion??wx.getSystemInfoSync?.()?.SDKVersion,'')();
  const [major,minor,patch]=String(sdk??'').split('.').map(Number);
  const canGuide=major>3||major===3&&(minor>8||minor===8&&patch>=6);
  const options={openlink:'TWFRCqV5WeM2AkMXhKwJ03MhfPOieJfAsvXKUbWvQFQtLyyA5etMPabBehga950uzfZcH3Vi3QeEh41xRGEVFw'};
  let page,opening=false;
  function openPage(){
    const current={manager:wx.createPageManager()};
    page=current;
    if(canGuide)guardGame('recommend.events',()=>{
      current.manager.on?.('destroy',result=>{
        if(page!==current)return;
        page=null;
        current.onClose?.(result);
      });
      current.manager.on?.('error',()=>{if(page===current)page=null;});
    })();
    return current;
  }
  async function preload(){
    if(page)return;
    let current;
    try{
      current=openPage();
      current.loading=Promise.resolve(current.manager.load?.(options));
      await current.loading;
    }catch(error){
      if(page===current)page=null;
      logGameError('recommend.preload',error);
    }finally{if(current)current.loading=null;}
  }
  async function open(onClose){
    if(opening)return true;
    opening=true;
    try{
      if(page?.loading)await page.loading.catch(()=>{});
      const current=page??openPage();
      current.onClose=onClose;
      await current.manager.show(options);
      return true;
    }catch(error){
      const failed=page;
      page=null;
      guardGame('recommend.destroy',()=>failed?.manager.destroy?.())();
      logGameError('recommend.show',error);
      return false;
    }finally{opening=false;}
  }
  return {preload,open,canGuide};
}

export function wechatRanks(wx){
  let epoch=0,ctx=null,refresh=null;
  function ranks(show=true,info={},onMode){
    const token=++epoch;
    refresh=null;
    try{
      if(!show){ctx?.postMessage({type:'hide'});ctx=null;return null;}
      ctx=wx.getOpenDataContext?.();
      const send=guardGame('rank.display',permission=>{
        if(token!==epoch)return;
        onMode?.(permission);
        ctx?.postMessage({type:'show',...info,permission,width:releaseConfig.rankWidth,height:ctx?.canvas.height});
      });
      const fail=error=>{
        if(token!==epoch)return;
        logGameError('rank.permission',error);
        send(/deny|denied|cancel|拒绝/i.test(error?.errMsg||'')?'denied':'failed');
      };
      if(!ctx?.canvas){onMode?.('failed');return null;}
      ctx.canvas.width=releaseConfig.rankWidth;ctx.canvas.height=Math.max(releaseConfig.rankHeight,Number(info.height)||0);
      send('loading');
      refresh=settings=>send(settings?.[releaseConfig.friendScope]===true?'available':'denied');
      if(!wx.getSetting){send('failed');return ctx.canvas;}
      wx.getSetting({fail,success:res=>{
        if(token!==epoch)return;
        try{
          const value=res.authSetting?.[releaseConfig.friendScope];
          if(value!==undefined||!wx.authorize){refresh(res.authSetting);return;}
          wx.authorize({scope:releaseConfig.friendScope,success:()=>send('available'),fail});
        }catch(error){fail(error);}
      }});
      return ctx.canvas;
    }catch(error){logGameError('rank.open',error);onMode?.('failed');return null;}
  }
  function openRankSettings(){
    const current=refresh;
    if(!current||!wx.openSetting)return false;
    try{
      wx.openSetting({success:res=>{if(current===refresh)current(res.authSetting);},
        fail:error=>logGameError('rank.setting',error)});
      return true;
    }catch(error){logGameError('rank.setting',error);return false;}
  }
  let publishing=false,queuedScore=null;
  function publishRank(station,stars){
    if(!Number.isInteger(station)||station<1||!wx.setUserCloudStorage)return;
    if(publishing){queuedScore={station,stars};return;}
    publishing=true;
    function complete(){
      publishing=false;
      const next=queuedScore;
      queuedScore=null;
      if(next)publishRank(next.station,next.stars);
    }
    try{
      const value=JSON.stringify({wxgame:{score:station,update_time:Math.floor(Date.now()/1000)}});
      wx.setUserCloudStorage({KVDataList:[
        {key:'station',value:String(station)},{key:'stars',value:String(stars)},{key:'Station',value}
      ],fail:error=>logGameError('rank.publish',error),complete});
    }catch(error){logGameError('rank.publish',error);complete();}
  }
  return {ranks,openRankSettings,publishRank};
}

export function createGameClub(wx){return nativeEntry(wx,false);}
export function createFeedbackEntry(wx){return nativeEntry(wx,true);}
function nativeEntry(wx,feedback){
  const create=feedback?wx.createFeedbackButton:wx.createGameClubButton;
  if(!create)return;
  let button=null,visible=false,last='',unavailable=false;
  return bounds=>{
    if(unavailable)return;
    try{
      if(!bounds){if(visible)button?.hide();visible=false;return;}
      const key=[bounds.left,bounds.top,bounds.width,bounds.height].join('/');
      if(visible&&key===last)return;
      // 只让原生按钮覆盖同一位置的可见入口。点击不代表反馈提交成功。
      const style={...bounds,lineHeight:bounds.height,fontSize:11,textAlign:'center',
        color:'rgba(0,0,0,0)',backgroundColor:'rgba(0,0,0,0)',borderWidth:0,borderRadius:Math.round(bounds.height/2)};
      // 微信在创建时已经显示原生控件，重复 show 会再次插入同一视图。
      if(!button)button=create.call(wx,{type:'text',text:feedback?'提交建议':'游戏圈',style});
      else{
        if(key!==last)Object.assign(button.style,style);
        if(!visible)button.show();
      }
      visible=true;last=key;
    }catch(error){logGameError(feedback?'feedback.button':'club.button',error);unavailable=true;guardGame('button.hide',()=>button?.hide?.())();}
  };
}
