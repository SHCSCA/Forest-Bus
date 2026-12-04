'use strict';
const {activeCars, chapterOf, colors, directions, dispatch, footprint, initial, legal, passenger, ray, validate, waitingCount}=require("./core.js");


function rng(seed) {
  return () => {
    seed=(seed+0x6D2B79F5)|0;
    let t=Math.imul(seed^(seed>>>15),1|seed);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
const pick = (items,random) => items[Math.floor(random()*items.length)];
const range = (n) => Array.from({length:n},(_,i)=>i);
function shuffled(items,random) {
  const shuffled=[...items];
  for(let i=shuffled.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1));
    [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
  }
  return shuffled;
}

const districts=[
  ['林间','白桦','露珠','草甸','晨雾','野花','风铃','青松','苔石','第一班'],
  ['溪畔','木桥','浅滩','渡口','水车','鱼跃','码头','柳荫','苇湾','岸边','白鹭','松桥','溪口','石阶','早班换乘'],
  ['松林','山脊','杉影','栈道','岩边','林中','鹿径','木屋','高坡','云杉','燕尾','树洞','钟楼','杉果','回声','北坡','松香','风口','林钟','午班换乘'],
  ['枫桥','金果','橘坡','蜜橙','红叶','梨树','谷仓','灯串','苹果','霞光','糖枫','柿子','秋千','橙月','暖风','纸灯','桂影','焦糖','长坡','果篮','暮色','谷口','夕照','余晖','晚班换乘'],
  ['萤火','北斗','月桥','星溪','薄霜','静湖','深林','星塔','灯影','夜风','银杉','池边','篝火','星轨','听风','长夜','树影','双月','南灯','晚露','木铃','流星','银河','蓝雾','夜鸮','远光','归途','夜栈','长灯','末班归巢']
];
const milestones={
  1:['林间草甸','看第一张票，派同一条线路的车。'],
  2:['白桦街口','两辆同色车，先找箭头前方有路的。'],
  3:['露珠站坪','先挪出挡路车，让后面的巴士能走。'],
  4:['三格候车场','中巴比小巴多两座。数连在一起的同色车票。'],
  5:['晨班高峰','先把眼前一批送走，给后面留一个泊位。'],
  6:['双层第一班','双层巴士占两格。车头和车尾都能挡住邻车。'],
  11:['水豚专线','寻找同一枚叶子。绿色水豚坐绿色巴士。'],
  12:['红狐打卡站','挂表乘客进入候车区后，五次发车内上车可拿额外车票。'],
  16:['帆布街口','先替帆布车开路，露出车身后再选它。'],
  26:['松林备用车库','车库门口的车驶离后，下一辆才会开出。'],
  41:['岔口红绿灯','每成功发一辆车，道闸会翻色。可以先开另一条路。'],
  46:['晚霞果园','先给其他车让路，提前停好的车也会接上下一批。'],
  56:['双检票口','点左、右队伍可改变优先上车的一侧。'],
  61:['夜鸮第一次加班','戴眼镜的猫头鹰等紫车，认车顶的星形标记。'],
  71:['星夜总站','看看队首，先把等客的车救活。'],
  100:['百站归巢','读两边队首，安排森林里最后一班车。']
};
function plan(id) {
  const theme=chapterOf(id);
  const shape=id<=18?[5,5]:id<=55?[6,6]:[6,7];
  const basic=id<=10?3:(id>=61 && (id===61||id%5===0)?5:4);
  // 首次出现新规则时保留简短教学。
  const type=(id===1 || id===2 || id===3 || [6,11,12,16,26,41,56,71].includes(id)) && id%5!==0
    ? 'tutorial':id%5===0?'rush_boss':id%5===1||id%5===3?'flow':'standard';
  const index=id-[1,11,26,46,71][theme];
  return {theme,cols:shape[0],rows:shape[1],colorCount:basic,type,
    title:milestones[id]?.[0]??(id>100?'每日加急班次':districts[theme][index]+(index%2?'路口':'站')),
    cue:milestones[id]?.[1]??''};
}
function addCars(level,caps,available,random,blockWeight) {
  const park=[];
  const cells=new Set(level.garages.map(g=>g.x+','+g.y));
  const all=range(level.cols*level.rows);
  for(let q=caps.length-1;q>=0;q--) {
    const cap=caps[q];
    const candidates=[];
    for(const cell of shuffled(all,random)) {
      const x=cell%level.cols,y=Math.floor(cell/level.cols);
      if(cells.has(x+','+y)) continue;
      for(const dir of Object.keys(directions)) {
        const car={id:String(q+1),color:available[q%available.length],cap,x,y,dir};
        const body=footprint(car);
        if(body.some(([cx,cy])=>cx<0||cy<0||cx>=level.cols||cy>=level.rows||cells.has(cx+','+cy))) continue;
        if(ray(level,car).some(([cx,cy])=>cells.has(cx+','+cy))) continue;
        let blocks=0;
        for(const v of park) if(ray(level,v).some(([rx,ry])=>body.some(([cx,cy])=>rx===cx&&ry===cy))) blocks++;
        const centre=(x===0||x===level.cols-1||y===0||y===level.rows-1)?0:.5;
        const score=4*random()+centre+Math.min(blocks,4)*blockWeight;
        candidates.push({car,body,score});
      }
    }
    candidates.sort((a,b)=>b.score-a.score);
    if(!candidates.length) return null;
    const {car,body}=candidates[0];
    body.forEach(([x,y])=>cells.add(x+','+y));
    park.unshift(car);
  }
  return park;
}
function addRiders(level,route,lookup,rnd,variant) {
  const all=[[],[]];
  let rider=0;
  for(let i=0;i<route.length;) {
    const left=route.length-i;
    const chance=variant?.queueMix??(level.type==='tutorial'?.35:level.type==='flow'?.55:.78);
    const distinct=new Set(route.slice(i,i+3).map(id=>lookup.get(id).color)).size===3;
    const middle=i>=Math.floor(route.length*.49)&&i<route.length*.72;
    const dense=level.type==='rush_boss'&&left>=3&&distinct;
    const count=dense&&(i===0||middle)?3:left>2&&rnd()<chance?(rnd()<.46?3:2):1;
    const group=route.slice(i,i+count).map(id=>lookup.get(id));
    const tails=group.map(v=>Array.from({length:v.cap},()=>({color:v.color})));
    const alternating=group.length>1&&new Set(group.map(v=>v.color)).size>1;
    const batch=[];
    if(alternating) {
      // 从明确提示、提前派空车和部分上客后接力三种情形中选择。
      const variant=rnd();
      if(dense||variant>.24) batch.push(...tails[0].splice(0,Math.min(tails[0].length-1,variant>.65?2:1)));
      for(let n=1;n<tails.length;n++) {
        const limit=n===tails.length-1?tails[n].length:dense?1:Math.max(1,tails[n].length-1);
        batch.push(...tails[n].splice(0,limit));
      }
      batch.push(...tails.flat());
    } else {
      batch.push(...tails.flat());
    }
    const leadInBatch=variant?.keepPair && alternating?i%2:0;
    for(const [index,p] of batch.entries()) {
      const side=!level.dual?0:variant?.keepPair?(leadInBatch+index)%2:(rnd()<.47?1:0);
      all[side].push({id:String(rider++),color:p.color});
    }
    i+=count;
  }
  if(level.id>=12) {
    let red=all.flat().filter(p=>p.color==='red');
    if(red.length) pick(red,rnd).vip=true;
    if(red.length>=6 && level.id%3!==0) pick(red.filter(p=>!p.vip),rnd).vip=true;
  }
  return level.dual?all:[all[0]];
}
const countBand=[[6,11,16,36],[10,15,34,54],[13,18,46,68],[15,22,56,84],[16,24,62,92]];
function capacities(id,theme,garageCaps,random) {
  const [min,max,lo,hi]=countBand[theme];
  const count=id===1?6:id===2?7:id===3?8:
    Math.round((min+max)/2+(random()-.5)*Math.min(4,max-min)+(id%5===0?1:0));
  const n=count-garageCaps.length;
  const possible=[];
  for(let six=0;six<=n;six++) for(let four=0;four<=n-six;four++) {
    if(id<6&&six || id>=6&&id<=10&&six!==1 || theme>=1&&(six<1||six>Math.ceil(n*.43))) continue;
    const total=2*n+2*four+4*six+garageCaps.reduce((a,b)=>a+b,0);
    if(total>=lo&&total<=hi) possible.push({six,four,score:Math.abs(total-(lo+hi)/2)*.05
      +Math.abs(six/n-[0,.20,.30,.35,.40][theme])*6
      +Math.abs(four/n-[.39,.50,.45,.45,.40][theme])*3+random()*.8});
  }
  const chosen=possible.sort((a,b)=>a.score-b.score)[0];
  const caps=[...Array(chosen.six).fill(6),...Array(chosen.four).fill(4),...Array(n-chosen.six-chosen.four).fill(2)];
  return shuffled(caps,random);
}
function revealGroups(level,park,rnd) {
  if(level.id<16) return;
  const blocked=park.filter(car=>ray(level,car).some(([x,y])=>park.some(other=>other!==car
    && footprint(other).some(([cx,cy])=>cx===x&&cy===y))));
  const amount=Math.round(park.length*(.15+rnd()*.10));
  shuffled(blocked,rnd).slice(0,amount).forEach(v=>{v.blind=true;});
}
function candidate(id,seed,variant=null) {
  const def=plan(id), random=rng(seed);
  const level={id,...def,vehicles:[],garages:[],gates:[],lanes:[],
    dual:id>=56&&(id===56||id===100||id%7===0)};
  const useGarage=id>=26;
  if(useGarage) {
    const places=shuffled([[0,level.rows-1,'left'],[level.cols-1,level.rows-1,'right'],[0,0,'up'],[level.cols-1,0,'up']],random);
    for(let g=0;g<(id>=46&&id%3===0?2:1);g++) {
      const [x,y,dir]=places[g];
      const stock=range(2+Math.floor(random()*(variant?.stockRange??3))).map((_,i)=>({
        id:'g'+g+'-'+i,color:colors[Math.floor(random()*def.colorCount)],cap:random()<.46?2:4
      }));
      level.garages.push({id:'g'+g,x,y,dir,stock});
    }
  }
  const caps=capacities(id,def.theme,level.garages.flatMap(g=>g.stock).map(v=>v.cap),random);
  const weight=variant?.blockWeight??(level.type==='rush_boss'?1.45:.8);
  const park=addCars(level,caps,shuffled(colors.slice(0,def.colorCount),random),random,weight);
  if(!park) return null;
  revealGroups(level,park,random);
  let route=park.map(c=>c.id);
  for(const garage of level.garages) {
    // 静态路线避开车库出口，调节可见车辆的出发时机。
    let offset=Math.floor(random()*Math.max(1,route.length/2));
    for(const v of garage.stock) {route.splice(offset,0,v.id);offset+=1+Math.floor(random()*3);}
  }
  if(id>=41) {
    const valid=park.filter(v=>route.indexOf(v.id)>1);
    for(const car of shuffled(valid,random).slice(0,id>=50&&id%5===0?2:1)) {
      car.gate=level.gates.length;
      level.gates.push(route.indexOf(car.id)%2===0);
    }
  }
  const look=new Map([...park,...level.garages.flatMap(g=>g.stock)].map(v=>[v.id,v]));
  level.lanes=addRiders(level,route,look,random,variant);
  // 按画面位置重编号，避免编号泄露构造顺序。
  level.vehicles=[...park].sort((a,b)=>a.y-b.y||a.x-b.x);
  const mapping=new Map(level.vehicles.map((v,i)=>[v.id,String(i+1)]));
  for(const car of level.vehicles) car.id=mapping.get(car.id);
  route=route.map(key=>mapping.get(key)??key);
  return {level,route};
}
function replay(level,route) {
  let state=initial(level);
  const history=[];
  for(const step of route) {
    const id=typeof step==='string'?step:step.id;
    const next=dispatch(level,state,id,state.bays.indexOf(null),{side:typeof step==='string'?undefined:step.side});
    if(next.reason) return {won:false,history,state};
    history.push(next);
    state=next.state;
  }
  return {won:state.status==='won',history,state};
}
function stateKey(s) {
  const vehicles=s.bays.filter(Boolean).sort((a,b)=>a.order-b.order).map(b=>[b.id,b.load]);
  return JSON.stringify([s.left,s.stock,vehicles,s.lanes.map(l=>l.length),s.gates,s.prefer,
    s.unlockedKeys?.reduce((mask,id)=>mask|(1<<id),0)??0]);
}
function solve(level,start=initial(level),limit=50_000) {
  const dead=new Set();
  let nodes=0;
  function visit(s) {
    if(s.status==='won') return [];
    if(s.status==='lost') return null;
    const key=stateKey(s);
    if(dead.has(key)) return null;
    if(nodes>=limit) return undefined;
    nodes++;
    const choices=[];
    for(const car of legal(level,s)) {
      for(let side=0;side<s.lanes.length;side++) {
        const {state}=dispatch(level,s,car.id,s.bays.indexOf(null),{side});
        if(state.status!=='lost') choices.push({id:car.id,side,state});
      }
    }
    choices.sort((a,b)=>waitingCount(a.state)-waitingCount(b.state));
    for(const choice of choices) {
      const tail=visit(choice.state);
      if(tail===undefined) return undefined;
      if(tail) return [{id:choice.id,side:choice.side},...tail];
    }
    dead.add(key);
    return null;
  }
  const route=visit(start);
  return {result:route?'solved':route===undefined?'budget':'unsolved',nodes,route};
}
function bot(level,smart,random) {
  let state=initial(level);
  const total=waitingCount(state);
  while(state.status==='playing') {
    const moves=legal(level,state);
    if(!smart) {
      const expect=passenger(level,state.lanes[state.prefer][0])?.color;
      const matching=moves.filter(car=>car.color===expect);
      state=dispatch(level,state,pick(matching.length?matching:moves,random).id).state;
      continue;
    }
    const before=waitingCount(state);
    let best;
    for(const car of moves) {
      const heads=state.lanes[state.prefer].slice(0,6);
      let run=0;
      while(run<heads.length && passenger(level,heads[run]).color===car.color) run++;
      const fits=run>=car.cap?1.3:run?Math.min(run,car.cap)*.12:0;
      // 模拟玩家只读取可见线索，不能预知后续乘客和解题结果。
      const visible = state.lanes.map(l=>l.slice(0,state.lanes.length===2?4:6));
      const projected=dispatch(level,{...state,lanes:visible},car.id);
      const leaves=projected.events.filter(e=>e.type==='leave').length;
      const boarded=projected.events.filter(e=>e.type==='board').length;
      const opened=projected.events[0].opened.length;
      const risk=state.bays.filter(Boolean).length===state.bays.length-1&&!leaves?4:0;
      const room=state.bays.filter(Boolean).length;
      const score=leaves*(room>0?4:2)+boarded*.6+Math.min(opened,3)*1.25+fits-risk+random()*.85;
      if(!best || score>best.score) best={score,id:car.id};
    }
    state=dispatch(level,state,best.id).state;
  }
  const done=1-waitingCount(state)/total;
  return {won:state.status==='won',late:state.status!=='won'&&done>=.45&&done<=.85};
}
function structuralDepth(level) {
  const state=initial(level);
  const board=activeCars(level,state);
  const memo=new Map();
  function depth(car,seen) {
    if(seen.has(car.id))return 0;
    if(memo.has(car.id))return memo.get(car.id);
    const blockers=board.filter(v=>car.id!==v.id&&ray(level,car).some(([x,y])=>footprint(v).some(([vx,vy])=>x===vx&&y===vy)));
    const value=blockers.length?1+Math.max(...blockers.map(v=>depth(v,new Set([...seen,car.id])))):0;
    memo.set(car.id,value);
    return value;
  }
  return Math.max(0,...board.map(v=>depth(v,new Set())));
}
function measure(level,greedyN=200,smartN=100,seed=731,exact=false) {
  const random=rng(seed);
  let greedyWins=0,smartWins=0,late=0;
  for(let i=0;i<greedyN+smartN;i++) {
    const smart=i>=greedyN;
    const r=bot(level,smart,random);
    if(r.won) {if(smart) smartWins++;else greedyWins++;}
    if(r.late) late++;
  }
  const lose=greedyN+smartN-greedyWins-smartWins;
  const metrics={greedy:greedyWins/greedyN,smart:smartWins/smartN,late:lose?late/lose:0,depth:structuralDepth(level)};
  if(exact) {
    const start=initial(level);
    let solvable=0,unknown=0,count=0,nodes=0;
    for(const v of legal(level,start)) {
      count++;
      const next=dispatch(level,start,v.id).state;
      const r=solve(level,next,50_000);
      nodes+=r.nodes;
      if(r.result==='solved')solvable++;
      if(r.result==='budget')unknown++;
    }
    Object.assign(metrics,{count,solvable,unknown,nodes});
  }
  return metrics;
}
function trainingRelay() {
  const level={
    id:46,theme:3,cols:6,rows:6,colorCount:4,type:'standard',title:'晚霞果园',
    cue:'先停一辆空车，试试能不能一口气送走三班。',dual:false,
    garages:[{id:'g0',x:0,y:5,dir:'down',stock:[{id:'g0-0',color:'red',cap:2},{id:'g0-1',color:'green',cap:2}]}],
    gates:[true],vehicles:[
      {id:'1',color:'red',cap:4,x:0,y:0,dir:'left'},
      {id:'2',color:'yellow',cap:4,x:1,y:0,dir:'up'},
      {id:'3',color:'blue',cap:6,x:1,y:1,dir:'up',blind:true},
      {id:'4',color:'green',cap:2,x:3,y:1,dir:'right'},
      {id:'5',color:'red',cap:4,x:3,y:2,dir:'left'},
      {id:'6',color:'blue',cap:6,x:4,y:1,dir:'up'},
      {id:'7',color:'yellow',cap:2,x:5,y:2,dir:'down'},
      {id:'8',color:'green',cap:4,x:1,y:3,dir:'left'},
      {id:'9',color:'blue',cap:6,x:3,y:4,dir:'right'},
      {id:'10',color:'yellow',cap:4,x:3,y:5,dir:'down'},
      {id:'11',color:'red',cap:2,x:5,y:4,dir:'down'},
      {id:'12',color:'blue',cap:6,x:4,y:3,dir:'up'},
      {id:'13',color:'green',cap:4,x:0,y:3,dir:'down'},
      {id:'14',color:'red',cap:4,x:2,y:5,dir:'left',gate:0},
      {id:'15',color:'yellow',cap:2,x:5,y:5,dir:'right'}
    ],lanes:[]
  };
  const route=['1','2','3','6','4','5','15','11','7','g0-0','g0-1','13','8','12','9','10','14'];
  const sequence=['3','2','1',...route.slice(3)];
  const lookup=new Map([...level.vehicles,...level.garages[0].stock].map(v=>[v.id,v]));
  level.lanes=[sequence.flatMap(id=>Array.from({length:lookup.get(id).cap},()=>({color:lookup.get(id).color})))
    .map((p,i)=>({...p,id:String(i),...(i===13?{vip:true}:{})}))];
  return {level,route};
}

function daily(dateKey) {
  const seed=[...dateKey].reduce((h,b)=>Math.imul(h^b.charCodeAt(0),16777619),2166136261);
  for(let i=0;i<30;i++) {
    const roll=candidate(101,seed+i);
    if(roll && replay(roll.level,roll.route).won) return {...roll.level,id:0};
  }
  return {...trainingRelay().level,id:0,title:'每日加急班次'};
}
function certify(entry) {
  validate(entry.level);
  return replay(entry.level,entry.route).won;
}

module.exports={rng,plan,candidate,replay,solve,measure,trainingRelay,daily,certify};
