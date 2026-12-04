import assert from 'node:assert/strict';
import {homeGuideText} from '../src/home-guide.mjs';

// Called by boot-check with each packaged entry and its own platform storage adapter.
export function checkHomeGuide({mode,canvas,stage,touch,tap,game,advance,reload}){
  const y=stage.h*.47,ctx=canvas.getContext('2d'),fillText=ctx.fillText;
  const displayed=[];
  ctx.fillText=function(text,...args){
    if(Object.values(homeGuideText).includes(text)){
      displayed.push({text,alpha:this.globalAlpha,x:args[0],y:args[1]});
    }
    return fillText.call(this,text,...args);
  };
  const step=()=>game().view().homeGuide;
  const target=(action,value)=>game().targets().find(item=>item.action===action&&(value===undefined||item.value===value));
  function press(action,value){
    const box=target(action,value);
    assert.ok(box,mode+' missing control '+action);
    tap(box.x+box.w/2,box.y+box.h/2);
  }
  function replay(){
    press('guide');assert.equal(game().view().panel.name,'guide');
    press('replayHomeGuide');assert.equal(game().view().panel,null);
    assert.equal(game().view().homeCamera.zoom,1);
    displayed.length=0;
  }
  function waitFor(stepName,limit=1200){
    for(let elapsed=0;elapsed<limit&&step()!==stepName;elapsed+=50)advance(50);
    assert.equal(step(),stepName,mode+' expected tutorial '+stepName);
  }
  function drag(){
    touch('down',1,218,y);touch('move',1,166,y+16);touch('up',1,166,y+16);
  }
  try{
    tap(185,stage.h*.23);drag();
    touch('down',1,100,y);touch('down',2,240,y);
    touch('up',2,240,y);touch('up',1,100,y);
    assert.equal(game().view().homeCamera.zoom,1,'irrelevant gestures must leave the overview');
    advance(730);assert.equal(step(),null);
    advance(100);assert.equal(step(),'overview');
    assert.ok(displayed.some(p=>p.text===homeGuideText.overview));
    advance(4400);assert.equal(step(),'overview');
    advance(180);assert.equal(step(),null);

    press('homeZoom');waitFor('detail');advance(700);
    assert.equal(game().view().homeCamera.zoom,1.35);
    assert.ok(displayed.some(p=>p.text===homeGuideText.detail));
    drag();assert.equal(step(),null);
    press('homeZoom');advance(700);press('worldSelect',2);advance(930);
    assert.equal(game().view().profile.activeWorld,2);
    assert.equal(step(),null);
    press('homeDetail');advance(700);assert.equal(game().view().homeCamera.zoom,2.3);
    assert.equal(step(),null,'switching stations must not repeat either instruction');

    reload();advance(1000);assert.equal(step(),null);
    press('homeDetail');advance(700);assert.equal(step(),null,'restart must retain completed hints');
    press('homeZoom');advance(700);
    press('settings');press('toggle','reduce');press('close');
    assert.equal(game().view().reduce,true);
    replay();waitFor('overview');advance(80);advance(300);
    const intro=displayed.filter(p=>p.text===homeGuideText.overview);
    assert.ok(intro.length>=2);
    assert.ok(intro.every(p=>p.alpha===1&&p.x===intro[0].x&&p.y===intro[0].y),
      'reduced-motion hint must remain fully opaque and stationary');

    // A landmark gesture and a reverse pinch must also work while the hint is present.
    tap(122,y);waitFor('detail');assert.equal(game().view().homeCamera.zoom,2.3);
    touch('down',1,80,y);touch('down',2,280,y);
    touch('move',1,135,y);touch('move',2,210,y);
    touch('up',2,210,y);touch('up',1,135,y);
    assert.equal(step(),null);
    assert.equal(game().view().homeCamera.zoom,1);

    // The second hint expires on its own and a fresh departure remains available.
    replay();press('homeDetail');waitFor('detail');
    advance(3850);assert.equal(step(),'detail');advance(200);assert.equal(step(),null);
    replay();waitFor('overview');press('play');assert.equal(game().view().screen,'game');
    assert.equal(step(),null);
    if(game().view().panel?.name==='story')press('skip');
    if(game().view().panel?.name==='mechanic')press('mechanicOK');
    press('settings');displayed.length=0;press('guide');
    assert.equal(game().view().screen,'game');assert.equal(game().view().panel.name,'guide');
    assert.ok(!target('replayHomeGuide'),'an open level must not be interrupted by a station tutorial');
    for(const line of Object.values(homeGuideText))assert.ok(displayed.some(p=>p.text===line),'missing manual entry '+line);
    console.log(mode+' built entry passed both station hints, mistaken touches, persistence, reduced motion, replay and departure.');
  }finally{ctx.fillText=fillText;}
}
