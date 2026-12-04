'use strict';

// 只用连续的首页呈现帧采样，输入重绘、弹窗与后台间隔不计入耗时。
function createPerfGuard(host) {
  let tier=60,requested=0,active=false,previous=null,count=0,span=0,slowWindows=0;
  function apply(fps) {
    if(fps!==requested){requested=fps;host.setFps?.(fps);}
  }
  function clearWindow(){
    previous=null;count=0;span=0;slowWindows=0;
  }
  apply(60);
  return {
    get fps(){return tier;},
    get particleLimit(){return tier===60?48:24;},
    get allowFineWater(){return tier===60;},
    setActive(value) {
      if(value===active)return;
      active=value;clearWindow();apply(active?tier:60);
    },
    sample(time) {
      if(!active||tier===30)return;
      const elapsed=previous===null?0:time-previous;
      previous=time;
      if(elapsed<=0)return;
      span+=elapsed;count++;
      if(count<30)return;
      slowWindows=span/count>24?slowWindows+1:0;
      span=0;count=0;
      if(slowWindows===2){tier=30;apply(30);}
    }
  };
}

module.exports={createPerfGuard};
