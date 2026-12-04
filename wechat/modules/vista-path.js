'use strict';

// All the station's hand-drawn paths use move, line, quadratic, cubic and close.
// Replay them on the current 2D path so drawing and clipping work on WeChat too.
const pathCache=new Map();
const commands={M:['moveTo',2],L:['lineTo',2],Q:['quadraticCurveTo',4],C:['bezierCurveTo',6]};
function compileInkPath(source){
  const tokens=source.match(/[a-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi)||[];
  const ops=[];
  let cursor=0,command='M',x=0,y=0,startX=0,startY=0;
  while(cursor<tokens.length){
    if(/^[a-z]$/i.test(tokens[cursor]))command=tokens[cursor++];
    const op=command.toUpperCase();
    if(op==='Z'){
      ops.push(['closePath',[]]);x=startX;y=startY;continue;
    }
    const def=commands[op];
    if(!def||cursor+def[1]>tokens.length)throw Error('Invalid station drawing path: '+source);
    const coordinates=tokens.slice(cursor,cursor+def[1]).map(Number);
    if(command!==op)for(let i=0;i<coordinates.length;i+=2){coordinates[i]+=x;coordinates[i+1]+=y;}
    cursor+=def[1];x=coordinates[def[1]-2];y=coordinates[def[1]-1];
    ops.push([def[0],coordinates]);
    if(op==='M'){startX=x;startY=y;command=command==='M'?'L':'l';}
  }
  return ops;
}
function beginInkPath(c,source){
  let ops=pathCache.get(source);
  if(!ops){
    ops=compileInkPath(source);
    // Animated wisps generate a fresh path each frame. Cache only reusable artwork.
    if(!/\.\d{5,}/.test(source)&&pathCache.size<1200)pathCache.set(source,ops);
  }
  c.beginPath();
  for(const [method,coords] of ops)c[method](...coords);
}

module.exports={beginInkPath};
