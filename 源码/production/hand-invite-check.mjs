import assert from 'node:assert/strict';
import {deck,media,createCanvas,surface} from './game-surface.mjs';
import {oneHandPuzzle} from '../src/one-hand.mjs';
import {handInvitation} from '../src/hand-paint.mjs';
import {wechatHost} from '../src/platform.mjs';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';

const levels=deck.map(row=>row.level),canvas=createCanvas(400,320),c=canvas.getContext('2d');
assert.equal(handInvitation(c,()=>null,oneHandPuzzle(levels,1)),false);
for(let n=1;n<=101;n++){
  const hand=oneHandPuzzle(levels,n);
  c.clearRect(0,0,400,320);
  assert.ok(handInvitation(c,k=>media.get(k),hand),'missing entry '+n);
  if(process.argv[2]&&[1,69].includes(n))writeFileSync(join(process.argv[2],'同题邀请-'+n+'.png'),canvas.toBuffer('image/png'));
}
let received,output,generated=0;
const wx={createCanvas(){
  const pic=createCanvas(1,1);
  pic.toTempFilePathSync=()=>{generated++;return 'local-card-'+generated+'.jpg';};
  return pic;
}};
const host=wechatHost(wx,{performance:{now:()=>2000}});
assert.equal(host.shareCover('missing',()=>false,'safe'),'safe');
const game=surface({kind:'wechat',overrides:{
  setupSharing(get,receive){received=receive;receive({from:'hand',puzzle:'1',v:'1'});},
  shareCover:host.shareCover,share(title,data){output=data;return true;}
}});
game.tick(1510);game.tap('share');game.tap('share');
assert.equal(output.imageUrl,'local-card-1.jpg');
assert.equal(output.query,'from=hand&puzzle=1&v=1');
game.tap('home');game.tick(400);received({from:'hand',puzzle:'69',v:'1'});game.tick(400);game.tap('share');
assert.equal(output.imageUrl,'local-card-2.jpg');
assert.equal(output.query,'from=hand&puzzle=69&v=1');
assert.equal(generated,2);
console.log('101 invitation cards, missing-art fallback, cached export and friend query passed.');
