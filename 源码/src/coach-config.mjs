const dessert=[
  {id:'sakura',name:'草莓奶霜狐',driver:'红狐',color:'red',artwork:'line23/coaches/maple-carriage.webp',
    tint:'#f7dcd2',requirement:'第 100 站或 180 星',stop:100,stars:180},
  {id:'oak',name:'苏打冰熊',driver:'蓝熊',color:'blue',artwork:'line23/coaches/icebox.webp',
    tint:'#dceef0',requirement:'480 星',stars:480},
  {id:'candy',name:'柠檬布丁兔',driver:'黄兔',color:'yellow',artwork:'line23/coaches/paper-courier.webp',
    tint:'#f9edc8',requirement:'520 车票或 10 次激励视频',price:520,ads:10},
  {id:'lotus',name:'抹茶卷水豚',driver:'水豚',color:'green',artwork:'line23/coaches/bath-barrel.webp',
    tint:'#e3ebcd',requirement:'进阶 5 题或 5 次激励视频',ads:5,advanced:5},
  {id:'lights',name:'蓝莓挞猫头鹰',driver:'猫头鹰',color:'purple',artwork:'line23/coaches/moonship.webp',
    tint:'#eaddf1',requirement:'300 星或 360 车票',stars:300,price:360}
];
const trail=['枫叶邮车','海浪邮车','向日葵邮车','嫩芽邮车','紫藤花邮车'];
const night=[
  ['莓心小红狐','飞吻','#ffe1dc','#943b4a','#b9545c'],
  ['泡泡小雪熊','泡泡','#d6f4ff','#23517a','#3b799e'],
  ['奶油垂耳兔','星花','#ffedbc','#884331','#a15142'],
  ['橘子水豚','橘香','#e6f2c7','#305f4b','#508463'],
  ['月牙猫头鹰','流星','#ecddfa','#533569','#83569d']
];
const designs=[
  ...dessert.map(s=>({...s,series:'dessert',collection:'奶油甜品屋',rarity:'稀有'})),
  ...dessert.map(({color,driver,tint},i)=>{
    const stop=[20,20,10,11,61][i],choice=i<2;
    return {id:'trail-'+color,name:trail[i],color,driver,tint,series:'trail',collection:'林间邮班',rarity:'常见',
      stop,choice,requirement:choice?'第 5 站红蓝任选，第 20 站集齐':'通关第 '+stop+' 站'};
  }),
  ...dessert.map(({color,driver},i)=>{
    const advanced=[3,8,15,24,33][i],intro=i===0?5:0;
    const [name,motif,tint,edge,mid]=night[i],bunny=color==='yellow';
    return {id:'night-'+color,name,color,driver,tint,series:'night',collection:'奶油童话',rarity:'典藏',
      story:true,bunny,motif,edge,mid,artwork:bunny?'vehicles/bunny/lop.webp':'vehicles/story/'+color+'.webp',
      advanced,intro,requirement:'进阶 '+advanced+' 题'+(intro?'或入门 5 题':'')};
  }),
  {id:'crown',name:'森樱双站联名',driver:'双站联名',series:'badge',collection:'联名徽章',rarity:'联名',
    tint:'#f2ddd5',requirement:'第 200 站或 15 次激励视频',stop:200,ads:15}
];
export const coachConfig=Object.freeze({
  collection:'巴士车皮',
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
