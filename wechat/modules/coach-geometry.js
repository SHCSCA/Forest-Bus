'use strict';
const {releaseConfig}=require("./release-config.js");


const config=releaseConfig.coaches;

function measure(color,cap){
  const {door,windows}=config.sideFrames[cap],top=config.glassTop[color][cap/2-1];
  // 每扇乘客窗容纳两人，门框单独保留给开合和上客动线。
  const rows=windows.map(([left,right])=>{
    const width=right-left;
    return [left,top+.026,width,.164,left+width*.28,left+width*.72];
  });
  return {door:[door[0],top+.015,door[1]-door[0],.435],rows};
}

const cabins=new Map(config.designs.filter(design=>design.color).map(({color})=>[
  color,Object.fromEntries([2,4,6].map(cap=>[cap,measure(color,cap)]))
]));
function coachCabin(color,cap){return cabins.get(color)[cap];}

module.exports={coachCabin};
