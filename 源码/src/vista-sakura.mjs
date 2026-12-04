import {beginInkPath} from './vista-path.mjs';
// Hand-registration uses the original 1376 × 768 painting so fitted details stay on its ink lines.
const sakuraPixelsToWorld = 1260 / 768;
const sakuraCropLeft = (1376 - 2240 / sakuraPixelsToWorld) / 2;

function sakuraPaintSpace(c, p) {
  const scale = p.scale * sakuraPixelsToWorld;
  c.translate(p.x(0) - sakuraCropLeft * scale, p.y(0));
  c.scale(scale, scale);
}

export const sakuraDecorations=[
  [16,1725,925],[2,1725,925],[15,1265,885],[12,1730,790],[13,1160,660],[28,1930,432]
].map(([id,x,y])=>({id,x,y}));

// Draw at the artist's scale, matching the fine sepia ink and the peach light on the veranda.
function sakuraPath(c, d, fill, ink = null, line = .82) {
  beginInkPath(c,d);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (ink) { c.strokeStyle = ink; c.lineWidth = line; c.stroke(); }
}
function sakuraOval(c,x,y,rx,ry,fill,ink = null,line = .7) {
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill();}
  if(ink){c.strokeStyle=ink;c.lineWidth=line;c.stroke();}
}
function sakuraWash(c,x,y,w,h,colors) {
  const wash=c.createLinearGradient(x,y,w,h);
  colors.forEach(([stop,color])=>wash.addColorStop(stop,color));
  return wash;
}
function sakuraGlow(c,x,y,r,color) {
  const glow=c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,color);glow.addColorStop(1,'rgba(255,207,117,0)');
  sakuraOval(c,x,y,r,r,glow);
}
function sakuraWheel(c,x,y,rx,ry) {
  const ink='#714e42';
  sakuraOval(c,x+.9,y+.2,rx+.65,ry+.4,'#92674f',ink,.7);
  sakuraOval(c,x,y,rx,ry,'#daa77d',ink,.8);
  sakuraOval(c,x,y,rx-1.55,ry-1.6,'#aa7961',ink,.55);
  for(let j=0;j<8;j++) {
    const a=j*Math.PI/4+.12;
    const dx=Math.cos(a)*(rx-1.8),dy=Math.sin(a)*(ry-1.8);
    sakuraPath(c,`M${x},${y} l${dx},${dy}`,null,'#ecc395',1.32);
  }
  sakuraOval(c,x,y,1.6,1.8,'#edca98',ink,.6);
}
function sakuraCart(c,time) {
  const ink='#715346';
  sakuraOval(c,3,1,30,4.7,'rgba(87,57,76,.15)');
  sakuraWheel(c,-15,-6,5.5,7);
  // Front face, side face, plank joinery, upward handles and the turned front wheel.
  sakuraPath(c,'M-26 -29 L10 -24 L10 -8 L-26 -14 Z',sakuraWash(c,-25,-26,9,-9,[[0,'#ddae84'],[.5,'#c29673'],[1,'#af8066']]),ink,1.05);
  sakuraPath(c,'M10 -24 L25 -31 L25 -13 L10 -8Z','#ad8068',ink,.95);
  for(const x of [-21,-15,-8,-2,5])sakuraPath(c,`M${x} ${-27+(x+26)*.14} l.2 13`,null,'#996e5c',.6);
  sakuraPath(c,'M-25 -17 L9 -12 M13 -14 l10 -4 M13 -21 l9 -4',null,'#e2b48a',1);
  sakuraPath(c,'M20 -29 Q28 -34 32 -34 Q34 -34 34 -32 Q33 -30 30 -30 l-7 4Z','#d5a081',ink,.95);
  sakuraPath(c,'M-29 -31 L-15 -37 L25 -32 L27 -29 L11 -21 L-29 -27Z','#b28a6e',ink,.95);
  sakuraPath(c,'M-29 -31 L-14 -37 L26 -32 L10 -24Z','#f0c798',ink,.72);
  sakuraWheel(c,13,-9,7.3,9.1);
  // The small cocoa sign, one near and one far canopy post.
  sakuraPath(c,'M-21 -25 L-7 -23 L-7 -11 L-21 -13Z','#ead4ab',ink,.8);
  sakuraPath(c,'M-19.4 -23.2 L-8.5 -21.9 L-8.5 -13 L-19.4 -14.4Z','#80695c');
  sakuraPath(c,'M-17.7 -19.5 l6 .8 q.1 3.7 -2.5 3.1 q-2.9 -.2 -3.5 -3.9 M-11.7 -18.8 q2.7 -.7 1.6 1.2 q-.5 .8 -1.6 .7 M-16.1 -20.5 q-1 -.9 0-1.8',null,'#fff1cc',.62);
  sakuraPath(c,'M-24 -30 L-24 -55 L-21.8 -55 L-21.7 -30 M18.6 -34 L18.1 -57 L20.1 -57 L20.9 -34','#bb8d70',ink,.78);
  // Copper urn with a ribbed lid, handles, spigot, and small porcelain cup.
  const copper=sakuraWash(c,-12,-39,3,-39,[[0,'#a36e58'],[.22,'#e0a484'],[.4,'#f2c4a0'],[.64,'#ce916f'],[1,'#96644f']]);
  sakuraPath(c,'M-11 -45 Q-15 -47 -15 -41 Q-14 -35 -10 -36 M1 -44 q6 -3 5 2 q0 3-3.4 4',null,ink,1.3);
  sakuraPath(c,'M-11 -45 Q-4 -47 1 -44 L1 -36 Q1 -31 -5 -31 Q-11 -32 -11 -36Z',copper,ink,.85);
  sakuraOval(c,-5.1,-44.6,6.5,1.7,'#e5b394',ink,.73);
  sakuraPath(c,'M-11 -44.8 Q-9 -48 -5 -48.2 Q-.7 -48 .8 -44.8 Q-4.7 -43.5 -11 -44.8Z',copper,ink,.65);
  sakuraOval(c,-5,-48.8,1.3,.95,'#aa795f',ink,.5);
  sakuraPath(c,'M-4 -37 l2 .2 l0 2 l2 .2',null,'#79584b',1);
  sakuraPath(c,'M6 -35 Q11 -35.5 13 -34.2 Q13 -29.5 10 -29.9 Q6.9 -30.4 6 -35 Z','#f8e8c9',ink,.7);
  sakuraPath(c,'M13 -33.5 q3.3 -1.2 2.4 1.1 q-.8 1.6-2.8 1.3',null,ink,.8);
  sakuraOval(c,9.6,-34.5,3.2,.7,'#aa7456');
  // One suspended lantern stays under the awning rather than floating over it.
  sakuraPath(c,'M-21 -51 L-21 -46',null,ink,.85);
  sakuraGlow(c,-21,-42,6,'rgba(255,213,122,.58)');
  sakuraPath(c,'M-24 -45 L-19 -45 L-18.8 -39 L-21.3 -37.8 L-23.9 -39Z','#f7cc85',ink,.7);
  sakuraPath(c,'M-24.5 -45 L-22.8 -46.2 L-20.7 -46.2 L-18.4 -45Z M-24 -39 L-21.4 -38 L-18.8 -39', '#94715c',ink,.55);
  sakuraPath(c,'M-21.5 -43.7 l0 3.5',null,'#fff3c6',1.2);
  // A pitched canvas roof follows the same slopes as the veranda flooring.
  sakuraPath(c,'M-29 -54 L-20 -65 L13 -62 L26 -54 L18 -51 L-22 -55Z','#a4ab87',ink,.97);
  const stripes=[[-29,-20],[-18,-12],[-7,-4],[4,4],[15,12]];
  for(const [i,[a,b]] of stripes.entries()) {
    const x=a, top=b, t=-65+(top+20)*.092, y=-54+(x+29)*.101;
    const color=i%2?'#a0ae93':'#ede0bd';
    sakuraPath(c,`M${x} ${y} L${top} ${t} l7 .7 l3.4 10.1 L${x+10.7} ${y+1.1}Z`,color,ink,.45);
    sakuraPath(c,`M${x} ${y-.15} l10.7 1.1 l-.2 2.2 q-1.8 3.4 -5.6 2.5 q-4.2 -.4 -5 -3.2Z`,color,ink,.63);
  }
  sakuraPath(c,'M26 -54 l-9 -8 l-2 -.2 l3 10.6 l8 -2.2Z','#a2a890',ink,.64);
  // Small drifting wisps remain subordinate to the copper silhouette.
  const phase=(time%3200)/3200;
  for(const shift of [0,.45]){const u=(phase+shift)%1;
    c.save();c.globalAlpha=.56*Math.sin(Math.PI*u);
    sakuraPath(c,`M${8+shift*5} ${-36-u*3} q-2 -2 0-4 q2 -2 .3 -4`,null,'#fff4dc',1);c.restore();}
}

function sakuraParasol(c) {
  const ink='#865b51';
  sakuraOval(c,4,2,31,4.8,'rgba(85,55,76,.14)');
  // Rear pole and footplate bolted onto the deck.
  sakuraPath(c,'M-12.5 -2 L-10.5 -65.5 L-8.4 -65.4 L-10.1 -1.8Z','#c2926e',ink,.86);
  sakuraPath(c,'M-16 -2 L-11 -4 L-6 -2.6 L-11 -.4Z','#b7967a',ink,.65);
  // Folding beech stool. Tiny fox-tail print recalls the collection illustration.
  sakuraPath(c,'M-23 -1 L-8 -20 M-6 -2 L-22 -20 M-21 -4 L-6 -20 M-4 -4 L-19 -19',null,ink,2.45);
  sakuraPath(c,'M-23 -1 L-8 -20 M-6 -2 L-22 -20 M-21 -4 L-6 -20 M-4 -4 L-19 -19',null,'#d6a480',1.2);
  sakuraPath(c,'M-24 -20 L-13 -24 L-2 -20 L-11 -15.5Z','#cb816e',ink,.9);
  sakuraPath(c,'M-21 -20 L-13.4 -22.7 L-5.5 -20 L-11.4 -17Z','#eaac8f');
  sakuraPath(c,'M-17.5 -20.5 l1.1 -1.2 l1.7 1.2 l3.2 .3 l2 -1 l-.3 2.1 q-2.7 2.8 -4.9 1 l-3-1.5Z','#fff1d3');
  // Companion tea table and cup sit forward and to the right of the parasol.
  sakuraPath(c,'M7 -13 L6 -1 M19 -12 L20 -1 M24 -16 L23 -5',null,ink,2.25);
  sakuraPath(c,'M7 -13 L6 -1 M19 -12 L20 -1 M24 -16 L23 -5',null,'#d7ab87',1.12);
  sakuraOval(c,15,-14.6,12.6,4.8,'#cda485',ink,.86);
  sakuraOval(c,15,-16.2,12.6,4.4,'#ead1a8',ink,.75);
  sakuraPath(c,'M9 -17 L9.6 -13.8 Q12 -12.4 14 -14.5 L14.3 -17Z','#ede2c9',ink,.58);
  sakuraOval(c,11.6,-17.1,2.7,.7,'#a27b62',ink,.4);
  sakuraPath(c,'M18 -17 q2.2 -1.8 4.5 -.4 q1.3 1.4 -.3 2q-2.1 .8-4.7 -.4Z','#ebb88a',ink,.5);
  // The sunshade is pitched and softly backlit by the same sunset as the source painting.
  const cream=sakuraWash(c,0,-72,0,-46,[[0,'#ffdfc4'],[1,'#f0bb9f']]);
  const coral=sakuraWash(c,-15,-70,9,-47,[[0,'#e8a292'],[.5,'#d89182'],[1,'#bb7e76']]);
  sakuraPath(c,'M-42 -48 Q-29 -64 -9 -72 Q11 -66 26 -49 Q24 -47 17 -47 Q8 -43 1 -46 Q-7 -42 -15 -46 Q-21 -43 -28 -47 Q-36 -45 -42 -48Z',coral,ink,1.03);
  sakuraPath(c,'M-9 -71.5 Q-27 -61 -33 -47.6 Q-30 -46 -27 -46.4 Q-23 -45 -20 -46 Q-18 -58 -9 -71.5Z',cream,ink,.55);
  sakuraPath(c,'M-9 -71.5 Q-12 -60 -12 -45.3 Q-7 -42.8 -1 -45.9 Q-1 -59 -9 -71.5Z',cream,ink,.55);
  sakuraPath(c,'M-9 -71.5 Q6 -59 11 -46.1 Q16 -45.4 19 -48 Q12 -60 -9 -71.5Z',cream,ink,.55);
  sakuraPath(c,'M-42 -48 Q-35 -44.7 -28 -46.8 Q-21 -43.5 -15 -45.8 Q-8 -42.7 -.5 -45.7 Q8 -43.2 16.7 -46.9 Q22.5 -46.5 26 -49',null,ink,.9);
  sakuraOval(c,-9,-72.5,1.7,1.4,'#c69770',ink,.7);
}

function sakuraPortrait(c) {
  // The plaque follows the paving perspective, and its base casts a narrow contact shadow.
  const ink='#765746';
  sakuraOval(c,3,1,22,3.6,'rgba(85,56,75,.17)');
  sakuraPath(c,'M-22 -4 L-16 -6 L20 -1.8 L15 1.1 L-21 -2.2Z','#dbbb98',ink,.75);
  sakuraPath(c,'M-21 -2.2 L15 1.1 L15 3.5 L-21 .2Z','#ba9b85',ink,.7);
  sakuraPath(c,'M15 1.1 L20 -1.8 L20 .8 L15 3.5Z','#a98a79',ink,.64);
  c.save(); c.transform(1,.091,0,1,0,-5);
  sakuraPath(c,'M-17 0 L-16.9 -37 L16.8 -37 L16.7 .6 L14.7 1.4 L14.5 -2 L-13.6 -2 L-13.7 .5Z','#b78768',ink,1);
  sakuraPath(c,'M-18 -36.5 L-16.4 -39.8 L-6 -40 Q-4.4 -44 0 -44.2 Q4 -44 6.3 -40 L16 -39.8 L18 -37 L15 -34.7 L-15.2 -34.8Z','#d5ac7a',ink,.8);
  sakuraPath(c,'M-14.4 -32.8 L13.6 -32.8 L13.5 -9.3 L-14.5 -9.4Z',sakuraWash(c,-12,-31,10,-9,[[0,'#f2dbb0'],[.64,'#ddbc91'],[1,'#cba47d']]),'#99765a',.66);
  sakuraPath(c,'M-15.2 -33.5 L14.6 -33.5 L14.6 -8.5 L-15.3 -8.5Z',null,'#ecd0a0',.85);
  for(const [x,y,rx] of [[-7,-23,3.7],[.5,-25.5,4.2],[8.1,-22.8,3.8],[-3.5,-16,3.5],[4.2,-16,3.5]]) {
    const shade=y<-20?'#966f56':'#aa7d5d';
    if(x===-7){sakuraPath(c,'M-10.2 -22.8 L-11.6 -28 L-7.8 -25.8 L-6.2 -25.8 L-3 -28.2 L-3.2 -22.9Z',shade);}
    else if(x===8.1){
      sakuraPath(c,'M5.3 -24 Q3.5 -27 4.6 -29 M5.2 -25.5 L3 -26.4 M10 -25 q2 -2 2.2 -4.5 M10.8 -26 l2 -.9',null,shade,.9);
    }else if(x===-3.5){
      sakuraOval(c,x-1.5,y-3.5,1.15,3.05,shade);sakuraOval(c,x+1.4,y-3.7,1.07,3.3,shade);
    }else{ sakuraOval(c,x-rx*.7,y-2.6,1.5,1.5,shade);sakuraOval(c,x+rx*.7,y-2.6,1.5,1.5,shade); }
    sakuraOval(c,x,y,rx,rx*.85,shade);
    sakuraOval(c,x,y+1.16,rx*.54,rx*.33,'#dbb992');
    sakuraOval(c,x,y+.51,.45,.35,shade);
  }
  sakuraPath(c,'M-8 -5.5 l15 0',null,'#d9b783',.75);
  sakuraPath(c,'M0 -42.2 l.9 1.4 l1.7 .2 l-1.3 1.1 l.4 1.7 l-1.7 -.8 l-1.4 .8 l.2 -1.7 l-1.2 -1.1 l1.6 -.2Z','#f8d88c',ink,.4);
  c.restore();
  for(const [x,y] of [[-17,-4.8],[15,-1.8]]){
    sakuraGlow(c,x,y,6,'rgba(255,210,120,.53)');
    sakuraOval(c,x,y,1.7,1.1,'#ffe7a5','#b89562',.45);
  }
}

export function drawSakuraDecor(c,media,p,entry,placement,time) {
  if(entry.id!==16 && entry.id!==2 && entry.id!==15)return;
  c.save();
  sakuraPaintSpace(c,p);
  c.translate(placement.x/sakuraPixelsToWorld+sakuraCropLeft,placement.y/sakuraPixelsToWorld);
  // Measured clearance below the wind chime ribbons in the finished illustration.
  if(entry.reveal)c.rotate(Math.sin(entry.reveal.progress*16)*entry.reveal.amount*.021);
  if(entry.id===16)c.scale(.9,placement.freestanding?.9:.69);
  if(entry.id===2)c.scale(placement.freestanding?1.03:.9,placement.freestanding?.88:.64);
  c.lineJoin='round';c.lineCap='round';
  if(entry.id===16)sakuraCart(c,time);
  if(entry.id===2)sakuraParasol(c);
  if(entry.id===15)sakuraPortrait(c);
  c.restore();
}
