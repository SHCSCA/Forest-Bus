import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';

const require=createRequire(import.meta.url);
const search=[...require.resolve.paths('@napi-rs/canvas'),process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES].filter(Boolean);
const {createCanvas,Path2D}=require(require.resolve('@napi-rs/canvas',{paths:search}));
const canvas=createCanvas(512,256),c=canvas.getContext('2d');
const ink='#3E2A1E';
c.lineCap='round';c.lineJoin='round';
function wash(top,bottom,y=12,h=104) {
  const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,top);g.addColorStop(1,bottom);return g;
}
function draw(path,fill,stroke=ink,width=4.2) {
  const p=new Path2D(path);
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p);}
}
function cell(i,fn){c.save();c.translate(i%4*128,Math.floor(i/4)*128);fn();c.restore();}

cell(0,()=>{
  draw('M8 73 L33 57 L14 39 L48 42 L38 12 L62 34 L76 7 L83 40 L111 22 L98 53 L121 54 L98 71 L119 88 L85 86 L88 113 L68 93 L47 122 L47 92 L19 101 L32 81 Z',wash('#ffdc6c','#ee704d'));
  draw('M30 69 L49 58 L38 49 L57 53 L52 31 L66 49 L74 31 L78 53 L94 43 L86 62 L103 62 L86 72 L97 80 L78 77 L79 91 L67 80 L56 98 L57 80 L40 85 L48 73 Z',wash('#fff8cc','#ffc961'),'#d97839',2.2);
  draw('M15 55 L7 51 M94 15 L100 7 M107 106 L114 113',null,'#925332',3.1);
});
cell(1,()=>{
  c.save();c.translate(68,59);c.rotate(.16);c.translate(-68,-59);
  draw('M50 14 Q57 8 76 10 Q85 10 83 20 L72 72 Q70 77 61 75 Q54 75 54 70 Z',wash('#ff9d65','#e75243'),ink,6);
  draw('M55 87 Q58 80 67 80 Q80 82 77 94 Q75 105 63 104 Q51 102 55 87 Z',wash('#ffbb70','#e45547'),ink,5);
  draw('M57 23 Q63 18 71 19',null,'#fff0b6',4);c.restore();
  draw('M24 32 Q34 36 34 43 M22 48 Q32 48 33 57 M40 34 Q36 41 41 45',null,'#a54231',3.3);
  draw('M89 76 Q97 73 101 65 M96 79 Q102 81 108 79',null,'#ce5d41',3.3);
});
cell(2,()=>{
  c.translate(64,64);c.rotate(-.17);c.translate(-64,-64);
  draw('M17 26 L106 26 Q111 26 111 32 L111 43 Q96 45 102 56 Q105 61 112 61 L112 93 Q112 100 105 100 L19 100 Q13 100 13 94 L13 78 Q27 77 27 67 Q27 56 13 55 L13 34 Q13 26 17 26 Z',wash('#fff1aa','#e4a243'),ink,5);
  draw('M30 34 L97 34 M25 92 L92 92',null,'#b97f33',2.4);
  draw('M77 39 L77 45 M77 52 L77 58 M77 65 L77 71 M77 78 L77 86',null,'#a96c2f',3.1);
  draw('M48 43 L52 54 L62 58 L52 64 L48 77 L42 65 L33 60 L43 54 Z','#e9a73e','#aa6a32',2.3);
  draw('M91 47 L96 47 M90 56 L96 56 M90 66 L96 66',null,'#805732',2.6);
  c.save();c.globalCompositeOperation='destination-out';c.beginPath();c.arc(32,40,3,0,Math.PI*2);c.fill();c.restore();
});
cell(3,()=>{
  draw('M53 77 L61 20 Q62 10 70 15 Q78 35 94 36 Q107 40 103 53 Q97 68 84 71 Q88 57 81 52 L71 47 L64 93 Q60 109 42 112 Q22 115 21 101 Q20 86 39 80 Q46 77 53 77 Z',wash('#fff190','#e99c38'),ink,5.4);
  draw('M66 25 L60 62 M30 96 Q34 88 45 87 M76 31 Q81 40 91 42',null,'#fff6cb',3.2);
});
cell(4,()=>{
  draw('M60 7 Q63 41 72 48 Q86 57 118 62 Q84 70 76 76 Q63 85 61 119 Q55 87 46 78 Q38 69 9 64 Q40 57 48 49 Q56 39 60 7 Z',wash('#fff7af','#eeb343'),ink,4.8);
  draw('M60 24 L64 61 L105 62 L66 70 L61 104 L55 67 L24 64 L55 58 Z','#fff3b1',null);
  draw('M94 18 L96 24 L103 27 L96 30 L94 37 L91 30 L85 27 L92 25 Z','#ffe796','#784d34',2.2);
});
cell(5,()=>{
  draw('M13 91 Q3 82 10 70 Q14 63 22 62 Q15 45 29 37 Q37 32 44 36 Q49 14 68 18 Q82 20 84 33 Q98 26 106 38 Q111 47 106 57 Q123 60 121 75 Q119 89 105 91 Q98 106 82 101 Q68 115 52 104 Q36 111 26 99 Q19 99 13 91 Z',wash('#fffae4','#decbaa'),'#694c37',4.7);
  draw('M20 66 Q23 58 31 57 M47 40 Q48 28 60 25 M83 42 Q92 34 99 42',null,'#fffdf0',4.2);
  draw('M23 89 Q30 96 39 92 M54 97 Q68 103 73 94 M88 90 Q99 90 104 80',null,'#c8ad88',3);
});
cell(6,()=>{
  // Each quarter contains a single coloured curl for individually tumbling confetti.
  const colors=[['#fa997b','#c24f4a'],['#85cbda','#497f9b'],['#ffdb7d','#d79b42'],['#99c897','#638d6a']];
  colors.forEach(([light,shade],i)=>{
    c.save();c.translate(i%2*64,Math.floor(i/2)*64);
    const ribbon='M15 7 Q52 12 47 23 Q46 30 29 37 Q21 42 41 47 L37 57 Q7 50 13 39 Q16 31 34 25 Q41 22 11 17 Z';
    draw(ribbon,wash(light,shade,8,48),ink,3.4);
    draw('M29 31 Q40 26 44 24 M17 42 Q18 46 33 49',null,shade,3);
    draw('M17 10 Q28 12 36 15',null,'#fff2be',1.7);c.restore();
  });
});
cell(7,()=>{
  // Endpoints share one baseline, allowing the strip to follow a moving curve.
  const colors=['#d26e5d','#f0af64','#f4d484','#91b496','#7eb7c8'];
  draw('M6 85 Q62 10 122 85',null,'#f5d5a88c',23);
  for(let i=0;i<colors.length;i++){
    const y=78+i*3.3;
    draw('M6 '+y+' Q62 '+(8+i*3.3)+' 122 '+y,null,colors[i],3.8);
  }
  draw('M11 72 Q38 42 51 40',null,'#fff6d3',1.8);
});
const bytes=canvas.toBuffer('image/webp',82);
if(bytes.length>28_000)throw Error('VFX sheet exceeds 28 KB');
writeFileSync(new URL('../assets/props/vfx-sheet.webp',import.meta.url),bytes);
console.log(bytes.length+' bytes, 512 × 256 transparent WebP');
