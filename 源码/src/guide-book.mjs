import {mechanicCards} from './tutorial.mjs';
import {supplies} from './catalog.mjs';
import {clamp} from './layout.mjs';
import {rect,label,button,wood,line,oval,arrow,contain} from './paint-kit.mjs';
import {bus,actor} from './paint-sprites.mjs';
import {homeGuideText} from './home-guide.mjs';

const basics=[['看票派车','先看队首的票色，再点同色巴士。'],['看箭腾路','看车顶方向牌，按住看路线，滑开取消。'],['别堵泊位','暂存异色车时，留一个空位接队首。']];
const center={align:'center',bold:true};
function rows(profile){
  return [['车站全景'],['拉近车站',homeGuideText.overview],['拖动与复位',homeGuideText.detail],
    ['一步解谜与车皮'],['解谜入门','只剩一个泊位。看队首和车上空座，选出能三车连发的一步。'],
    ['同色进阶','只比较两辆标记车。用三个泊位、零道具，选能通关的那辆。'],
    ['收集车皮','典藏车可试搭荣誉与联名。荣誉在满载发车时出现，联名保留原拖尾。'],
    ['伙伴专属','每种颜色第 4 款是伙伴车。满 5 心可领，卸下后恢复之前的车皮。'],
    ['稀有度','常见、稀有、典藏都只改外观。座数、车身大小和方向不变。'],
    ['机关图鉴'],...mechanicCards.map(m=>profile.next>=m.id?[m.title,m.rule]:['尚未解锁','第 '+m.id+' 站解锁',m.kind]),
    ['车站道具'],...Object.values(supplies).map(s=>[s.title,s.detail]),['通关评星'],['三星 · 原盘调度','零次使用道具或扩展泊位。'],['二星 · 灵活调度','使用一次道具或扩展泊位。'],['一星 · 平安送达','使用两次及以上，重玩保留最高星。']];
}
export function bookFrame(stage){
  const y=stage.headerY+14,bottom=stage.dock+28;
  return {y,bottom,pinned:y+55,top:y+181,end:bottom-19};
}
export function bookEnd(stage,profile){
  const f=bookFrame(stage);
  return Math.max(0,rows(profile).reduce((n,r)=>n+(r.length===1?32:47),0)-(f.end-f.top)+6);
}
function silhouette(c,kind,x,y){
  c.save();c.translate(x,y);
  const ink='#968b75';
  if(kind==='vip'){oval(c,0,0,8,8,ink);line(c,0,-5,0,0,'#e7dec8',1);line(c,0,0,4,2,'#e7dec8',1);}
  else if(kind==='gate'){line(c,-8,7,-8,-3,ink,3);line(c,-8,-3,9,-3,ink,4);oval(c,-8,-8,3,3,ink);}
  else if(kind==='dual'||kind==='pair'){for(const k of [-5,5]){oval(c,k,-3,3,3,ink);rect(c,k-3.5,1,7,6,2,ink);}}
  else if(kind==='keys'){
    c.beginPath();c.arc(0,-2,4.2,Math.PI,0);c.strokeStyle=ink;c.lineWidth=2.1;c.stroke();
    rect(c,-6,-2,12,9,2,ink);oval(c,0,2,1.1,1.2,'#e7dec8');
  }
  else {rect(c,-10,-6,20,12,3,ink);if(kind!=='garage'){oval(c,-6,6,2.8,2.8,ink);oval(c,6,6,2.8,2.8,ink);}
    if(kind==='blind')label(c,'？',0,-1,9,'#eee4cf',center);}
  c.restore();
}
export function drawBook(c,v){
  const {y,bottom,pinned,top,end}=bookFrame(v.stage);
  wood(c,13,y,349,bottom-y,12);
  label(c,'玩法图鉴',39,y+29,23,'#4d3724',{bold:true,serif:true});
  if(v.screen==='home')button(c,v.hitboxes,'重看操作提示',164,y+14,104,28,'replayHomeGuide',null,'cream');
  button(c,v.hitboxes,'返回',275,y+14,66,28,'close');
  rect(c,32,pinned,302,23,5,'#526d4c');label(c,'基础必读',45,pinned+12,12,'#fff4d6',{bold:true});
  basics.forEach(([title,detail],i)=>{
    const cy=pinned+40+i*28;
    label(c,title,41,cy,12,'#4c3928',{bold:true});
    label(c,detail,105,cy,10.6,'#68543b',{max:222});
    line(c,39,cy+13,330,cy+13,'#cdb991',.7);
  });
  c.save();c.beginPath();c.rect(24,top,326,end-top);c.clip();
  let cy=top-v.panel.scroll;
  for(const [title,detail,locked] of rows(v.profile)){
    if(!detail){rect(c,32,cy+3,302,24,5,'#526d4c');label(c,title,45,cy+15,12,'#fff4d6',{bold:true});cy+=32;continue;}
    rect(c,32,cy+1,302,43,6,locked?'#ddd5c2':'#ffedcc','#b5a27d',.7);
    if(locked)silhouette(c,locked,54,cy+22);
    label(c,title,locked?75:44,cy+13,13,locked?'#736c5e':'#4c3928',{bold:true});
    label(c,detail,locked?75:44,cy+32,11,locked?'#736c5e':'#68543b',{max:278});
    cy+=47;
  }
  c.restore();
  const limit=bookEnd(v.stage,v.profile),h=end-top;
  if(limit){const thumb=h*h/(h+limit);rect(c,341,top,3,h,1,'#dfc8a0');rect(c,341,top+(h-thumb)*clamp(v.panel.scroll/limit),3,thumb,1,'#966f45');}
}
function diagram(c,media,m,cx,y){
  const car=(x,color,cap=4,flags={})=>bus(c,media,{id:'demo',cap,color,dir:'right'},x,y,61,48,{plain:true,...flags});
  const tag=(txt,x)=>label(c,txt,x,y+31,11,'#694d30',center);
  const tile=(x)=>rect(c,x-48,y-35,96,79,7,'#fff4d9','#baa176',1);
  const a=cx-70,b=cx+70;tile(a);tile(b);arrow(c,cx,y,'right',8,'#94754e');
  switch(m.kind){
    case 'double':car(a,'blue',6);tag('六个座位',a);rect(c,b-33,y-16,66,30,2,'#efd0ae','#b74b3f',2);line(c,b,y-16,b,y+14,'#b74b3f',2);tag('占两格',b);break;
    case 'vip':actor(c,media,'red',a,y+16,54);label(c,'◷',a+16,y-12,19,'#b74932',center);tag('五步以内',a);label(c,'＋10 票',b,y,18,'#a66d19',center);tag('额外车票',b);break;
    case 'blind':car(a,'red',4,{hidden:true});tag('盖着帆布',a);car(b,'red');tag('让路见车色',b);break;
    case 'garage':for(const [x,n] of [[a,2],[b,1]]){if(!contain(c,media('scenes/garage.webp'),x-33,y-29,66,47))rect(c,x-29,y-25,58,42,4,'#956941','#58402a');car(x+(n===1?12:0),'yellow',2);tag('待发 '+n+' 辆',x);}break;
    case 'gate':for(const [x,open] of [[a,false],[b,true]]){line(c,x-23,y+12,x-23,y-4,'#75482c',5);line(c,x-23,y-4,x+21,y-(open?25:4),open?'#4c9364':'#c46150',5);oval(c,x-23,y-12,5,5,open?'#599967':'#d34f42');tag(open?'绿灯放行':'红灯等待',x);}break;
    case 'dual':for(const [x,txt] of [[a,'左队'],[b,'右队']]){actor(c,media,x===a?'red':'yellow',x,y+17,49);tag(txt+'优先',x);}break;
    case 'pair':actor(c,media,'blue',a-11,y+16,43);actor(c,media,'blue',a+11,y+16,43);tag('两人同行',a);car(b,'blue',4);tag('至少两个空座',b);break;
    case 'keys':
      car(a,'yellow',2,{keyId:1,plain:false});tag('先派钥匙车',a);
      car(b,'blue',6,{chainId:1,plain:false});tag('解开铁链锁',b);
      break;
  }
}
export function drawMechanic(c,v){
  const m=v.panel.mechanic,y=(v.stage.h-248)/2;
  wood(c,33.5,y,308,248,12);
  label(c,'第 '+m.id+' 站 · 新机关',187.5,y+22,10,'#786440',center);
  label(c,m.title,187.5,y+48,21,'#493321',{...center,serif:true});
  diagram(c,v.media,m,187.5,y+98);
  label(c,m.rule,187.5,y+166,13,'#61472f',{...center,max:274});
  button(c,v.hitboxes,'明白了',94,y+192,187,37,'mechanicOK',null,'main');
}
