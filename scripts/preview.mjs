import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';
const board = JSON.parse((await readFile('src/storyboard.json', 'utf8')).replace(/^\uFEFF/, ''));
const times = board.scenes.map(s => s.previewAt);
await mkdir('out/ar-previews', {recursive: true});
const serveUrl = await bundle({entryPoint: 'src/index.ts'});
const browser = await openBrowser('chrome');
const manifest = [];
try {
  for (const [id, label, tileWidth, grid] of [['FacelessVideo', 'horizontal', 480, '4x6'], ['FacelessShort', 'vertical', 270, '6x4']]) {
    const composition = await selectComposition({serveUrl, id, puppeteerInstance: browser});
    for (const [index, seconds] of times.entries()) {
      const output = `out/ar-previews/${label}-${String(index).padStart(2, '0')}.jpg`;
      await renderStill({serveUrl, composition, puppeteerInstance: browser, frame: Math.round(seconds * composition.fps),
        scale: 0.5, imageFormat: 'jpeg', jpegQuality: 90, output, timeoutInMilliseconds: 120000});
      manifest.push({scene: board.scenes[index].id, seconds, output});
      console.log(`${label} ${index + 1}/${times.length} : ${seconds}s`);
    }
    const repeated = `out/ar-previews/${label}-repeat.jpg`;
    await renderStill({serveUrl, composition, puppeteerInstance: browser, frame: Math.round(times[0] * composition.fps),
      scale: 0.5, imageFormat: 'jpeg', jpegQuality: 90, output: repeated});
    const hash = data => createHash('sha256').update(data).digest('hex');
    let ssim = 1;
    if (hash(await readFile(repeated)) !== hash(await readFile(`out/ar-previews/${label}-00.jpg`))) {
      const result = spawnSync('ffmpeg', ['-hide_banner', '-i', repeated, '-i', `out/ar-previews/${label}-00.jpg`,
        '-lavfi', 'ssim', '-f', 'null', '-'], {encoding: 'utf8', windowsHide: true});
      const score = result.stderr?.match(/All:([0-9.]+)/);
      if (result.status !== 0 || !score) throw new Error('SSIM impossible');
      ssim = Number(score[1]);
      if (ssim < 0.9999) throw new Error(`Image non reproductible : ${ssim}`);
    }
    console.log(`${label} : reproductibilité SSIM=${ssim}`);
    const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-framerate', '1',
      '-i', `out/ar-previews/${label}-%02d.jpg`, '-vf', `scale=${tileWidth}:-1,tile=${grid}:padding=12:margin=12:color=0xD2C6AF`,
      '-frames:v', '1', `out/storyboard-arabe-${label}.jpg`], {stdio: 'inherit', windowsHide: true});
    if (result.status !== 0) throw new Error('Planche FFmpeg impossible');
  }
  await writeFile('out/ar-previews/manifest.json', JSON.stringify(manifest, null, 2));
} finally {await browser.close({silent: true});}
