import {directions} from './core.mjs';
import {bayPos,parkPos} from './board-layout.mjs';
import {clamp} from './layout.mjs';
import {roundedPath,smooth} from './effects.mjs';
import {releaseConfig} from './release-config.mjs';
export const paceConfig=releaseConfig.pace;
export function approach(level,car,slot,airlift,stage) {
  const from=parkPos(level,car,stage),park=bayPos(slot,stage), lane=stage.road+85;
  if(airlift)return roundedPath([from,{x:from.x,y:stage.road-9},{x:park.x,y:stage.road-9},park]);
  const bottom=stage.dock-7;
  const edge=car.dir==='left'?{x:8,y:from.y}:car.dir==='right'?{x:367,y:from.y}
    :car.dir==='up'?{x:from.x,y:stage.yardTop-3}:{x:from.x,y:bottom};
  const side=from.x<187?8:367;
  const skirt=car.dir==='down'?[{x:side,y:bottom},{x:side,y:lane}]
    :car.dir==='up'?[]:[{x:edge.x,y:lane}];
  return roundedPath([from,edge,...skirt,{x:park.x,y:lane},park]);
}
export function intoPlace(level,car,slot,kind,begin,stage,reduced,pace) {
  function routeFor(stage) {
    if(kind!=='out')return approach(level,car,slot,kind==='lift',stage);
    const pos=bayPos(slot,stage), lane=stage.road+88;
    return roundedPath([pos,{x:pos.x,y:lane-6},{x:pos.x+7,y:lane},{x:410,y:lane}]);
  }
  let oldStage=stage, path=routeFor(stage);
  const hold=kind==='out'&&car.cap===6?releaseConfig.timing.latch:kind==='in'&&!reduced?paceConfig.recoil/pace:0;
  const travel=kind==='out'?clamp(320+path.length*.84,450,690)
    :clamp(440+path.length*.90,paceConfig.driveMin,paceConfig.driveMax);
  // 满载离站多留 20% 展示时间，前半程先让出泊位。减弱动态、入位和空运沿用原节奏。
  const cruise=kind==='out'&&!reduced;
  const drive=travel*(reduced?.67:1)/pace;
  const end=begin+hold+drive*(cruise?1.2:1);
  const w=car.cap===6?67:51,h=car.cap===6?57:46;
  return {
    id:car.id,slot,kind,begin,end,w,h,releaseAt:begin+hold,readyAt:begin+.52*(hold+drive),
    point(t,stage) {
      if(oldStage!==stage) {
        path=routeFor(stage);oldStage=stage;
      }
      const since=t-begin;
      const u=clamp((since-hold)/(end-begin-hold));
      const motion=cruise?u*(.81+.19*u):kind==='out'?u*(.62+.38*u):smooth(u);
      const p=path.sample(motion);
      if(kind==='in'&&hold&&since<hold){
        const [dx,dy]=directions[car.dir];
        const bump=3.1*Math.sin(Math.PI*clamp(since/hold));
        p.x-=dx*bump;p.y-=dy*bump;
      }
      return {...p,u};
    }
  };
}

