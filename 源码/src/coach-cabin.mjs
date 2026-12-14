import {art, line, oval} from './paint-kit.mjs';
import {coachCabin} from './coach-geometry.mjs';

export function coachEntrance(box,color,cap,original=false,story=false){
  const [x,y,w,h]=coachCabin(color,cap,original,story).door;
  return {x:box.x+(x+w*.5)*box.w,y:box.y+(y+h)*box.h};
}

export function drawCoachCabin(c,media,img,box,color,cap,load,open,seatLight,original=false,story=false,frame=null){
  const {door,rows}=coachCabin(color,cap,original,story);
  const rider=load?art(c,media,'cast/'+color+'-stand.webp'):null;
  const {x,y,w,h}=box;
  if(rider?.height){
    let seat=0;
    for(const [wx,wy,ww,wh,...positions] of rows){
      const bottom=y+(wy+wh*.89)*h;
      const headH=wh*h*.83,sourceH=rider.height*.52;
      const headW=Math.min(headH*rider.width/sourceH,ww*w*((original||story)?.94:.52));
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
  c.fillStyle='#6b4637';c.fillRect(left,top,width,height);
  if(seatLight){c.fillStyle='#ffdb8c';c.fillRect(left,top,width,height*.84);}
  line(c,left,top+height*.92,left+width,top+height*.92,'#f0d1a0',Math.max(.6,height*.10));
  const sx=(frame?.x??0)+dx*img.width,sy=(frame?.y??0)+dy*img.height,sw=dw*img.width,sh=dh*img.height;
  if(cap===6){
    const panel=width*.5;
    c.drawImage(frame?.sheet??img,sx,sy,sw*.5,sh,left-panel*open,top,panel,height);
    c.drawImage(frame?.sheet??img,sx+sw*.5,sy,sw*.5,sh,left+panel*(1+open),top,panel,height);
  }else{
    c.drawImage(frame?.sheet??img,sx,sy,sw,sh,left+width*open*.88,top,width,height);
  }
  c.restore();
}
