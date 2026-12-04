import assert from 'node:assert/strict';
import {webHost,wechatHost} from '../src/platform.mjs';

function harness(kind){
  const events={},received=[];
  const on=(name,fn)=>{events[name]=fn;};
  const document={defaultView:{addEventListener:on},addEventListener:on};
  const canvas={ownerDocument:document,addEventListener:on,getBoundingClientRect:()=>({left:7,top:11})};
  const wx={createCanvas:()=>canvas,onHide:fn=>on('hide',fn),onShow:fn=>on('show',fn),
    onTouchStart:fn=>on('down',fn),onTouchMove:fn=>on('move',fn),
    onTouchEnd:fn=>on('up',fn),onTouchCancel:fn=>on('cancel',fn)};
  const web=kind==='web';
  const host=web?webHost(canvas,{}):wechatHost(wx,{});
  host.input((...event)=>{received.push(event);});
  host.hidden(()=>{});
  function contact(phase,id,x,y){
    if(web)events['pointer'+phase]({button:0,pointerType:'touch',pointerId:id,isPrimary:id===1,clientX:x+7,clientY:y+11});
    else events[phase]({changedTouches:[{identifier:id,x,y}]});
  }
  return {events,received,contact,hide(){
    if(web){document.hidden=true;events.visibilitychange();document.hidden=false;events.visibilitychange();}
    else{events.hide();events.show();}
  }};
}
for(const kind of ['web','wechat']){
  const {contact,received,events,hide}=harness(kind);
  contact('down',1,100,200);
  contact('down',2,160,200);
  contact('move',2,180,200);
  contact('down',3,10,30);
  contact('move',3,20,25);
  if(kind==='web')events.lostpointercapture({pointerId:3});
  else contact('up',3,20,25);
  contact('up',2,180,200);
  contact('move',1,95,210);
  contact('down',4,220,200);
  contact('up',1,95,210);
  contact('up',4,220,200);
  contact('down',1,73,82);
  contact('up',1,73,82);
  assert.deepEqual(received,[
    [100,200,'down'],[0,0,'cancel'],[130,200,'pinchstart',60],[140,200,'pinchmove',80],
    [140,200,'pinchend',80],[73,82,'down'],[73,82,'up']
  ],kind+' handles changing fingers without synthesizing a tap');
  received.length=0;
  contact('down',1,10,20);contact('down',2,30,20);
  hide();
  contact('up',1,10,20);contact('up',2,30,20);
  contact('down',1,50,60);contact('move',1,54,60);contact('up',1,54,60);
  assert.deepEqual(received.map(item=>item[2]),['down','cancel','pinchstart','cancel','down','move','up']);
}
const native=harness('wechat');
const fingers=[{identifier:4,clientX:15,clientY:50},{identifier:9,clientX:75,clientY:130}];
native.events.down({touches:fingers});
native.events.move({touches:[{...fingers[0],clientX:5},{...fingers[1],clientX:85}]});
native.events.up({touches:[]});
assert.deepEqual(native.received[0],[45,90,'pinchstart',100]);
assert.equal(native.received[1][2],'pinchmove');
assert.equal(native.received[1][3],Math.hypot(80,80));
assert.deepEqual(native.received.map(e=>e[2]),['pinchstart','pinchmove','pinchend']);
console.log('网页与微信双指中心、间距、第三指、抬指吞点、后台取消和微信批量触点通过。');
