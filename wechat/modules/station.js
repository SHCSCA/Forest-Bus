'use strict';

const castNotes={
  red:{poses:['stand','ticket','sit'],tap:'别催，表已经看了三遍。',bays:'我这折凳都坐出包浆了。',yard:'我的司机还在里面开会呢。'},
  blue:{poses:['stand','phone','sip'],tap:'低头看消息，抬头找班车。',bays:'咖啡的冰都下班了。',yard:'前车能让让吗？我有两杯冰美式。'},
  yellow:{poses:['stand','perk','juggle'],tap:'文件都在，车票也在。车呢？',bays:'停车位比我的会议室还难约。',yard:'我刚才数到第几辆来着？'},
  green:{poses:['stand','tea','nod'],tap:'喝完这一口，再慢慢发车。',bays:'车站很热闹，茶倒是还能续。',yard:'先给前面那辆让一条路吧。'},
  purple:{poses:['stand','blink','yawn'],tap:'到站叫我，我就闭一下眼。',bays:'末班车还没来，我先打个盹。',yard:'别急，夜班调度员还醒着。'},
};

function stationStars(owned) {
  return Math.min(5,Math.floor(owned.length/5));
}

function inventoryCount(profile,key) {
  return (profile.supplies[key]??0)+(key==='undo'&&profile.undoVoucher?1:0);
}

function streakTier(streak) {
  return streak>=5?5:streak>=3?3:streak?1:0;
}

// 地标数组的序号是已发布存档的购买 ID；每两个 ID 共同升级一处地台。
const stationWorlds=[
  {
    id:1, name:'森光花房湖畔总站', slotPairs:[[3,5],[4,9],[2,10],[1,6],[7,8]], line:'森林晨暮线', finish:'lake-dawn',
    landmarks:[
      {name:'暖灯石板大道',x:480,y:659,size:119,shape:'road'},
      {name:'花房玻璃站台',x:482,y:446,size:154,shape:'station'},
      {name:'水豚蒸汽石泡池',x:144,y:574,size:90,shape:'pool'},
      {name:'蓝熊咖啡亭',x:344,y:515,size:82,shape:'cafe'},
      {name:'白桦溪畔步道',x:240,y:658,size:102,shape:'walk'},
      {name:'复古石拱桥',x:682,y:620,size:127,shape:'bridge'},
      {name:'湖畔木质钟塔',x:781,y:468,size:91,shape:'clock'},
      {name:'野花观景台',x:598,y:545,size:98,shape:'deck'},
      {name:'星夜暖灯廊',x:349,y:639,size:95,shape:'lamps'},
      {name:'终点站迎宾花廊',x:531,y:561,size:111,shape:'arch'},
    ],
  },{
    id:2, name:'樱川月见温泉总站', slotPairs:[[2,7],[1,8],[3,5],[4,9],[6,10]], line:'樱花温泉线 · 雨季萤火线', finish:'sakura-night',
    landmarks:[
      {name:'朱红温泉木桥',x:177,y:600,size:132,shape:'bridge'},
      {name:'露天樱花石泉',x:145,y:467,size:107,shape:'pool'},
      {name:'浮世绘暖灯灯笼阁',x:450,y:417,size:151,shape:'station'},
      {name:'观景木露台',x:541,y:548,size:130,shape:'deck'},
      {name:'暖帘茶饮亭',x:302,y:531,size:83,shape:'cafe'},
      {name:'竹林高架铁道',x:765,y:402,size:166,shape:'rail'},
      {name:'莲影听雨步道',x:657,y:651,size:99,shape:'walk'},
      {name:'河畔莲灯长廊',x:321,y:658,size:102,shape:'lamps'},
      {name:'萤火雨夜花门',x:665,y:550,size:103,shape:'arch'},
      {name:'星夜蒸汽小火车',x:790,y:390,size:145,shape:'train'},
    ],
  }
];

const stationEffects=[
  {id:'sunrays',label:'丁达尔晨光光束',stars:60,tickets:60},
  {id:'water',label:'湖面动态波光',stars:120,tickets:120},
  {id:'lanterns',label:'呼吸暖灯与灯笼',stars:180,tickets:180},
  {id:'petals',label:'漫天粉樱花瓣雨',stars:300,tickets:300},
  {id:'fireflies',label:'林间萤火虫光群',stars:420,tickets:420},
  {id:'aurora',label:'极光星夜与火车巡游',stars:540,tickets:540},
];

function blueprintCount(cleared) {
  return Math.min(20,Math.floor(cleared.length/10));
}

function worldAvailable(profile,world) {
  return world===1||world===2&&profile.cleared.length>=100;
}

function landmarkRequirement(world,id) {
  return (world-1)*100+id*10;
}

function landmarkReady(profile,world,id) {
  return Number.isInteger(id)&&id>=1&&id<=10&&profile.cleared.length>=landmarkRequirement(world,id);
}

function worldComplete(profile,world) {
  return profile.builtLandmarks?.['world'+world]?.length===10;
}

function normalizeStation(raw,cleared) {
  const validId=(id,world)=>landmarkReady({cleared},world,id);
  const built=world=>[...new Set((Array.isArray(raw.builtLandmarks?.['world'+world])?
    raw.builtLandmarks['world'+world]:[]).filter(id=>validId(id,world)))].sort((a,b)=>a-b);
  const builtLandmarks={world1:built(1),world2:built(2)};
  // Every ten clears earn one blueprint, and each completed landmark spends one.
  const blueprints=Math.max(0,blueprintCount(cleared)-builtLandmarks.world1.length-builtLandmarks.world2.length);
  const idSet=new Set(stationEffects.map(item=>item.id));
  const list=value=>Array.isArray(value)?value.filter(id=>idSet.has(id)):[];
  const worldFx=[...new Set(list(raw.worldFx))];
  const worldFxOwned=[...new Set([...list(raw.worldFxOwned),...worldFx])];
  return {blueprints,builtLandmarks,activeWorld:worldAvailable({cleared},raw.activeWorld)?raw.activeWorld:1,
    worldFx,worldFxOwned};
}

const decorPlots=[
  [412,562,68,60],[308,686,79,91],[105,672,58,53],[574,543,42,81],
  [343,586,65,74],[516,557,54,54],[149,655,77,65],
  [196,718,70,56],[427,499,61,68],[713,567,49,80],[159,713,35,45],
  [260,619,68,73],[643,585,73,60],[591,704,67,62],
  [467,657,74,58],[536,645,61,72],[230,583,82,62],[362,703,55,69],
  [264,739,51,65],[748,622,51,62],[733,705,65,70],
  [346,739,66,57],[742,512,40,54],[784,562,75,64],
  [86,592,51,69],[799,639,63,84],[832,706,76,59],[841,551,55,59],
];

function decorPanoramaPlot(id) {
  return decorPlots[id-1];
}

module.exports={castNotes,stationStars,inventoryCount,streakTier,stationWorlds,stationEffects,blueprintCount,worldAvailable,landmarkRequirement,landmarkReady,worldComplete,normalizeStation,decorPanoramaPlot};
