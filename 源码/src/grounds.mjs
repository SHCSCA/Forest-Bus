import {width} from './layout.mjs';

// 坐标基于 750 × 1334 底图，纵坐标取物件与草地接触的位置。
export const gardens=['候车庭','风铃庭','野餐庭','星光庭'];
const plots=[
  // 候车亭旁，左侧布置遮阳伞，右侧沿小路排列。
  [345,568,102,83], [211,777,154,184], [151,894,105,80], [582,733,58,128],
  [167,603,119,126], [482,643,76,88], [530,912,111,98],
  // 溪岸、入口和观景台。
  [515,918,144,100], [371,575,130,105], [500,651,74,106], [151,840,52,84],
  [187,697,124,121], [573,756,120,99], [272,913,116,108],
  // 纪念花园、摊位和休息区。
  [348,571,106,92], [479,657,93,104], [172,697,147,99], [175,600,112,118],
  [220,890,93,96], [572,733,69,114], [495,938,137,113],
  // 野餐草坪、观星台和小火车。
  [215,897,126,91], [346,567,59,85], [487,662,98,119], [145,616,142,143],
  [184,705,93,102], [531,918,131,99], [561,731,100,103]
];
const stoneEdges=new Set([7,8,11,14,15,18,20,24,27,28]);

export function gardenFor(id){return Math.floor((id-1)/7);}
export function openGardens(owned,monumentOpen){
  const firstVacant=plots.findIndex((_,i)=>!owned.includes(i+1)&&(i!==14||monumentOpen));
  return [...new Set([0,...owned.map(gardenFor),...(firstVacant>=0?[gardenFor(firstVacant+1)]:[])])].sort((a,b)=>a-b);
}
export function homeWorld(stage){
  const sy=stage.h/1334,sx=Math.max(width/750,Math.min(sy,.595));
  const left=(width-750*sx)/2;
  return {left,sx,sy,x:x=>left+x*sx,y:y=>y*sy};
}
export function groundPlot(id,world) {
  const [x,y,w,h]=plots[id-1];
  return {x:world.x(x),y:world.y(y),w:w*world.sx,h:h*world.sx,stone:stoneEdges.has(id)};
}
export function castSpots(world){
  return [['red',270,780,107],['blue',382,789,111],['yellow',496,807,109]].map(([color,x,y,h])=>({
    color,x:world.x(x),y:world.y(y),h:h*world.sx
  }));
}
