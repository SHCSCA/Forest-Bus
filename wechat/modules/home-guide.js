'use strict';
const {width}=require("./layout.js");
const {homeDockLayout,homeSubBarY}=require("./board-layout.js");
const {rect}=require("./paint-kit.js");




const homeGuideText={
  overview:'点地标或双指张开，拉近细看车站',
  detail:'单指拖动，双指捏合缩小，也可点「回全景」'
};

function createHomeGuide(host){
  const seen=new Set(Object.keys(homeGuideText).filter(step=>host.get('home-guide-'+step)===true));
  let active=null,enteredAt=null,manualZoom=false;
  function remember(step){
    if(seen.has(step))return;
    seen.add(step);host.set('home-guide-'+step,true);
  }
  function show(step,t){
    remember(step);
    active={step,at:t,until:t+(step==='overview'?4500:4000)};
  }
  function suspend(){
    active=null;enteredAt=null;manualZoom=false;
  }
  return {
    get step(){return active?.step??null;},
    update(camera,t,touching){
      const overview=camera.mode==='overview';
      if(active&&(t>=active.until||(active.step==='overview')!==overview))active=null;
      if(overview){
        manualZoom=false;
        if(enteredAt===null)enteredAt=t;
        if(!seen.has('overview')&&!touching&&t-enteredAt>=800)show('overview',t);
      }else{
        enteredAt=null;
        if(manualZoom&&camera.zoom>1.025){
          remember('overview');
          if(!touching&&!seen.has('detail'))show('detail',t);
        }
      }
      return active;
    },
    zoom(){manualZoom=true;if(active?.step==='detail')active=null;},
    drag(){if(active?.step==='detail')active=null;},
    depart(){remember('overview');suspend();},
    suspend,
    replay(){
      suspend();seen.clear();
      for(const step of Object.keys(homeGuideText))host.set('home-guide-'+step,false);
    }
  };
}

function drawHomeGuide(c,v,hint){
  if(!hint)return;
  const overview=hint.step==='overview',stage=v.stage,text=homeGuideText[hint.step];
  const h=27,y=overview?homeDockLayout(stage).playY-12/stage.scale-h:homeSubBarY(stage)+26+10/stage.scale;
  c.save();
  if(!v.reduce)c.globalAlpha*=Math.min(1,Math.max(.04,(v.t-hint.at)/180),Math.max(0,(hint.until-v.t)/180));
  c.font='500 11.8px "Microsoft YaHei","PingFang SC",sans-serif';
  const w=Math.min(width-22,c.measureText(text).width+26);
  rect(c,(width-w)/2,y,w,h,h/2,'rgba(246,247,226,.96)','rgba(103,132,106,.9)',.85);
  c.textAlign='center';c.textBaseline='middle';c.fillStyle='#354d3c';
  c.fillText(text,width/2,y+h/2+.3,w-18);
  c.restore();
}

module.exports={homeGuideText,createHomeGuide,drawHomeGuide};
