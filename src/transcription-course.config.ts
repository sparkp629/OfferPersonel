/**
 * Paramètres de la série actuellement chargée dans Remotion.
 *
 * Les chemins audioSrc et transcriptSrc sont relatifs à public/.
 * Pour une nouvelle série, modifier l'identifiant, le titre, le professeur,
 * les chemins et la durée affichés par le pipeline Python.
 *
 * La disposition paysage (deux colonnes : allocution à gauche, identité du
 * cours à droite) et ses tailles typographiques sont gérées par le composant
 * vidéo, pas par cette configuration.
 */
export const transcriptionCourse = {
  seriesId: 'avant-propos-introduction',
  title: 'Avant-propos et introduction',
  speakerName: 'عبد الصمد أبو عبيد الله بن نور',
  audioSrc: 'audio/series/avant-propos-introduction/transcription-source.mp3',
  transcriptSrc: 'transcription/series/avant-propos-introduction/transcript.remotion.json',
  audioDuration: 1284.782938,
  introDuration: 9.741,
  timeScale: 1,
  showArabicOriginal: true,
} as const;
