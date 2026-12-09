import {createHash} from 'node:crypto';
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {releaseConfig, nativeMediaPath} from '../src/release-config.mjs';
import {logGameError} from '../src/diagnostics.mjs';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const sourceDir = path.join(root, 'assets');
const nativeDir = path.join(root, 'production', 'wechat-art');
const digest = data => createHash('sha256').update(data).digest('hex');

// 手账详情的照片宽 265，微信用稍大的方图同时绘制详情和缩略图。
export const albumPhotoSize=280;
export function jpegSettings(key) {
  if (key.startsWith('album/')) return {quality:56,mozjpeg:true};
  if (key.startsWith('decor/')) return {quality:86,chromaSubsampling:'4:4:4',mozjpeg:true};
  const lakeQuality={'worlds/lake-finished.webp':78,'worlds/lake-overview.webp':76};
  return {quality:lakeQuality[key] ?? (key.endsWith('-overview.webp')?65:releaseConfig.jpegQuality),mozjpeg:true};
}

async function exportArt() {
  const sharp = require('sharp');
  const images = (await readdir(sourceDir, { recursive: true })).filter(name => name.endsWith('.webp')).sort();
  const fingerprints = {};
  for (const name of images) {
    const key = name.split(path.sep).join('/');
    const nativePath = nativeMediaPath(key);
    const bytes = await readFile(path.join(sourceDir, name));
    const pipeline = sharp(bytes);
    const metadata = await pipeline.metadata();
    if (nativePath.endsWith('.jpg') && metadata.hasAlpha) throw new Error('JPEG 会丢失透明通道：' + key);
    if (key.startsWith('album/')) pipeline.resize(albumPhotoSize,albumPhotoSize);
    const converted = nativePath.endsWith('.jpg')
      ? await pipeline.jpeg(jpegSettings(key)).toBuffer()
      : await pipeline.png({ palette: true, quality: releaseConfig.pngQuality, dither: releaseConfig.pngDither,
        effort: 9, compressionLevel: 9 }).toBuffer();
    const target = path.join(nativeDir, nativePath);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, converted);
    fingerprints[key] = [digest(bytes), digest(converted)];
  }
  await writeFile(path.join(nativeDir, 'fingerprints.json'), JSON.stringify(fingerprints, null, 2) + '\n');
  console.log('已生成微信原生图片', images.length);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  exportArt().catch(error => {
    logGameError('build.exportWechatArt', error);
    process.exitCode = 1;
  });
}
