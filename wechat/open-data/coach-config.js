'use strict';

const designs=[
  {id:'sakura',name:'草莓奶霜狐',driver:'红狐',color:'red',artwork:'line23/coaches/maple-carriage.webp',
    tint:'#f7dcd2',requirement:'第 100 站或 180 星',stop:100,stars:180},
  {id:'oak',name:'苏打冰熊',driver:'蓝熊',color:'blue',artwork:'line23/coaches/icebox.webp',
    tint:'#dceef0',requirement:'480 星',stars:480},
  {id:'candy',name:'柠檬布丁兔',driver:'黄兔',color:'yellow',artwork:'line23/coaches/paper-courier.webp',
    tint:'#f9edc8',requirement:'520 车票或 10 次激励视频',price:520,ads:10},
  {id:'lotus',name:'抹茶卷水豚',driver:'水豚',color:'green',artwork:'line23/coaches/bath-barrel.webp',
    tint:'#e3ebcd',requirement:'5 次激励视频',ads:5},
  {id:'lights',name:'蓝莓挞猫头鹰',driver:'猫头鹰',color:'purple',artwork:'line23/coaches/moonship.webp',
    tint:'#eaddf1',requirement:'300 星或 360 车票',stars:300,price:360},
  {id:'crown',name:'森樱双站联名',driver:'双站联名',
    tint:'#f2ddd5',requirement:'第 200 站或 15 次激励视频',stop:200,ads:15}
];
const coachConfig=Object.freeze({
  collection:'奶油甜品屋',
  designs:Object.freeze(designs.map(Object.freeze)),
  sideFrames:Object.freeze({
    2:{door:[.365,.552],windows:[[.603,.886]]},
    4:{door:[.270,.412],windows:[[.448,.649],[.701,.904]]},
    6:{door:[.209,.312],windows:[[.346,.515],[.550,.731],[.763,.944]]}
  }),

  glassTop:Object.freeze({red:[.421,.443,.447],blue:[.407,.427,.432],yellow:[.431,.432,.428],
    green:[.398,.401,.409],purple:[.419,.423,.424]}),
  stop:Object.freeze({2:180,4:200,6:220}),
  tail:Object.freeze({2:360,4:420,6:500})
});

module.exports={coachConfig};
