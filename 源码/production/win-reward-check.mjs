import assert from 'node:assert/strict';
import {deck,surface} from './game-surface.mjs';
import {wechatHost} from '../src/platform.mjs';
import {releaseConfig} from '../src/release-config.mjs';

const turn=()=>new Promise(resolve=>setImmediate(resolve));

function ads() {
  let rewardClose,rewardError,interstitialClose;
  const shows={rewarded:0,interstitial:0};
  const wx={
    createCanvas:()=>({}),
    createRewardedVideoAd:()=>({
      onClose(fn){rewardClose=fn;},
      onError(fn){rewardError=fn;},
      async load(){},
      async show(){shows.rewarded++;}
    }),
    createInterstitialAd:()=>({
      onClose(fn){interstitialClose=fn;},
      async show(){shows.interstitial++;}
    })
  };
  const host=wechatHost(wx,{}, {rewardedAdUnitId:'test-rewarded',interstitialAdUnitId:'test-interstitial'});
  return {
    host,shows,
    closeReward:isEnded=>rewardClose({isEnded}),
    failReward:()=>rewardError({errMsg:'Test video playback failure'}),
    closeInterstitial:()=>interstitialClose()
  };
}

function boot(host,save={}) {
  const game=surface({...save,kind:'wechat',preferences:{reduce:true},canReward:host.canReward,
    overrides:{reward:host.reward,canInterstitial:host.canInterstitial,interstitial:host.interstitial}});
  game.tick(1510);
  return game;
}

function start(game) {
  game.tap('play');
  if(game.view().panel?.name==='story')game.tap('skip');
  if(game.view().panel?.name==='mechanic')game.tap('mechanicOK');
}

function finish(game,station) {
  assert.equal(game.view().level.id,station);
  for(const id of deck[station-1].route){
    game.tap('car',id);
    game.tick(6000);
  }
  game.until(()=>game.view().panel?.name==='win');
  game.tick(releaseConfig.timing.card+20);
}

const first=ads();
const game=boot(first.host);
const originalTickets=game.view().profile.tickets;
start(game);
finish(game,1);
await turn();
const base=game.view().panel.reward;
assert.ok(base>0);
assert.equal(game.view().profile.tickets,originalTickets+base);
assert.deepEqual(first.shows,{rewarded:0,interstitial:0},'first settlement never autoplays');
assert.ok(game.target('next')&&game.target('home')&&game.target('double'));

game.tap('double');
await turn();
first.closeReward(false);
await turn();
assert.equal(first.shows.rewarded,1);
assert.equal(game.view().profile.tickets,originalTickets+base,'early close leaves the base reward intact');
assert.equal(game.view().profile.adWatchTotal,0);
assert.ok(game.target('next')&&game.target('home')&&game.target('double'));

game.tap('double');
await turn();
const logError=console.error;
try{
  console.error=(tag,detail,...args)=>{
    if(tag!=='[森林巴士站]'||detail?.event!=='ad.reward')logError(tag,detail,...args);
  };
  first.failReward();
}finally{console.error=logError;}
await turn();
assert.equal(first.shows.rewarded,2);
assert.equal(game.view().profile.tickets,originalTickets+base,'playback error leaves the base reward intact');
assert.equal(game.view().profile.adWatchTotal,0);
assert.ok(game.target('next')&&game.target('home')&&game.target('double'));

game.tap('double');
await turn();
assert.equal(await first.host.interstitial(),false,'no interstitial can overlap an active reward');
first.closeReward(true);
first.closeReward(true);
await turn();
assert.equal(first.shows.rewarded,3);
assert.equal(game.view().profile.tickets,originalTickets+2*base,'full playback adds the original amount once');
assert.equal(game.view().profile.adWatchTotal,1);
assert.equal(game.view().panel.double,true);
assert.ok(!game.target('double'));
const snapshot=game.memory.get(releaseConfig.snapshotKey);
assert.equal(snapshot.progress.tickets,originalTickets+2*base);
assert.equal(snapshot.progress.bonuses.s1,0);
assert.equal(snapshot.progress.adWatchTotal,1);

const replay=boot(first.host,{snapshot});
replay.tap('map');
replay.tap('pickLevel',1);
finish(replay,1);
assert.equal(replay.view().panel.reward,0);
assert.ok(!replay.target('double'));
assert.equal(replay.view().profile.tickets,originalTickets+2*base);
assert.deepEqual(first.shows,{rewarded:3,interstitial:0});

const later=ads();
const station=18;
const regular=boot(later.host,{profile:{next:station,cleared:Array.from({length:station-1},(_,idx)=>idx+1)}});
start(regular);
assert.deepEqual(later.shows,{rewarded:0,interstitial:0},'entering an eligible station shows no ad');
finish(regular,station);
await turn();
assert.deepEqual(later.shows,{rewarded:0,interstitial:1},'eligible settlement shows only an interstitial automatically');
assert.equal(await later.host.reward(),false,'no reward can overlap an active interstitial');
later.closeInterstitial();
await turn();
const ticketsBeforeDouble=regular.view().profile.tickets;
const laterBase=regular.view().panel.reward;
regular.tap('double');
await turn();
later.closeReward(true);
await turn();
assert.deepEqual(later.shows,{rewarded:1,interstitial:1});
assert.equal(regular.view().profile.tickets,ticketsBeforeDouble+laterBase);

console.log('WeChat settlement ads OK');
