import {label,rect,oval,line,pressScale} from './paint-kit.mjs';

export const ink='#443b30';
export const leaf='#28674f';
export const inkSoft='#7c7164';
export const hairline='#e9e1d3';
const center={align:'center',bold:true};
export function bookHeader(c,v,title,tabs,key,current,caption=''){
  const {stage,hitboxes:h}=v,y=stage.headerY+15;
  const tint=c.createLinearGradient(0,0,0,stage.h);
  tint.addColorStop(0,'#fffcf5');tint.addColorStop(1,'#f8f3e9');
  c.fillStyle=tint;c.fillRect(0,0,375,stage.h);
  const message=!caption&&v.toast;
  label(c,message||title,187.5,y,message?13:21,message?leaf:ink,{...center,serif:!message,max:stage.capBottom?146:244});
  const scale=pressScale(h,'close',null);
  c.save();c.translate(36,y);c.scale(scale,scale);c.lineJoin='round';c.lineCap='round';
  oval(c,0,0,17,17,'#f2ede1');
  c.strokeStyle='#584c3e';c.lineWidth=2.1;c.beginPath();c.moveTo(2.5,-6);c.lineTo(-3.5,0);c.lineTo(2.5,6);c.stroke();
  c.restore();h.push({x:13,y:stage.headerY,w:46,h:37,action:'close',value:null});
  if(caption){
    const status=current!=='supplies'&&v.toast;
    label(c,status||caption,187.5,y+30,12,status?leaf:inkSoft,{align:'center',max:300,bold:!!status});
  }
  const lineY=y+(caption?69:48),w=337/Math.max(1,tabs.length);
  line(c,20,lineY+20,355,lineY+20,hairline,1);
  tabs.forEach(([name,id],i)=>{
    const on=current===id,x=19+w*i,cx=x+w/2;
    label(c,name,cx,lineY,14.5,on?leaf:inkSoft,{align:'center',bold:on});
    if(on)rect(c,cx-15,lineY+18,30,3.5,2,'#428168');
    h.push({x,y:lineY-21,w,h:44,action:key,value:id});
  });
  return lineY+20;
}
export function bookButton(c,v,text,x,y,w,h,action,value,style='main'){
  const main=style==='main',minor=style==='minor';
  const scale=pressScale(v.hitboxes,action,value);
  c.save();c.translate(x+w/2,y+h/2);c.scale(scale,scale);
  if(main)rect(c,-w/2,2-h/2,w,h,h*.44,'#25654d');
  rect(c,-w/2,-h/2,w,h,h*.44,main?'#397b5e':minor?'#e1eee5':'#ece6da');
  label(c,text,0,.5,h>=41?15:13,main?'#fffdf2':minor?leaf:inkSoft,{...center,max:w-14});
  c.restore();
  if(action)v.hitboxes.push({x,y,w,h,action,value});
}
