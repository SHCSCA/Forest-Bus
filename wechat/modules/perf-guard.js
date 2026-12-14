'use strict';

// 只采样连续的前台呈现帧，输入重绘、待机降频、弹窗和后台间隔不计入耗时。
function createPerfGuard(host) {
  let tier=60,requested=0,active=false,idle=false,previous=null,count=0,span=0,slowWindows=0;
  function apply() {
    const fps=idle?30:tier;
    if(fps!==requested){requested=fps;host.setFps?.(fps);}
  }
  function clearWindow(){
    previous=null;count=0;span=0;slowWindows=0;
  }
  apply();
  return {
    get fps(){return tier;},
    get particleLimit(){return tier===60?48:24;},
    get allowFineWater(){return tier===60;},
    setActive(value) {
      if(value===active)return;
      active=value;clearWindow();
    },
    setIdle(value) {
      if(value===idle)return;
      idle=value;clearWindow();apply();
    },
    sample(time) {
      if(!active||idle||tier===30)return;
      const elapsed=previous===null?0:time-previous;
      if(elapsed>200)clearWindow();
      previous=time;
      if(elapsed<=0||elapsed>200)return;
      span+=elapsed;count++;
      if(count<30)return;
      slowWindows=span/count>24?slowWindows+1:0;
      span=0;count=0;
      if(slowWindows===2){tier=30;apply();}
    }
  };
}

module.exports={createPerfGuard};
