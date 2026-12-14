import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {activeCars,colors, dispatch, initial, vehicle} from '../src/core.mjs';
import {bus} from '../src/paint-sprites.mjs';
import {applySaveEvent} from '../src/save-economy.mjs';
import {normalizeProfile} from '../src/save-profile.mjs';
import {busSkins,vehicleArtwork,vehicleSkin,wearing} from '../src/skins.mjs';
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
const original=(color,cap,dir)=>load('vehicles/'+cap+'-'+(dir==='left'?'right':dir)+'-'+color+'.webp');
const imageFor=(design,cap,dir)=>design.artwork?load(vehicleArtwork(design,cap,dir)):original(design.color,cap,dir);
const buses=busSkins.filter(d=>d.color);
assert.equal(buses.length,15);
const liveries=new Map();
for(const design of busSkins)for(const color of colors)for(const cap of [2,4,6]){
  for(const [dir,angle] of Object.entries(directions)){
    boardContext.clearRect(0,0,48,48);
    angles.length=0;counts.length=0;pictures.length=0;
    const matched=vehicleSkin(design.id,color);
    const key=vehicleArtwork(matched,cap,dir);
    if(key)artwork.add(key);
    const expected=load(key??'vehicles/'+cap+'-'+(dir==='left'?'right':dir)+'-'+color+'.webp');
    assert.ok(expected,'Missing bus artwork '+[color,cap,dir,design.name].join(' '));
    bus(boardContext,load,{cap,color,dir},24,24,37,39,{equipped:design.id});
    assert.deepEqual(angles,[0,angle],design.id+' direction arrow at small board size');
    assert.deepEqual(counts,[String(cap)],design.id+' seat count at small board size');
    const layers=design.id==='crown'?[expected,load('vehicles/story/joint.webp')]:[expected];
    assert.deepEqual(pictures,layers,'Only the matching passenger color wears the skin, plus the optional emblem');
    if(design.color===color&&!design.artwork){
      const id=[color,cap,dir].join('-'),pixels=()=>Buffer.from(boardContext.getImageData(0,0,48,48).data);
      const marked=pixels();
      boardContext.clearRect(0,0,48,48);
      bus(boardContext,load,{cap,color,dir},24,24,37,39);
      assert.ok(!marked.equals(pixels()),design.name+' visually differs from its original '+id);
      if(liveries.has(id))assert.ok(!marked.equals(liveries.get(id)),id+' distinguishes postal and night designs');
      liveries.set(id,marked);
    }
  }
}
assert.equal(artwork.size,90);
assert.equal(liveries.size,60);
for(const design of buses)for(const cap of [2,4,6]){
  const coach=imageFor(design,cap,'right'), rider=load('cast/'+design.color+'-stand.webp');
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
  const pictures=new Map();
  context.drawImage=(image,...coords)=>{
    pictures.set(image,(pictures.get(image)||0)+1);
    return draw(image,...coords);
  };
  return pictures;
}

const unlocked=busSkins.map(design=>design.id);
function sawDesign(seen,design){
  if(design.artwork)return seen.has(load(vehicleArtwork(design,4,'right')));
  if(design.color)return seen.has(original(design.color,6,'right'));
  return seen.has(load('vehicles/story/joint.webp'))&&
    ['green','purple'].every(color=>seen.has(load('vehicles/story/'+color+'.webp')));
}
function tap(g,action,value){
  const box=g.target(action,value);
  assert.ok(box,[action,value,g.view().panel?.name].join(' '));
  assert.ok(box.x>=0&&box.y>=0&&box.x+box.w<=375&&box.y+box.h<=g.view().stage.h,action+' is on screen');
  g.tap(action,value,'down');g.tap(action,value,'up');
}
function openShop(g){
  g.tick(2100);
  tap(g,'shop','dock');
  tap(g,'shopTab','skins');
}
function testArrival(g,seen,design,first,shot){
  const side=imageFor(design,first.cap,'right');
  assert.equal(first.color,design.color);
  seen.clear();g.tick(60);
  assert.ok(seen.has(imageFor(design,first.cap,first.dir)),design.name+' in the yard');
  if(shot)g.photo('03-关卡-'+design.name);
  tap(g,'car',first.id);
  const moving=kind=>g.view().visual.transit.find(clip=>clip.kind===kind&&clip.id===first.id);
  const incoming=moving('in');
  assert.ok(incoming,design.name+' leaves its parking space');
  g.tick(Math.ceil(incoming.end-g.view().t)+1);
  const parked=()=>g.view().visual.bays.find(bay=>bay?.id===first.id);
  assert.equal(parked()?.load,0,'empty berth arrival '+design.name);
  seen.clear();g.tick(1);
  assert.ok(seen.has(side),design.name+' uses side-view art at berth');
  for(let seat=1;seat<=first.cap;seat++){
    for(let i=0;i<12&&parked()?.load<seat;i++)g.tick(48);
    assert.equal(parked()?.load,seat,design.name+' boarded seat '+seat);
  }
  seen.clear();g.tick(1);
  assert.ok(seen.get(load('cast/'+design.color+'-stand.webp'))>=first.cap,design.name+' visible seated riders');
  if(shot)g.photo('04-满座-'+design.name);
  seen.clear();g.tick(Math.ceil(parked().leaveAt-g.view().t)+2);
  assert.ok(moving('out'),design.name+' departs full');
  assert.ok(seen.has(side),design.name+' retains the skin at departure');
}
function testDrive(g,seen,design){
  const before=structuredClone(g.view().profile);
  const disk=structuredClone(g.memory);
  const writes=[],save=g.host.set;
  g.host.set=function(key,value){writes.push(key);return save.call(this,key,value);};
  const {cap,dir}=g.view().panel;
  const ctx=g.host.canvas.getContext('2d'),draw=ctx.fillText,labels=[];
  ctx.fillText=function(text,...args){labels.push(text);return draw.call(this,text,...args);};
  g.tick();
  ctx.fillText=draw;
  tap(g,'drive');
  const {hand,practice,level,profile}=g.view();
  assert.ok(practice);
  assert.equal(hand?.design.id,design.id);
  assert.ok(wearing(profile.skins.equippedByColor,design.id));
  assert.equal(hand.choices.length,1);
  const first=vehicle(level,hand.choices[0]);
  assert.equal(first.cap,cap,design.name+' trial must use the selected seat count');
  const way={left:'左',right:'右',up:'上',down:'下'}[first.dir];
  assert.ok(labels.some(line=>line.includes('第 '+level.id+' 站')&&line.includes(cap+' 座向'+way)),
    design.name+' trial label must describe its actual station, seat count and direction');
  assert.equal(first.blind??false,false);
  assert.equal(g.view().state.moves,0);
  // Garage exits are active cars but are not included in level.vehicles.
  const options=activeCars(level,g.view().state).filter(car=>g.target('car',car.id));
  assert.deepEqual(options.map(car=>car.id),[first.id]);
  testArrival(g,seen,design,first,false);
  g.until(()=>g.view().panel?.name==='handDone');
  assert.equal(g.view().state.moves,1);
  assert.ok(g.view().state.bays.every(b=>b===null));
  assert.deepEqual(g.memory,disk,design.name+' trial must not change the local save');
  g.tick(240);tap(g,'endDrive');g.tick(210);
  g.host.set=save;
  assert.deepEqual(writes,[],design.name+' trial must not write even a temporary save');
  const v=g.view();
  assert.equal(v.screen,'home');
  assert.deepEqual([v.panel.name,v.panel.id,v.panel.cap,v.panel.dir],['skinPreview',design.id,cap,dir]);
  assert.deepEqual(v.profile,before,design.name+' does not alter the player profile');
  assert.deepEqual(g.memory,disk,'trial preserves the ongoing board, history and backup');
}
const seed=surface({profile:{tickets:252,oneHand:[1,69],skins:{unlocked}}});
seed.tick(1600);seed.tap('play');seed.tap('skip');
seed.tap('car',deck[0].route[0]);seed.tick(4300);
const snapshot=seed.memory.get('snapshot-v1');
assert.equal(snapshot.run.state.moves,1);
const small=surface({width:375,height:667,snapshot});
const shown=observe(small);
openShop(small);
for(const color of colors){
  tap(small,'skinColor',color);shown.clear();small.tick();
  for(const design of busSkins){
    const visible=!design.color||design.color===color;
    assert.equal(Boolean(small.target('previewSkin',design.id)),visible,design.name+' in '+color+' tab');
    if(visible)assert.ok(sawDesign(shown,design),design.name+' catalogue picture');
  }
  if(screenshots)small.photo('01-巴士车皮-'+color);
}
tap(small,'previewSkin','crown');
small.tick(220);
assert.ok(!small.target('drive'),'the badge is an overlay');
assert.equal(small.view().panel.pair,true);
tap(small,'badgePair');shown.clear();small.tick(200);
assert.equal(small.view().panel.pair,false);
for(const color of ['green','purple'])assert.ok(shown.has(original(color,4,'right')));
assert.ok(shown.has(load('vehicles/story/joint.webp')));
tap(small,'badgePair');small.tick(200);
assert.equal(small.view().panel.pair,true);
tap(small,'skinEquip','crown');tap(small,'close');
const expected={all:'crown'};
for(const design of buses){
  tap(small,'skinColor',design.color);
  tap(small,'previewSkin',design.id);
  assert.equal(small.view().panel.name,'skinPreview');
  shown.clear();small.tick(220);
  assert.ok(shown.has(imageFor(design,6,'right')),design.name+' animated detail uses its own game sprite');
  const visited=new Set();
  for(let n=0;n<3;n++){
    visited.add(small.view().panel.id);tap(small,'nextFinish');
    assert.equal(buses.find(d=>d.id===small.view().panel.id).color,design.color);
  }
  assert.equal(visited.size,3);
  assert.equal(small.view().panel.id,design.id);
  if(design.id==='candy')small.photo('compare-yellow');
  for(const cap of [6,2,4]){
    for(const dir of ['right','down','left','up']){
      assert.equal(small.view().panel.cap,cap);
      assert.equal(small.view().panel.dir,dir);
      shown.clear();small.tick();
      const plain=original(design.color,cap,dir);
      assert.ok(shown.has(plain),design.name+' original image');
      if(design.artwork)assert.ok(shown.has(imageFor(design,cap,dir)));
      else assert.ok(shown.get(plain)>=2,'original and decorated versions both use the original sprite');
      tap(small,'compareDir');
    }
    testDrive(small,shown,design);
    tap(small,'compareSeats');
  }
  assert.deepEqual(small.view().profile.skins.equippedByColor,expected,'preview cannot auto-equip');
  tap(small,'skinEquip',design.id);
  expected[design.color]=design.id;
  assert.deepEqual(small.view().profile.skins.equippedByColor,expected,'replace only '+design.color);
  assert.deepEqual(small.memory.get('snapshot-v1').progress.skins.equippedByColor,expected);
  if(screenshots&&design.id==='lights')small.photo('02-猫头鹰车皮详情');
  tap(small,'close');
  assert.equal(small.view().panel.tab,'skins');
  assert.ok(small.target('previewSkin',design.id));
}
tap(small,'skinColor','red');tap(small,'skinEquip','sakura');expected.red='sakura';
tap(small,'skinColor','blue');tap(small,'skinEquip','trail-blue');expected.blue='trail-blue';
tap(small,'skinColor','yellow');tap(small,'skinEquip',expected.yellow);delete expected.yellow;
const restored=surface({snapshot:small.memory.get('snapshot-v1')});
restored.tick(2100);
assert.deepEqual(restored.view().profile.skins.equippedByColor,expected);
assert.deepEqual(restored.view().savedRun.state,snapshot.run.state);
openShop(restored);
tap(restored,'skinEquip','crown');delete expected.all;
assert.deepEqual(restored.view().profile.skins.equippedByColor,expected);
assert.ok(restored.view().profile.skins.unlocked.includes('crown'));
tap(restored,'close');
restored.station(4);
const seenAfterRestart=observe(restored);
restored.tick(160);
for(const car of restored.view().level.vehicles){
  const style=vehicleSkin(restored.view().profile.skins.equippedByColor,car.color);
  const img=style?imageFor(style,car.cap,car.dir):original(car.color,car.cap,car.dir);
  if(!car.blind&&!car.garage)assert.ok(seenAfterRestart.has(img),car.color+' after restart');
}

// A new player can test an unowned late color and defer the fifth-stop choice without losing it.
const novice=surface({profile:{cleared:[1,2,3,4,5],tickets:85}});
const seen=observe(novice);
openShop(novice);
tap(novice,'skinColor','purple');tap(novice,'previewSkin','night-purple');novice.tick(230);
assert.equal(novice.target('skinEquip','night-purple'),undefined);
tap(novice,'compareSeats');tap(novice,'compareDir');
testDrive(novice,seen,buses.find(d=>d.id==='night-purple'));
tap(novice,'close');
for(const color of ['red','blue']){
  const id='trail-'+color;
  tap(novice,'skinColor',color);tap(novice,'previewSkin',id);novice.tick(230);
  tap(novice,'skinEquip',id);novice.tick(230);
  assert.equal(novice.view().panel.name,'chooseTrail');
  assert.deepEqual(novice.view().profile.skins.unlocked,['default']);
  if(color==='red')tap(novice,'close');
  else tap(novice,'claimTrail',id);
  assert.equal(novice.view().panel.name,'skinPreview');
  tap(novice,'close');
}
assert.deepEqual(novice.view().profile.skins,{unlocked:['default','trail-blue'],equippedByColor:{blue:'trail-blue'}});
assert.equal(novice.view().profile.tickets,85);
tap(novice,'skinColor','red');
assert.equal(novice.target('skinEquip','trail-red'),undefined);

// Separately exercise a normal free-play route, without the special trial controls.
for(const design of buses){
  const candidate=deck.find(({level,route})=>{
    if(level.id<9||level.id>90)return false;
    const first=typeof route[0]==='string'?route[0]:route[0]?.id;
    return vehicle(level,first)?.color===design.color&&
      dispatch(level,initial(level),first).events.some(event=>event.type==='leave'&&event.car===first);
  });
  assert.ok(candidate,'Playable route for '+design.name);
  const {level,route}=candidate;
  const first=vehicle(level,typeof route[0]==='string'?route[0]:route[0].id);
  const game=surface({width:390,height:844,profile:{skins:{unlocked,equipped:design.id}}});
  const drawn=observe(game);
  game.tick(2100);game.station(level.id);
  testArrival(game,drawn,design,first,screenshots);
  assert.equal(game.view().level.id,level.id);
}
console.log('15 款车皮、联名徽章、180 组原车对照、确认领取与换装、45 组对应座位试驾及 1 次未解锁试驾、15 次实局逐座上客发车及旧档重启通过。');
