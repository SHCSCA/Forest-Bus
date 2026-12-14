import assert from 'node:assert/strict';
import {calcPanoramaRect} from '../src/panorama.mjs';
import {createGameClub} from '../src/wechat-services.mjs';
import {homeHud} from '../src/home-hud.mjs';
import {surface,media,debounce,createCanvas} from './game-surface.mjs';

const cleared=Array.from({length:200},(_,i)=>i+1);
const owned=Array.from({length:28},(_,i)=>i+1);
const landmarks=Array.from({length:10},(_,i)=>i+1);
const full={next:200,tickets:360,cleared,owned,adWatchTotal:15,
  builtLandmarks:{world1:landmarks,world2:landmarks}};
const nav=['worldPanel','shop','diary','rank'];
const sides=['map','daily','guide','gameClub'];
const decor=new Set(owned.map(id=>media.get('decor/'+String(id).padStart(2,'0')+'.webp')));
const sceneFor={lake:{red:'lake-bell',blue:'lake-cup',yellow:'lake-boat'},
  sakura:{red:'sakura-lamp',blue:'sakura-firefly',yellow:'sakura-chime'}};
const landmarkTiles=new Set([...media].filter(([key])=>key.startsWith('worlds/slots/')).map(([,image])=>image));
const coverage=[];

for(const [width,height,kind,viewport] of [
  [375,667,'web',{}],
  [375,667,'wechat',{safeArea:{top:20,bottom:667},menu:{left:278,bottom:56}}],
  [390,844,'wechat',{safeArea:{top:47,bottom:810},menu:{left:291,bottom:75}}],
  [360,800,'wechat',{safeArea:{top:28,bottom:779},menu:{left:267,bottom:63}}]
]){
  const club=[];
  const g=surface({width,height,kind,viewport,profile:full,overrides:{cacheCanvas:createCanvas,gameClub:box=>club.push(box)}});
  const c=g.host.canvas.getContext('2d'),draw=c.drawImage.bind(c);
  const used=[];
  c.drawImage=(image,...args)=>{used.push({image,args});return draw(image,...args);};
  g.tick(2750);await debounce();g.tick(17);
  const {stage}=g.view(),sub=g.target('worldSelect',1),play=g.target('play');
  const clearArea=(play.y-sub.y-sub.h)/stage.h;
  assert.ok(clearArea>=.70,`${kind} ${width}×${height} clear view ${clearArea}`);
  assert.equal(2*sub.w,186);assert.equal(sub.h,26);
  assert.equal(play.h,42);assert.equal(play.w,221);
  const [build,shop,journal,rank]=nav.map(action=>g.target(action,'dock'));
  assert.equal(build.y,play.y+play.h+6);
  assert.equal(build.h,48);
  assert.ok([shop,journal,rank].every(item=>item.y===build.y&&item.h===build.h));
  const [map,daily,guide,gameClub]=sides.map(action=>g.target(action,'side'));
  const hand=g.target('handBook','side');
  assert.ok(map.x+map.w<=62);
  assert.ok([guide,gameClub].every(box=>box.x>=313));
  assert.ok([map,guide,gameClub].every(box=>box.h===44&&box.w===44));
  assert.equal(map.y,guide.y);assert.ok(Math.abs(gameClub.y-guide.y-58)<1e-9);
  assert.ok([daily,hand].every(b=>b.w===60&&b.h===62&&b.x>=0&&b.x+b.w<=66));
  assert.ok(daily.y>=map.y+map.h+8&&hand.y>=daily.y+daily.h+7&&hand.y+hand.h<play.y);
  assert.ok(g.target('map','stars')&&g.target('shop','tickets'));
  assert.equal(g.target('skinPanel'),undefined);
  assert.equal(g.target('previewDecor'),undefined);
  assert.equal(g.target('decofx'),undefined);
  assert.equal(g.target('worldBuild'),undefined);
  if(kind==='wechat'){
    const bounds=club.at(-1);
    assert.equal(bounds.top,Math.round(stage.y+gameClub.y*stage.scale));
    assert.equal(bounds.left,Math.round(stage.x+gameClub.x*stage.scale));
    assert.equal(bounds.height,Math.round(gameClub.h*stage.scale));
    assert.equal(bounds.width,bounds.height);
    assert.ok(g.target('settings').x+g.target('settings').w<stage.capLeft);
  }

  const aspect=station=>{
    used.length=0;g.tick(16);
    const view=g.view(),projection=view.homeProjection;
    const base='worlds/'+station+(view.homeCamera.zoom<=1.08?'-overview.webp':'-finished.webp'),image=media.get(base);
    const call=used.find(row=>row.image===image);
    assert.ok(call,base+' must be drawn');
    const [sx,sy,sw,sh,x,y,w,h]=call.args;
    assert.ok(sw<=image.width&&Math.abs(sx*2+sw-image.width)<1e-7,'center registered original art');
    assert.equal(sy,0);assert.equal(sh,image.height);
    assert.equal(y,0);assert.equal(h,projection.worldH);
    assert.ok(Math.abs(w/sw-h/sh)<1e-8,'original art remains proportional');
    assert.ok(!used.some(({image})=>decor.has(image)));
    assert.ok(!used.some(({image})=>landmarkTiles.has(image)),'the finished painting supplies its own landmarks');
    const frame=view.stationVista.frame;
    assert.deepEqual(frame.actors.map(a=>a.color).sort(),['blue','red','yellow']);
    for(const actor of frame.actors){
      const center=projection.x(actor.x),ry=projection.top+projection.y(actor.y-actor.h*.52);
      if(center<0||center>375)continue;
      const id=sceneFor[station][actor.color];
      assert.ok(g.target('stationScene',id),id+' must accept a scene tap');
      assert.ok(ry>0&&ry<stage.h);
    }
    return x;
  };
  assert.equal(g.view().homeCamera.zoom,1);
  const firstX=aspect('lake');
  const lake=g.view(),projection=lake.homeProjection;
  assert.ok(Math.abs(projection.x(0))<1e-6&&Math.abs(projection.x(2240)-375)<1e-6);
  const rabbit=lake.stationVista.frame.actors.find(actor=>actor.color==='yellow');
  assert.ok(projection.x(rabbit.x)>0&&projection.x(rabbit.x)<375);
  g.point(projection.x(rabbit.x),projection.top+projection.y(rabbit.y-rabbit.h*.52));g.tick(16);
  assert.equal(g.view().stationVista.frame.activeId,'lake-boat','tap the rabbit in the finished painting');
  g.idle(700);
  assert.equal(g.view().homeCamera.zoom,2.3);
  g.photo(`${width}x${height}-湖畔近景`);
  g.point(300,350,'down');g.tick(37);g.point(70,350,'move');assert.equal(club.at(-1),null);
  g.point(70,350,'up');assert.ok(club.at(-1));
  assert.ok(aspect('lake')<firstX-180);
  g.tap('homeZoom');g.idle(600);assert.equal(g.view().homeCamera.zoom,1);
  g.photo(`${width}x${height}-湖畔完工`);
  const rect=calcPanoramaRect(stage,media.get('worlds/lake-dawn-base.webp'));
  assert.ok(rect.worldW>stage.width/stage.scale&&rect.maxScrollX>100);
  g.tap('worldSelect',2);
  assert.equal(g.view().profile.activeWorld,2);
  aspect('sakura');g.photo(`${width}x${height}-樱川完工`);
  g.tap('worldShowcase');g.tick(130);assert.equal(g.view().homeShowcase,true);assert.equal(club.at(-1),null);
  assert.equal(g.target('play'),undefined);
  assert.ok(g.target('worldPoster'));
  g.tap('worldExitShowcase');g.tap('guide','side');
  assert.equal(g.view().panel.name,'guide');assert.equal(club.at(-1),null);g.tap('close');
  g.tap('shop','dock');
  assert.equal(g.view().panel.tab,'decor');
  assert.deepEqual(g.view().profile.owned,owned);
  g.tap('shopTab','skins');assert.equal(g.view().panel.tab,'skins');
  g.tap('skinColor','yellow');
  assert.ok(g.target('previewSkin','trail-yellow')&&g.target('previewSkin','night-yellow'));
  g.tap('skinEquip','candy');assert.equal(g.view().profile.skins.equippedByColor.yellow,'candy');
  g.photo(`${width}x${height}-巴士车皮`);
  g.tap('shopTab','supplies');assert.ok(g.target('exchange'));
  g.tap('close');g.tap('coffeePanel');assert.equal(g.view().panel.name,'coffee');
  coverage.push(`${kind} ${width}×${height} ${(100*clearArea).toFixed(1)}%`);
}

const fresh=surface();fresh.tick(1510);
assert.equal(fresh.target('worldShowcase'),undefined);
assert.equal(fresh.target('previewDecor'),undefined);
fresh.tap('worldSelect',2);assert.equal(fresh.view().profile.activeWorld,1);
fresh.tap('gameClub','side');assert.match(fresh.view().toast,/微信小游戏/);
fresh.photo('375x667-新账号湖畔');
const calls=[];
const button={style:{},show:()=>calls.push('show'),hide:()=>calls.push('hide')};
const open=createGameClub({createGameClubButton:opts=>{Object.assign(button.style,opts.style);calls.push('create');return button;}});
const bounds={left:317,top:142,width:44,height:44};
open(bounds);open(bounds);assert.deepEqual(calls,['create']);assert.equal(button.style.borderRadius,22);
open({...bounds,left:308});assert.equal(button.style.left,308);assert.deepEqual(calls,['create']);
open(null);open(null);assert.deepEqual(calls,['create','hide']);
open({...bounds,top:151});assert.equal(button.style.top,151);assert.equal(calls.at(-1),'show');

const Canvas=fresh.host.canvas.constructor,stageView=fresh.view();
const direct=new Canvas(375,667).getContext('2d'),cached=new Canvas(375,667).getContext('2d');
const artSurfaces=[];
const cacheCanvas=(w,h)=>{const img=new Canvas(w,h);artSurfaces.push(img);return img;};
let composites=0;const composite=cached.drawImage.bind(cached);
cached.drawImage=(...args)=>{composites++;return composite(...args);};
const repeated={...stageView,hitboxes:[],cacheCanvas};
for(const tickets of [27,315,315]){
  const state={...stageView,profile:{...stageView.profile,tickets},hitboxes:[]};
  direct.clearRect(0,0,375,667);homeHud(direct,state,1);
  repeated.profile=state.profile;repeated.hitboxes=[];
  cached.clearRect(0,0,375,667);homeHud(cached,repeated,1);
  assert.deepEqual(repeated.hitboxes,state.hitboxes);
  assert.deepEqual(cached.getImageData(7,10,360,55).data,direct.getImageData(7,10,360,55).data);
  assert.deepEqual(cached.getImageData(7,555,360,108).data,direct.getImageData(7,555,360,108).data);
}
assert.equal(composites,6);assert.equal(artSurfaces.length,1);assert.ok(artSurfaces[0].height<375);
console.log('首页无拉伸、相机、巡礼、原生游戏圈、四周入口及旧收藏通过。中央净空 '+coverage.join('，'));
