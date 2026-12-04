'use strict';

const mechanicCards=[
  [6,'双层大巴上线','六人坐满就发车，长车身占两格',1800,'double'],
  [12,'赶时间贵宾客','五步内送挂表客上车，多得十张票',1800,'vip'],
  [16,'帆布盲盒车','挪开前方挡路车，帆布自动揭开',1500,'blind'],
  [26,'木质车库','开走门口的车，下一辆就会开出',1800,'garage'],
  [41,'红绿灯道闸','成功派一辆车，红绿灯就翻转',1800,'gate'],
  [56,'双检票口站台','点左队或右队，两边都能接人',2200,'dual'],
  [101,'手拉手连体票','两人一起上，同色车须留两个座',1800,'pair'],
  [151,'钥匙车与铁链锁','先派带钥匙的小巴，钥匙飞去解开铁链。',3000,'keys']
].map(([id,title,rule,duration,kind])=>Object.freeze({id,title,rule,duration,kind}));

module.exports={mechanicCards};
