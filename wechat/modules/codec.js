'use strict';

// 存档按原始 JSON 校验，字段顺序须保持一致。
const colorCodes={red:'r',blue:'b',yellow:'y',green:'g',purple:'p'};
const colors={r:'red',b:'blue',y:'yellow',g:'green',p:'purple'};
const directionCodes={up:'u',down:'d',left:'l',right:'r'};
const directions={u:'up',d:'down',l:'left',r:'right'};

function packVehicle(car) {
  return colorCodes[car.color]+car.cap+car.x+car.y+directionCodes[car.dir]+
    (car.blind?'m':'')+(car.gate===undefined?'':'g'+car.gate)+
    (car.keyId===undefined?'':'K'+car.keyId)+(car.lockKey===undefined?'':'L'+car.lockKey);
}
function unpackVehicle(token,index) {
  const match=/^([rbygp])([246])(\d)(\d)([udlr])(m)?(?:g(\d+))?(?:K([12]))?(?:L([12]))?$/.exec(token);
  if(!match)throw Error('Invalid packed bus '+token);
  const [,color,cap,x,y,direction,blind,gate,keyId,lockKey]=match;
  const car={id:String(index+1),color:colors[color],cap:+cap,x:+x,y:+y,dir:directions[direction]};
  if(blind)car.blind=true;
  if(gate!==undefined)car.gate=+gate;
  if(keyId!==undefined)car.keyId=+keyId;
  if(lockKey!==undefined)car.lockKey=+lockKey;
  return car;
}
function packGarage(garage) {
  const stock=garage.stock.map(car=>colorCodes[car.color]+car.cap).join('');
  return ''+garage.x+garage.y+directionCodes[garage.dir]+':'+stock;
}
function unpackGarage(token,index) {
  const [position,stock]=token.split(':');
  const id='g'+index,cars=[];
  for(let i=0;i<stock.length;i+=2)cars.push({id:id+'-'+cars.length,color:colors[stock[i]],cap:+stock[i+1]});
  return {id,x:+position[0],y:+position[1],dir:directions[position[2]],stock:cars};
}
function ticketCode(person) {
  const code=colorCodes[person.color];
  return person.vip?code.toUpperCase():code;
}
function packLane(lane,pairs) {
  let tokens='';
  for(let i=0;i<lane.length;i++) {
    const person=lane[i];
    if(person.pair===undefined){tokens+=ticketCode(person);continue;}
    const next=lane[++i];
    if(!next||next.pair!==person.pair)throw Error('Split pair '+person.pair);
    tokens+='('+ticketCode(person)+ticketCode(next)+')';
    pairs.push(person.pair);
  }
  return tokens;
}
function encodeLevel(level) {
  const pairs=[],people=level.lanes.flat();
  const reorderedIds=people.some((p,i)=>p.id!==String(i));
  const colorFirst=people.length>0&&Object.keys(people[0])[0]==='color';
  const board={...level,vehicles:level.vehicles.map(packVehicle).join(','),
    garages:level.garages.map(packGarage).join(','),lanes:level.lanes.map(lane=>packLane(lane,pairs))};
  const extra={};
  if(pairs.length)extra.pairs=pairs;
  if(reorderedIds)extra.ids=people.map(p=>p.id);
  if(colorFirst)extra.colorFirst=true;
  return Object.keys(extra).length?[board,extra]:[board];
}
function decodeLevel([board,extra={}]) {
  let nextId=0,nextPair=0;
  const lanes=board.lanes.map(tokens=>{
    const lane=[];
    let pair;
    for(const token of tokens) {
      if(token==='('){pair=extra.pairs[nextPair++];continue;}
      if(token===')'){pair=undefined;continue;}
      const id=extra.ids?.[nextId]??String(nextId), color=colors[token.toLowerCase()];
      nextId++;
      const person=extra.colorFirst?{color,id}:{id,color};
      if(token!==token.toLowerCase())person.vip=true;
      if(pair!==undefined)person.pair=pair;
      lane.push(person);
    }
    return lane;
  });
  return {...board,vehicles:board.vehicles?board.vehicles.split(',').map(unpackVehicle):[],
    garages:board.garages?board.garages.split(',').map(unpackGarage):[],lanes};
}
// 地图或车站首次读取时解码对应关卡，随后复用同一个对象。
function lazyLevels(packed,fieldSets) {
  const levels=new Array(packed.length);
  packed.forEach((row,index)=>Object.defineProperty(levels,index,{enumerable:true,configurable:true,get(){
    let encoded=row;
    if(fieldSets){
      // 构建包共用同序的字段名，只在读取本站时还原对象。
      const [fieldIndex,values,extra]=row,board={};
      fieldSets[fieldIndex].forEach((key,i)=>{board[key]=values[i];});
      encoded=[board,extra];
    }
    const level=decodeLevel(encoded);
    Object.defineProperty(levels,index,{value:level,writable:true,enumerable:true,configurable:true});
    return level;
  }}));
  return levels;
}

module.exports={encodeLevel,decodeLevel,lazyLevels};
