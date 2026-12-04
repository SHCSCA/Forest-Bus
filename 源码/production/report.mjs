import {readFileSync,writeFileSync} from 'node:fs';
import {replay} from '../src/generator.mjs';
import {vehicle,chapters} from '../src/core.mjs';
const deck=JSON.parse(readFileSync(new URL('levels.json',import.meta.url)));
const revised=JSON.parse(readFileSync(new URL('tune-31-results.json',import.meta.url)));
const cn={red:'红狐',blue:'蓝熊',yellow:'黄兔',green:'水豚',purple:'猫头鹰'};
const tone={tutorial:'教学',flow:'喘息',standard:'策略',rush_boss:'高峰'};
const flags={greedy:'直觉胜率',smart:'前瞻胜率',late:'中后段失败占比',depth:'遮挡深度',opening:'可解首手占比',delta:'机器人胜率差'};
const pct=v=>Math.round(1000*v)/10+'%';
const updateTargets={
  15:['late','≥60%','拉长玩家能读懂的前半段，把难点留在后半场。'],
  40:['greedy','15%–28%','增加让路和放行顺序的约束。'],
  56:['greedy','≥80%','让双检票口的首次亮相先教会玩家看两边队首。'],
  63:['greedy','≥70%','把候车颜色段排得更连贯，减少同色车的选择冲突。'],
  81:['greedy','≥70%','降低队列交错，让高峰后的喘息更明显。'],
  85:['smart','≥55%','让数座位、看挡车关系和留泊位成为有效判断。'],
  91:['greedy','70%–85%','缩短遮挡链，重新配合车场和两队的颜色。'],
  98:['greedy','≥70%','保留末班调度的密度，降低队列扰动。']
};
const highlights=revised.map(row=>{
  const [metric,target,change]=updateTargets[row.id];
  return '<tr><td><a href="#n'+row.id+'">'+row.id+'</a></td><td>'+flags[metric]+'</td><td>'+target+'</td><td>'+pct(row.before[metric])+'</td><td><strong>'+pct(row.after[metric])+'</strong></td><td>'+pct(row.replicate[metric])+'</td><td>'+change+'</td></tr>';
}).join('');
function why(level,turn) {
  const e=turn.events;
  if(e.some(x=>x.type==='relay')){
    const leaving=e.filter(x=>x.type==='leave');
    return '我派出一辆车，'+leaving.map(x=>cn[x.color]).join('、')+'等的 '+leaving.length+' 辆车接连坐满。';
  }
  if(e.some(x=>x.type==='garage'))return '门口这辆一走，库里还有下一辆，先把它也算进调度。';
  if(e.some(x=>x.type==='reveal'))return '挡路车一走，帆布掀开。我现在才认出这辆车接哪条路线。';
  if(e.some(x=>x.type==='gate'))return '红灯会随成功发车翻转，开走别处这辆就能换放行方向。';
  if(e[0].opened.length)return '我开走的这辆车，也能给 '+e[0].opened.length+' 辆后车让路。';
  const car=vehicle(level,e[0].car);
  return '看到前排 '+cn[car.color]+' 的票，我挑一辆 '+car.cap+' 座的车去接这一拨。';
}
const cards=deck.map(({level,metrics,route,misses},i)=>{
  const {history}=replay(level,route);
  const weighed=t=>t.events.filter(e=>e.type==='leave').length*4+
    t.events.filter(e=>e.type==='board').length+t.events[0].opened.length*2+
    t.events.filter(e=>e.type==='reveal'||e.type==='garage').length*3;
  const [[turn,step]]=history.map((t,at)=>[t,at]).sort(([a],[b])=>weighed(b)-weighed(a));
  const posted=turn.events.filter(e=>e.type==='board').length;
  const leaves=turn.events.filter(e=>e.type==='leave').length;
  const question=leaves>=2?'玩家能预见哪一辆等候车会跟着走，还是等画面播完才发现？':turn.events[0].opened.length?'能否在点击前指出这辆车会给谁让路？':'换一个近似排头，玩家会不会换容量或换车道？';
  const next=deck[i+1]?.level;
  const hook=next?.cue?next.cue:next?.type==='rush_boss'?'下一站是高峰，可试试在多一批客人的时候能否腾出泊位。':
    next?'下个盘面换了队首，刚才的方法还有机会用吗？':'看看末班车的镜头，也可以重玩另一条路线。';
  return '<tr id="n'+level.id+'"><td>'+level.id+'</td><td>'+level.title+' · '+tone[level.type]+'<br><small>'+level.lanes.flat().length+' 位 / '+route.length+' 车</small></td>'+
    '<td>'+pct(metrics.greedy)+' / '+pct(metrics.smart)+'</td><td>'+pct(metrics.late)+'</td><td>'+metrics.solvable+'/'+metrics.count+'</td><td>'+metrics.depth+'</td>'+
    '<td class="flags">'+(misses.length?misses.map(k=>flags[k]).join('、'):'落在设计区间')+'</td>'+
    '<td><details><summary>这关要想通什么</summary><p><strong>'+why(level,turn)+'</strong></p><p>'+question+'</p><p>示例第 '+(step+1)+' 手送 '+posted+' 位乘客，'+leaves+' 辆满载。'+hook+'</p>'+
    '<p>无道具走法 '+route.map(step=>typeof step==='string'?step:step.id+'（'+(step.side?'右':'左')+'队）').join(' → ')+'</p></details></td></tr>';
}).join('\n');
const count=deck.filter(r=>r.misses.length===0).length;
const chap=chapters.map(c=>c.clock+' '+c.title).join('、');
const markup=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>森林巴士站 3.1 · 百关验收</title><style>
*{box-sizing:border-box}body{margin:0;background:#f3ecdb;color:#2c372a;font:15px/1.66 system-ui,"PingFang SC","Microsoft YaHei",sans-serif}main{max-width:1180px;margin:auto;padding:32px 24px 64px}header{background:#284c3b;color:#fff2ce;border-radius:13px;padding:21px 27px}h1{margin:2px 0 8px;font-size:clamp(26px,5vw,43px)}header p{margin:4px 0}.scroll{overflow-x:auto;background:#fffaf0;border:1px solid #d3c4a5;border-radius:12px}table{border-collapse:collapse;width:100%;min-width:760px}td,th{text-align:left;padding:10px 11px;border-bottom:1px solid #ddd0b6;vertical-align:top}th{white-space:nowrap;background:#e1e8d2}td:first-child{font-weight:750}td:nth-child(3),td:nth-child(4),td:nth-child(5){white-space:nowrap}td:nth-child(2){min-width:135px}.flags{font-size:13px;color:#755342}summary{color:#315c46;cursor:pointer}details p{margin:8px 0;overflow-wrap:anywhere}tr:nth-child(even){background:#fbf4e6}a{color:#315c46}small{color:#6c6857}form{margin:20px 0}input,button{font:inherit;padding:4px 9px}input{width:70px}tr:target{outline:3px solid #9c7139;outline-offset:-2px}</style>
<main><header><h1>百关玩法验收</h1><p>森林巴士站 3.1 · 2026 年 11 月 27 日</p><p>100 关均已重放完整无道具解，只使用三处常驻泊位。下表的八项目标已按同一套机器人规则复测。</p></header>
<h2>八关定向调整</h2>
<div class="scroll"><table><thead><tr><th>站</th><th>指标</th><th>方案目标</th><th>3.0</th><th>3.1</th><th>换随机种子</th><th>盘面改动</th></tr></thead><tbody>${highlights}</tbody></table></div>
<p>每组包含 200 局直觉机器人和 100 局前瞻机器人。中后段败局指接走 45%–85% 乘客后失败，分母为失败局数。两组使用不同随机种子。胜率由模拟产生，真人留存需要试玩数据。</p>
<h2>全部站点</h2>
<p>${chap}。展开任意一站可看这一手的发现、续玩理由和一条验证过的走法。</p>
<p>直觉机器人只读排头，前瞻机器人也会数车票并观察车道与空位。可解首手按默认左队优先求解。常规设计区间全部命中 ${count} 关。其余记录在各站的待复核栏。教学关不计算两组胜率差。</p>
<form id="jump"><label>去第 <input id="number" type="number" min="1" max="100" value="46" required> 关</label> <button>前往</button></form>
<div class="scroll"><table><thead><tr><th>站</th><th>盘面</th><th>直觉 / 前瞻</th><th>中后段败局</th><th>可解首手</th><th>遮挡</th><th>待复核</th><th>复盘</th></tr></thead><tbody>${cards}</tbody></table></div></main>
<script>document.getElementById('jump').addEventListener('submit',function(event){event.preventDefault();location.hash='n'+document.getElementById('number').value})</script></html>`;
writeFileSync(process.argv[2]??'森林巴士站_3.1关卡验收.html',markup);
console.log('All target bands:',count,'/',deck.length);
