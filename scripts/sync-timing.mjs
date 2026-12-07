import {readFileSync, writeFileSync, copyFileSync, mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const read = path => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
const board = read('src/storyboard.json');
const source = read('data/transcript.json');
const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'json', `public/${board.narration}`],
  {encoding: 'utf8', windowsHide: true});
assert.equal(probe.status, 0, 'Impossible de mesurer le WAV');
const duration = Number(JSON.parse(probe.stdout).format.duration);
assert(Number.isFinite(duration) && duration > 0);
const normalized = s => s.replace(/[\u064B-\u065F\u0670،.؟!:؛«»]/g, '').replace(/\s+/g, ' ').trim();
for (const scene of board.scenes) {
  assert(source.segments[scene.sourceSegment], `Segment absent pour ${scene.id}`);
  const delta = source.segments[scene.sourceSegment].start - scene.start;
  scene.start = source.segments[scene.sourceSegment].start;
  scene.previewAt += delta;
  for (const event of scene.events ?? []) event.at = source.segments[event.sourceSegment].start;
  for (const cue of scene.cues) {
    const segment = source.segments[cue.sourceSegment];
    assert(segment && normalized(segment.text).includes(normalized(cue.text)), `Revoir l’extrait ${scene.id}/${cue.id} avant de synchroniser.`);
    cue.at = segment.start;
  }
}
board.duration = duration;
board.scenes.forEach((scene, i) => {
  scene.end = board.scenes[i + 1]?.start ?? duration;
  assert(scene.end > scene.start);
  scene.previewAt = Math.max(scene.start, Math.min(scene.previewAt, scene.end - 0.5));
});
board.chapters.forEach((chapter, i) => {chapter.start = board.scenes.find(scene => scene.chapter === i).start;});
mkdirSync('sauvegardes/timing', {recursive: true});
copyFileSync('src/storyboard.json', `sauvegardes/timing/storyboard-${Date.now()}.json`);
writeFileSync('src/storyboard.json', JSON.stringify(board, null, 2) + '\n');
console.log('Storyboard recalé sur les débuts de segments et la durée réelle du WAV. Sources inchangées.');
console.log('Exécuter npm run check, npm run storyboard puis npm run preview:frames.');
