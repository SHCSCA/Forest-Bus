'use strict';

const width=375;
const height=667;
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));

// 棋盘固定逻辑宽度，微信窗口像素统一换算到棋盘坐标。
function makeStage(viewport={width,height,dpr:1}) {
  const scale=Math.min(viewport.width/width,viewport.height/height);
  const x=(viewport.width-width*scale)/2;
  const h=viewport.height/scale;
  const extra=Math.max(0,h-height);
  const safe=viewport.safeArea;
  const top=Math.max(0,(safe?.top??0)/scale);
  const menu=viewport.menu;
  const bottomInset=Math.max(0,(viewport.height-(safe?.bottom??viewport.height))/scale);
  // 部分预览器会绘制底部手势条，却将整窗上报为安全区。
  const homeIndicator=menu?.bottom>0&&top>=30&&viewport.height/viewport.width>=2?22:0;
  const bottom=clamp(bottomInset||homeIndicator,0,48);
  const capBottom=menu?.bottom>0 ? (menu.bottom+8)/scale:0;
  const capLeft=menu?.left>0?(menu.left-x)/scale:width;
  const headerY=clamp(top+5,19,62);
  const controlsY=Math.max(72+Math.min(13,extra*.09),capBottom,headerY+51);
  const sky=Math.min(extra*.27,63);
  const cueY=Math.max(107+sky,controlsY+33);
  const road=Math.max(239+sky,cueY+125);
  const yardTop=road+100;
  const dock=h-60-bottom;
  const homeTitle=Math.max(80+sky*.73,capBottom+10,top+50);
  return {
    ...viewport,x,y:0,scale,h,bottom,headerY,controlsY,capLeft,capBottom,cueY,sky,road,yardTop,dock,
    homeTitle,mapTop:Math.min(Math.max(149+sky*.36,capBottom+113),h*.39),
    yardH:clamp(dock-yardTop-28,190,320), ticketY:road-11,
    mapBottom:h-bottom-26
  };
}
// 车票飞向站牌右端，避开微信胶囊。
function rewardPosition(stage){
  return {x:Math.min(238,Math.max(139,stage.capLeft-21))-28,y:stage.headerY+23};
}
const standardStage=makeStage();
const mapSpacing=57;
function mapNode(id) {
  const index=id-1;
  return {x:188+107*Math.sin(index*.91-.7)+17*Math.sin(index*.36),y:43+index*mapSpacing+Math.floor(index/20)*20};
}
function mapEnd(stage,count=100) {
  return Math.max(0,mapNode(count).y+37-(stage.mapBottom-stage.mapTop));
}

module.exports={width,height,clamp,makeStage,rewardPosition,standardStage,mapSpacing,mapNode,mapEnd};
