import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

// 每格保留透明边缘，缩小时不会采样到相邻帧。生成 Web 与微信原生同一份绘稿。
const req=createRequire(import.meta.url);
const {createCanvas,Path2D}=req('@napi-rs/canvas');
const tile=112,cols=6,rows=5,atlas=createCanvas(tile*cols,tile*rows);
const brush=atlas.getContext('2d'),tau=2*Math.PI;
const ink='#705442';
function ellipse(x,y,rx,ry,fill,rotation=0){
  brush.fillStyle=fill;brush.beginPath();brush.ellipse(x,y,rx,ry,rotation,0,tau);brush.fill();
}
function path(d,fill,stroke,lineWidth=1){
  const p=new Path2D(d);
  if(fill){brush.fillStyle=fill;brush.fill(p);}
  if(stroke){brush.strokeStyle=stroke;brush.lineWidth=lineWidth;brush.stroke(p);}
}
function glow(x,y,w,h,color,edge){
  brush.save();brush.translate(x,y);brush.scale(w,h);
  const g=brush.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,edge);ellipse(0,0,1,1,g);brush.restore();
}
function cell(col,row,draw) {
  brush.save();brush.translate(col*tile,row*tile);brush.scale(tile/100,tile/100);
  brush.lineJoin='round';brush.lineCap='round';draw();brush.restore();
}
function steam(phase) {
  for(let i=0;i<4;i++){
    const angle=phase+i*1.52,x=35+i*8+Math.sin(angle)*5,y=62-i*9+Math.cos(angle)*2;
    glow(x,y,17+i*2,17+i,'rgba(255,255,242,.49)','rgba(255,255,245,0)');
  }
  brush.save();brush.globalAlpha=.27;
  const offset=Math.sin(phase)*3;
  path('M41 79 C23 66 56 58 43 42 C39 35 47 29 '+(50+offset)+' 23',null,'#fffdf0',1.1);
  brush.restore();
}
function ripple(phase){
  for(let i=0;i<3;i++){
    const t=(phase/tau+i/3)%1,rx=9+32*t,ry=2.4+8*t;
    brush.strokeStyle='rgba(247,251,222,'+(.68*Math.sin(t*Math.PI))+')';
    brush.lineWidth=1.7-.75*t;brush.beginPath();brush.ellipse(50,54,rx,ry,-.065,.15,2.6);brush.stroke();
    brush.beginPath();brush.ellipse(50,54,rx,ry,-.065,3.4,5.7);brush.stroke();
  }
}
function spray(phase){
  for(let i=0;i<9;i++){
    const travel=(phase/tau+i*.37)%1,side=i%2?1:-1;
    const x=50+side*travel*(16+i*1.9),y=78-48*Math.sin(travel*Math.PI)*(1-i*.05);
    ellipse(x,y,2+travel,2.5+travel,'rgba(245,253,244,'+Math.sin(Math.PI*travel)*.8+')');
  }
  glow(50,76,29,9,'#e2f0dca8','#e6f2e200');
}
for(let i=0;i<cols;i++){
  const phase=tau*i/cols;
  cell(i,0,()=>steam(phase));cell(i,1,()=>ripple(phase));cell(i,2,()=>spray(phase));
}
cell(0,3,()=>{
  for(const [x,y,w,h] of [[29,58,23,11],[41,51,20,16],[56,44,18,17],[70,53,21,14],[80,59,14,7],[49,60,32,9]])
    glow(x,y,w,h,'rgba(255,255,244,.86)','rgba(255,250,238,0)');
});
cell(1,3,()=>{
  path('M51 3 Q53 30 46 83 M52 16 Q41 31 37 46 M51 12 Q62 24 64 38',null,'#746949',1.9);
  for(let branch=0;branch<3;branch++){
    const length=[13,7,6][branch];
    for(let i=0;i<length;i++){
      const y=21+i*(branch===0?5.1:4.1),x=[51-i*.45,43-i*.9,57+i*.7][branch];
      const sign=i%2?1:-1;
      ellipse(x+sign*2,y,4.7*(1-i/length*.56),3.5,['#ad84b7','#c8a7d8','#d6b7da'][i%3],sign*.45);
    }
  }
  ellipse(46,13,5,2.7,'#899969',-.45);ellipse(58,17,6,2.8,'#91a076',.5);
});
cell(2,3,()=>{
  path('M50 3 L50 24 M50 68 L50 83',null,ink,1.9);
  glow(50,49,32,32,'#f7c77686','#e7b57200');
  path('M39 28 Q50 24 60 28 C70 41 68 58 58 67 Q49 71 40 66 C31 56 31 39 39 28Z','#ffdfae',ink,1.6);
  path('M43 29 Q36 47 43 65 M57 29 Q64 47 56 66 M50 28 L50 67',null,'#d7a67a',1);
  path('M39 28 Q50 25 60 28 M40 66 Q50 70 59 66',null,'#a97953',2.7);
  path('M50 81 L47 90 M50 81 L50 92 M50 81 L53 90',null,'#c98665',1.2);
});
cell(3,3,()=>{
  path('M50 2 L50 23 M50 40 L50 57',null,ink,1.4);
  path('M39 41 Q39 24 49 23 Q59 22 61 40 Q49 44 39 41Z','#d5ece4',ink,1.3);
  path('M42 37 Q42 31 47 28',null,'#ffffff',1.4);
  path('M49 49 L53 57 L52 83 L43 88 L46 59Z','#d4e4cb','#879c8d',1.1);
  path('M47 65 L50 68 L46 75',null,'#8db1ba',1.2);
});
cell(4,3,()=>{
  // 列车朝左，轨面在车轮底端。两节暖灯客车接在机车后方。
  path('M3 61 L6 54 L9 54 L9 44 L12 42 L13 33 L18 33 L17 43 L28 43 L28 33 L40 33 L40 61Z','#4b6759','#5b5145',1);
  path('M8 33 L20 33 M25 32 L42 32 M5 58 L40 58',null,'#ac8c61',1.5);
  path('M42 60 L42 40 Q42 37 45 37 L65 37 Q67 37 67 40 L67 60Z M69 60 L69 40 Q69 37 72 37 L91 37 Q94 37 94 40 L94 60Z','#75554b','#554d42',1);
  path('M42 39 Q53 34 67 39 M69 39 Q82 34 94 39',null,'#394f49',2.7);
  for(const x of [31,45,52,59,72,79,86]){
    brush.fillStyle='#ffe3a0';brush.fillRect(x,42,4.6,7);brush.fillStyle='#c8a481';brush.fillRect(x+2,42,.6,7);
  }
  for(const x of [12,22,34,47,62,74,89]){
    ellipse(x,61,3.3,3.3,'#48483e');ellipse(x,61,1.1,1.1,'#c9b788');
  }
  path('M10 61 L25 61',null,'#d1b48a',1);
  ellipse(6.5,49,2.3,2.3,'#ffe8a1');glow(7,49,5,5,'#fff0aaad','#fff0aa00');
});
cell(5,3,()=>{
  glow(50,55,43,24,'#fff1afac','#fae6a100');
  ellipse(50,65,21,5,'#c3ba7e8c');
  for(let i=-2;i<=2;i++){
    brush.save();brush.translate(50+i*3,63);brush.rotate(i*.44);
    path('M0 1 Q-10 -8 -1 -22 Q7 -14 0 1Z',i%2?'#f5b99d':'#f9d0b0','#c98d75',.8);brush.restore();
  }
  ellipse(51,54,2,5,'#fff4b3');
});
cell(0,4,()=>glow(50,50,46,46,'#ffedb6bb','#f5d28300'));
cell(1,4,()=>{
  path('M14 59 C16 43 39 27 69 29 Q72 32 72 37 L81 31 C87 54 68 70 47 72 Q25 73 14 59Z','#f2c4c6');
  path('M23 60 Q41 57 66 40',null,'#e4acb9',1.3);
});
cell(2,4,()=>{
  glow(50,50,46,46,'#f4ff939e','#e9ff9a00');ellipse(50,50,4.2,4.2,'#ffffd1');
});
cell(3,4,()=>{
  for(let i=0;i<12;i++){
    brush.save();brush.globalAlpha=.04;
    path('M1 '+(52+i)+' Q22 '+(29+i)+' 50 '+(41+i)+' T99 '+(29+i),null,i<6?'#d5f9cb':'#f3d4eb',2.5);brush.restore();
  }
});
cell(4,4,()=>{
  const g=brush.createLinearGradient(35,0,61,97);g.addColorStop(0,'#fff2bf8f');g.addColorStop(.68,'#fff2c022');g.addColorStop(1,'#fff2bf00');
  path('M21 2 L31 2 L91 97 L61 97Z M37 2 L40 2 L94 83 L84 84Z',g);
});
cell(5,4,()=>{
  glow(50,50,26,26,'#fff9d785','#fffadd00');
  path('M50 30 Q52 47 67 50 Q52 52 50 70 Q48 53 32 50 Q48 48 50 30Z','#fffae2');
});
const root=new URL('../',import.meta.url);
for(const [folder,ext,mime] of [['assets/worlds/fx/','webp','image/webp'],['production/wechat-art/assets/worlds/fx/','png','image/png']]){
  const dest=new URL(folder,root);await mkdir(fileURLToPath(dest),{recursive:true});
  await writeFile(new URL('vista.'+ext,dest),atlas.toBuffer(mime));
}
