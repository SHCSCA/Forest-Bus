'use strict';
const {reflectionSilhouettes}=require("./reflection-shapes.js");
const {worldArtLayout}=require("./world-art-layout.js");
const {sakuraDecorations,drawSakuraDecor}=require("./vista-sakura.js");
const {decorFocusTarget}=require("./decor-scene.js");
const {stationDecorIds}=require("./station-decor.js");
const {bridgeLampAngle,bridgeLampPosts,verandaChimes}=require("./vista-motion.js");







// The shore was traced on the registered 540 × 1170 portrait, not the phone viewport.
const shores=[
  [0,758,35,759,77,750,110,732,134,713,157,711,208,725,245,730,285,719,316,715,340,698,354,683,393,669,411,656,418,638,377,630,392,603,421,586,449,596,487,606,518,605,540,588,540,1170,348,1170,303,1114,252,1086,213,1052,160,1024,119,992,57,957,0,917],
  [138,654,165,629,202,614,229,619,258,639,292,650,325,647,360,629,396,645,439,665,457,675,469,683,452,694,430,702,421,712,448,723,482,731,508,743,540,747,540,802,499,815,465,842,443,866,403,857,395,866,427,880,459,886,507,903,540,922,540,974,506,1003,484,1039,441,1049,389,1066,348,1086,329,1107,363,1118,329,1135,270,1152,285,1169,106,1169,108,1132,85,1099,110,1067,93,1033,138,1024,166,1016,150,994,100,986,45,950,41,904,4,863,0,833,34,819,58,807,65,796,87,783,105,771,121,761,97,747,110,737,125,725,166,712,210,703,244,705,242,699,211,694,177,684,156,669]
].map(points=>points.map((v,i)=>(v-(i%2?398:0))*560/540));
const creek=[38,189,32,200,25,216,21,232,18,245,28,252,41,258,56,266,71,277,86,284,105,293,125,302,141,311,154,316,143,320,121,313,101,304,84,298,66,288,52,278,38,273,24,264,13,258,10,251,15,233,17,218,25,202,32,191];
// The unfinished illustrations use another shore, particularly the left bank on the Sakura river.
// Join the independent core to the exterior below the range of the projected silhouettes.
const baseShores=[
  [0,376,40,374,82,364,114,345,140,326,156,318,183,327,215,338,248,340,289,332,326,321,346,311,362,298,390,287,412,279,431,272,434,259,425,250,412,244,397,237,392,228,395,216,407,208,408,193,432,184,455,184,537,184,560,184,560,800,0,800],
  [101,215,116,202,122,192,145,183,162,184,169,197,166,211,184,218,204,222,224,232,253,240,279,248,307,258,338,253,362,246,373,240,378,234,410,248,457,276,470,280,475,286,493,300,515,314,488,322,452,337,433,352,417,369,401,389,375,426,134,450,85,424,25,403,0,390,0,344,35,336,71,330,93,324,120,318,145,315,174,313,201,312,239,316,219,305,196,298,177,288,168,278,152,268,130,261,116,249,106,235,100,225]
];
function half(points,lower){
  const result=[];
  for(let i=0;i<points.length;i+=2){
    const prev=(i+points.length-2)%points.length,x=points[i],y=points[i+1],px=points[prev],py=points[prev+1];
    const inside=lower?y>=315:y<=315,previous=lower?py>=315:py<=315;
    if(inside!==previous)result.push(px+(x-px)*(315-py)/(y-py),315);
    if(inside)result.push(x,y);
  }
  return result;
}
const unfinishedWater=baseShores.map((base,i)=>[half(base,false),half(shores[i],true)]);
const basin=[73,209,82,201,99,195,117,195,135,198,148,204,153,215,147,227,134,234,114,237,94,235,81,229,74,219];
const poolStone=[66,202,71,195,79,188,94,188,106,183,126,185,140,187,154,194,159,203,151,208,143,201,129,197,114,194,98,196,84,201,76,208,71,212];
const lakeWindows=[254,155,272,162,272,183,254,177,254,155];
const sakuraWindows=[242,159,283,177,288,198,247,182,242,159];
const emptyDecks=[
  [442,185,487,162,536,176,543,190,523,206,483,200],
  [370,219,408,199,505,239,505,250,486,268,478,268,478,274,473,273,470,264,371,228]
];
// Slot index, near-water contact, ground of source cel, vertical scale, relative opacity.
const landmarks=[
  [[0,203,202,.49,.88],[3,235,230,.52,1],[4,217,214,.51,1],[2,339,200,.48,.49]],
  [[1,254,263,.51,1],[2,254,203,.5,.7],[3,278,278,.53,1]]
];
const stripTop=186,stripBottom=407,w=560;
const entries=new WeakMap();
const worldQuarter={scale:.25,x:x=>x/4,y:y=>y/4};

function polygon(c,points){
  c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();
}
function clipWater(c,id,finished){
  c.beginPath();
  if(finished)polygon(c,shores[id-1]);
  else for(const part of unfinishedWater[id-1])polygon(c,part);
  if(id===1){polygon(c,creek);polygon(c,basin);}
  c.clip();
}
function fullPlate(c,image){
  const span=Math.min(image.width,image.height*16/9);
  c.drawImage(image,(image.width-span)/2,0,span,image.height,0,0,560,315);
}
function shape(c,points,draw){
  c.save();c.beginPath();polygon(c,points);c.clip();draw();c.restore();
}
function surfaceInputs(media,v,spec,finished){
  const id=spec.id,built=v.profile.builtLandmarks['world'+id];
  const ready=v.kind!=='wechat'||v.homePackState==='ready';
  const stem='worlds/slots/'+(id===1?'lake':'sakura')+'-';
  const placed=id===2?stationDecorIds(v.profile,id):[];
  const base=finished||((ready&&media('worlds/'+spec.finish+'-base.webp'))||media('worlds/'+spec.finish+'-preview.webp'));
  const age=v.t-(v.landmarkFx?.at??-Infinity);
  const building=!v.reduce&&!finished&&ready&&v.landmarkFx?.world===id&&age>=0&&age<700;
  const slots=landmarks[id-1].map(([slot,contact,foot,scale,strength])=>{
    const pair=spec.slotPairs[slot],tier=+built.includes(pair[0])+ +built.includes(pair[1]);
    const animate=building&&pair.includes(v.landmarkFx.id);
    const u=animate?Math.round(8*(age/700)**2*(3-2*age/700))/8:1;
    const key=stem+String(slot+1).padStart(2,'0')+'-';
    const stamp=(level,alpha)=>({level,alpha,image:ready&&media(key+level+'.webp')});
    const stamps=[];
    if(!finished&&ready&&tier){
      if(animate&&tier===2&&u<1)stamps.push(stamp(1,1-u));
      if(u>0)stamps.push(stamp(tier,u));
    }
    return {slot,contact,foot,scale,strength,tier,stamps};
  });
  const props=sakuraDecorations.filter(p=>placed.includes(p.id)&&(p.id===2||p.id===16))
    .map(p=>decorFocusTarget(v.profile,p.id,2,Boolean(finished))).filter(Boolean);
  const key=[id,+!!finished,base?.width||0,props.map(p=>p.id+'-'+p.freestanding).join('.'),
    ...slots.map(s=>s.tier+'-'+s.stamps.map(q=>[q.level,q.alpha,q.image?.width||0].join('.')).join('/'))].join('|');
  return {id,base,finished,slots,props,placed,key};
}
// Draw only occupied shore-facing silhouettes. Subdivide their depth while building the cache
// to break up ink and lower opacity progressively from 22% by the bank to 3% in open water.
function mirror(c,contact,foot,scale,strength,draw,maxDepth=100,bands=8){
  for(let i=0;i<bands;i++){
    const a=i/bands,b=(i+1)/bands,y=contact+a*maxDepth,h=(b-a)*maxDepth;
    c.save();c.beginPath();c.rect(0,y,560,h-(i>0?.42:0));c.clip();
    c.globalAlpha*=strength*(bands===1?.14:.22-.19*i/(bands-1));
    c.translate(i?Math.sin(i*2.14)*(.55+i*.11):0,contact+foot*scale);
    c.scale(1,-scale);draw(c);c.restore();
  }
}
function renderCache(c,input,bands=8){
  const {id,base,finished,slots,props}=input;
  c.save();clipWater(c,id,finished);
  for(const {slot,contact,foot,scale,strength,tier,stamps} of slots){
    const windows=slot===2;
    if(windows&&tier!==2)continue;
    const pool=id===1&&slot===0;
    const mask=windows?(id===1?lakeWindows:sakuraWindows):pool?poolStone:reflectionSilhouettes[id-1][slot];
    const deck=(id===1&&slot===4)||(id===2&&slot===3);
    if(deck&&!finished&&base?.width&&tier<2){
      mirror(c,contact,foot,scale,.65,()=>shape(c,emptyDecks[id-1],()=>c.drawImage(base,0,0,560,315)),65,bands);
    }
    if(finished){
      mirror(c,contact,foot,scale,strength,()=>shape(c,mask,()=>fullPlate(c,finished)),pool?19:100,bands);
    }else{
      for(const {level,alpha,image} of stamps){
        if(!image?.width||(windows&&level!==2))continue;
        const [x,y]=worldArtLayout[id-1].slots[slot][level-1];
        const draw=()=>c.drawImage(image,x/4,y/4,image.width/4,image.height/4);
        mirror(c,contact,foot,scale,strength*alpha,()=>windows||pool?shape(c,mask,draw):draw(),pool?19:100,bands);
      }
    }
  }
  for(const prop of props){
    mirror(c,281,prop.y/4,.53,.78,()=>drawSakuraDecor(c,null,worldQuarter,prop,prop,0),70,bands);
  }
  c.restore();
}
function waterGlow(c,x,y,span,rgb,t){
  const amount=.8+.2*Math.sin(t*1.2+x);
  const spread=c.createRadialGradient(0,0,0,0,0,1);
  spread.addColorStop(0,'rgba('+rgb+','+(.29*amount)+')');
  spread.addColorStop(.45,'rgba('+rgb+','+(.13*amount)+')');spread.addColorStop(1,'rgba('+rgb+',0)');
  c.save();c.translate(x,y);c.scale(span,span*.67);c.fillStyle=spread;
  c.beginPath();c.arc(0,0,1,0,Math.PI*2);c.fill();c.restore();
  c.strokeStyle='rgba('+rgb+','+(.32*amount)+')';c.lineWidth=.96;
  for(let i=0;i<3;i++){
    const offset=Math.sin(t+i*2+x)*1.4,reach=span*(.18+i*.075);
    c.beginPath();c.moveTo(x-reach+offset,y+2.1*i);
    c.quadraticCurveTo(x+offset,y+2.1*i+.75,x+reach+offset,y+2.1*i-.2);c.stroke();
  }
}
function lanternReflections(c,placed,seconds){
  if(placed.includes(13)){
    for(const [x,,flip] of bridgeLampPosts){
      const lanternX=(x+(flip?1:-1)*(17+15*Math.sin(bridgeLampAngle(seconds,flip))))/4;
      waterGlow(c,lanternX,flip?246:264,flip?10:8.5,'255,201,122',seconds);
    }
  }
  if(placed.includes(12)){
    for(const [i,[x]] of verandaChimes.entries()){
      const sway=.51*Math.sin(seconds*1.6+i*1.42);
      waterGlow(c,x/4+sway,[267,285,302][i],6.1,'168,237,215',seconds);
    }
  }
}
function drawStationReflections(c,media,view,world,spec,finished){
  if(!Number.isFinite(world.top))return;
  const input=surfaceInputs(media,view,spec,finished),scale=world.worldW/560;
  const factory=view.cacheCanvas;
  let cached=factory&&entries.get(factory);
  if(!cached||cached.key!==input.key||cached.base!==input.base){
    const sheet=cached?.sheet||(factory&&factory(w,stripBottom-stripTop));
    if(sheet){
      const ctx=sheet.getContext('2d');ctx.clearRect(0,0,w,sheet.height);
      ctx.save();ctx.translate(0,-stripTop);renderCache(ctx,input);ctx.restore();
    }
    cached={key:input.key,base:input.base,sheet};if(factory)entries.set(factory,cached);
  }
  const seconds=view.reduce?0:Math.floor((view.homeTime??view.t)*12/1000)/12;
  const sway=view.reduce||view.homeFps===30?0:.42*Math.sin(seconds*1.16);
  c.save();c.translate(world.x(0),world.top);c.scale(scale,scale);
  if(cached.sheet){
    c.drawImage(cached.sheet,sway,stripTop);
  }else{
    // Older surfaces without a cache still reflect the equipped objects in their real positions.
    renderCache(c,input,1);
  }
  if(input.id===2&&input.placed.length){
    c.save();clipWater(c,2,Boolean(finished));
    if(finished)lanternReflections(c,input.placed,seconds);
    else {
      const lamp=decorFocusTarget(view.profile,13,2,false);
      const chime=decorFocusTarget(view.profile,12,2,false);
      if(lamp?.temporary)waterGlow(c,360,238,7.5,'255,196,124',seconds);
      else if(lamp)waterGlow(c,lamp.x/4,270,8,'255,196,124',seconds);
      if(chime&&!chime.temporary)waterGlow(c,chime.x/4,280,6,'216,207,249',seconds);
    }
    c.restore();
  }
  c.restore();
}

module.exports={drawStationReflections};
