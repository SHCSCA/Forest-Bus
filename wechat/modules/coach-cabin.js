'use strict';
const {art, line, oval}=require("./paint-kit.js");


// Coordinates are normalized to the empty side-view paintings. Each pair shares a window.
const cabins={
  2:{door:[.424,.200,.198,.627],rows:[[.650,.192,.269,.290,.717,.839]]},
  4:{door:[.300,.189,.157,.621],rows:[[.478,.183,.155,.303,.521,.578],[.797,.183,.156,.303,.844,.900]]},
  6:{door:[.264,.188,.139,.621],rows:[[.427,.185,.126,.303,.457,.508],[.562,.185,.124,.303,.598,.650],[.843,.185,.126,.303,.880,.927]]}
};
const iceCabins={
  2:{door:[.084,.371,.188,.363],rows:[[.334,.359,.500,.272,.482,.710]]},
  4:{door:[.421,.376,.150,.425],rows:[[.095,.385,.287,.268,.261,.328],[.614,.385,.290,.268,.743,.820]]},
  6:{door:[.353,.384,.182,.448],rows:[[.087,.398,.236,.278,.191,.241],[.559,.398,.168,.273,.627,.670],[.766,.396,.153,.278,.821,.866]]}
};

function cabin(color,cap){return (color==='blue'?iceCabins:cabins)[cap];}

function coachEntrance(box,color,cap){
  const [x,y,w,h]=cabin(color,cap).door;
  return {x:box.x+(x+w*.5)*box.w,y:box.y+(y+h)*box.h};
}

function drawCoachCabin(c,media,img,box,color,cap,load,open,seatLight){
  const {door,rows}=cabin(color,cap);
  const rider=load?art(c,media,'cast/'+color+'-stand.webp'):null;
  const {x,y,w,h}=box;
  if(rider?.height){
    let seat=0;
    for(const [wx,wy,ww,wh,...positions] of rows){
      const bottom=y+(wy+wh*.89)*h;
      const headH=wh*h*.83,sourceH=rider.height*.52;
      const headW=Math.min(headH*rider.width/sourceH,ww*w*.52);
      c.save();
      c.beginPath();c.rect(x+wx*w,y+wy*h,ww*w,wh*h);c.clip();
      for(const position of positions){
        if(++seat>load)break;
        const px=x+position*w;
        if(seatLight&&(load===cap||seat===load))
          oval(c,px,bottom-1,headW*.70,headH*.51,'#ffe4a98c');
        c.drawImage(rider,0,0,rider.width,sourceH,px-headW/2,bottom-headH,headW,headH);
      }
      c.restore();
    }
  }
  if(open<=0)return;
  const [dx,dy,dw,dh]=door;
  const left=x+dx*w,top=y+dy*h,width=dw*w,height=dh*h;
  c.save();c.beginPath();c.rect(left,top,width,height);c.clip();
  c.fillStyle='#493d33';c.fillRect(left,top,width,height);
  line(c,left,top+height*.92,left+width,top+height*.92,'#f0d1a0',Math.max(.6,height*.10));
  const sx=dx*img.width,sy=dy*img.height,sw=dw*img.width,sh=dh*img.height;
  if(cap===6){
    const panel=width*.5;
    c.drawImage(img,sx,sy,sw*.5,sh,left-panel*open,top,panel,height);
    c.drawImage(img,sx+sw*.5,sy,sw*.5,sh,left+panel*(1+open),top,panel,height);
  }else{
    c.drawImage(img,sx,sy,sw,sh,left+width*open*.88,top,width,height);
  }
  c.restore();
}

module.exports={coachEntrance,drawCoachCabin};
