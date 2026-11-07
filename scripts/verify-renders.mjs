import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, statSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const read = path => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
const board = read('src/storyboard.json');
const probe = path => {
  const result = spawnSync('ffprobe', ['-v', 'error', '-show_entries',
    'format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames,start_time,duration,sample_rate,channels',
    '-of', 'json', path], {encoding: 'utf8', windowsHide: true, timeout: 120000});
  assert.equal(result.status, 0, `FFprobe : ${path}`);
  return JSON.parse(result.stdout);
};
const pcm = path => {
  const result = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-vn', '-ac', '1', '-ar', '8000', '-f', 'f32le', 'pipe:1'],
    {windowsHide: true, maxBuffer: 32 * 1024 * 1024, timeout: 180000});
  assert.equal(result.status, 0, `Décodage audio : ${path}`);
  const bytes = result.stdout;
  return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
};
const cosine = (a, b, start, end) => {
  let aa = 0, bb = 0, ab = 0;
  for (let i = start; i < Math.min(a.length, b.length, end); i++) {aa += a[i] ** 2; bb += b[i] ** 2; ab += a[i] * b[i];}
  return ab / Math.sqrt(aa * bb);
};
const reference = pcm(`public/${board.narration}`);
const report = {source: board.narration, sourceDuration: board.duration, fps: board.fps,
  expectedFrames: Math.ceil(board.duration * board.fps), audioComparison: 'Mono 8 kHz, PCM float; cosine similarity, zero offset', renders: []};
for (const [path, width, height] of [
  ['out/documentaire-arabe-1920x1080.mp4', 1920, 1080],
  ['out/documentaire-arabe-1080x1920.mp4', 1080, 1920],
]) {
  const info = probe(path);
  const video = info.streams.find(s => s.codec_type === 'video');
  const audio = info.streams.find(s => s.codec_type === 'audio');
  assert(video && audio, 'Les deux pistes sont requises');
  assert.equal(video.codec_name, 'h264');
  assert.equal(video.width, width); assert.equal(video.height, height);
  assert.equal(Number(video.nb_frames), report.expectedFrames);
  assert.equal(video.r_frame_rate, `${board.fps}/1`);
  assert(Math.abs(Number(video.duration) - board.duration) < 1 / board.fps);
  assert(Math.abs(Number(audio.duration) - board.duration) < 0.1);
  const decoded = pcm(path);
  assert(decoded.length >= reference.length - 8, 'Narration tronquée');
  const correlation = {
    full: cosine(reference, decoded, 0, reference.length),
    opening: cosine(reference, decoded, 0, 10 * 8000),
    middle: cosine(reference, decoded, 165 * 8000, 180 * 8000),
    ending: cosine(reference, decoded, reference.length - 10 * 8000, reference.length),
  };
  assert(Object.values(correlation).every(n => n > 0.97), `Différence audio ou décalage : ${JSON.stringify(correlation)}`);
  const integrity = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-f', 'null', '-'],
    {encoding: 'utf8', windowsHide: true, timeout: 300000});
  assert.equal(integrity.status, 0, `Décodage complet échoué : ${path}`);
  assert.equal(integrity.stderr.trim(), '', 'Erreur de décodage');
  report.renders.push({path, bytes: statSync(path).size, video, audio, correlation, decode: 'passed'});
  console.log(`${path} : pistes, durée, ${video.nb_frames} images, audio et décodage complet OK.`);
}
writeFileSync('out/render-verification.json', JSON.stringify(report, null, 2) + '\n');
console.log('Rapport : out/render-verification.json');
