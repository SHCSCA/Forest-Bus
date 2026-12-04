import {createHash} from 'node:crypto';
import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {wechatAssetPath, nativeMediaPath, isWechatMediaFile} from '../src/release-config.mjs';

const digest = data => createHash('sha256').update(data).digest('hex');

export async function packageWechatMedia(root, files, wxRoot) {
  const sourceDir = path.join(root, 'assets');
  const nativeDir = path.join(root, 'production', 'wechat-art');
  const fingerprints = JSON.parse(await readFile(path.join(nativeDir, 'fingerprints.json'), 'utf8'));
  for (const source of files) {
    const key = path.relative(sourceDir, source).split(path.sep).join('/');
    const out = wechatAssetPath(key);
    if (!isWechatMediaFile(out)) throw new Error('上传包不支持此资源格式：' + out);
    let data = await readFile(source);
    if (key.endsWith('.webp')) {
      const native = await readFile(path.join(nativeDir, nativeMediaPath(key)));
      const [sourceHash, nativeHash] = fingerprints[key] || [];
      if (digest(data) !== sourceHash || digest(native) !== nativeHash) {
        throw new Error('微信图片需要重新生成：' + key);
      }
      data = native;
    }
    const target = path.join(wxRoot, out);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, data);
    if(key.startsWith('decor/') && out.endsWith('.jpg')) {
      await rm(target.slice(0,-4)+'.png',{force:true});
    }
    if (out !== nativeMediaPath(key)) await rm(path.join(wxRoot, nativeMediaPath(key)), {force:true});
    if (key.endsWith('.webp')) await rm(path.join(wxRoot, 'assets', key), { force: true });
  }
}
