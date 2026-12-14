import assert from 'node:assert/strict';
import {surface,deck,settled} from './game-surface.mjs';
import {oneHandPuzzle} from '../src/one-hand.mjs';
import {releaseConfig} from '../src/release-config.mjs';
import {applySaveEvent} from '../src/save-economy.mjs';

const key=releaseConfig.snapshotKey,levels=deck.map(row=>row.level),realNow=Date.now;
let at=Date.parse('2026-12-14T23:59:30+08:00'),shares=0,ads=0;
const ad=async()=>{ads++;return false;};
function launch(options={},card){
  let menu,payload;
  const game=surface({kind:'wechat',...options,overrides:{
    setupSharing(make,receive){menu=make;if(card)receive(card);},
    share(title,data){shares++;payload=data;return true;},
    reward:ad,canInterstitial:true,interstitial:ad
  }});
  game.tick(1510);
  function share(){
    const before=structuredClone(game.view().profile),n=shares;
    game.tap('share');
    assert.equal(shares,n+1);
    assert.deepEqual(payload,menu());
    assert.equal(payload.query,'from=hand&puzzle='+game.view().hand.id+'&v=1');
    // 打开系统面板再回到前台无法证明转发成功，不能扣资格或触发奖励。
    game.visibility(true);game.tick(8000);game.visibility(false);game.tick();
    assert.deepEqual(game.view().profile,before);
    return Object.fromEntries(new URLSearchParams(payload.query));
  }
  return {...game,share};
}
function saved(g){
  const snapshot=g.memory.get(key);
  assert.ok(snapshot?.check);
  assert.deepEqual(snapshot,g.memory.get(key+'-backup'));
  return structuredClone(snapshot);
}
function answer(g,correct=true){
  const puzzle=oneHandPuzzle(levels,g.view().hand.id);
  g.tap('car',correct?puzzle.answer:puzzle.choices.find(id=>id!==puzzle.answer));
  g.tick(16000);g.tick(320);
  assert.ok(settled(g));
  assert.equal(g.view().panel?.name,'handDone');
  assert.equal(g.view().hand.outcome.correct,correct);
}
function choose(g){
  assert.ok(g.target('handGift'),'答对后应提供未领取的今日补给');
  g.tap('handGift');g.tick(350);
  assert.equal(g.view().panel?.name,'handGift');
  assert.ok(!g.target('share'),'领奖面板不应把分享操作与领奖混在一起');
}
function take(g,kind,day){
  const before=structuredClone(g.view().profile),n=shares;
  g.tap('takeGift',kind);g.tick(350);
  assert.equal(g.view().panel?.name,'handDone');
  assert.ok(!g.target('handGift')&&!g.target('takeGift'));
  assert.equal(shares,n,'补给无需转发即可领取');
  if(kind==='coffee')before.energy.count++;
  else before.supplies[kind]++;
  before.giftDay=day;
  assert.deepEqual(g.view().profile,before);
  const snapshot=saved(g);
  assert.deepEqual(snapshot.progress,before);
  return snapshot;
}

Date.now=()=>at;
try{
  // 从正在进行的主线切入本地题库。故意用尚无礼包日期的旧式档案。
  const home=launch({profile:{next:2,cleared:[1],streak:4,tickets:123,supplies:{bay:1,undo:2},
    energy:{count:2,updatedAt:at}}});
  home.tap('play');home.tap('car',deck[1].route[0]);home.tick(6000);
  const board=structuredClone(home.view().state);
  home.visibility(true);
  const previous=saved(home);
  assert.equal(previous.run.state.moves,1);
  const local=launch({snapshot:previous,width:320,height:568});
  local.tap('challengeHub');local.tap('handBook');local.tap('handStart',1);
  answer(local,false);
  assert.ok(!local.target('handGift')&&!local.target('takeGift'));
  assert.deepEqual(saved(local).progress,previous.progress);
  local.tap('handStart',1);answer(local);
  assert.ok(!local.view().profile.giftDay);
  choose(local);
  assert.equal(shares,0);
  const first=take(local,'coffee','2026-12-14');
  assert.deepEqual(first.run,previous.run);
  const card=local.share();
  assert.deepEqual(card,{from:'hand',puzzle:'1',v:'1'});

  // 收卡、打开分享面板、前后台切换和重复答对都不触发补给。
  const receiver=launch({snapshot:first},card);
  assert.equal(receiver.view().hand.id,1);
  assert.deepEqual(receiver.view().profile,first.progress);
  receiver.share();answer(receiver);
  assert.ok(receiver.view().hand.repeat&&!receiver.target('handGift'));
  receiver.tap('handStart');answer(receiver);
  assert.ok(!receiver.target('handGift'),'换题也不能在同一天重复领');
  assert.deepEqual(saved(receiver).progress.supplies,first.progress.supplies);
  assert.deepEqual(saved(receiver).progress.energy,first.progress.energy);

  // 北京时间零点后，昨天答过的题仍可获得今天的补给。
  at+=60000;
  const again=launch({snapshot:saved(receiver),height:812},card);
  assert.equal(again.view().profile.giftDay,'2026-12-14');
  answer(again);assert.ok(again.view().hand.repeat);
  choose(again);
  const second=take(again,'bay','2026-12-15');
  assert.deepEqual(second.run,previous.run);
  again.tap('play');
  assert.equal(again.view().practice,false);
  assert.deepEqual(again.view().state,board);
  const back=launch({snapshot:second},card);
  answer(back);assert.ok(!back.target('handGift'));
  assert.deepEqual(saved(back).progress,second.progress);

  // 新玩家首次通过好友卡进入，咖啡已满可以改领撤回券。
  const fresh=launch({},card);
  assert.equal(fresh.view().coffee.count,5);
  assert.ok(!fresh.view().profile.giftDay);
  fresh.share();answer(fresh);choose(fresh);
  if(fresh.target('takeGift','coffee'))fresh.tap('takeGift','coffee');
  assert.ok(!fresh.view().profile.giftDay);
  assert.equal(fresh.view().coffee.count,5);
  const last=take(fresh,'undo','2026-12-15');
  assert.equal(last.progress.supplies.undo,1);
  assert.equal(last.progress.next,1);
  assert.deepEqual(last.progress.cleared,[]);

  // 即使重放已领取的存档事件或将设备时钟拨回昨天，也不能再得一份。
  const duplicate={kind:'handGift',at,day:'2026-12-15',id:1,item:'bay'};
  const claimed=structuredClone(last.progress);
  assert.ok(applySaveEvent(claimed,duplicate).duplicate);
  assert.deepEqual(claimed,last.progress);
  at-=60000;
  const replay=launch({snapshot:last},card);
  answer(replay);
  assert.ok(!replay.target('handGift'));
  assert.deepEqual(saved(replay).progress,last.progress);

  // 领券窗口挂到次日，不允许用昨天的答案领取今天的补给。
  const overnight=launch({profile:{supplies:{bay:10000}}},card);
  answer(overnight);choose(overnight);
  assert.ok(!overnight.target('takeGift','bay'));
  const prior=saved(overnight);
  at+=60000;
  overnight.tap('takeGift','undo');overnight.tick(350);
  assert.equal(overnight.view().panel?.name,'handDone');
  assert.ok(!overnight.target('handGift'));
  assert.deepEqual(saved(overnight).progress,prior.progress);
  overnight.tap('handStart');answer(overnight);choose(overnight);
  const today=take(overnight,'undo','2026-12-15');
  assert.equal(today.progress.supplies.bay,10000);
  assert.equal(ads,0);
  console.log('一步解谜每日补给通过：错题重试、本地与同题卡、三种奖励、满咖啡和库存、跨日、回拨、重启防重领、主线保留。');
}finally{Date.now=realNow;}
