import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {resolve, relative, isAbsolute, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = path => JSON.parse(readFileSync(resolve(root, path), 'utf8').replace(/^\uFEFF/, ''));
const board = readJson('src/storyboard.json');
const transcript = readJson('data/transcript.json');
const policy = readJson('src/caption-policy.json');
const hidden = new Set(policy.suppressed.flatMap(group => group.segments));
const kinds = new Set(['invocation', 'series', 'catalog', 'meaning', 'survey', 'opening', 'exception',
  'basmala', 'frequency', 'opinion', 'prayer', 'response', 'transmission', 'kinship', 'name',
  'derivation', 'debate', 'names', 'closing']);
const normalize = text => text.normalize('NFC').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[،.؟!:؛«»]/g, '').replace(/\s+/g, ' ').trim();
const finite = value => typeof value === 'number' && Number.isFinite(value);
try {
  assert.equal(board.language, 'ar');
  assert.equal(board.direction, 'rtl');
  assert.equal(transcript.language, 'ar');
  assert(finite(board.duration) && board.duration > 0);
  assert(Number.isInteger(board.fps) && board.fps > 0);
  assert(board.scenes.length > 0);
  const frameCount = Math.ceil(board.duration * board.fps);
  const ids = new Set();
  let end = 0;
  for (const scene of board.scenes) {
    assert(!ids.has(scene.id), `ID dupliqué : ${scene.id}`); ids.add(scene.id);
    assert(kinds.has(scene.kind), `Composant inconnu : ${scene.kind}`);
    assert.equal(scene.start, end, `Trou ou chevauchement : ${scene.id}`);
    assert(scene.end > scene.start && scene.end <= board.duration);
    assert.equal(scene.start, transcript.segments[scene.sourceSegment].start, `Lancer npm run sync:timing : ${scene.id}`);
    assert(board.chapters[scene.chapter]);
    for (const event of scene.events ?? []) {
      assert.equal(event.at, transcript.segments[event.sourceSegment].start);
      assert(event.at >= scene.start && event.at < scene.end);
    }
    const cueIds = new Set();
    for (const cue of scene.cues) {
      assert(!cueIds.has(cue.id)); cueIds.add(cue.id);
      const source = transcript.segments[cue.sourceSegment];
      assert(source, `Source absente : ${scene.id}/${cue.id}`);
      assert.equal(cue.at, source.start, `Repère décalé : ${scene.id}/${cue.id}`);
      assert(cue.at >= scene.start && cue.at < scene.end);
      assert(normalize(source.text).includes(normalize(cue.text)), `Extrait absent de la source : ${scene.id}/${cue.id} : ${cue.text}`);
    }
    end = scene.end;
  }
  assert.equal(end, board.duration);
  let overlaps = 0;
  for (const [index, segment] of transcript.segments.entries()) {
    assert(finite(segment.start) && finite(segment.end) && segment.end > segment.start);
    if (index) {
      assert(segment.start >= transcript.segments[index - 1].start);
      if (segment.start < transcript.segments[index - 1].end) overlaps++;
    }
  }
  // Exercise the real selector, including the overlap regression (old caption returning).
  const js = ts.transpileModule(readFileSync(resolve(root, 'src/timing.ts'), 'utf8'),
    {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020}}).outputText;
  const {captionAt} = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
  const fixture = [{start: 0, end: 10, text: 'أ'}, {start: 5, end: 6, text: 'ب'}, {start: 9, end: 12, text: ''}];
  assert.equal(captionAt(fixture, 5.5, 12, new Set()).index, 1);
  assert.equal(captionAt(fixture, 6.5, 12, new Set()), null);
  assert.equal(captionAt(fixture, 5.5, 12, new Set([1])), null);
  assert.equal(captionAt(fixture, 9.5, 12, new Set()), null);
  assert.equal(captionAt(fixture, 12, 12, new Set()), null);
  for (let frame = 0; frame < frameCount; frame++) {
    const active = captionAt(transcript.segments, frame / board.fps, board.duration, hidden);
    if (active) {assert(!hidden.has(active.index)); assert(frame / board.fps < active.end);}
  }
  const publicRoot = resolve(root, 'public');
  const narration = resolve(publicRoot, board.narration);
  const local = relative(publicRoot, narration);
  assert(local && !local.startsWith('..') && !isAbsolute(local) && existsSync(narration));
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type', '-of', 'json', narration],
    {encoding: 'utf8', windowsHide: true, timeout: 120000});
  assert(!probe.error && probe.status === 0, 'ffprobe requis pour vérifier le WAV.');
  const info = JSON.parse(probe.stdout);
  assert(info.streams.some(stream => stream.codec_type === 'audio'));
  const duration = Number(info.format.duration);
  assert(Math.abs(duration - board.duration) <= 1 / board.fps, `WAV ${duration} s ; storyboard ${board.duration} s. Lancer sync:timing.`);
  const beyond = Math.max(0, Math.max(...transcript.segments.map(s => s.end)) - duration);
  console.log('Contrôle SHA-256 historique non effectué : référence supprimée.');
  console.log(`OK : ${board.scenes.length} scènes, ${frameCount} images, ${duration.toFixed(6)} s, arabe RTL.`);
  console.log(`${transcript.segments.length} segments ; ${overlaps} chevauchements traités ; ${hidden.size} segments masqués par prudence.`);
  console.log(`Fin de transcription au-delà du WAV : ${beyond.toFixed(6)} s (affichage borné, source conservée).`);
  console.log('Sélecteur de sous-titres et provenance des 53 extraits vérifiés.');
} catch (error) {
  console.error(`Vérification interrompue : ${error.message}`);
  process.exitCode = 1;
}
