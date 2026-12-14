import {initial,dispatch,vehicle} from './core.mjs';

// 站号.前缀 A/B答案 两辆候选 后续走法。1–j 为普通车，k–r 为两座车库的各四辆车。
const book=`33.72klb6m5ca8A49931 3.512B467438 8.47136aB29258 9.614a89B27523
10.41568B3723 11.7128ab45B6c693 14.46ca81b235A799 15.6b98a734A5cc21
18.dac32196B48457b 24.31d8b49a6B2c752 27.b53k1lm92na4A788c6 31.e5238k1labcA4dd697
32.9k25l4mn137B6a68 34.k34lcm857baA19692 38.76d9klbc35aA14428 45.5fka4ld96be78A2cc31
55.fk1el8m9anbc52dB37634 60.7of1p48k2l359caAbede6 62.dcea657k98l4m2fA3b1b 65.klfdgeb1c6A255349a87
69.2opkqlr68m43aA19579 72.6b5cklopdmqr97281B4a43 76.2igfe3kl9h4A8j16jdac7b5 76.2igfe3kl9h4816jBadac7b5
76.2igfe3kl9h4816jdac7B5b5 80.g8ca32kjl1i49dheb76A5ff 88.a8k92lih7Abecedf4g1536 88.a8k92lih7bcedf4gA15536
89.kblmn2a3176efB5c5d489 90.ob2p1q7k3l5m69caA8ded4 92.e4kbdl23m1nacB578956 95.b9c152kl8m3hgdB4a647ef
96.8kbo6plqrman432A17597 97.kl1m3nf825679eghA4ddbac 97.kl1m3nf825679egh4dbAacc 103.b214A5939a768
104.a24b1A3887596 106.5ca9761A2bb834 107.a96b78A251534 107.a96b78215A344
108.a82137B59b654 109.85ba1973B2642 111.2536a91478Bcfedcb 113.a962kl8mn3A47571
114.klb97683124A5cca 115.3182k5lm67bB4a49 116.437k2l1m598Aacbc6 117.klm12n39867Baba54
119.7k5l3am2nB191648 125.124dk5lo3pbm67naA9c8c 132.e15kl42m89cbdaB6763 135.fc43ka1l8g562hA7e9bed
137.12g7kl589bcdefB6a643 140.ke1lfmn268934B5a75bcd 145.51gc34k27l86aAdeefb9 149.g1f723kcl984baA5d6ed
155.8k9cl2m4anbf1deB6g7635 157.kl7g5ea6dbf1A2c8c934 160.32klofep47a581A6dbcd9 162.648o1kp2l3m9A7a5abc
171.b1d8kla56B234297ce 173.45k2lc9o7p8dq13Aabb6 178.156k97l2m4f83adAcebe 193.bokpd5lma73c4B261298
194.6k19l3mB58752ab4 194.6k19l3m8752aB4b4 200.kalco3pmn8A16564bd972 200.kalco3pmn8156A4dbd972
30.ca31kl47mebnB2d85629 10.4156B38723 15.6b98aA7c345c21 19.5B123471ab986
30.ca31klB247mebnd85629 35.kl8mA1b935246n7bdca 35.kl8m1n4A5962397bdca 35.kl8m1n4562A3d97bdca
40.c37kl6mA5812489ab 45.5fka4ld96bBce782c31 53.kb8lhfgB9ed1c23579a64 67.7k3fl2mn1e489Bacdb5a6
75.6boB3a78klp9mnqr53421 78.kl58ocp1qB7bra237649 80.g8Acka321j7ih49dkebl65f 80.g8ca32kjl1i4B79dheb765f
80.g8ca32kjl1i49dhAefb765f 89.kblmn2a317B56efc5d489 94.2kalmn13gB47d5hifce8b694 94.2kalmn13g7d5B8hifce8b694
95.b9c152kl8m3B4hgda647ef 106.5ca9A7b612b834 114.klb97683A1c245ca 116.4A357k21lm598abc6
120.9A27b31kclda47865 120.92b31kB7clda47865 130.d3B1569f412klemocpbna78 145.51gc34k27lA8e6adefb9
159.kal8m13B5fd76954ecb2 160.32klofep47a58A1d6bcd9 167.kaolp6785B9cd34b912 175.hb3642kcdla9B8fjg7815ei
200.kaB8lco38m61p54nbd972`.split(/\s+/);

function decode(c){
  const n=parseInt(c,36);
  return n<20?String(n):'g'+(n<24?0:1)+'-'+(n%4);
}

export function oneHandPuzzle(levels,id){
  if(!Number.isInteger(id)||id<1||id>book.length)return null;
  const [,stop,prefix,key,pair,rest]=book[id-1].match(/^(\d+)\.(.*)([AB])(..)(.*)$/);
  const level=levels?.[stop-1];
  if(level?.id!==Number(stop))return null;
  let state=initial(level);
  for(const token of prefix){
    const step=dispatch(level,state,decode(token));
    if(step.reason||step.state.status!=='playing')return null;
    state=step.state;
  }
  const choices=Array.from(pair,decode);
  return {id,level,state,choices,answer:choices[key==='A'?0:1],advanced:id>68,follow:Array.from(rest,decode)};
}

const colors={red:'红',blue:'蓝',yellow:'黄',green:'绿',purple:'紫'};
function branch(p,id){
  const {state,events}=dispatch(p.level,p.state,id);
  const leaves=events.filter(e=>e.type==='leave');
  return {state,leaves,boarded:events.filter(e=>e.type==='board').length,departed:leaves.length};
}

export function oneHandResult(p,carId){
  if(!p?.choices.includes(carId))return null;
  const yes=branch(p,p.answer),correct=carId===p.answer;
  const other=p.choices.find(id=>id!==p.answer),no=branch(p,other);
  const {boarded,departed}=correct?yes:no;
  const car=vehicle(p.level,p.answer),alt=vehicle(p.level,other);
  const a=car.cap+'座',b=alt.cap+'座';
  let reason;
  if(!p.advanced){
    reason='队首等'+colors[car.color]+'车，'+(correct?
      yes.leaves.map(e=>colors[e.color]).join('→')+'三车满载。':'派'+colors[alt.color]+'车会堵满泊位。');
  }else if(yes.boarded>no.boarded){
    reason='先派'+a+'比'+b+'多接走'+(yes.boarded-no.boarded)+'人。';
  }else if(yes.departed>no.departed){
    const bay=no.state.bays.find(x=>x?.id===other);
    reason=a+'刚好满载，'+b+'还差'+(alt.cap-bay.load)+'人，仍占泊位。';
  }else{
    const next=vehicle(p.level,p.follow[0]);
    reason='先派'+a+'，再派'+colors[next.color]+'色'+next.cap+'座，泊位全空。';
  }
  return {correct,boarded,departed,reason};
}
