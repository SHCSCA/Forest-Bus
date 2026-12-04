'use strict';
const {releaseConfig}=require("./release-config.js");
const {guardGame,logGameError}=require("./diagnostics.js");



function wechatRanks(wx){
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
  function publishRank(station,stars){
    if(!Number.isInteger(station)||station<1)return;
    try{
      wx.setUserCloudStorage?.({KVDataList:[{key:'station',value:String(station)},{key:'stars',value:String(stars)}],
        fail:error=>logGameError('rank.publish',error)});
    }catch(error){logGameError('rank.publish',error);}
  }
  return {ranks,openRankSettings,publishRank};
}

function createGameClub(wx){
  let button=null,visible=false,last='',unavailable=false;
  return bounds=>{
    if(unavailable||!wx.createGameClubButton)return;
    try{
      if(!bounds){if(visible)button?.hide();visible=false;return;}
      const key=[bounds.left,bounds.top,bounds.width,bounds.height].join('/');
      if(visible&&key===last)return;
      // Canvas draws the illustrated badge; the overlaid native button opens WeChat's game club.
      const style={...bounds,lineHeight:bounds.height,fontSize:11,textAlign:'center',
        color:'rgba(0,0,0,0)',backgroundColor:'rgba(0,0,0,0)',borderWidth:0,borderRadius:Math.round(bounds.height/2)};
      if(!button)button=wx.createGameClubButton({type:'text',text:'游戏圈',style});
      else if(key!==last)Object.assign(button.style,style);
      button.show();visible=true;last=key;
    }catch(error){logGameError('club.button',error);unavailable=true;guardGame('club.hide',()=>button?.hide?.())();}
  };
}

module.exports={wechatRanks,createGameClub};
