import {boxCount,totalStars} from './journey.mjs';
import {releaseConfig} from './release-config.mjs';
import {coachConfig} from './coach-config.mjs';
import {memories,memoriesPerPage,supplies} from './catalog.mjs';
import {chapters,pilotFirst,colors} from './core.mjs';
import {clamp,mapEnd,mapNode,width} from './layout.mjs';
import {smooth} from './effects.mjs';
import {inventoryCount,stationStars} from './station.mjs';
import {decorShelf,decorStatus} from './decor-scene.mjs';
import {busSkins,skinStatus,skinRequirement,wearing} from './skins.mjs';
import {skin,line,cream,button,oval,contain,warm,label,art,pictogram,rect,cover,hint,round,forest} from './paint-kit.mjs';
import {bus,headline,actor} from './paint-sprites.mjs';
import {ticket} from './paint-yard.mjs';
import {paradeArt,jointArt} from './coach-parade.mjs';
import {bookHeader,bookButton,ink,inkSoft,leaf} from './book-ui.mjs';
import {supplyIcon} from './supply-art.mjs';
import {homeHearts,partnerCarNames} from './growth-model.mjs';

export function pageTop(c,media,view,name,caption) {
  const {hitboxes,stage}=view;
  const top=stage.headerY,contentTop=top+64;
  headline(c,chapters[view.level?.theme??0],media,0,contentTop);
  c.fillStyle='#f5e4c4e8';c.fillRect(0,0,width,contentTop);
  c.fillStyle='#f7ecd2';c.fillRect(0,contentTop,width,stage.h-contentTop);
  line(c,0,contentTop-1,width,contentTop-1,'#a37a4e',1.1);
  button(c,hitboxes,'返回',16,top,68,34,'close',null,'cream','back');
  label(c,name,width/2,top+16,23,warm,{align:'center',bold:true,serif:true,max:193});
  label(c,caption,width/2,top+43,11.3,'#6b5344',{align:'center',max:298});
  return contentTop;
}
export function pageFooter(c,stage) {
  c.fillStyle='#ead5ad';c.fillRect(0,stage.dock,width,stage.h-stage.dock);
  line(c,0,stage.dock,width,stage.dock,'#c4a47a',1);
  return stage.dock+12;
}
export function mapPage(c,media,v) {
  const {hitboxes,panel,profile,levels,stage,reduce,t}=v;
  const top=stage.mapTop, bottom=stage.mapBottom, h=stage.h;
  c.fillStyle='#cbd19b';c.fillRect(0,0,375,h);
  cover(c,art(c,media,'scenes/route.webp'),0,0,375,h);
  c.save();c.beginPath();c.rect(0,top,375,bottom-top);c.clip();
  const track=[];
  for(let i=1;i<=levels.length;i++){
    const p=mapNode(i),y=top+p.y-panel.scroll;
    if(y<top-106||y>bottom+106)continue;
    track.push({id:i,x:p.x,y});
  }
  for(const {id,x,y} of track) {
    if((id-1)%20!==0&&id!==track[0]?.id)continue;
    const zone=Math.floor((id-1)/20),tints=['#e5c78946','#86cdab38','#739b5e38','#d484623e','#575c8d52','#e6aab35c','#efb4b75e','#c1a0c780','#87b2aa8c','#526e9270'];
    const topY=top+mapNode(zone*20+1).y-39-panel.scroll;
    const endY=(zone+1)*20>=levels.length?bottom+10:top+mapNode((zone+1)*20+1).y-39-panel.scroll;
    c.fillStyle=tints[zone];c.fillRect(0,topY,375,endY-topY);
    if(topY>=top-26&&topY+39<bottom){
      const text='第 '+(zone*20+1)+'–'+((zone+1)*20)+' 站';
      rect(c,12,topY+4,87,20,5,'#f7e6bed9','#a18759',.8);
      label(c,text,54,topY+14,9,warm,{align:'center',bold:true});
    }
  }
  function path(color,w) {
    if(!track.length)return;
    c.beginPath();c.moveTo(track[0].x,track[0].y);
    for(let i=1;i<track.length;i++) {
      const a=track[i-1],b=track[i];
      c.quadraticCurveTo(a.x,(a.y+b.y)/2,(a.x+b.x)/2,(a.y+b.y)/2);
      c.quadraticCurveTo(b.x,(a.y+b.y)/2,b.x,b.y);
    }
    c.lineWidth=w;c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';c.stroke();
  }
  path('#786e48',40);path('#c6a779',36);path('#e6caa0',29);
  for(const {id,x,y} of track) {
    if(y<top+17||y>bottom-19)continue;
    const rule=levels[id-1],active=panel.free||id<=profile.next||profile.cleared.includes(id);
    const complete=profile.cleared.includes(id), isCurrent=id===profile.next;
    const special=id===pilotFirst||id===151||chapters.some(z=>z.first===id);
    oval(c,x,y+1,17,17,'#603e26a8');
    if(id%5===0&&complete)oval(c,x,y,17.5,17.5,'#b96549');
    oval(c,x,y,15.5,15.5,active?(complete?'#4f8857':id%5===0?'#b96549':'#f8df98'):'#dad2b2');
    label(c,id,x,y,11,complete?'#fff5d4':'#433824',{align:'center',bold:true});
    if(complete){const n=profile.stars[id];label(c,'★'.repeat(n)+'☆'.repeat(3-n),x,y+22,11,'#7c4c18',{bold:true,align:'center'});}
    if(!active)pictogram(c,'lock',x,y+17,'#686148',5);
    if(special||isCurrent) {
      const cardX=x<177?x+25:x-111;
      const caption=special?(id===151?'雨季萤火线':id===101?'樱花温泉线':chapters[rule.theme].title):'下一站';
      rect(c,cardX,y-9,86,17,4,'#fff1cf','#a08155',.7);
      label(c,caption,cardX+43,y,8.9,warm,{align:'center',bold:true,max:75});
      if(special){
        const mascot=['red','green','yellow','red','purple'][rule.theme];
        const mx=x+(x<177?-28:28),lift=reduce?0:3*Math.sin(clamp(v.panelAge/230)*Math.PI);
        oval(c,mx,y+1-lift,12,12,'#765236a6');oval(c,mx,y-lift,10.8,10.8,'#f8e6b9');
        actor(c,media,mascot,mx,y+9-lift,23,'stand',x>177);
      }
    }
    if(isCurrent){
      const bx=x<185?x-35:x+36;
      const prior=mapNode(Math.max(1,id-1));
      const u=reduce||id<2?1:smooth(v.panelAge/500);
      const by=y+(prior.y-mapNode(id).y)*(1-u);
      bus(c,media,{cap:2,color:'blue',dir:x<185?'right':'left'},bx+(prior.x-x)*(1-u),by,30,25,{exclusive:true});
    }
    if(active)hitboxes.push({x:x-22,y:y-21,w:44,h:42,action:'pickLevel',value:id});
  }
  c.restore();
  rect(c,0,0,375,top,0,'#f5e5c9ee');
  const titleY=Math.max(stage.headerY+12,stage.capBottom?stage.capBottom+16:0);
  button(c,hitboxes,'',16,titleY-14,34,30,'close',null,'cream','back');
  label(c,'森林路线图',62,titleY,24,'#472f20',{bold:true,serif:true});
  const earned=boxCount(profile)>profile.starBoxes;
  button(c,hitboxes,earned?'领取星箱':'星箱 '+(totalStars(profile)%releaseConfig.starBox.step)+'/'+releaseConfig.starBox.step,244,titleY-14,112,27,'starBox',null,earned?'main':'cream');
  const switches=Math.max(titleY+23,top-76);
  button(c,hitboxes,'主线',16,switches,99,25,'mapMode',false,panel.free?'cream':'main');
  button(c,hitboxes,'自由试玩',125,switches,99,25,'mapMode',true,panel.free?'main':'cream');
  if(levels.length>=pilotFirst)button(c,hitboxes,'连体票',234,switches,124,25,'pilotMap');
  ['森林晨暮线','樱花温泉线','雨季萤火线'].forEach((title,index)=>button(c,hitboxes,title,16+index*116,top-32,110,23,'mapLine',index,'cream'));
  line(c,0,top-2,375,top-2,'#9c774a',1.1);
  rect(c,0,bottom,375,h-bottom,0,'#f5e5c9e8');
  const max=mapEnd(stage,levels.length);
  if(max) {const rail=bottom-top-27;rect(c,365,top+13,3,rail,1.4,'#f0e4bc');rect(c,365,top+13+(rail-36)*clamp(panel.scroll/max),3,36,1.4,'#976941');}
}
export function skinControl(profile,id,friend=false) {
  const status=skinStatus(profile,id);
  if(status.choice)return {label:'免费领取',action:'skinEquip',kind:'hot'};
  if(!friend&&wearing(profile.skins.equippedByColor,id))return {label:'卸下',action:'skinEquip',kind:'main'};
  if(status.available)return {label:'穿戴',action:'skinEquip',kind:'cream'};
  if(status.price&&profile.tickets>=status.price)return {label:status.price+' 票',action:'skinBuy',kind:'cream'};
  return {label:status.price?status.price+' 票':'待解锁',action:null,kind:'silent'};
}

export function drawSkinArtwork(c,media,design,x,y,w,h,ms,model) {
  rect(c,x,y,w,h,7,design.tint);
  if(design.id==='crown')return jointArt(c,media,x,y,w,h,ms,model?.pair);
  return paradeArt(c,media,design,x,y,w,h,ms,model);
}

function shopSkins(c,media,v,listY) {
  const {profile,stage,hitboxes,panel}=v,color=panel.color||'red';
  for(const [i,key] of colors.entries()){
    const x=19+i*68,on=color===key;
    if(on)rect(c,x,listY+2,64,36,16,skin[key].line);
    oval(c,x+13,listY+20,5,5,skin[key].base);
    label(c,['红车','蓝车','黄车','绿车','紫车'][i],x+38,listY+20,13,on?'#fff':ink,{bold:on,align:'center'});
    if(skinStatus(profile,'trail-'+key).choice)oval(c,x+58,listY+5,4,4,'#edb140');
    hitboxes.push({x,y:listY,w:64,h:40,action:'skinColor',value:key});
  }
  const designs=['trail','dessert','night'].map(series=>busSkins.find(s=>s.series===series&&s.color===color));
  const {partners}=homeHearts(profile),index=colors.indexOf(color),partner=partners[index];
  const first=color==='green'?11:color==='purple'?61:1;
  let next;
  for(let n=Math.max(profile.next,first);n<=v.levels.length;n++){
    const l=v.levels[n-1];
    if(l.vehicles.some(c=>c.color===color)||l.garages.some(g=>g.stock.some(c=>c.color===color))){next=l;break;}
  }
  const count=designs.filter(s=>profile.skins.unlocked.includes(s.id)).length+Number(partner.skinOwned);
  label(c,skin[color].route+' · 已收集 '+count+'/4',21,listY+60,12,forest,{bold:true});
  if(v.linePackState==='failed')bookButton(c,v,'重试车皮素材',236,listY+42,120,31,'linePackRetry',null,'minor');
  else label(c,v.linePackState==='loading'?'下载车皮中…':'第 '+first+' 站首发'+(next?' · 下次出场 '+next.id+' 站':''),354,listY+60,11,hint,{align:'right'});
  const pitch=Math.min(134,(stage.dock-listY-77)/4);
  designs.forEach((design,i)=>{
    const y=listY+77+i*pitch,mid=y+(pitch-7)/2;
    const friend=v.friends?.[design.color],control=skinControl(profile,design.id,friend);
    const tint=['#447255','#416188','#705080'][i];
    const special=i===2;
    rect(c,19,y+1.5,337,pitch-7,15,'#ae92601a');
    rect(c,19,y,337,pitch-7,15,'#fffefa');
    drawSkinArtwork(c,media,design,26,y+7,88,pitch-21,v.reduce?undefined:v.t);
    hitboxes.push({x:20,y,w:336,h:pitch-7,action:'previewSkin',value:design.id});
    const shift=Math.min(21,(pitch-7)*.274);
    label(c,design.name,125,mid-shift,14.5,ink,{bold:true,max:138});
    label(c,design.rarity+' · '+(special?design.motif:design.collection),125,mid,11.3,tint,{bold:true,max:135});
    label(c,skinRequirement(profile,design,friend),125,mid+shift,11,inkSoft,{max:218});
    bookButton(c,v,control.action?control.label:'查看',269,mid-26,77,34,control.action||'previewSkin',design.id,control.kind==='main'||control.kind==='hot'?'main':'minor');
  });
  // 伙伴专属车在本色第四行展示，领取、穿戴和恢复仍由原好感档管理。
  const row=listY+77+3*pitch,height=pitch-7,mid=row+height/2,shift=Math.min(21,height*.274);
  const {level,max,skinOwned,skinOn}=partner,ready=!skinOwned&&level===max;
  rect(c,19,row+1.5,337,height,15,'#ae92601a');
  rect(c,19,row,337,height,15,'#fffefa');
  const tint=['#ffe6dc','#e0eef9','#fff1cb','#e4f2de','#efe7fa'][index];
  rect(c,26,row+7,88,height-14,9,tint);
  bus(c,media,{color,cap:4,dir:'right'},70,mid,82,Math.min(56,height-20),{plain:true,friend:true,shineAt:v.reduce?undefined:v.t});
  label(c,partnerCarNames[index],125,mid-shift,14.5,ink,{bold:true,max:138});
  label(c,'伙伴专属 · '+partner.name,125,mid,11.3,'#985e47',{bold:true,max:135});
  label(c,skinOn?'已穿戴':skinOwned?'已拥有':ready?'好感已满 · 可领取':'好感 '+level+'/'+max+' 心 · 满心解锁',125,mid+shift,11,inkSoft,{max:139});
  hitboxes.push({x:20,y:row,w:336,h:height,action:'friendCar',value:index});
  bookButton(c,v,skinOn?'卸下':skinOwned?'穿戴':ready?'领取':'预览',269,mid-26,77,34,
    skinOwned?'friendWear':ready?'heartClaim':'friendCar',skinOwned||ready?color:index,skinOn||ready?'main':'minor');

  // 叠加效果独立于四款车身。水豚任务仍只计算 15 款常规车皮。
  const y=stage.dock+8,regular=busSkins.filter(s=>s.color&&profile.skins.unlocked.includes(s.id)).length;
  label(c,'常规 '+regular+'/15',20,y+10,11.7,forest,{bold:true});
  label(c,'伙伴 '+partners.filter(p=>p.skinOwned).length+'/5',20,y+29,11.7,forest,{bold:true});
  const joint=skinControl(profile,'crown');
  jointArt(c,media,94,y,51,40,v.reduce?undefined:v.t);
  label(c,'双站联名',152,y+20,12,ink,{bold:true});
  hitboxes.push({x:90,y:y-2,w:120,h:44,action:'previewSkin',value:'crown'});
  bookButton(c,v,joint.action?joint.label:'查看',211,y+2,53,36,joint.action||'previewSkin','crown',joint.kind==='main'?'main':'minor');
  bookButton(c,v,'荣誉特效',273,y+2,83,36,'growth',3,'minor');
}

export function drawDecorThumbnail(c,media,id,x,y,w,h) {
  const key='decor/'+String(id).padStart(2,'0')+'.webp';
  const img=art(c,media,key);
  if(!img?.width||!img.height)return;
  const size=Math.min(w,h),left=x+(w-size)/2,top=y+(h-size)/2;
  c.save();round(c,left,top,size,size,Math.min(8,size*.10));c.clip();
  contain(c,img,left,top,size,size);c.restore();
}

export function shopPage(c,media,v) {
  const stars=stationStars(v.profile.owned);
  const station=v.profile.activeWorld===2?'樱川温泉':'森光湖畔';
  const {hitboxes,panel,profile,stage}=v;
  const options=[['车站收藏','decor'],['巴士车皮','skins'],['调度补给','supplies']];
  const title=panel.tab==='decor'?station+'装扮':panel.tab==='skins'?coachConfig.collection:'车站商店';
  const balance='持有 '+profile.tickets+' 张车票'+(stars&&panel.tab==='decor'?' · '+stars+' 星 · 通关额外 '+(stars*5)+'%':'');
  const listY=bookHeader(c,v,title,options,'shopTab',panel.tab,balance)+13;
  if(panel.tab==='skins'){shopSkins(c,media,v,listY);return;}
  if(panel.tab==='supplies'){
    const pitch=clamp((stage.h-stage.bottom-listY-47)/4,87,129);
    const gutter=Math.min(14,pitch*.104);
    for(const [i,[key,item]] of Object.entries(supplies).entries()){
      const y=listY+i*pitch,left=item.limit-(v.exchangeCounts[key]??0),height=pitch-gutter,cy=y+height/2;
      rect(c,17,y+2,341,height,17,'#ae92601a');
      rect(c,17,y,341,height,17,'#fffefa');
      supplyIcon(c,key,57,cy,Math.min(60,height*.66));
      label(c,item.title,98,cy-22,15.5,ink,{bold:true});
      label(c,'× '+inventoryCount(profile,key),105+item.title.length*15.5,cy-22,12,inkSoft,{max:63});
      label(c,item.detail,98,cy+1,11.7,inkSoft,{max:163});
      label(c,left>0?'今日可兑 '+left+' 次':'明天可再兑换',98,cy+22,11.3,left>0?leaf:inkSoft);
      bookButton(c,v,left>0?item.price+' 票':'已兑完',266,cy-18,80,36,left>0?'exchange':null,key,
        left>0&&profile.tickets>=item.price?'main':'muted');
    }
    label(c,v.toast||'每天零点恢复兑换次数',187.5,listY+pitch*4+12,v.toast?13:11.5,v.toast?leaf:inkSoft,{align:'center',bold:!!v.toast,max:330});
    return;
  }
  const shelf=decorShelf(profile.activeWorld),pages=Math.ceil(shelf.length/5),page=clamp(panel.page,0,pages-1);
  const pitch=(stage.dock-listY-5)/5, cardH=pitch-9;
  shelf.slice(page*5,page*5+5).forEach(({id:i,name,price},j)=>{
    const y=listY+j*pitch,mid=y+cardH/2;
    const own=profile.owned.includes(i);
    rect(c,19,y+1.5,337,cardH,15,'#ae92601a');
    rect(c,19,y,337,cardH,15,'#fffefa');
    drawDecorThumbnail(c,media,i,25,y+5,72,cardH-10);
    hitboxes.push({x:21,y:y+2,w:203,h:cardH-4,action:'previewDecor',value:i});
    const {occupant,on,area}=decorStatus(profile,i);
    label(c,name,103,mid-9,14,ink,{bold:true,max:119});
    label(c,area,103,mid+10,11,on?forest:hint,{max:116});
    if(own&&on){
      bookButton(c,v,'去看看',229,mid-17,64,34,'locateDecor',i);
      bookButton(c,v,'收起',299,mid-17,46,34,'removeDecor',i,'minor');
    }else if(own)bookButton(c,v,occupant?'替换摆上':'摆上',258,mid-17,85,34,'placeDecor',i);
    else bookButton(c,v,price+' 票',258,mid-17,85,34,'previewDecor',i,profile.tickets>=price?'main':'minor');
  });
  const footer=stage.dock+12;
  bookButton(c,v,'上一页',36,footer,96,42,page>0?'shopPage':null,-1,page>0?'minor':'muted');
  label(c,(page+1)+' / '+pages,width/2,footer+21,12,warm,{align:'center'});
  bookButton(c,v,'下一页',width-132,footer,96,42,page<pages-1?'shopPage':null,1,page<pages-1?'minor':'muted');
}
function albumMark(c,key,x,y) {
  const ink='#8e6947';
  c.save();c.translate(x,y);
  if(key==='stool'){
    rect(c,-15,-12,30,7,3,ink);
    line(c,-10,-4,11,13,ink,3);line(c,10,-4,-11,13,ink,3);
  } else if(key==='coffee'||key==='tea'){
    rect(c,-9,-12,18,25,3,ink);rect(c,-10,-13,20,5,2,'#a38561');
    if(key==='tea')line(c,8,-2,15,8,ink,2);else line(c,2,-13,5,-22,ink,2);
  } else if(key==='folder'){
    rect(c,-16,-10,32,22,3,ink);rect(c,-14,-14,12,7,2,ink);
    line(c,-11,1,11,1,'#e3cea2',1.4);
  } else if(key==='signal'){
    rect(c,-8,-17,16,25,4,ink);line(c,0,7,0,18,ink,2.8);
    oval(c,0,-10,3.3,3.3,'#d9b58d');oval(c,0,0,3.3,3.3,'#c2b18a');
  } else if(key==='watch'){
    line(c,0,-18,0,18,ink,7);oval(c,0,0,11,11,ink);oval(c,0,0,8,8,'#e1cb9d');
    line(c,0,-5,0,1,ink,1.3);line(c,0,1,5,3,ink,1.3);
  } else if(key==='leaf'){
    c.rotate(.38);oval(c,0,-1,9,16,ink);line(c,0,12,0,-12,'#e0c695',1.2);
  } else if(key==='glasses'){
    c.strokeStyle=ink;c.lineWidth=2.7;c.beginPath();
    c.ellipse(-10,0,8,6,0,0,Math.PI*2);c.stroke();c.beginPath();
    c.ellipse(10,0,8,6,0,0,Math.PI*2);c.stroke();line(c,-2,-2,2,-2,ink,1.8);
  } else pictogram(c,key,0,0,ink,16);
  c.restore();
}
export function photo(c,media,index,x,y,w,h) {
  const [stop,,color,pose,theme]=memories[index];
  const img=art(c,media,'album/'+String(index+1).padStart(2,'0')+'.webp');
  if(cover(c,img,x,y,w,h))return;
  const scene=stop>=151?'line23/scenes/rain':stop>=121?'line23/scenes/sakura':'scenes/'+chapters[theme].look;
  cover(c,art(c,media,scene+'.webp'),x,y,w,h);
  actor(c,media,color,x+w*.5,y+h,w*.60,pose);
}
export function diaryPage(c,media,v) {
  const page=v.panel.page,start=page*memoriesPerPage;
  const top=pageTop(c,media,v,'通勤手账','通关对应站点后，点照片显影')+13;
  const pitch=Math.min(177,(v.stage.dock-top)/3);
  for(const [slot,[n,name,,,,icon]] of memories.slice(start,start+memoriesPerPage).entries()){
    const i=start+slot,x=18+114*(slot%3),y=top+pitch*Math.floor(slot/3);
    const open=v.profile.cleared.includes(n);
    const claimed=v.profile.memories.includes(n);
    const h=Math.min(126,pitch-10),imageH=h-31;
    rect(c,x,y,107,h,6,open?'#fff7e2':'#e8d5ad','#b28c61');
    c.save();
    c.beginPath();c.rect(x+6,y+6,95,imageH);c.clip();
    c.fillStyle='#d9c099';c.fillRect(x+6,y+6,95,imageH);
    if(claimed)photo(c,media,i,x+6,y+6,95,imageH);
    else {
      for(let j=0;j<6;j++)oval(c,x+13+j*16,y+12,1.5,1.5,'#f4e5c3');
      albumMark(c,icon,x+53,y+6+imageH*.56);
    }
    c.restore();
    label(c,claimed?name:open?'显影照片':n+' 站解锁',x+53,y+h-13,9.9,open?warm:hint,{align:'center',bold:true,max:95});
    if(open&&!claimed)oval(c,x+95,y+11,4,4,'#ad5140');
    if(open)v.hitboxes.push({x,y,w:107,h,action:'memory',value:i});
  }
  const footer=pageFooter(c,v.stage);
  button(c,v.hitboxes,'1–100 站',34,footer,138,38,'diaryPage',0,page===0?'main':'cream');
  button(c,v.hitboxes,'101–200 站',202,footer,138,38,'diaryPage',1,page===1?'main':'cream');
}

