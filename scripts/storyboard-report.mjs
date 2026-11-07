import {readFileSync, writeFileSync} from 'node:fs';
const board = JSON.parse(readFileSync('src/storyboard.json', 'utf8').replace(/^\uFEFF/, ''));
const time = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, '0')}`;
const lines = ['# Storyboard du documentaire arabe', '',
  'Généré depuis `src/storyboard.json` : ces scènes sont celles des deux compositions Remotion.', '',
  `Narration : \`public/${board.narration}\`, ${board.duration} s ; ${Math.ceil(board.duration * board.fps)} images à ${board.fps} i/s.`, '',
  'Les repères sont les débuts des segments provisoires. Les apparitions ne prétendent pas fournir un alignement mot à mot. Les lignes de pages sont des ornements, jamais des versets simulés.', '',
  '| Scène | Intervalle | Composant | Intention visuelle |', '|---|---|---|---|'];
for (const scene of board.scenes) lines.push(`| ${scene.id} — ${scene.headline} | ${time(scene.start)}–${time(scene.end)} | ${scene.kind} | ${scene.direction} |`);
lines.push('', '## Apparitions textuelles traçables', '', 'Indices de segments comptés à partir de zéro. Aucun extrait ne provient d’un texte religieux extérieur.', '',
  '| Scène | À | Extrait arabe | Segment source |', '|---|---|---|---|');
for (const scene of board.scenes) for (const cue of scene.cues) lines.push(`| ${scene.id}/${cue.id} | ${time(cue.at)} | ${cue.text} | ${cue.sourceSegment} |`);
lines.push('', '## Events SVG', '', '| Scene | Time | Event | Source segment |', '|---|---|---|---|');
for (const scene of board.scenes) for (const event of scene.events ?? []) lines.push(`| ${scene.id} | ${time(event.at)} | ${event.id} | ${event.sourceSegment} |`);
lines.push('', '## Adaptation verticale', '', 'Même narration et mêmes repères. Les comparaisons passent en colonnes verticales, les livres sont redimensionnés, les sous-titres occupent une zone inférieure réservée. Aucun recadrage automatique du paysage.', '',
  '## Actualisation', '', 'Modifier les textes validés dans la source de travail après contrôle humain, mettre à jour les extraits et la politique de masquage, puis lancer `npm run sync:timing`, `npm run check`, `npm run storyboard` et `npm run preview:frames`. Le script de synchronisation sauvegarde le storyboard et ne modifie ni transcription ni audio.', '');
writeFileSync('STORYBOARD_ARABE.md', lines.join('\n'));
console.log('STORYBOARD_ARABE.md mis à jour.');
