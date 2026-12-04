import {drawLakeFerry} from './vista-motion.mjs';
import {width} from './layout.mjs';
import {WORLD_W,WORLD_H} from './panorama.mjs';

const TAU=Math.PI*2;
const texture='worlds/fx/vista.webp';
const tile=112;
const clouds=[[180,125,302,118,4.2],[1060,136,355,138,5.4],[1630,189,290,90,4.7],[2100,85,255,87,6.3]];
const scenery=[
  {
    pools:[[453,903],[508,892]],naturalPools:[[161,923]],poolIds:[3,5],
    ripples:[[181,1037],[1538,1030],[1725,957],[1990,1060]],falls:[155,918],
    stationIds:[2,10],basicHangers:[[1040,603],[1255,617]],
    hangers:[[1220,325],[1438,310],[1363,232]],lotus:[]
  },{
    pools:[[248,642],[315,627]],naturalPools:[[397,706]],poolIds:[2,7],
    ripples:[[277,647],[607,826],[1250,1078],[1820,1168]],falls:null,
    stationIds:[3,5],basicHangers:[[1137,557],[1321,574]],
    hangers:[[970,490],[1294,680],[1485,610]],chimes:[[1600,725],[1688,750],[1840,790]],
    lotus:[[810,1044],[964,1090],[1440,1098]], moon:[534,140]
  }
];

function getAtlas(v,media) {
  if(v.kind==='wechat'&&v.homePackState!=='ready')return null;
  return media(texture);
}

function livingScene(v){return scenery[v.profile.activeWorld===2?1:0];}
function active(v,key){return v.profile.worldFx?.includes(key);}
function saw(v,id){return v.profile.builtLandmarks?.['world'+v.profile.activeWorld]?.includes(id);}
function spriteFrame(ms){return Math.floor(ms*12/1000)%6;}

// Sample the painted line by arc length, so the train keeps its speed through the bamboo bend.
function sampleTrack(points){
  const track=[{x:points[0][0],y:points[0][1],distance:0}];
  for(let i=0;i<points.length-1;i++){
    const [a,b,c,d]=[points[Math.max(0,i-1)],points[i],points[i+1],points[Math.min(points.length-1,i+2)]];
    for(let j=1;j<=12;j++){
      const t=j/12;
      const axis=k=>.5*(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t);
      const x=axis(0),y=axis(1),prev=track[track.length-1];
      track.push({x,y,distance:prev.distance+Math.hypot(x-prev.x,y-prev.y)});
    }
  }
  return track;
}
const initialTrack=sampleTrack([[2063,222],[2011,240],[1983,269],[1971,300],[1955,324],
  [1923,348],[1870,374],[1791,402],[1710,432],[1643,454]]);
const finishedTrack=sampleTrack([[2140,196],[2080,211],[2025,233],[1988,256],[1966,282],[1952,317],
  [1952,351],[1947,380],[1929,412],[1894,442],[1825,477],[1757,502],[1667,534]]);
function trainPosition(track,progress){
  const distance=progress*track[track.length-1].distance;
  let i=1;while(i<track.length-1&&track[i].distance<distance)i++;
  const a=track[i-1],b=track[i],t=(distance-a.distance)/(b.distance-a.distance);
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,tilt:Math.atan((b.y-a.y)/(b.x-a.x))};
}

export function createWorldFx(perf) {
  const particles=Array.from({length:48},(_,i)=>({
    x:((i*9301+49297)%233280)/233280*WORLD_W,
    y:((i*1397+83)%1831)/1831*WORLD_H,
    rate:9+(i*7%17),phase:(i*2.39996)%TAU,size:5+i%6
  }));
  let elapsed=0,last=null,remaining=0;
  // Each layer reserves its own share, so even a dense shoreline leaves room for foreground petals.
  function sprite(c,img,p,col,row,x,y,w,h,{alpha=1,angle=0,ax=.5,ay=.5,parallax=1}={}) {
    if(!remaining||alpha<.025)return;
    const sx=p.x(x,parallax),sy=p.y(y),sw=w*p.scale,sh=h*p.scale;
    const sin=Math.sin(angle),cos=Math.cos(angle),dx=sw*(.5-ax),dy=sh*(.5-ay);
    const cx=sx+cos*dx-sin*dy,cy=sy+sin*dx+cos*dy;
    const rx=(Math.abs(sw*cos)+Math.abs(sh*sin))*.5,ry=(Math.abs(sh*cos)+Math.abs(sw*sin))*.5;
    if(cx+rx<=0||cx-rx>=width||cy+ry<=0||cy-ry>=p.worldH)return;
    remaining--;
    c.save();c.globalAlpha*=alpha;
    if(angle){c.translate(sx,sy);c.rotate(angle);c.drawImage(img,col*tile,row*tile,tile,tile,-sw*ax,-sh*ay,sw,sh);}
    else c.drawImage(img,col*tile,row*tile,tile,tile,sx-sw*ax,sy-sh*ay,sw,sh);
    c.restore();
  }
  return {
    get time(){return elapsed;},
    get frame(){return spriteFrame(elapsed);},
    reset(){last=null;},
    step(now,reduce){
      if(last!==null&&!reduce)elapsed+=Math.max(0,Math.min(now-last,100));
      last=now;
    },
    drawSky(c,p,v,media){
      const img=getAtlas(v,media);if(!img)return;
      remaining=7;
      const scene=livingScene(v),s=v.reduce?0:elapsed/1000;
      if(scene.moon){
        const [mx,my]=scene.moon;
        sprite(c,img,p,0,4,mx,my,141,141,{alpha:.19+Math.sin(s*.75)*.06});
      }
      if(active(v,'aurora')){
        sprite(c,img,p,3,4,1170,214,2070,306,{alpha:.63+.11*Math.cos(s*.39),parallax:.64});
      }
      for(const [x,y,w,h,speed] of clouds){
        const drifting=(x+s*speed+220)%(WORLD_W+440)-220;
        sprite(c,img,p,0,3,drifting,y,w,h,{alpha:scene.moon ? .38 : .49,parallax:.55});
      }
      if(scene.moon){
        const skyReserve=remaining-2;
        for(let i=0;i<13&&remaining>skyReserve;i++)sprite(c,img,p,5,4,50+i*180,104+(i*107)%115,11,11,
          {alpha:.44+.16*Math.sin(.7*s+i),parallax:.55});
      }
      if(!scene.moon||active(v,'sunrays')){
        const extra=active(v,'sunrays'),amount=extra?3:2;
        for(let i=0;i<amount;i++){
          const x=265+i*675,pulse=.74+.25*Math.sin(TAU*s/6+i);
          sprite(c,img,p,4,4,x,0,562,750,{alpha:pulse*(extra ? .59 : .38),ay:0,parallax:.77});
        }
      }
    },
    drawWater(c,p,v,media){
      const img=getAtlas(v,media);if(!img)return;
      const scene=livingScene(v),s=v.reduce?0:elapsed/1000,frame=v.reduce?0:spriteFrame(elapsed);
      const fine=perf.allowFineWater,bright=active(v,'water');
      remaining=fine?8:5;
      for(const [i,[x,y]] of scene.lotus.entries()){
        sprite(c,img,p,5,3,x,y+2.5*Math.sin(s*1.6+i),33,30,{angle:.06*Math.sin(s+i)});
      }
      if(scene.falls){const [x,y]=scene.falls;sprite(c,img,p,frame,2,x,y,86,52,{alpha:.62});}
      const pools=scene.poolIds.some(id=>saw(v,id))?scene.pools:scene.naturalPools;
      function drawSteam(pass){
        for(const [i,[x,y]] of pools.entries()){
          const u=(.24*s+i*.31+pass/3+.19)%1;
          sprite(c,img,p,(frame+pass+i)%6,0,x+10*Math.sin(u*TAU+i),y-u*58,85+41*u,81+50*u,
            {alpha:.68*Math.sin(u*Math.PI),ay:.78});
        }
      }
      drawSteam(0);
      for(const [i,[x,y]] of scene.ripples.entries()){
        if(fine||i%2===0)sprite(c,img,p,(frame+i)%6,1,x+4*Math.cos(.9*s+i),y,bright?190:142,bright?71:55,{alpha:bright ? .94 : .65});
      }
      if(fine&&remaining)drawSteam(1);
      if(bright&&fine)for(const [i,[x,y]] of scene.ripples.entries())sprite(c,img,p,(frame+i+3)%6,1,x+63,y+12,82,37,{alpha:.62});
      if(!scene.moon&&p.x(2080)+60*p.scale>=0&&p.x(1664)-60*p.scale<=width){
        c.save();c.translate(p.x(0),p.y(0));c.scale(p.scale,p.scale);
        drawLakeFerry(c,s,{reduce:v.reduce});c.restore();
      }
    },
    drawProps(c,p,v,media){
      const img=getAtlas(v,media);if(!img)return;
      remaining=perf.allowFineWater?9:6;
      const scene=livingScene(v),s=v.reduce?0:elapsed/1000;
      const points=scene.stationIds.every(id=>saw(v,id))?scene.hangers:scene.basicHangers;
      const lanterns=active(v,'lanterns');
      const angle=i=>v.reduce?0:.0524*Math.sin(s*Math.PI/2+i*1.72);
      for(const [i,[x,y]] of points.entries()){
        const lantern=scene.moon||(lanterns&&i>0);
        sprite(c,img,p,lantern?2:1,3,x,y,scene.moon?46:35,scene.moon?63:55,{ay:.02,angle:angle(i)});
      }
      if(scene.chimes&&(saw(v,4)||saw(v,9))){
        for(const [i,[x,y]] of scene.chimes.entries())sprite(c,img,p,3,3,x,y,28,52,{ay:.02,angle:angle(i)});
      }
      const progress=(s%12)/8;
      if(scene.moon&&saw(v,10)&&!v.reduce&&progress<=1){
        const {x,y,tilt}=trainPosition(saw(v,6)?finishedTrack:initialTrack,progress);
        const size=.60+progress*.40,alpha=Math.min(1,progress*15,(1-progress)*15);
        const cos=Math.cos(tilt),sin=Math.sin(tilt);
        const headX=x+(-46*cos+15*sin)*size,headY=y+(-46*sin-15*cos)*size;
        sprite(c,img,p,4,3,x,y,131*size,82*size,{ay:.64,angle:tilt,alpha});
        if(active(v,'aurora'))sprite(c,img,p,0,4,headX,headY,27*size,26*size,{alpha:.74*alpha});
        for(let i=0;i<2;i++){
          const u=(s*.88+i/2)%1;
          sprite(c,img,p,(spriteFrame(elapsed)+i)%6,0,headX+u*40*size,headY-(12+u*31)*size,
            (21+28*u)*size,(23+26*u)*size,{alpha:.88*(1-u)*alpha});
        }
      }
      if(lanterns)for(const [i,[x,y]] of points.entries()){
        if(scene.moon||i>0)sprite(c,img,p,0,4,x,y+28,78,78,{alpha:.23+.13*Math.cos(s*1.4+i)});
      }
    },
    drawFront(c,p,v,media){
      if(v.reduce)return;
      const img=getAtlas(v,media);if(!img)return;
      remaining=perf.allowFineWater?6:4;
      const nocturnal=v.profile.activeWorld===2,petals=active(v,'petals'),fireflies=active(v,'fireflies');
      const s=elapsed/1000,limit=perf.particleLimit;
      for(let i=0;i<limit&&remaining;i++){
        const a=particles[i];
        const x=(a.x+WORLD_W-(s*a.rate)%(WORLD_W+56)+56)%(WORLD_W+56)-28;
        if(p.x(x,1.03)<-10||p.x(x,1.03)>width+10)continue;
        const y=(a.y+s*a.rate*.78)%(WORLD_H*.86)+50;
        const flicker=.5+.5*Math.cos(a.phase+s*1.7);
        if((fireflies&&i%3===0)||(nocturnal&&x>1580&&i%4===0)){
          sprite(c,img,p,2,4,x,y,24,24,{alpha:.25+.69*flicker,parallax:1.03});
        }else if(petals||(nocturnal&&i%2===0)){
          sprite(c,img,p,1,4,x+7*Math.sin(a.phase+s*.61),y,a.size*1.4,a.size,
            {angle:a.phase+s*.65,alpha:petals ? .88 : .75,parallax:1.03});
        }else if(!nocturnal&&i%2===0){
          sprite(c,img,p,5,4,x,y,a.size*1.15,a.size*1.15,{alpha:.33+.52*flicker,parallax:1.03});
        }
      }
    }
  };
}
