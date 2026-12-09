import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {colors, dispatch, initial, vehicle} from '../src/core.mjs';
import {bus} from '../src/paint-sprites.mjs';
import {applySaveEvent} from '../src/save-economy.mjs';
import {normalizeProfile} from '../src/save-profile.mjs';
import {busSkins,coachPortrait,vehicleArtwork,vehicleSkin,wearing} from '../src/skins.mjs';
import {deck,media,surface} from './game-surface.mjs';

const legacy={unlocked:['oak','lights'],equippedBody:'oak',equippedTop:'lights'};
const migrated=normalizeProfile({skins:legacy,tickets:54});
assert.deepEqual(migrated.skins.equippedByColor,{blue:'oak'});
assert.deepEqual(migrated.skins.unlocked,['default','oak','lights']);
assert.equal(migrated.tickets,54);
assert.deepEqual(normalizeProfile({skins:{...legacy,equippedBody:'missing'}}).skins.equippedByColor,{purple:'lights'});
assert.deepEqual(normalizeProfile({skins:{...legacy,equipped:''}}).skins.equippedByColor,{});
const badSlots={unlocked:['oak','sakura'],equippedByColor:{red:'oak',blue:'oak',green:'lotus',broken:'sakura'}};
assert.deepEqual(normalizeProfile({skins:badSlots}).skins.equippedByColor,{blue:'oak'});

const buyer=normalizeProfile({tickets:520});
assert.equal(applySaveEvent(buyer,{kind:'skin',mode:'equip',id:'candy'}).ok,false);
assert.equal(applySaveEvent(buyer,{kind:'skin',mode:'buy',id:'candy'}).ok,true);
assert.equal(buyer.tickets,0);
assert.deepEqual(buyer.skins.equippedByColor,{yellow:'candy'});
assert.equal(applySaveEvent(buyer,{kind:'skin',mode:'buy',id:'candy'}).ok,true);
assert.equal(buyer.tickets,0);
assert.equal(applySaveEvent(buyer,{kind:'skin',mode:'equip',id:''}).ok,true);
assert.deepEqual(buyer.skins.equippedByColor,{});
assert.ok(buyer.skins.unlocked.includes('candy'));
assert.equal(applySaveEvent(buyer,{kind:'skin',mode:'buy',id:'lights'}).ok,false);

const screenshots=process.argv[2];
const require=createRequire(import.meta.url);
const paths=[...(require.resolve.paths('@napi-rs/canvas')||[]),process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES].filter(Boolean);
const {createCanvas}=require(require.resolve('@napi-rs/canvas',{paths}));
const boardContext=createCanvas(48,48).getContext('2d');
const rotate=boardContext.rotate.bind(boardContext);
const fillText=boardContext.fillText.bind(boardContext);
const boardDraw=boardContext.drawImage.bind(boardContext);
const angles=[],counts=[],pictures=[];
boardContext.rotate=angle=>{angles.push(angle);rotate(angle);};
boardContext.fillText=(text,...coords)=>{counts.push(text);fillText(text,...coords);};
boardContext.drawImage=(image,...coords)=>{pictures.push(image);boardDraw(image,...coords);};
const directions={up:-Math.PI/2,right:0,down:Math.PI/2,left:Math.PI};
const artwork=new Set();
const load=key=>media.get(key);
for(const design of busSkins)for(const color of colors)for(const cap of [2,4,6]){
  for(const [dir,angle] of Object.entries(directions)){
    angles.length=0;counts.length=0;pictures.length=0;
    const matched=vehicleSkin(design.id,color);
    const key=vehicleArtwork(matched,cap,dir);
    if(key)artwork.add(key);
    const expected=load(key??'vehicles/'+cap+'-'+(dir==='left'?'right':dir)+'-'+color+'.webp');
    assert.ok(expected,'Missing bus artwork '+[color,cap,dir,design.name].join(' '));
    bus(boardContext,load,{cap,color,dir},24,24,37,39,{equipped:design.id});
    assert.deepEqual(angles,[0,angle],design.id+' direction arrow at small board size');
    assert.deepEqual(counts,[String(cap)],design.id+' seat count at small board size');
    assert.deepEqual(pictures,[expected],'Only the matching passenger color wears the skin');
  }
}
assert.equal(artwork.size,45);
for(const design of busSkins.filter(skin=>skin.color))for(const cap of [2,4,6]){
  const coach=load(vehicleArtwork(design,cap,'right')), rider=load('cast/'+design.color+'-stand.webp');
  for(let count=0;count<=cap;count++){
    pictures.length=0;
    bus(boardContext,load,{cap,color:design.color,dir:'right'},24,24,46,44,
      {equipped:design.id,load:count,doorOpen:count===cap?0:.8});
    assert.equal(pictures[0],coach);
    assert.equal(pictures.filter(picture=>picture===rider).length,count,'One visible head per seated passenger');
    assert.equal(pictures.filter(picture=>picture===coach).length,count===cap?1:cap===6?3:2,
      'An open door uses a sliding copy of the source panels');
  }
}

function observe(game) {
  const context=game.host.canvas.getContext('2d');
  const draw=context.drawImage.bind(context);
  const pictures=new Set();
  context.drawImage=(image,...coords)=>{
    pictures.add(image);
    return draw(image,...coords);
  };
  return pictures;
}

const unlocked=busSkins.map(design=>design.id);
function sawDesign(seen,design){
  if(design.artwork)return seen.has(load(coachPortrait(design)));
  return ['green','purple'].every(color=>seen.has(load('vehicles/4-right-'+color+'.webp')));
}
const small=surface({width:375,height:667,profile:{skins:{unlocked}}});
const shown=observe(small);
small.tick(2100);
small.tap('shop','dock');
small.tap('shopTab','skins');
shown.clear();
small.tick();
assert.ok(busSkins.every(design=>sawDesign(shown,design)), 'All six catalogue images are drawn');
if(screenshots)small.photo('01-六款车皮');

for(const design of busSkins){
  small.tap('previewSkin',design.id);
  assert.equal(small.view().panel.name,'skinPreview');
  shown.clear();
  small.tick(220);
  assert.ok(sawDesign(shown,design),design.name+' detail uses its own image');
  small.tap('skinEquip',design.id);
  assert.ok(wearing(small.view().profile.skins.equippedByColor,design.id));
  if(screenshots&&design.id==='lights')small.photo('02-猫头鹰车皮详情');
  small.tap('close');
  assert.equal(small.view().panel.tab,'skins');
  assert.ok(small.target('previewSkin',design.id));
}
small.tap('skinEquip','crown');
const five=Object.fromEntries(busSkins.filter(skin=>skin.color).map(skin=>[skin.color,skin.id]));
assert.deepEqual(small.view().profile.skins.equippedByColor,five);
assert.deepEqual(small.memory.get('snapshot-v1').progress.skins.equippedByColor,five);
small.tap('skinEquip','candy');
const restored=surface({snapshot:small.memory.get('snapshot-v1')});
restored.tick(2100);
for(const design of busSkins.filter(skin=>skin.color)){
  const worn=vehicleSkin(restored.view().profile.skins.equippedByColor,design.color);
  assert.equal(worn?.id??'',design.id==='candy'?'':design.id);
}
restored.station(4);
const seenAfterRestart=observe(restored);
restored.tick(160);
for(const car of restored.view().level.vehicles){
  const style=vehicleSkin(restored.view().profile.skins.equippedByColor,car.color);
  const key=vehicleArtwork(style,car.cap,car.dir)??'vehicles/'+car.cap+'-'+(car.dir==='left'?'right':car.dir)+'-'+car.color+'.webp';
  if(!car.blind&&!car.garage)assert.ok(seenAfterRestart.has(load(key)),key);
}
assert.ok(small.memory.get('snapshot-v1').progress.skins.unlocked.includes('crown'));

for(const [index,design] of busSkins.filter(skin=>skin.color).entries()){
  const candidate=deck.find(({level,route})=>{
    if(level.id<9||level.id>90)return false;
    const first=typeof route[0]==='string'?route[0]:route[0]?.id;
    return vehicle(level,first)?.color===design.color&&
      dispatch(level,initial(level),first).events.some(event=>event.type==='leave'&&event.car===first);
  });
  assert.ok(candidate,'Playable route for '+design.name);
  const {level,route}=candidate;
  const first=vehicle(level,typeof route[0]==='string'?route[0]:route[0].id);
  const side=load(vehicleArtwork(design,first.cap,'right'));
  const game=surface({width:390,height:844,profile:{skins:{unlocked,equipped:design.id}}});
  const drawn=observe(game);
  game.tick(2100);
  game.station(level.id);
  drawn.clear();
  game.tick(220);
  assert.ok(drawn.has(load(vehicleArtwork(design,first.cap,first.dir))),design.name+' appears on the board');
  if(screenshots)game.photo('03-关卡-'+(index+1)+'-'+design.name);
  game.tap('car',first.id);
  const parked=()=>game.view().visual.bays.find(bay=>bay?.id===first.id);
  game.until(()=>parked()?.load===0);
  drawn.clear();
  game.tick(1);
  assert.ok(drawn.has(side),design.name+' uses side-view art at the berth');
  game.until(()=>parked()?.load===first.cap);
  drawn.clear();
  game.tick(1);
  assert.ok(drawn.has(load('cast/'+design.color+'-stand.webp')),design.name+' shows boarded riders');
  if(screenshots)game.photo('04-满座-'+(index+1)+'-'+design.name);
  drawn.clear();
  game.until(()=>game.view().visual.transit.some(clip=>clip.kind==='out'&&clip.id===first.id));
  assert.ok(drawn.has(side),design.name+' retains its artwork during departure');
  assert.equal(game.view().level.id,level.id);
}
console.log('45 张分色车型、2／4／6 座、四方向、真实入座与开关门、五款实局发车、六款商店和旧存档通过');
