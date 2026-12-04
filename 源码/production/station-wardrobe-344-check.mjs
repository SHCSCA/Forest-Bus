import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {surface,media} from './game-surface.mjs';
import {decorFocusTarget,decorShelf,drawPlacedDecor} from '../src/decor-scene.mjs';
import {equippedInSlot,stationDecorIds,stationDecorPlace} from '../src/station-decor.mjs';
import {normalizeProfile} from '../src/save-profile.mjs';
import {applySaveEvent} from '../src/save-economy.mjs';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const ids=n=>Array.from({length:n},(_,i)=>i+1);
const lake=[1,2,3,5,6,7,8,9,10,11,14,17,18,19,21,22,23,25,26,27];
const sakura=[2,4,12,13,15,16,20,24,25,28];
const ownedAll=ids(28);
const expected=[lake,sakura];
const day=(profile,preferences={})=>surface({width:390,height:844,profile,
  preferences:{dialectPromptSeen:true,haptics:false,...preferences},overrides:{cacheCanvas:createCanvas}});

function verifyShelf(game,world){
  game.tap('shop');
  game.photo(world===1?'lake-shelf':'sakura-shelf');
  const shown=[];
  for(let page=0;page<expected[world-1].length/5;page++){
    const rows=ownedAll.filter(id=>game.target('previewDecor',id));
    assert.equal(rows.length,5);
    shown.push(...rows);
    if(game.target('shopPage',1))game.tap('shopPage',1);
  }
  assert.deepEqual(shown,expected[world-1]);
  game.tap('close');
}

for(const world of [1,2]){
  assert.deepEqual(decorShelf(world).map(item=>item.id),expected[world-1]);
  const game=day({cleared:ids(world===1?10:100),tickets:5000,activeWorld:world});
  game.tick(2100);verifyShelf(game,world);
}

const migrated=normalizeProfile({owned:ownedAll,cleared:ids(100)});
assert.deepEqual([equippedInSlot(migrated,'lake_deck'),equippedInSlot(migrated,'sakura_veranda'),
  equippedInSlot(migrated,'sakura_plaza'),equippedInSlot(migrated,'lake_plaza')],[22,24,20,11]);
assert.deepEqual(normalizeProfile({owned:ownedAll,placedDecor:[],lakeParasol:false,lakeBlossom:false}).placedDecor,[]);
const old=normalizeProfile({owned:[1,2,5,18,25],placedDecor:[1,2,5,25],cleared:ids(100)});
assert.ok(stationDecorIds(old,1).includes(2)&&stationDecorIds(old,2).includes(2));
assert.ok(stationDecorIds(old,1).includes(25)&&stationDecorIds(old,2).includes(25));
assert.ok(applySaveEvent(old,{kind:'placeDecor',id:2,placed:false}).ok);
assert.equal(stationDecorIds(old,1).includes(2),false);
assert.equal(stationDecorIds(old,2).includes(2),true);
assert.ok(applySaveEvent(old,{kind:'placeDecor',id:25,placed:false}).ok);
assert.equal(stationDecorIds(old,2).includes(25),true);
assert.equal(applySaveEvent(old,{kind:'decor',id:12}).ok,false);
assert.ok(stationDecorIds(normalizeProfile({owned:[18],placedDecor:[]}),1).includes(18));

const canvas=createCanvas(560,315),ctx=canvas.getContext('2d');
const projection={x:x=>x/4,y:y=>y/4,scale:.25};
for(const world of [1,2])for(const id of expected[world-1]){
  const profile=normalizeProfile({owned:[id],activeWorld:world,cleared:ids(world===1?10:100)});
  const spot=decorFocusTarget(profile,id,world,false);
  assert.ok(spot,`站点 ${world} 初始地台缺少装扮 ${id}`);
  ctx.clearRect(0,0,560,315);
  drawPlacedDecor(ctx,media.get.bind(media),{profile,t:1200,reduce:true},projection,world);
  assert.ok(ctx.getImageData(0,0,560,315).data.some((v,i)=>i%4===3&&v>30),`装扮 ${id} 没有落地像素`);
  const site=stationDecorPlace(id,world);
  assert.equal(equippedInSlot(profile,site.slot),id);
}

const player=day({owned:[1,2,5],placedDecor:[1,5],lakeParasol:true,cleared:ids(10),tickets:1800});
player.tick(2200);player.photo('lake-11-home');player.tap('shop');player.photo('lake-11-shop');
for(const id of [1,2,5]){
  player.tap('locateDecor',id);player.idle(700);
  assert.equal(player.view().decorVisit.id,id);assert.equal(player.view().homeCamera.zoom,2.3);
  player.photo('lake-11-found-'+id);player.tap('returnDecor');assert.equal(player.view().panel.page,0);
}
player.tap('shopPage',1);
for(const id of [7,10]){
  player.tap('previewDecor',id);const before=player.view().profile.tickets;
  player.tap('purchase',id);assert.equal(player.view().panel,null);assert.ok(player.view().profile.tickets<before);
  player.idle(670);assert.equal(player.view().decorVisit.id,id);player.tap('returnDecor');assert.equal(player.view().panel.page,1);
}
player.tap('shopPage',1);player.tap('previewDecor',18);player.idle(250);player.photo('lake-confirm-replace');
player.tap('purchase',18);player.idle(670);player.photo('lake-found-18');
let profile=player.view().profile;
assert.equal(equippedInSlot(profile,'lake_deck'),18);
assert.ok(profile.owned.includes(2));assert.equal(profile.lakeParasol,false);
player.tap('returnDecor');player.tap('previewDecor',21);player.tap('purchase',21);player.idle(680);
assert.equal(equippedInSlot(player.view().profile,'lake_deck'),21);
player.point(185,410,'down');player.point(203,435,'move');player.point(203,435,'up');
assert.equal(player.view().decorVisit,null);assert.equal(player.target('returnDecor'),undefined);

const reduced=day({owned:[2],cleared:ids(100),activeWorld:2},{reduce:true});
reduced.tick(2200);reduced.tap('shop');reduced.tap('locateDecor',2);
assert.equal(reduced.view().homeCamera.zoom,2.3);reduced.photo('sakura-found-2-reduce');
reduced.idle(2630);assert.equal(reduced.view().decorVisit,null);
const full=day({owned:ownedAll,placedDecor:[1,2,5,7,10,12,13,20,27,28],lakeParasol:true,
  cleared:ids(200),builtLandmarks:{world1:ids(10),world2:ids(10)}});
full.tick(2200);full.photo('lake-full-home');full.tap('shop');full.tap('locateDecor',2);full.idle(710);full.photo('lake-full-found-2');
full.tap('worldSelect',2);full.idle(340);full.photo('sakura-full-home');verifyShelf(full,2);

console.log('双站 20 / 10 件过滤，全部装扮早期真实像素，旧存档、跨站独立摆放、直接兑换定位与返回、减少动态通过。');
