import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkReleaseSave} from './release-save-check.mjs';
import {releaseConfig} from '../src/release-config.mjs';

// 与既有正式小游戏绑定。模板和测试号只作开发构建，不可对外发布。
const appDigest='95528a5cd2cd5255b0d95b6726879523015a33f6b0087ce86d234f40432a3a26';
export function checkIdentity(appid){
  assert.equal(createHash('sha256').update(appid||'').digest('hex')===appDigest,true,
    '小游戏 AppID 与旧版本不一致。更换应用会改变玩家存档位置，已停止。');
}
async function verify(project){
  assert.ok(project,'传入实际将要上传的微信项目目录');
  const source=fileURLToPath(new URL('../',import.meta.url));
  const root=resolve(project),config=folder=>JSON.parse(readFileSync(join(folder,'project.config.json'),'utf8'));
  checkIdentity(config(root).appid);
  // 传入子目录时，连同上层实际导入工程一起确认。
  if(basename(root)==='wechat'&&existsSync(join(dirname(root),'project.config.json'))){
    const outer=config(dirname(root));
    checkIdentity(outer.appid);
    assert.equal(resolve(dirname(root),outer.miniprogramRoot||'.'),root,'父工程没有指向本包');
    await checkReleaseSave(dirname(root));
  }
  const reference=await mkdtemp(join(tmpdir(),'forest-bus-release-'));
  try{
    execFileSync(process.execPath,[join(source,'build.mjs'),reference],{stdio:['ignore','pipe','inherit']});
    const expected=await checkReleaseSave(reference);
    const current=await checkReleaseSave(root);
    assert.equal(current.runtimeSha256,expected.runtimeSha256,'实际上传工程与最新源码构建不符，请同步微信模块后重试。');
    console.log(JSON.stringify({version:releaseConfig.version,identity:'matched',...current}));
  }finally{
    // 仅清理上面 mkdtemp 独占的临时构建目录。
    if(dirname(reference)===resolve(tmpdir())&&basename(reference).startsWith('forest-bus-release-'))
      await rm(reference,{recursive:true,force:true});
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await verify(process.argv[2]);
