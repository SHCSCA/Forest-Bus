import assert from 'node:assert/strict';
import {surface,deck} from './game-surface.mjs';
import {solve} from '../src/generator.mjs';
import {dayKey} from '../src/game-date.mjs';
import {readShareCard} from '../src/share-cards.mjs';
import {releaseConfig} from '../src/release-config.mjs';

function launch(query,options={}){
  let menu,receive,sent;
  const g=surface({...options,kind:'wechat',overrides:{
    setupSharing(make,open){menu=make;receive=open;open(query);},
    share(title,card){sent=card;return true;}
  }});
  g.tick(1510);
  return {...g,menu,receive,send(){g.tap('share');assert.deepEqual(sent,menu());return sent;}};
}
function move(g,id){g.tap('car',id);g.tick(5000);}
function finish(g,route){
  for(const step of route)move(g,typeof step==='string'?step:step.id);
  g.until(()=>g.view().panel?.name==='win');
  g.tick(releaseConfig.timing.card+20);
}
function checkJourneyButton(g){
  assert.ok(g.target('play').y<g.target('map').y);
  assert.ok(g.target('home')&&!g.target('next')&&!g.target('double'));
  g.tap('play');
  assert.equal(g.view().practice,false);
}

const realNow=Date.now;
let now=Date.parse('2026-12-14T15:59:00Z');
Date.now=()=>now;
try{
  const sender=launch(null,{profile:{next:34,cleared:Array.from({length:33},(_,i)=>i+1)}});
  sender.tap('challengeHub');sender.tap('daily');
  assert.equal(sender.view().panel.name,'dailyIntro');
  sender.tap('dailyStart');
  const board=structuredClone(sender.view().level),route=solve(board).route;
  const original=sender.menu();
  assert.equal(sender.view().timer.remaining,180000);
  const query=Object.fromEntries(new URLSearchParams(original.query));
  assert.deepEqual(query,{from:'daily',day:dayKey(),v:'1'});
  now+=120000;
  assert.notEqual(query.day,dayKey());
  finish(sender,route);
  assert.ok(sender.view().panel.reward>0);
  assert.deepEqual(sender.send(),original);
  sender.tap('home');
  assert.equal(sender.menu().query,'from=station&stop=33');

  const g=launch(null,{profile:{next:2,cleared:[1],tickets:37}});
  g.tap('play');
  move(g,deck[1].route[0]);
  const before=structuredClone(g.view().state),balance=structuredClone(g.view().profile);
  g.receive(query);g.tick();
  assert.deepEqual(g.view().level,board);
  assert.ok(g.view().practice);
  assert.equal(g.view().timer,null);
  move(g,route[0].id);
  g.tap('pause');g.tap('restart');g.tick(330);g.tap('restartYes');
  assert.equal(g.view().state.moves,0);
  assert.deepEqual(g.view().level,board);
  assert.equal(g.view().timer,null);
  finish(g,route);
  assert.deepEqual(g.send(),original);
  assert.equal(g.view().panel.reward,0);
  assert.deepEqual(g.view().profile,balance);
  assert.deepEqual(g.memory.get(releaseConfig.snapshotKey).run.state,before);
  checkJourneyButton(g);
  assert.equal(g.view().level.id,2);
  assert.deepEqual(g.view().state,before);

  const cold=launch(query);
  assert.deepEqual(cold.view().level,board);
  assert.equal(cold.view().timer,null);
  const station=launch({from:'station',stop:'2'});
  finish(station,deck[1].route);
  const pk=Object.fromEntries(new URLSearchParams(station.send().query));
  assert.equal(pk.pk,'1');
  checkJourneyButton(station);
  assert.equal(station.view().level.id,1);
  const challenger=launch(pk);
  finish(challenger,deck[1].route);
  assert.ok(challenger.view().panel.comparison);
  checkJourneyButton(challenger);
  assert.equal(challenger.view().level.id,1);

  for(const invalid of [{v:'2'},{v:undefined},{day:'2026-02-29'},{day:'2026-12-16'},
    {day:'2026-1-2'},{day:null},{day:undefined},{pk:'1'},{stop:'2'},{memory:'5'}]){
    assert.equal(readShareCard({...query,...invalid},[[5]],deck.map(row=>row.level)),null);
  }
  assert.equal(launch({...query,v:'9'}).view().screen,'home');
}finally{
  Date.now=realNow;
}
console.log('Daily card identity, free replay, main save, station and PK return paths OK');
