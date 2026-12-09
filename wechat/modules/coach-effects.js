'use strict';
const {oval}=require("./paint-kit.js");


function creamPuff(c,x,y,r){
  oval(c,x,y+r*.17,r*1.07,r*.57,'#d6ae87a3');
  oval(c,x-r*.50,y,r*.56,r*.44,'#fff1d7');
  oval(c,x,y-r*.21,r*.53,r*.58,'#fff8e8');
  oval(c,x+r*.51,y+r*.04,r*.51,r*.41,'#fff1d7');
}

function sugarHeart(c,x,y,r){
  c.save();c.translate(x,y);c.scale(r,r);c.beginPath();c.moveTo(0,.95);
  c.bezierCurveTo(-1.8,-.12,-.63,-1.47,0,-.53);
  c.bezierCurveTo(.72,-1.45,1.62,-.16,0,.95);
  c.fillStyle='#f29bad';c.fill();c.strokeStyle='#b85c73';c.lineWidth=.15;c.stroke();c.restore();
}

function sugarBerry(c,x,y,r,blue){
  oval(c,x,y,r*.53,r*.61,blue?'#7969ba':'#e7666a');
  oval(c,x-r*.13,y-r*.17,r*.13,r*.13,'#fff0d7');
  oval(c,x+r*.13,y-r*.51,r*.27,r*.14,blue?'#4c4679':'#799a54');
}

module.exports={creamPuff,sugarHeart,sugarBerry};
