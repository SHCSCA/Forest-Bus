import {directions} from './core.mjs';
import {standardStage,width} from './layout.mjs';

export function homeBarY(stage){return Math.max(12,stage.headerY-4);}
export function homeSubBarY(stage){return Math.max(homeBarY(stage)+32,stage.capBottom);}
export function homeDockLayout(stage){
  const bottom=stage.h-Math.max(stage.bottom,8);
  return {navY:bottom-48,navH:48,playY:bottom-96,playH:42};
}
export function clubRect(stage){
  const s=stage.scale,size=Math.round(44*s);
  return {left:Math.round(stage.x+(width-14-44)*s),top:Math.round(stage.y+(homeSubBarY(stage)+98)*s),width:size,height:size};
}
// 道闸和钥匙分居车位下方两角，避免挡住顶牌。只用于绘制。
export function parkSize(a,car){
  const long=car.cap===6,along=directions[car.dir][0];
  return {w:a.w*(long&&along?1.93:.95),h:a.h*(long&&!along?1.94:.95)};
}
function marker(level,car,stage,side){
  const {w,h}=parkSize(area(level,stage),car),p=parkPos(level,car,stage);
  return {x:p.x+side*(w*.5-11),y:p.y+h*.5-7};
}
export function gatePoint(level,car,stage){return marker(level,car,stage,-1);}
export function keyPoint(level,car,stage){return marker(level,car,stage,1);}
export function area(level,stage=standardStage) {
  const availableW=level.rows===7?327:335;
  const w=Math.min(availableW/level.cols,63);
  const h=Math.min(stage.yardH/level.rows,w*.96);
  const remainder=Math.max(0,stage.dock-stage.yardTop-15-h*level.rows);
  return {x:(width-w*level.cols)/2,y:stage.yardTop+Math.max(12,remainder*.5),w,h};
}
export function parkPos(level,car,stage=standardStage) {
  const a=area(level,stage),[dx,dy]=directions[car.dir];
  const length=car.cap===6?1:0;
  return {x:a.x+(car.x+.5-dx*length*.5)*a.w,y:a.y+(car.y+.5-dy*length*.5)*a.h};
}
export function queuePos(level,side,index,stage=standardStage) {
  const y=stage.road-24;
  return level.dual?{x:29+side*187+40*index,y}:{x:27+46*index,y};
}
export function bayPos(slot,stage=standardStage) {return {x:44+slot*71.7,y:stage.road+49};}
export function boardingDoor(slot,stage) {
  const bay=bayPos(slot,stage);
  return {x:bay.x+12,y:bay.y+1};
}
