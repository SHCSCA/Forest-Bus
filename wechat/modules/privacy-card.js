'use strict';

function paintPrivacyCard(c,v,{wood,label,button}) {
  const x=22,w=331,h=292,y=(v.stage.h-h)/2,cx=x+w/2;
  c.fillStyle='#20352de3';c.fillRect(0,0,375,v.stage.h);wood(c,x,y,w,h,14);
  label(c,'请查看隐私保护指引',cx,y+35,21,'#443123',{bold:true,serif:true,align:'center'});
  label(c,'查看好友榜需要使用微信好友互动关系。',cx,y+83,13,'#594332',{align:'center'});
  label(c,'榜单在微信内展示同玩好友的通车进度。',cx,y+109,12,'#594332',{align:'center'});
  label(c,'你可以随时返回车站继续玩。',cx,y+135,12,'#594332',{align:'center'});
  button(c,v.hitboxes,'阅读《用户隐私保护指引》',x+39,y+159,w-78,34,'privacyRead');
  if(v.privacy.contractFailed)label(c,'指引暂时无法打开，可稍后重试。',cx,y+204,10,'#874130',{align:'center'});
  button(c,v.hitboxes,'暂不同意',x+19,y+224,119,42,'privacyNo');
  button(c,v.hitboxes,'同意并继续',x+150,y+224,162,42,'privacyAgree',null,'main');
}

module.exports={paintPrivacyCard};
