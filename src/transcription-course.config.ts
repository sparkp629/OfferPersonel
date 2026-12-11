/** Série Les preuves évangéliques : épisode actif. Les médias et la fiche
 * de citations vérifiée restent locaux, sous public/ (non versionnés). */
export const transcriptionCourse = {
  seriesId: 'preuves-evangeliques-05',
  episodeNumber: 5,
  episodeTotal: 13,
  title: "La proclamation explicite dans l'Évangile que Jésus est un serviteur de Dieu",
  speakerName: 'عبد الصمد أبو عبيد الله بن نور',
  creditLabel: 'Commentaire de notre frère',
  audioSrc: 'audio/series/preuves-evangeliques-05/transcription-source.mp3',
  transcriptSrc: 'transcription/series/preuves-evangeliques-05/transcript.remotion.json',
  metadataSrc: 'transcription/series/preuves-evangeliques-05/course-metadata.json',
  timeScale: 1,
  showArabicOriginal: true,
} as const;

// Les six teasers historiques restent associés à leur cours d'origine.
export const historicalTeaserTranscriptSrc = 'transcription/series/avant-propos-introduction/transcript.remotion.json';
