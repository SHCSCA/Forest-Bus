const artScale=1260/768, artTrim=(1376*artScale-2240)/2, turn=2*Math.PI;

function artSpace(c){c.translate(-artTrim,0);c.scale(artScale,artScale);}
function polygon(c,pts){c.moveTo(...pts[0]);for(const p of pts.slice(1))c.lineTo(...p);c.closePath();}
function limit(n){return Math.max(0,Math.min(1,n));}
function blob(c,x,y,rx,ry,angle,stops){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);for(const [at,col] of stops)g.addColorStop(at,col);
  c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,turn);c.fill();c.restore();
}
function brush(c,color,w,x,y,mx,my,ex,ey){
  c.lineWidth=w;c.lineCap='round';c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(mx,my,ex,ey);c.stroke();
}
function ember(c,x,y,r,alpha,night=false){
  if(alpha<.02)return;
  c.save();c.globalAlpha*=alpha;
  blob(c,x,y,r*3,r*3,0,[[0,night?'#e2ffe4':'#ffebbb'],[.32,night?'rgba(158,246,193,.67)':'rgba(255,214,137,.75)'],[1,'rgba(233,249,195,0)']]);
  c.fillStyle=night?'#f1ffd2':'#fff6cf';c.beginPath();c.arc(x,y,r*.48,0,turn);c.fill();c.restore();
}
function washOnPlane(c,x,y,rx,ry,angle,strength,night=false) {
  const color=night?'254,185,105':'255,222,143';
  blob(c,x,y,rx,ry,angle,[[0,'rgba('+color+','+(.54*strength)+')'],[.35,'rgba('+color+','+(.38*strength)+')'],[.77,'rgba('+color+','+(.17*strength)+')'],[1,'rgba('+color+',0)']]);
}
function waterGlint(c,x,y,width,len,seconds,seed,warm,intensity){
  seconds=Math.floor(seconds*12)/12;
  const col=warm?'255,209,156':'227,255,235';
  blob(c,x,y+len*.48,width*.62,len*.65,0,[[0,'rgba('+col+','+(.29*intensity)+')'],[.6,'rgba('+col+','+(.11*intensity)+')'],[1,'rgba('+col+',0)']]);
  for(let i=0;i<9;i++) {
    const f=(i+.38)/9, wave=Math.sin(seconds*1.55+seed+i*1.11);
    const wx=x+Math.sin(f*9+seconds*.9+seed)*width*.16,wy=y+len*f+wave*1.1;
    const w=width*(.17+.51*Math.sin(f*Math.PI))*(.7+.24*Math.cos(i*3+seconds*1.25));
    const alpha=intensity*(.22+.23*(.5+.5*wave));
    brush(c,'rgba('+col+','+alpha+')',.8+1.3*(1-f),wx-w,wy,wx+.21*w,wy+wave*1.7,wx+w,wy-.45);
  }
}

const greenhousePanes=[
  [[691,171],[719,165],[771,255],[745,267]],[[725,161],[764,150],[808,241],[778,254]],
  [[770,147],[809,137],[855,226],[813,240]],[[813,138],[838,131],[878,218],[860,223]],
  [[800,291],[829,279],[829,312],[800,329]],[[837,276],[862,265],[861,299],[837,311]],
  [[868,264],[884,255],[885,290],[868,297]],[[441,232],[463,240],[440,276],[416,268]],
  [[468,241],[490,249],[469,284],[445,277]],[[492,250],[523,260],[501,294],[473,285]]
];
const sunCourt=[[430,530],[596,458],[620,477],[665,485],[691,462],[758,501],[639,554],[595,574],[499,549]];
function morningGlass(c,s) {
  // A full pass always takes eight seconds. The fixed masks preserve the timber mullions.
  const p=(1-Math.cos(s*turn/8))*.5, x=586+254*p;
  c.save();c.beginPath();for(const pane of greenhousePanes)polygon(c,pane);c.clip();
  const g=c.createLinearGradient(x-44,0,x+65,-37);
  for(const [stop,opacity] of [[0,0],[.24,.08],[.43,.40],[.51,.57],[.60,.26],[.70,.08],[.84,.26],[1,0]])g.addColorStop(stop,'rgba(255,254,212,'+opacity+')');
  c.fillStyle=g;c.fillRect(342,120,558,224);c.restore();
  c.save();c.beginPath();polygon(c,sunCourt);c.clip();
  // The sun carpet is cast on the courtyard plane. Its narrow shadows track
  // the greenhouse crossbars, including as the central glow travels behind actors.
  c.translate(567+41*p,521-10*p);c.transform(1,-.36,.67,.51,0,0);
  washOnPlane(c,0,0,112,44,0,1.15);
  for(const u of [-46,-13,20,53]){
    const bar=c.createLinearGradient(0,-25,0,27);
    bar.addColorStop(0,'rgba(127,116,75,0)');bar.addColorStop(.3,'rgba(121,111,73,.19)');bar.addColorStop(.75,'rgba(124,114,74,.16)');bar.addColorStop(1,'rgba(122,112,72,0)');
    c.fillStyle=bar;c.fillRect(u,-25,3.2,52);
  }
  for(let i=0;i<11;i++) {
    const dx=((i*71)%141)-70,dy=((i*23)%56)-28;
    blob(c,dx+3*Math.sin(s*.82+i),dy+1.7*Math.cos(s*.86+i),5.1,2.7, i*.8,[[0,'rgba(95,126,77,.27)'],[1,'rgba(97,127,82,0)']]);
  }
  c.restore();
}

function waterfall(c,s,still){
  // The two falls run across separate ledges. Leave the turquoise water and
  // mossy stones between them untouched, while the foam lands at each real foot.
  const lips=[[76,539,130,565],[111,611,159,637],[58,381,104,405]];
  for(const [index,[l,top,r,bottom]] of lips.entries()){
    c.save();c.beginPath();polygon(c,[[l,top+4],[r-6,top-1],[r,bottom-3],[r-10,bottom+4],[l+3,bottom+1]]);c.clip();
    for(let j=0;j<7;j++){
      const u=(j+.5)/7,at=still?.42:((s*.64+j*.38)%1);
      const px=l+(r-l-7)*u,y=top-5+at*(bottom-top+8);
      brush(c,'rgba(246,255,241,'+(.24+.16*Math.sin(Math.PI*at))+')',1.0+(j%3)*.44,px,y,px+1.8,y+3.6,px+1.2,y+8.4);
    }
    c.restore();
    for(let j=0;j<4;j++){
      const phase=still?.5:(s*1.27+j*.235+index*.17)%1,fx=l+7+(r-l-13)*j/4;
      const fx1=fx+(4+2*j)*phase,fy=bottom+2-5*Math.sin(phase*Math.PI);
      blob(c,fx1,fy,1.8+phase,1.0+phase*.5,0,[[0,'rgba(249,255,242,'+(.54*(1-phase))+')'],[1,'rgba(251,255,242,0)']]);
    }
  }
}

function leaves(c,s) {
  // A few end-leaf pairs move around the painted twigs; roots stay fixed.
  for(const [i,[x,y,dir]] of [[735,76,-1],[829,52,1],[930,77,-1],[877,199,1],[606,308,-1]].entries()){
    c.save();c.translate(x,y);c.rotate(dir*.13*Math.sin(s*1.23+i*1.6));
    brush(c,'rgba(114,116,76,.76)',.8,0,0,dir*.8,6,dir*2,12);
    for(const [k,dy] of [3.7,8.2].entries()){
      const sign=k===0?-1:1;c.save();c.translate(dir*1.0,dy);c.rotate(sign*.61);
      c.fillStyle=k?'#a1b88a':'#b4c995';c.strokeStyle='#919b71';c.lineWidth=.55;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-2.8,2.2,-.2,6.8);c.quadraticCurveTo(2.3,3.5,0,0);c.fill();c.stroke();c.restore();
    }c.restore();
  }
}

function nightLighting(c,s,options,cues) {
  const lantern=cues.find(e=>e.type==='lantern'), boost=lantern?.amount||0;
  for(const [i,[x,y,rx,ry,angle]] of [[615,462,53,17,-.29],[779,506,50,17,-.30],[918,449,31,13,-.27]].entries()){
    const breath=.78+.18*Math.cos(s*1.16+i*1.5);
    washOnPlane(c,x,y,rx,ry,angle,breath,true);
  }
  waterGlint(c,833,641,26,96,s,.2,true,.77);
  waterGlint(c,420,373,17,67,s,2,true,.65);
  for(const [i,[x,y]] of [[450,630],[645,685],[897,639]].entries()) {
    const progress=(s*.33+i*.31)%1;
    c.save();c.strokeStyle='rgba(255,203,170,'+(.34*(1-progress))+')';c.lineWidth=.9;
    c.beginPath();c.ellipse(x,y+5,4.5+progress*11,1.3+progress*3,0,0,turn);c.stroke();c.restore();
  }
  if(options.selected?.has(13)) {
    washOnPlane(c,343,596,24,10,-.31,.94,true);
    washOnPlane(c,614,507,35,12,.16,.82+.8*boost,true);
    waterGlint(c,594,603,25,95,s,2.6,true,.94+boost*.9);
    waterGlint(c,404,622,13,48,s,.7,true,.69);
    if(boost>.01)blob(c,615,505,13,17,0,[[0,'rgba(255,223,143,'+(.34*boost)+')'],[1,'rgba(255,222,141,0)']]);
  }
  const strike=cues.find(q=>q.type==='chime');
  const sway=strike?.amount*Math.sin((strike?.progress||0)*13.5)||0;
  if(options.selected?.has(12)||strike) {
    blob(c,1034+5*sway,548,26+5*Math.abs(sway),8,-.28+.20*sway,[[0,'rgba(175,241,202,'+(.22+Math.abs(sway)*.34)+')'],[.58,'rgba(212,240,184,.13)'],[1,'rgba(185,232,191,0)']]);
  }
}

export function drawAmbientSurfaces(c,worldId,seconds,options,cues) {
  c.save();artSpace(c);
  if(worldId===1) {
    const waterTime=Math.floor(seconds*12)/12;
    c.save();c.globalAlpha*=options.effects.includes('lanterns')?1:.72;morningGlass(c,seconds);c.restore();
    waterfall(c,waterTime,options.reduce);leaves(c,seconds);
    waterGlint(c,1194,554,38,122,seconds,1,false,.94);
    waterGlint(c,1071,676,25,70,seconds,.3,false,.83);
    waterGlint(c,1130,622,19,60,seconds,2.1,false,.75);
    waterGlint(c,276,526,15,29,seconds,2.9,false,.59);
  }else nightLighting(c,seconds,options,cues);
  c.restore();
}

const slip={x:1025,y:459,w:14,h:33,pivot:[1031.8,462.6],outline:[[1030.1,461.8],[1033.9,461.7],[1034.9,464.6],[1034.7,477],[1035.3,487.9],[1033.3,488.9],[1027.6,488.2],[1027.7,477],[1027.3,467.8],[1028.2,464.5]]};
let movingPaper=null;
function preparePaper(source,makeCanvas){
  if(movingPaper?.source===source)return movingPaper;
  if(!source||!makeCanvas)return null;
  const {x,y,w,h,outline}=slip,tag=makeCanvas(w*3,h*3),patch=makeCanvas(w*3,h*3);
  if(!tag||!patch)return null;
  function lay(cv,healed){
    const pen=cv.getContext('2d');pen.scale(3,3);pen.translate(-x,-y);pen.beginPath();polygon(pen,outline);pen.clip();
    // Sample the adjacent area along the diagonal wooden crossbar, so its ink
    // line continues through the gap when this single paper slip swings away.
    if(healed)pen.drawImage(source,x-7.2,y-2.9,w,h,x,y,w,h);
    else pen.drawImage(source,x,y,w,h,x,y,w,h);
  }
  lay(tag,false);lay(patch,true);movingPaper={tag,patch,source};return movingPaper;
}

export function drawMovingChimes(c,media,seconds,options,cues){
  const cue=cues.find(q=>q.type==='chime'),paper=preparePaper(media('worlds/sakura-finished.webp'),options.view?.cacheCanvas);
  if(!paper||options.reduce)return;
  const hit=cue ? cue.amount*Math.sin(cue.progress*Math.PI*4) : 0;
  const wind=Math.sin(seconds*turn/4.15)*Math.PI/60;
  const a=wind*(1-(cue?.amount||0))+(Math.PI/12)*hit;
  const {pivot:[px,py],x,y,w,h}=slip;
  c.save();artSpace(c);c.drawImage(paper.patch,x,y,w,h);
  c.translate(px,py);c.rotate(a);c.drawImage(paper.tag,x-px,y-py,w,h);c.restore();
  if(cue?.amount>.02){
    const tipX=(px-Math.sin(a)*23.8)*artScale-artTrim,tipY=(py+Math.cos(a)*23.8)*artScale;
    for(let i=0;i<4;i++){
      const u=limit(cue.progress*1.16-i*.11);
      if(u>0&&u<1)ember(c,tipX+(i-1.4)*8*u,tipY+3+u*(17+4*i),1.8,Math.sin(Math.PI*u)*cue.amount,true);
    }
  }
}

export function drawRailWash(c,x,y,pitch,size,seconds,strength,alpha){
  c.save();c.globalAlpha*=alpha;c.translate(x,y);c.rotate(pitch);c.scale(size,size);
  // Pool on the sleepers just ahead of the engine, with secondary sweeps from
  // the carriage windows on the near rail. This follows the engine at every bend.
  blob(c,-57,-1,47,13,-.06,[[0,'rgba(255,219,126,'+(.31+.27*strength)+')'],[.52,'rgba(255,200,110,.20)'],[1,'rgba(255,204,111,0)']]);
  for(let j=0;j<3;j++)blob(c,4+j*17,6.8,6,2.1,0,[[0,'rgba(255,219,140,.52)'],[1,'rgba(255,205,125,0)']]);
  c.restore();
  // The bamboo that borders the bend picks up the lamp as it passes.
  const reach=limit(1-Math.abs(x-1940)/145);
  if(reach>0){
    c.save();c.globalAlpha*=reach*alpha;
    brush(c,'rgba(242,226,147,.41)',2.2,1988,483,2000,465,2016,456);
    brush(c,'rgba(241,222,144,.35)',1.8,2013,471,2020,457,2034,449);c.restore();
  }
}

export function drawContactEchoes(c,worldId,seconds,options,frame) {
  if(options.reduce)return;
  for(const cue of frame.cues){
    const {x,y,amount,progress}=cue;
    if(amount<.01)continue;
    if(cue.type==='bell'){
      c.save();c.lineWidth=1.3;
      for(let i=0;i<2;i++){
        const p=limit(progress*1.31-i*.23);if(p<=0||p>=1)continue;
        c.strokeStyle='rgba(241,184,80,'+(.9*(1-p))+')';c.beginPath();c.ellipse(x,y-3,7+37*p,7+28*p,0,-1.07,1.08);c.stroke();
        c.beginPath();c.ellipse(x,y-3,7+37*p,7+28*p,0,2.04,4.13);c.stroke();
      }
      const actor=frame.actors.find(a=>a.color==='red');
      if(actor){c.strokeStyle='rgba(242,186,81,'+(.55*amount)+')';c.beginPath();c.ellipse(actor.x,actor.y+2,14+23*progress,4+6*progress,-.12,0,turn);c.stroke();}
      c.restore();
    }else if(cue.type==='cup'){
      for(let j=0;j<2;j++){
        const shift=Math.sin(seconds*2.1+j*2);
        brush(c,'rgba(225,252,246,'+(.73*amount)+')',1.6-j*.32,x-3+6*j,y-2,x-6+6*j+5*shift,y-10-j*2,x-1+5*j+3*shift,y-19-j*4);
      }
    }else if(cue.type==='firefly'){
      const blue=frame.actors.find(a=>a.color==='blue');
      if(blue){
        blob(c,blue.x+7,blue.y-.43*blue.h,27,22,0,[[0,'rgba(178,252,195,'+(.448*amount)+')'],[1,'rgba(170,250,192,0)']]);
        blob(c,blue.x+7,blue.y+3,37,8,-.14,[[0,'rgba(163,231,166,'+(.532*amount)+')'],[1,'rgba(160,232,164,0)']]);
      }
    }
  }
  if(worldId!==2)return;
  const flock=frame.cues.find(q=>q.type==='firefly');
  for(let i=0;i<4;i++) {
    const px=1960+i*31+28*Math.cos(seconds*.62+i),py=692+i*24+18*Math.sin(seconds*.72+i);
    const p=flock?.progress||0,travel=flock?Math.sin(Math.PI*Math.min(1,p*1.05))**.66:0;
    const blend=travel>.65?1:travel/.65;
    const ease=blend*blend*(3-2*blend),phase=p*Math.PI*4+i*1.55;
    const targetX=(flock?.x||px)+Math.sin(phase)*(12+3*i),targetY=(flock?.y||py)-7+Math.sin(2*phase)*(6+1.4*i);
    const fx=px+(targetX-px)*ease,fy=py+(targetY-py)*ease-Math.sin(Math.PI*ease)*(62+i*11);
    ember(c,fx,fy,2.8+.46*Math.cos(seconds*2+i),.73+.24*Math.sin(seconds*1.65+i),true);
  }
}
