import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {releaseConfig, wechatAssetPath, isWechatMediaFile} from '../src/release-config.mjs';
import {logGameError} from '../src/diagnostics.mjs';
import {albumPhotoSize} from './export-wechat-art.mjs';

const require = createRequire(import.meta.url);
const wxRoot = path.resolve(process.argv[2] || 'dist', '微信小游戏');
const sourceRoot = fileURLToPath(new URL('../assets/', import.meta.url));

async function check() {
  const paths = [...(require.resolve.paths('@napi-rs/canvas') || []), process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES].filter(Boolean);
  const {createCanvas, loadImage} = require(require.resolve('@napi-rs/canvas', {paths}));
  const gameConfig = JSON.parse(await fs.readFile(path.join(wxRoot, 'game.json'), 'utf8'));
  const expected = new Set();
  const textures = new Map();
  for (const name of await fs.readdir(sourceRoot, { recursive: true })) {
    if (!/\.(webp|mp3)$/.test(name)) continue;
    const key = wechatAssetPath(name.split(path.sep).join('/'));
    expected.add(key);
    const bytes = await fs.readFile(path.join(wxRoot, key));
    if (key.endsWith('.mp3')) {
      assert.ok(bytes.equals(await fs.readFile(path.join(sourceRoot, name))), key);
      continue;
    }
    const signature = key.endsWith('.png') ? '89504e470d0a1a0a' : 'ffd8ff';
    assert.equal(bytes.subarray(0, signature.length / 2).toString('hex'), signature, key);
    const [native, original] = await Promise.all([loadImage(bytes), loadImage(await fs.readFile(path.join(sourceRoot, name)))]);
    if(key.includes('/coaches/')||key.includes('/vehicles/bunny/')||key.includes('/vehicles/story/')){
      assert.ok(native.width<=original.width&&native.height<=original.height,key);
      assert.ok(Math.max(native.width,native.height)>=72,'微信车皮实际像素不足：'+key);
      assert.ok(Math.abs(native.width-original.width*native.height/original.height)<1.5,key);
    }else if(key.includes('/album/')){
      assert.ok(original.width===original.height&&original.width>=albumPhotoSize,key);
      assert.deepEqual([native.width,native.height],[albumPhotoSize,albumPhotoSize],key);
    }else assert.deepEqual([native.width, native.height], [original.width, original.height], key);
    textures.set(key, native);
  }
  for(const route of ['lake','sakura','rain']){
    const key='assets/share/'+route+'.jpg';
    const image=await loadImage(await fs.readFile(path.join(wxRoot,key)));
    assert.equal(image.width*4,image.height*5,key);
    expected.add(key);textures.set(key,image);
  }
  const packed = new Set();
  for (const relative of ['assets', ...gameConfig.subpackages.map(({root})=>path.join(root,'assets'))]) {
    for (const entry of await fs.readdir(path.join(wxRoot,relative), {recursive:true,withFileTypes:true})) {
      if(!entry.isFile())continue;
      assert.ok(isWechatMediaFile(entry.name),entry.name);
      packed.add(path.relative(wxRoot,path.join(entry.parentPath,entry.name)).split(path.sep).join('/'));
    }
  }
  assert.deepEqual(packed, expected, '微信构建的资源清单与游戏素材不一致');
  const config = JSON.parse(await fs.readFile(path.join(wxRoot, 'project.config.json'), 'utf8'));
  assert.ok(config.packOptions.include.some(rule => rule.type === 'folder' && rule.value === 'assets'));

  const width = 375, height = 806;
  const screen = createCanvas(width, height), ctx = screen.getContext('2d');
  const drawn = new Set(), missing = new Set();
  const paintImage = ctx.drawImage.bind(ctx);
  ctx.drawImage = (texture, ...rect) => {
    drawn.add(texture.src);
    paintImage(textures.get(texture.src), ...rect);
  };
  // 仅让运行时读取可上传的真实字节；占位图形不会产生 drawImage 记录。
  function createImage() {
    return {
      set src(key) {
        this.key = key;
        const img = textures.get(key);
        if (!img) { missing.add(key); this.onerror?.(new Error('微信包内缺图：' + key)); return; }
        this.width = img.width; this.height = img.height;
        this.onload?.();
      },
      get src() { return this.key; }
    };
  }
  let now = 0, frame, start, end;
  const store = new Map([['forest-bus-v3.progress', {
    next:4, cleared:[1,2,3], skins:{unlocked:['sakura'],equipped:'sakura'}
  }]]);
  const loadedPacks = new Set();
  const wx = {
    createImage, createCanvas: () => screen,
    loadSubpackage: ({name,success}) => { loadedPacks.add(name); success(); },
    getWindowInfo: () => ({windowWidth:width, windowHeight:height, pixelRatio:1,
      safeArea:{top:37,bottom:782}}),
    getMenuButtonBoundingClientRect: () => ({left:271,top:50,bottom:82}),
    onHide() {}, onShow() {}, onTouchStart: fn => { start=fn; }, onTouchEnd: fn => { end=fn; },
    getStorageSync: k => store.get(k), setStorageSync: (k,v) => store.set(k,v)
  };
  const entry = path.join(wxRoot, 'game.js');
  const code = await fs.readFile(entry, 'utf8');
  const bootstrap = 'modules.game.createGame(modules.platform.wechatHost';
  assert.ok(code.includes(bootstrap));
  const sandbox = {wx, require:createRequire(entry), GameGlobal:{performance:{now:()=>now},
    requestAnimationFrame(fn){frame=fn;}}, setTimeout, clearTimeout, console};
  new vm.Script(code.replace(bootstrap, 'globalThis.game=' + bootstrap)).runInNewContext(sandbox);
  function tick(ms) { now+=ms; frame(now); }
  function tap(action) {
    const hit = sandbox.game.targets().find(item => item.action === action);
    assert.ok(hit, '未出现操作：' + action);
    const {x,scale} = sandbox.game.view().stage;
    const touch = {changedTouches:[{identifier:1, clientX:x+(hit.x+hit.w/2)*scale, clientY:(hit.y+hit.h/2)*scale}]};
    start(touch); end(touch); tick(40);
  }
  tick(1600); tap('play');
  if (sandbox.game.view().panel?.name === 'story') { tick(300); tap('skip'); }
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(sandbox.game.view().level.id, 4);
  drawn.clear(); tick(100);
  assert.ok(loadedPacks.has('line23'),'穿戴车皮时应加载微信分包');
  for (const prefix of ['assets/scenes/','assets/cast/rig-','assets/vehicles/','assets/props/',
    'packs/line23/assets/line23/coaches/maple-carriage']) {
    assert.ok([...drawn].some(key=>key.startsWith(prefix)), '第 4 站没有绘制：' + prefix);
  }
  assert.equal(missing.size, 0, [...missing].join(', '));
  if (process.argv[3]) await fs.writeFile(process.argv[3], screen.toBuffer('image/png'));
  console.log(releaseConfig.version, '微信包图片解码', textures.size, '音频', expected.size-textures.size,
    '第 4 站实际绘制的不同图片', drawn.size);
}

check().catch(error => { logGameError('test.wechatArt', error); process.exitCode=1; });
