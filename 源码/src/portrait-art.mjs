import {width} from './layout.mjs';

// Registration expressed in the source artwork, independent of atlas resolution.
const portraitWidth=1080,portraitHeight=2340,coreTop=796,coreEnd=1404;
const seam=29,atlasHeight=1790;
const sheets=new WeakMap();
// Open-water points in the registered lake portrait, just below the hydrangeas.
const streamMarks=[[214,1389,12,1.9],[236,1402,19,2.2],[264,1426,21,2.5]];

export function drawStreamRipples(c,view,world){
  const time=view.reduce?0:Math.floor((view.homeTime??view.t)*12/1000)/12;
  const scale=world.worldW/portraitWidth;
  c.save();
  c.translate(world.x(0),world.top-coreTop*scale);c.scale(scale,scale);c.lineCap='round';
  for(const [i,[x,y,span,bend]] of streamMarks.entries()){
    const phase=time*1.23+i*2.2;
    const glow=view.reduce ? .6 : (1+Math.sin(phase))*.5;
    const travel=view.reduce?0:Math.sin(phase-.75)*1.5;
    c.strokeStyle='rgba(250,255,230,'+(.12+.13*glow)+')';c.lineWidth=1.45;
    c.beginPath();c.moveTo(x-span+travel,y);
    c.quadraticCurveTo(x+travel,y+bend,x+span*.65+travel,y-.9);c.stroke();
  }
  c.restore();
}

function atlasFor(media,view,finished){
  const name=view.profile.activeWorld===2?'sakura':'lake';
  const prefix='worlds/'+name+'-surround'+(finished?'':'-base');
  const ready=view.kind!=='wechat'||view.homePackState==='ready';
  const full=ready&&media(prefix+'.webp');
  return full?.width?full:media(prefix+'-preview.webp');
}

export function drawPortraitExtension(c,media,view,world){
  if(!Number.isFinite(world.top))return;
  // A first frame can arrive before even the offline thumbnail has decoded.
  const lake=view.profile.activeWorld!==2;
  const wash=c.createLinearGradient(0,0,0,view.stage.h);
  wash.addColorStop(0,lake?'#c6e9ec':'#a39cbf');
  wash.addColorStop(.48,lake?'#edf0d9':'#edd1c8');
  wash.addColorStop(1,lake?'#9ad7cd':'#939eb9');
  c.fillStyle=wash;c.fillRect(0,0,width,view.stage.h);
}

function makeSheet(view,atlas){
  const stored=sheets.get(atlas);
  if(stored&&stored.factory===view.cacheCanvas)return stored.sheet;
  const w=atlas.width,h=Math.round(w*portraitHeight/portraitWidth);
  const sheet=view.cacheCanvas?.(w,h);
  if(!sheet){
    sheets.set(atlas,{factory:view.cacheCanvas,sheet:null});
    return null;
  }
  const c=sheet.getContext('2d'),sy=atlas.height/atlasHeight,dy=h/portraitHeight;
  const top=coreTop+seam,bottom=coreEnd-seam;
  c.clearRect(0,0,w,h);
  c.drawImage(atlas,0,0,w,top*sy,0,0,w,top*dy);
  c.drawImage(atlas,0,(coreTop+seam)*sy,w,(portraitHeight-bottom)*sy,
    0,bottom*dy,w,(portraitHeight-bottom)*dy);
  {
    // Erase the centre and feather only the static paint over the animated edge.
    const fade=c.createLinearGradient(0,coreTop*dy,0,coreEnd*dy);
    const f=seam/(coreEnd-coreTop);
    fade.addColorStop(0,'transparent');fade.addColorStop(f,'#000');
    fade.addColorStop(1-f,'#000');fade.addColorStop(1,'transparent');
    c.fillStyle=fade;c.globalCompositeOperation='destination-out';
    c.fillRect(0,coreTop*dy,w,(coreEnd-coreTop)*dy);
    c.globalCompositeOperation='source-over';
  }
  sheets.set(atlas,{factory:view.cacheCanvas,sheet});
  return sheet;
}

export function blendPortraitEdges(c,media,view,world,finished){
  if(!Number.isFinite(world.top))return;
  const atlas=atlasFor(media,view,finished);
  if(!atlas?.width)return;
  const sheet=makeSheet(view,atlas);
  const x=world.x(0),w=world.worldW,s=w/portraitWidth;
  const top=world.top,base=top+world.worldH,stageH=view.stage.h;
  const y=top-coreTop*s,tail=base+(portraitHeight-coreEnd)*s;
  if(!sheet){
    // Older clients may return the main canvas when asked for an offscreen one.
    // These two source rectangles contain only the sky and the shoreline.
    const sh=atlas.height/atlasHeight;
    if(top>0)c.drawImage(atlas,0,0,atlas.width,coreTop*sh,x,Math.min(0,y),w,top-Math.min(0,y));
    if(base<stageH)c.drawImage(atlas,0,(coreTop+2*seam)*sh,atlas.width,(portraitHeight-coreEnd)*sh,
      x,base,w,Math.max(stageH,tail)-base);
    return;
  }
  // The transparent middle allows the entire exterior to cost one image draw.
  // For extra-tall screens extend only distant sky / foreground water.
  c.drawImage(sheet,x,y,w,portraitHeight*s);
  const outer=100,dh=outer*s,sh=outer*sheet.height/portraitHeight;
  if(y>.5)c.drawImage(sheet,0,0,sheet.width,sh,x,0,w,y+dh);
  if(tail<stageH-.5)c.drawImage(sheet,0,sheet.height-sh,sheet.width,sh,x,tail-dh,w,stageH-tail+dh);
}
