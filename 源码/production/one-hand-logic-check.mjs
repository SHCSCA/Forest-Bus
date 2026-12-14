import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {encodeLevel,lazyLevels} from '../src/codec.mjs';
import {dispatch,legal,initial,passenger,vehicle} from '../src/core.mjs';
import {oneHandPuzzle,oneHandResult} from '../src/one-hand.mjs';

const deck=['levels','pilot','line23'].flatMap(name=>JSON.parse(readFileSync(new URL(name+'.json',import.meta.url),'utf8')));
const levels=lazyLevels(deck.map(({level})=>encodeLevel(level)));
const csvDir=process.argv[2]||fileURLToPath(new URL('../../../森林巴士站-体验评审-20261214/',import.meta.url));
const csvFiles=['一手挑战-68道候选题.csv','同色进阶-33道候选题.csv'].map(f=>join(csvDir,f));
const source=process.argv[2]||csvFiles.some(f=>existsSync(f))?csvFiles.flatMap(f=>
  readFileSync(f,'utf8').trim().split(/\r?\n/).slice(1).map(row=>row.slice(1,-1).split('","'))):null;
const color={red:'红',green:'绿',yellow:'黄',blue:'蓝',purple:'紫'};
const arrow={up:'上',down:'下',left:'左',right:'右'};
const label=car=>color[car.color]+'车 '+car.cap+'座 向'+arrow[car.dir]+'（'+car.id+'）';
const rows=[],seen=new Set();
let visited=0,deadEnds=0,options=0;

function move(level,state,id){
  assert.equal(state.status,'playing');
  const out=dispatch(level,state,id);
  assert.equal(out.reason,null);
  assert.equal(out.events[0].type,'depart');
  assert.equal(out.events[0].car,id);
  assert.equal(out.state.bays.length,3);
  return out;
}

// 单队列、无道具。失败分支不做剪枝、缓存或步数截断，直至每条路径终结。
function proveDead(level,state){
  visited++;
  if(state.status==='lost'){
    assert.ok(['yard','bays'].includes(state.cause));
    deadEnds++;
    return;
  }
  assert.equal(state.status,'playing','错误分支存在通关走法');
  const cars=legal(level,state);
  assert.ok(cars.length);
  for(const car of cars)proveDead(level,move(level,state,car.id).state);
}

for(const id of [0,-1,102,1.5,NaN,null,undefined,'1'])assert.equal(oneHandPuzzle(levels,id),null);
assert.equal(oneHandPuzzle([],1),null);
assert.equal(oneHandResult(null,'1'),null);

for(let id=1;id<=101;id++){
  const p=oneHandPuzzle(levels,id);
  const {level,state,choices,answer,advanced,follow}=p;
  assert.equal(p.id,id);
  assert.equal(advanced,id>68);
  assert.equal(level.lanes.length,1);
  assert.equal(state.status,'playing');
  assert.equal(state.bays.length,3);
  assert.ok(choices.length===2&&choices[0]!==choices[1]&&choices.includes(answer));
  assert.equal(oneHandResult(p,Number(answer)),null);
  assert.equal(oneHandResult(p,'invalid'),null);
  const key=level.id+'/'+state.moves;
  assert.ok(!seen.has(key),'重复题面 '+key);
  seen.add(key);
  const row=deck[level.id-1];
  const reference=row.route.map(step=>typeof step==='string'?step:step.id);
  const prefix=reference.slice(0,state.moves);
  assert.deepEqual(state,prefix.reduce((s,car)=>move(row.level,s,car).state,initial(row.level)));
  assert.equal(answer,reference[state.moves]);
  if(!advanced)assert.deepEqual(follow,reference.slice(state.moves+1));

  const legalIds=legal(level,state).map(car=>car.id);
  const cars=choices.map(x=>vehicle(level,x));
  assert.equal(cars[0].color===cars[1].color,advanced);
  if(advanced)assert.notEqual(cars[0].cap,cars[1].cap);
  else{
    assert.equal(legalIds.length,2);
    assert.equal(state.bays.filter(x=>!x).length,1);
    assert.equal(passenger(level,state.lanes[0][0]).color,vehicle(level,answer).color);
  }
  const original=structuredClone(p);
  const outcomes=choices.map(car=>{
    const v=vehicle(level,car);
    assert.equal(typeof car,'string');
    assert.ok(legalIds.includes(car));
    assert.ok(!v.blind||state.revealed.includes(car));
    const out=move(level,state,car),r=oneHandResult(p,car);
    assert.equal(r.correct,car===answer);
    assert.equal(r.boarded,out.events.filter(e=>e.type==='board').length);
    assert.equal(r.departed,out.events.filter(e=>e.type==='leave').length);
    assert.ok(r.reason.length>0&&r.reason.length<=23&&!/undefined|NaN/.test(r.reason));
    if(r.correct){
      const finish=follow.reduce((s,c)=>move(level,s,c).state,out.state);
      assert.equal(finish.status,'won');
      if(!advanced)assert.equal(r.departed,3);
    }else{
      if(!advanced){
        assert.equal(out.state.cause,'bays');
        assert.equal(r.boarded,0);
        assert.equal(r.departed,0);
      }
      proveDead(level,out.state);
    }
    options++;
    return {...r,state:out.state};
  });
  assert.deepEqual(p,original);
  const [a,b]=outcomes,yes=a.correct?a:b,no=a.correct?b:a;
  // 核对三类进阶解说中提到的上客差、未满车辆与第二手清空泊位。
  if(advanced){
    if(yes.boarded>no.boarded)assert.ok(yes.reason.includes('多接走'+(yes.boarded-no.boarded)+'人'));
    else if(yes.departed>no.departed){
      assert.ok(!yes.state.bays.some(x=>x?.id===answer));
      const other=cars.find(c=>c.id!==answer),bay=no.state.bays.find(x=>x?.id===other.id);
      assert.ok(yes.reason.includes('差'+(other.cap-bay.load)+'人'));
    }else assert.ok(move(level,yes.state,follow[0]).state.bays.every(bay=>!bay));
  }
  const fields=[advanced?id-68:id,level.id,level.title,state.moves,prefix.join(' → '),...cars.map(label),a.correct?'A':'B',
    ...advanced?[a.boarded,b.boarded,a.departed,b.departed,follow.join(' → '),'无通关路线']:[yes.boarded,yes.departed,'泊位占满，0人上车']].map(String);
  if(source)assert.deepEqual(fields,source[id-1],'与原始题表不符，题号 '+id);
  rows.push(fields);
}
// 题表位于仓库外。独立检出时仍逐项复建全部原始数据并对照原表摘要。
if(source)assert.equal(source.length,101);
assert.equal(createHash('sha256').update(JSON.stringify(rows)).digest('hex'),'9a277194ec49031c3032175762458aa4ae9bba5f31d201e52d60b52be6d753e1');
assert.equal(options,202);
console.log('一手挑战 68 道入门、33 道同色共 '+options+' 个分支与原表'+(source?'及':'')+'摘要一致。全部正确分支可通关，错误分支穷举 '+visited+' 个节点、'+deadEnds+' 条终局路径，均失败。');
