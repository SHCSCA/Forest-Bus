'use strict';
const {clamp,standardStage,width}=require("./layout.js");


const WORLD_W=2240;
const WORLD_H=1260;
const panoramaSize={width:WORLD_W,height:WORLD_H};
const springTravel=44;
const friction=-Math.log(.92)/16.67;

function calcPanoramaRect(stage,image=panoramaSize) {
  const scale=stage.h/image.height;
  const worldW=image.width*scale;
  return {scale,worldW,worldH:stage.h,maxScrollX:Math.max(0,worldW-width)};
}

function createPanorama() {
  let {scale,maxScrollX:limit}=calcPanoramaRect(standardStage);
  let offset=limit/2,velocity=0,lastFrame=null,touch=null,direction=1;
  return {
    get offset(){return limit?offset/limit:.5;},
    get dragging(){return Boolean(touch?.dragging);},
    get scrollX(){return offset;},
    get maxScrollX(){return limit;},
    resize(stage){
      const position=clamp(this.offset);
      ({scale,maxScrollX:limit}=calcPanoramaRect(stage));
      offset=position*limit;
      this.cancel();
    },
    focus(worldX){
      this.cancel();
      // A construction reveal begins immediately; place it in view before its first frame.
      const x=worldX*scale-offset;
      if(Math.abs(x-width/2)>width*.14)offset=clamp(worldX*scale-width/2,0,limit);
    },
    begin(x,t){
      velocity=0;touch={start:x,x,t,dragging:false};
    },
    move(x,t){
      if(!touch)return false;
      if(!touch.dragging&&Math.abs(touch.start-x)<6)return false;
      const distance=touch.x-x;
      const instant=clamp(distance/Math.max(8,t-touch.t),-3.2,3.2);
      velocity=velocity*.4+instant*.6;
      const next=offset+distance;
      if(distance<0&&next<0)offset=Math.max(-springTravel,Math.min(offset,0)+(next-Math.min(offset,0))*.32);
      else if(distance>0&&next>limit)offset=Math.min(limit+springTravel,Math.max(offset,limit)+(next-Math.max(offset,limit))*.32);
      else offset=next;
      touch={start:touch.start,x,t,dragging:true};
      return true;
    },
    end(t,reduce){
      const moved=Boolean(touch?.dragging);
      if(!moved||reduce||t-touch.t>90)velocity=0;
      if(reduce)offset=clamp(offset,0,limit);
      touch=null;
      return moved;
    },
    cancel(){touch=null;velocity=0;lastFrame=null;offset=clamp(offset,0,limit);},
    center(){offset=limit/2;this.cancel();direction=1;},
    step(t,reduce,showcase=false){
      const dt=lastFrame===null?0:clamp(t-lastFrame,0,64);
      lastFrame=t;
      if(touch)return;
      if(reduce){velocity=0;offset=clamp(offset,0,limit);return;}
      if(offset<0||offset>limit){
        const edge=clamp(offset,0,limit);
        offset=edge+(offset-edge)*Math.exp(-dt/76);
        if(Math.abs(offset-edge)<.25)offset=edge;
        velocity=0;
        return;
      }
      if(showcase){
        const next=offset+direction*dt*.026;
        if(next<0||next>limit)direction*=-1;
        offset=clamp(next,0,limit);
        return;
      }
      if(!velocity)return;
      const drag=Math.pow(.92,dt/16.67);
      offset=clamp(offset+velocity*(1-drag)/friction,-springTravel,limit+springTravel);
      velocity*=drag;
      if(offset===0&&velocity<0||offset===limit&&velocity>0||Math.abs(velocity)<.018)velocity=0;
    }
  };
}

function panoramaProjection(stage,position=.5) {
  const {scale,worldW,worldH,maxScrollX}=calcPanoramaRect(stage);
  const parallax=(position-.5)*maxScrollX;
  return {
    scale,xScale:scale,yScale:scale,worldW,worldH,maxScrollX,scrollX:position*maxScrollX,
    x:(x,factor=1)=>width/2+(x-WORLD_W/2)*scale-parallax*factor,
    y:y=>y*scale
  };
}

const homeZoom={overview:1,medium:1.35,detail:2.3};
const homeAnchor=.47;
const centerView=()=>({x:WORLD_W/2,y:WORLD_H/2,zoom:1});
// Centres of the five landmarks in each approved finished painting. Tapping the
// architecture focuses the same place as tapping its actor, even at map scale.
const finishedPlaces=[
  [[.28,.50,'lake-cup'],[.54,.47,'lake-bell'],[.92,.48,'lake-bell'],[.215,.711],[.833,.77,'lake-boat']],
  [[.16,.49],[.55,.45,'sakura-lamp'],[.34,.72,'sakura-firefly'],[.79,.69,'sakura-chime'],[.87,.31,'sakura-lamp']]
];

function nearestPlace(point,station){
  let closest=null,range=WORLD_W*.117;
  for(const [u,v,scene] of finishedPlaces[station-1]??[]){
    const x=u*WORLD_W,y=v*WORLD_H,distance=Math.hypot(point.x-x,point.y-y);
    if(distance<range){closest={x,y,scene};range=distance;}
  }
  return closest;
}

function createHomeCamera(){
  let stage=standardStage,base=width/WORLD_W,view=centerView(),mode='overview';
  let motion=null,drag=null,pinch=null,lastFrame=null,direction=1;

  function bound(point){
    const half=width/(2*base*point.zoom);
    return {...point,x:clamp(point.x,half,WORLD_W-half),y:clamp(point.y,0,WORLD_H)};
  }
  function projection(wholeStation=false){
    const point=wholeStation?centerView():view;
    const scale=base*point.zoom,worldW=WORLD_W*scale,worldH=WORLD_H*scale;
    const shift=(point.x-WORLD_W/2)*scale;
    return {scale,xScale:scale,yScale:scale,worldW,worldH,zoom:point.zoom,
      top:stage.h*homeAnchor-point.y*scale,maxScrollX:Math.max(0,worldW-width),
      scrollX:point.x*scale-width/2,x:(x,factor=1)=>width/2+(x-WORLD_W/2)*scale-shift*factor,y:y=>y*scale};
  }
  function worldPoint(x,y){
    const p=projection();
    return {x:(x-p.x(0))/p.scale,y:(y-p.top)/p.scale};
  }
  function advance(t,reduce){
    if(!motion)return;
    const {start,end,at,duration,locate}=motion;
    const u=reduce?1:clamp((t-at)/duration);
    if(u===1){view=end;motion=null;return;}
    const q=locate?1-(1-u)**3:u*u*(3-2*u),zoom=start.zoom+(end.zoom-start.zoom)*q;
    // Interpolate projected positions to keep the chosen landmark travelling smoothly.
    view={zoom,x:((1-q)*start.x*start.zoom+q*end.x*end.zoom)/zoom,
      y:((1-q)*start.y*start.zoom+q*end.y*end.zoom)/zoom};
  }
  function setMode(next,t,reduce,point=centerView(),locate=false){
    advance(t,reduce);
    const end=bound({x:point.x,y:point.y,zoom:homeZoom[next]});
    mode=next;drag=null;pinch=null;
    if(reduce){view=end;motion=null;}
    else motion={start:view,end,at:t,duration:next==='overview'?550:650,locate};
  }
  return {
    get state(){return {...view,mode};},
    get offset(){const p=projection();return p.maxScrollX?p.scrollX/p.maxScrollX:.5;},
    get dragging(){return !!(drag?.moved||pinch);},
    projection,
    setMode,
    resize(next){
      stage=next;base=Math.min(width/WORLD_W,stage.h/WORLD_H);
      view=bound(motion?.end??view);motion=drag=pinch=null;lastFrame=null;
    },
    center(){view=centerView();mode='overview';motion=drag=pinch=null;lastFrame=null;direction=1;},
    focus(wx){
      // A build reveal lasts 700 ms. Bring the new structure into frame before its first drawing.
      setMode('detail',0,true,{x:wx,y:WORLD_H*.59});
    },
    locateDecor(point,t,reduce){
      setMode('detail',t,reduce,{x:point.x,y:point.y-point.height*.49},true);
    },
    tap(x,y,t,reduce,finishedStation){
      const point=worldPoint(x,y);
      if(point.y<0||point.y>WORLD_H){
        if(mode!=='overview')setMode('overview',t,reduce);
        return;
      }
      const place=finishedStation&&nearestPlace(point,finishedStation);
      if(mode!=='detail')setMode('detail',t,reduce,place||point);
      return place?.scene;
    },
    begin(x,y,t){advance(t,false);drag={x,y,startX:x,startY:y,moved:false};},
    move(x,y){
      if(!drag)return false;
      if(!drag.moved&&Math.hypot(x-drag.startX,y-drag.startY)<6)return false;
      const scale=base*view.zoom;
      if(mode!=='overview'){
        motion=null;
        view=bound({...view,x:view.x+(drag.x-x)/scale,
          y:mode==='detail'?view.y+(drag.y-y)/scale:view.y});
      }
      drag={...drag,x,y,moved:true};
      return true;
    },
    end(){const moved=!!drag?.moved;drag=null;return moved;},
    startPinch(x,y,distance,t){
      advance(t,false);motion=drag=null;
      pinch={point:worldPoint(x,y),distance:Math.max(1,distance),zoom:view.zoom};
    },
    pinchTo(x,y,distance){
      if(!pinch)return;
      const zoom=clamp(pinch.zoom*distance/pinch.distance,1,homeZoom.detail),scale=base*zoom;
      if(zoom<=1.025){view=centerView();mode='overview';return;}
      mode='detail';
      view=bound({zoom,x:pinch.point.x-(x-width/2)/scale,y:pinch.point.y-(y-stage.h*homeAnchor)/scale});
    },
    endPinch(){pinch=null;},
    cancel(){
      if(motion)view=motion.end;
      motion=drag=pinch=null;lastFrame=null;
    },
    step(t,reduce,showcase){
      const dt=lastFrame===null?0:clamp(t-lastFrame,0,64);
      lastFrame=t;advance(t,reduce);
      if(reduce||motion||drag||pinch||!showcase)return;
      const next=view.x+direction*dt*.026/(base*view.zoom);
      view=bound({...view,x:next});
      if(view.x!==next)direction*=-1;
    }
  };
}

module.exports={WORLD_W,WORLD_H,calcPanoramaRect,createPanorama,panoramaProjection,createHomeCamera};
