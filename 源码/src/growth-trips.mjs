// 从当前周还没盖过章的题或旧站中选一班，重温不替换进行中的主线。
export function weeklyTrip(p,week){
  if(week.done)return {label:'查看荣誉车衣',action:'growthTab',value:3};
  // 同主题每四周再来时，换一批旧站和旧题。仍优先选择从没答对过的题。
  const cycle=Math.max(0,Math.floor((Date.parse(week.start+'T00:00:00Z')-Date.UTC(2026,11,14))/(28*86400000)));
  const rotate=list=>{
    const i=cycle*3%(list.length||1);
    return list.slice(i).concat(list.slice(0,i));
  };
  if(week.kind==='advanced'||week.kind==='hand'){
    const first=week.kind==='advanced'?69:1;
    const ids=Array.from({length:102-first},(_,i)=>first+i);
    const id=ids.find(n=>!p.oneHand.includes(n))??rotate(ids).find(n=>!week.keys.includes('h'+n));
    return {label:(id>68?'进阶':'入门')+' · 第 '+(id>68?id-68:id)+' 题',action:'handStart',value:id};
  }
  const stop=rotate(p.cleared).find(id=>!week.keys.includes('s'+id));
  return stop?{label:'重温第 '+stop+' 站',action:'weekTrip',value:stop}:{label:'继续主线',action:'play'};
}

export function weekNote(w){
  return w.done?'周章已收好 · 去成长簿看荣誉车衣':w.name+'  '+w.value+' / '+w.target;
}
