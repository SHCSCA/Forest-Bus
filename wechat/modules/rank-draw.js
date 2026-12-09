'use strict';
const {rankConfig}=require("./rank-config.js");


function rankHeightForStage(stage) {
  const space=stage.dock-(stage.headerY+64)-24;
  return Math.max(rankConfig.rankHeight,Math.round(space*rankConfig.rankWidth/349));
}

function drawRank(c,board,avatar,height=rankConfig.rankHeight) {
  const w=rankConfig.rankWidth,h=height;
  function text(value,x,y,size,color,align='left',bold=false,max) {
    c.font=(bold?'bold ':'')+size+'px "PingFang SC","Microsoft YaHei",sans-serif';
    c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
    if(max)c.fillText(value,x,y,max);else c.fillText(value,x,y);
  }
  c.clearRect(0,0,w,h);c.fillStyle='#fff6e3';c.fillRect(0,0,w,h);
  text('调度员',20,32,23,'#423322','left',true);
  text(board.subtitle,w-20,32,19,'#665942','right',false,345);
  const pitch=(h-140)/rankConfig.rankRows;
  board.rows.forEach((p,i)=>{
    const y=60+i*pitch,cy=y+(pitch-8)/2;
    c.fillStyle=p.self?'#dcead2':i%2?'#f2e7cf':'#faf0dc';c.fillRect(16,y,w-32,pitch-8);
    text(String(i+1),40,cy,24,['#9c681d','#657785','#986849'][i]||'#6b5c48','center',true);
    c.beginPath();c.arc(86,cy,19,0,2*Math.PI);c.fillStyle=p.color||(p.self?'#477655':'#827760');c.fill();
    text(p.self?'我':p.tag||'友',86,cy,19,'#fff9ed','center',true);
    text(Array.from(p.name||'调度员').slice(0,12).join(''),121,cy,23,'#392f25','left',p.self,207);
    const tag=p.self?'本人':p.real?'好友':'虚拟搭子';
    if(p.real&&!p.self){c.fillStyle='#447554';c.fillRect(349,cy-14,56,28);}
    text(tag,377,cy,18,p.self?'#376547':p.real?'#fff8e9':'#7f6b51','center');
    text(p.station+' 站',w-36,cy,24,'#355c42','right',true);
    if(p.avatar)avatar?.(p.avatar,86,cy,19);
  });
  c.fillStyle='#356647';c.fillRect(16,h-68,w-32,56);
  if(board.identity){
    if(board.identity.avatar)avatar?.(board.identity.avatar,53,h-40,18);
    text(board.identity.name,board.identity.avatar?84:35,h-39,23,'#fff8e9','left',true,164);
    text('第 '+board.myRank+' 名',278,h-39,22,'#fff8e9','center',true);
  }else text('我的排名 · 第 '+board.myRank+' 名',34,h-39,23,'#fff8e9','left',true);
  text('已通车 '+board.station+' 站',w-34,h-39,23,'#fff8e9','right',true);
}

function paintRankPanel(c,v,pageTop,pageFooter,button,media) {
  const local=v.panel.mode==='local';
  const top=local?pageTop(c,media,v,'搭子通车榜','与虚拟搭子比一比已通车站数'):
    pageTop(c,media,v,'通车榜','按通车站数排序 · 同分时真人优先');
  const width=rankConfig.rankWidth,height=v.rankCanvas?.height||rankHeightForStage(v.stage);
  const scale=Math.min(349/width,(v.stage.dock-top-24)/height);
  const x=(375-width*scale)/2,y=top+12;
  if(v.rankCanvas)c.drawImage(v.rankCanvas,x,y,width*scale,height*scale);
  else if(v.panel.board) {
    c.save();c.translate(x,y);c.scale(scale,scale);drawRank(c,v.panel.board,null,height);c.restore();
  }
  const footer=pageFooter(c,v.stage),denied=v.panel.mode==='denied';
  if(denied)button(c,v.hitboxes,'开启好友榜',19,footer,151,43,'rankSettings');
  button(c,v.hitboxes,'分享车站',denied?181:82.5,footer,denied?175:210,43,'share',null,'main');
}


module.exports={rankHeightForStage,drawRank,paintRankPanel};
