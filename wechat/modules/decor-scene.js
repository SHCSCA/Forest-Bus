'use strict';
const {decorAtStation,equippedInSlot,stationDecorIds,stationDecorPlace}=require("./station-decor.js");
const {stationWorlds,worldComplete}=require("./station.js");
const {decorItems}=require("./catalog.js");
const {drawLakeDecor,lakeDecorations}=require("./vista-lake.js");
const {drawSakuraDecor,sakuraDecorations}=require("./vista-sakura.js");
const {drawStationOrnament,stationOrnaments}=require("./station-ornaments.js");
const {drawSakuraGroundDecor,getMovingTargets}=require("./vista-motion.js");








const lakeParasol={id:2,x:375,y:600,freestanding:true};
const addedLakeDecor=[lakeParasol,{id:18,x:375,y:600,ornament:true},{id:21,x:375,y:600,ornament:true}];
const addedSakuraDecor=[{id:20,x:1265,y:885,ornament:true}];
const railView=getMovingTargets(2,0,{reduce:true}).train;
const finishedEntries=[
  [...addedLakeDecor,...lakeDecorations,...stationOrnaments[0]],
  [...addedSakuraDecor,...sakuraDecorations,...stationOrnaments[1],{id:12,x:1748,y:794},{id:13,x:970,y:829},{id:28,x:railView.x,y:railView.y+28}]
];
const supports={
  7:{slots:[0],foot:[161,923],area:'溪畔石潭'},8:{slots:[0],foot:[682,888],area:'溪边石阶'},
  9:{slots:[2],foot:[1150,797],area:'候车亭前'},10:{slots:[4],foot:[1945,771],area:'湖边木露台'},
  12:{slots:[3],foot:[1240,673],area:'候车亭檐下'},13:{slots:[1,2],foot:[1250,670],area:'候车亭檐下'},
  23:{slots:[4],foot:[2110,787],area:'湖边木露台'},26:{slots:[2],foot:[1445,899],area:'候车亭旁石坪'},
  28:{slots:[4],foot:[1925,956],area:'听风露台'}
};
const lakeBase={1:[1245,900],3:[375,600],6:[1245,900],11:[1245,900],14:[1305,905],17:[375,600],19:[375,600],22:[375,600]};
const lakeBaseAreas={1:'候车亭前石台',3:'左侧石台',6:'候车亭前石台',11:'候车亭前石台',17:'左侧石台',19:'左侧石台',22:'左侧石台'};
const height={1:101,2:118,3:55,4:115,5:91,6:68,7:46,8:42,9:54,10:44,11:78,12:44,
  13:54,14:60,15:79,16:100,17:67,18:113,19:83,20:109,21:94,22:60,23:59,24:84,25:75,26:62,27:44,28:90};
const sceneUnits={x:x=>x,y:y=>y,scale:1};
function decorShelf(world){
  return decorItems.map(([name,price],index)=>({id:index+1,name,price})).filter(item=>decorAtStation(item.id,world));
}

function tier(profile,world,slot){
  const built=profile.builtLandmarks['world'+world];
  return stationWorlds[world-1].slotPairs[slot].filter(id=>built.includes(id)).length;
}

function decorStatus(profile,id){
  const place=stationDecorPlace(id,profile.activeWorld);
  if(!place)return null;
  const world=place.world||profile.activeWorld;
  const location=displayEntry(profile,world,id,worldComplete(profile,world));
  const occupant=equippedInSlot(profile,place.slot);
  const area=location?.area??place.area;
  return {place,world,occupant,on:occupant===id,area,where:(world===1?'森光湖畔':'樱川温泉')+' · '+area};
}

function displayEntry(profile,world,id,finished){
  const row=finishedEntries[world-1].find(item=>item.id===id);
  if(!row)return null;
  const support=supports[id];
  const rank=support?Math.max(...support.slots.map(slot=>tier(profile,world,slot))):0;
  if(support&&!rank){
    const [x,y]=support.foot;
    return {...row,x,y,area:support.area,temporary:true,ornament:![7,12,13].includes(id),height:({7:53,12:60,13:61})[id]??86};
  }
  let [x,y]=!finished&&world===1&&lakeBase[id]||[row.x,row.y];
  let freestanding=row.freestanding;
  if(!finished&&world===1){
    const small={9:[1178,574],10:[2051,653],23:[2058,534],26:[1450,419]};
    if(rank===1&&small[id])[x,y]=small[id];
    if(id===5){
      const cafe=tier(profile,1,1);
      freestanding=cafe===0;
      [x,y]=cafe===0?[620,692]:cafe===1?[715,730]:[row.x,row.y];
    }
  }
  if(!finished&&world===2){
    if((id===2||id===16||id===24)&&tier(profile,2,3)===0)freestanding=true;
    if(id===12&&rank===1)[x,y]=[1742,754];
    if(id===13&&tier(profile,2,1)===0)[x,y]=[1285,682];
  }
  const area=id===5&&freestanding?'左侧石坪':!finished&&world===1?lakeBaseAreas[id]:undefined;
  return {...row,x,y,area,freestanding,height:height[id]??70};
}

function decorFocusTarget(profile,id,world,finished=worldComplete(profile,world)){
  if(!stationDecorIds(profile,world).includes(id))return null;
  return displayEntry(profile,world,id,finished);
}

function drawPlacedDecor(c,media,view,project,world){
  const ids=stationDecorIds(view.profile,world);
  if(!ids.length)return;
  const selections=ids.map(id=>displayEntry(view.profile,world,id,false)).filter(Boolean).sort((a,b)=>a.y-b.y);
  const early=new Set(selections.filter(item=>item.temporary).map(item=>item.id));
  const time=view.reduce?0:view.homeTime??view.t;
  c.save();c.translate(project.x(0),project.y(0));c.scale(project.scale,project.scale);
  for(const item of selections){
    const spot=withDecorReveal(item,view);
    if(item.ornament)drawStationOrnament(c,spot,time);
    else if(item.id===2||world===2)drawSakuraDecor(c,media,sceneUnits,spot,spot,time);
    else drawLakeDecor(c,media,sceneUnits,spot,spot,time);
  }
  if(world===2)drawSakuraGroundDecor(c,media,time,new Set(ids),{
    bridge:tier(view.profile,2,1),station:tier(view.profile,2,2),deck:tier(view.profile,2,3),rail:tier(view.profile,2,4),reduce:view.reduce,
    early,locateTrain:view.decorVisit?.id===28
  });
  c.restore();
}

function withDecorReveal(entry,view){
  if(view.reduce||view.decorVisit?.id!==entry.id)return entry;
  const age=view.t-view.decorVisit.at-540;
  if(age<0||age>800)return entry;
  const progress=age/800;
  return {...entry,reveal:{progress,amount:Math.sin(progress*Math.PI)}};
}

module.exports={addedLakeDecor,addedSakuraDecor,decorShelf,decorStatus,decorFocusTarget,drawPlacedDecor,withDecorReveal};
