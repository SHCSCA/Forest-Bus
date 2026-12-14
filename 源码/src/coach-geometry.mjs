import {coachConfig} from './coach-config.mjs';
import {colors} from './core.mjs';

// 原车尺寸、微信图最长边、WebP / PNG 的实测透明边距。每组按红蓝黄绿紫排列，
// 每四位为左上右下 (alpha >= 128)。不用在每帧读回画布，也不依赖原车是否已加载。
const bodies=[
  [160,118,90, '1111 1111 1211 1111 1111','1011 1111 0101 1110 1111'],
  [101,160,78, '1111 1111 1111 1111 1111','0001 1111 1111 1111 1110'],
  [115,160,78, '1111 1111 1111 1111 1111','1110 0100 1111 1111 1111'],
  [175,96,116, '1111 2111 1111 1111 1110','1101 1111 1100 1000 0010'],
  [110,175,88, '1111 1111 1121 2111 1111','0101 1111 1111 1111 0100'],
  [121,175,88, '1111 1111 1111 1111 1111','1111 1111 1111 1101 1101'],
  [273,165,132,'1101 1111 1111 1111 1111','1100 0101 0100 0111 1010'],
  [165,295,110,'1111 1111 2121 1111 1111','1111 1111 1110 1111 1101'],
  [165,257,110,'1111 1111 1211 1221 1112','1111 1110 1111 1111 1111']
];

export function coachBox(img,car,dir,w,h,story=false){
  const row=3*(car.cap/2-1)+(dir==='up'?1:dir==='down'?2:0);
  const [bw,bh,size,web,wx]=bodies[row],native=Math.max(img.width,img.height)===size;
  const color=car.color,i=colors.indexOf(color)*5,trim=native?wx:web;
  // 原车仅三个视图含半透明边，保留其非对称偏移。
  const left=row===2?Number(!native||color!=='green'):
    Number(native&&(row===1&&color==='green'||row===8&&(color==='blue'||color==='purple')));
  const top=Number(row===2),bottom=Number(row===2||row===8);
  const s=Math.min(w/bw,h/bh);
  // 童话系列在导出时已逐边去掉透明留白，直接套用同色原车可见边界。
  if(story)return {x:(left-bw/2)*s,y:(top-bh/2)*s,w:(bw-left)*s,h:(bh-top-bottom)*s};
  const sx=(bw-left)*s/(img.width-trim[i]-trim[i+2]),sy=(bh-top-bottom)*s/(img.height-trim[i+1]-trim[i+3]);
  return {x:(left-bw/2)*s-trim[i]*sx,y:(top-bh/2)*s-trim[i+1]*sy,w:img.width*sx,h:img.height*sy};
}

function measure(color,cap){
  const {door,windows}=coachConfig.sideFrames[cap],top=coachConfig.glassTop[color][cap/2-1];
  // 每扇乘客窗容纳两人，门框单独保留给开合和上客动线。
  const rows=windows.map(([left,right])=>{
    const width=right-left;
    return [left,top+.026,width,.164,left+width*.28,left+width*.72];
  });
  return {door:[door[0],top+.015,door[1]-door[0],.435],rows};
}

const cabins=new Map(coachConfig.designs.filter(design=>design.series==='dessert').map(({color})=>[
  color,Object.fromEntries([2,4,6].map(cap=>[cap,measure(color,cap)]))
]));

// 原车是右向侧视，后排、前门和甜品巴士的左向素材位置不同。
function standard(w,h,y,height,windows,door){
  const [dx,dy,dw,dh]=door;
  return {door:[dx/w,dy/h,dw/w,dh/h],rows:windows.map(([left,right])=>
    [left/w,y/h,(right-left)/w,height/h,(left+right)*.5/w])};
}
const factory={
  2:standard(160,118,51,19,[[24,50],[58,84]],[91,51,23,34]),
  4:standard(175,96,38,16,[[34,54],[61,80],[88,109],[115,134]],[141,37,12,31]),
  6:standard(273,165,96,20,[[22,49],[56,82],[89,116],[122,149],[155,182],[190,215]],[236,92,14,40])
};
// 垂耳兔单窗单座，双层车先坐下层。留出右侧门和耳朵的位置。
const deck=y=>[[38,86],[94,141],[150,197]].map(([l,r])=>[l/402,y/290,(r-l)/402,42/290,(l+r)/804]);
const lop={
  2:standard(297,233,70,51,[[36,86],[95,118]],[140,88,27,82]),
  4:standard(430,242,75,51,[[25,73],[82,132],[141,190],[199,232]],[236,74,38,98]),
  6:{door:[.515,.49,.085,.26],rows:[...deck(144),...deck(61)]}
};
function twoDecks(w,h,x,y,lower){
  const windows=[0,1,2].map(i=>[x+57*i,x+47+57*i]);
  const bottom=standard(w,h,lower,40,windows,[w*.541,lower,w*.087,h*.26]);
  const top=standard(w,h,y,40,windows,[0,0,0,0]);
  return {...bottom,rows:[...bottom.rows,...top.rows]};
}
// 每个座位都按对应车型的玻璃边缘定位，车门落点和上车路径共用同一组数据。
const fairytale={
  yellow:lop,
  red:{
    2:standard(319,247,80,50,[[61,114],[124,172]],[175,97,25,82]),
    4:standard(437,247,78,53,[[52,99],[110,157],[168,218],[226,278]],[281,76,31,95]),
    6:twoDecks(432,295,61,66,149)
  },
  blue:{
    2:standard(295,235,72,48,[[39,89],[99,143]],[146,93,24,80]),
    4:standard(425,246,78,51,[[33,80],[91,140],[150,198],[209,253]],[256,94,30,83]),
    6:twoDecks(410,296,40,66,149)
  },
  green:{
    2:standard(295,234,69,48,[[39,89],[100,142]],[147,88,24,79]),
    4:standard(429,237,68,51,[[35,84],[95,143],[154,203],[214,264]],[267,91,30,78]),
    6:twoDecks(407,292,41,63,145)
  },
  purple:{
    2:standard(303,238,71,51,[[38,91],[104,151]],[154,88,24,78]),
    4:standard(423,246,75,52,[[28,74],[85,133],[143,189],[201,250]],[252,89,29,81]),
    6:twoDecks(415,293,40,64,145)
  }
};
export function coachCabin(color,cap,original=false,story=false){
  return story?fairytale[color][cap]:original?factory[cap]:cabins.get(color)[cap];
}
