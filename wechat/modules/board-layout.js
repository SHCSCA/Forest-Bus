'use strict';
const {directions}=require("./core.js");
const {standardStage,width}=require("./layout.js");



function homeBarY(stage){return Math.max(12,stage.headerY-4);}
function homeSubBarY(stage){return Math.max(homeBarY(stage)+32,stage.capBottom);}
function homeDockLayout(stage){
  const bottom=stage.h-Math.max(stage.bottom,8);
  return {navY:bottom-48,navH:48,playY:bottom-96,playH:42};
}
function clubRect(stage){
  const s=stage.scale,size=Math.round(44*s);
  return {left:Math.round(stage.x+(width-14-44)*s),top:Math.round(stage.y+(homeSubBarY(stage)+98)*s),width:size,height:size};
}
function gatePoint(level,car,stage){
  const a=area(level,stage),p=parkPos(level,car,stage),[dx,dy]=directions[car.dir];
  return {x:p.x+dx*a.w*(car.cap===6?.73:.36),y:p.y+dy*a.h*(car.cap===6?.76:.37)};
}
function area(level,stage=standardStage) {
  const availableW=level.rows===7?327:335;
  const w=Math.min(availableW/level.cols,63);
  const h=Math.min(stage.yardH/level.rows,w*.96);
  const remainder=Math.max(0,stage.dock-stage.yardTop-15-h*level.rows);
  return {x:(width-w*level.cols)/2,y:stage.yardTop+Math.max(12,remainder*.5),w,h};
}
function parkPos(level,car,stage=standardStage) {
  const a=area(level,stage),[dx,dy]=directions[car.dir];
  const length=car.cap===6?1:0;
  return {x:a.x+(car.x+.5-dx*length*.5)*a.w,y:a.y+(car.y+.5-dy*length*.5)*a.h};
}
function queuePos(level,side,index,stage=standardStage) {
  const y=stage.road-24;
  return level.dual?{x:29+side*187+40*index,y}:{x:27+46*index,y};
}
function bayPos(slot,stage=standardStage) {return {x:44+slot*71.7,y:stage.road+49};}
function boardingDoor(slot,stage) {
  const bay=bayPos(slot,stage);
  return {x:bay.x+12,y:bay.y+1};
}

module.exports={homeBarY,homeSubBarY,homeDockLayout,clubRect,gatePoint,area,parkPos,queuePos,bayPos,boardingDoor};
