'use strict';

// Placements used by both the collection and the placed-item save operations.
const places=[
  [1,1,'花房前石台','lake_plaza'],[22,1,'咖啡亭石台','lake_deck'],[19,1,'咖啡亭石台','lake_deck'],
  [5,1,'咖啡亭圆桌'],[7,1,'水豚泡池'],[27,1,'湖东荷塘'],
  [16,2,'听风露台','sakura_veranda'],[2,2,'听风露台','sakura_veranda'],[15,2,'前庭石板坪','sakura_plaza'],
  [12,2,'听风回廊'],[13,2,'灯笼阁和朱桥'],[28,2,'竹林高架'],
  [3,1,'咖啡亭石台','lake_deck'],[17,1,'咖啡亭石台','lake_deck'],
  [6,1,'花房前石台','lake_plaza'],[11,1,'花房前石台','lake_plaza'],
  [24,2,'听风露台','sakura_veranda'],[4,2,'前庭石板坪','sakura_plaza'],
  [8,1,'溪边石阶'],[9,1,'玻璃花房'],[10,1,'钟塔表盘'],[14,1,'发车台'],
  [23,1,'钟塔屋脊'],[26,1,'花房屋脊'],[25,2,'树冠'],
  [18,1,'左侧石台','lake_deck'],[20,2,'前庭石板坪','sakura_plaza'],[21,1,'左侧石台','lake_deck']
].map(([id,world,area,sharedSlot])=>({id,world,area,slot:sharedSlot??id}));

const lakeParasol={id:2,world:1,area:'左侧石台',slot:'lake_deck'};
const lakeBlossom={id:25,world:1,area:'树冠',slot:'lake_blossom'};

function stationDecorPlace(id,world=2){
  if(id===2&&world===1)return lakeParasol;
  if(id===25&&world===1)return lakeBlossom;
  return places.find(place=>place.id===id);
}

function normalizePlacedDecor(saved,owned){
  const requested=Array.isArray(saved)?saved:owned;
  const ordered=Array.isArray(saved)?places:[...places].sort((a,b)=>b.id-a.id);
  const occupied=new Set(),result=[];
  for(const {id,slot} of ordered){
    if(!owned.includes(id)||!requested.includes(id)||occupied.has(slot))continue;
    occupied.add(slot);result.push(id);
  }
  return result;
}

function decorInSlot(placed,slot){
  return placed.find(id=>stationDecorPlace(id)?.slot===slot);
}

function equippedInSlot(profile,slot){
  if(slot==='lake_blossom')return profile.lakeBlossom?25:undefined;
  return slot==='lake_deck'&&profile.lakeParasol?2:decorInSlot(profile.placedDecor||[],slot);
}

function stationDecorIds(profile,world){
  const selected=(profile.placedDecor||[]).filter(id=>{
    const place=stationDecorPlace(id);
    return place&&(place.world===0||place.world===world);
  });
  if(world===1&&profile.lakeParasol)selected.push(2);
  if(world===1&&profile.lakeBlossom)selected.push(25);
  return selected;
}

function decorAtStation(id,world){
  const place=stationDecorPlace(id,world);
  return Boolean(place&&(place.world===0||place.world===world));
}

module.exports={stationDecorPlace,normalizePlacedDecor,decorInSlot,equippedInSlot,stationDecorIds,decorAtStation};
