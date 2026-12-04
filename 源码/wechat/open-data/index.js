'use strict';

const {rankBoard}=require('./rank-model.js');
const {drawRank}=require('./rank-draw.js');
const {logGameError}=require('./diagnostics.js');
const canvas=wx.getSharedCanvas(),ctx=canvas.getContext('2d');
let epoch=0;
wx.onMessage(info=>{
  const token=++epoch;
  if(info.type!=='show')return;
  let drawing=0;
  function show(users,mode,self={}) {
    if(token!==epoch)return;
    const frame=++drawing;
    const board=rankBoard(users,{...info,selfId:self.openId||self.openid,openDataSelf:{name:self.nickName||self.nickname,avatar:self.avatarUrl}},mode);
    drawRank(ctx,board,(url,x,y,r)=>{
      try {
        const img=wx.createImage?.();
        if(!img)return;
        img.onload=()=>{
          if(token!==epoch||frame!==drawing)return;
          try {
            ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.clip();
            try {ctx.drawImage(img,x-r,y-r,2*r,2*r);}finally{ctx.restore();}
          } catch(error){logGameError('rank.avatar.draw',error);}
        };
        img.onerror=error=>logGameError('rank.avatar.load',error);
        img.src=url;
      }catch(error){logGameError('rank.avatar',error);}
    },canvas.height);
  }
  function failed(error) {
    if(token!==epoch)return;
    logGameError('rank.read',error);
    show([],/deny|denied|auth deny/i.test(error?.errMsg||'')?'denied':'failed');
  }
  if(info.permission!=='available'){show([],info.permission);return;}
  show([],'loading');
  try {
    wx.getFriendCloudStorage({keyList:['station','stars'],fail:failed,success:result=>{
      if(token!==epoch)return;
      const users=(result.data||[]).flatMap(row=>{
        const score=row.KVDataList?.find(it=>it.key==='station')?.value;
        if(!row.openid||!/^\d{1,3}$/.test(String(score)))return [];
        return [{id:row.openid,name:row.nickname,avatar:row.avatarUrl,station:Number(score),stars:Number(row.KVDataList?.find(it=>it.key==='stars')?.value)||0}];
      });
      if(!wx.getUserInfo){show(users,'available');return;}
      try {
        wx.getUserInfo({openIdList:['selfOpenId'],fail:error=>{logGameError('rank.self',error);show(users,'available');},success:res=>{
          const self=res.data?.[0];
          show(users,'available',self||{});
        }});
      } catch(error){logGameError('rank.self',error);show(users,'available');}
    }});
  } catch(error){failed(error);}
});
