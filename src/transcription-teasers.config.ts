import type {TranscriptDisplayOverlay} from './TranscriptionVideo';

export const teaserTimeScale = 1.5;

export type SourceTimeOverlay = Omit<TranscriptDisplayOverlay, 'start' | 'end'> & {
  sourceStart: number;
  sourceEnd: number;
};

export type Teaser = {
  id: string;
  title: string;
  audioSrc: string;
  sourceStart: number;
  duration: number;
  overlays: SourceTimeOverlay[];
};

export const teasers: Teaser[] = [
  {
    id: 'Teaser01Question',
    title: 'Le pouvoir de création par la parole divine',
    audioSrc: 'audio/teasers/teaser-01-question-ouverte.wav',
    sourceStart: 523.525,
    duration: 19.108938,
    overlays: [
      {
        sourceStart: 540.906,
        sourceEnd: 543.047,
        kind: 'quran',
        arabic: 'كُنْ فَيَكُونُ',
        french: '« Sois ! », et cela est.',
        referenceFr: 'Sourate Al-Baqara, 2:117',
        referenceAr: 'سورة البقرة، الآية ١١٧',
      },
    ],
  },
  {
    id: 'Teaser02Hypostase',
    title: 'L’hypostase : une croyance erronée',
    audioSrc: 'audio/teasers/teaser-02-hypostase-promesse.wav',
    sourceStart: 1083.713,
    duration: 20.744,
    overlays: [],
  },
  {
    id: 'Teaser03Consanguinite',
    title: 'Les prophètes, frères consanguins',
    audioSrc: 'audio/teasers/teaser-03-distinction-consanguinite.wav',
    sourceStart: 356.190,
    duration: 26.030563,
    overlays: [
      {
        sourceStart: 376.592,
        sourceEnd: 380.072,
        kind: 'hadith',
        arabic: 'الْأَنْبِيَاءُ إِخْوَةٌ لِعَلَّاتٍ',
        french: '« Les prophètes sont des frères consanguins. »',
        referenceFr: 'Hadith rapporté par Al-Bukhari et Muslim',
        referenceAr: 'حديث رواه البخاري ومسلم',
      },
    ],
  },
  {
    id: 'Teaser04CroyanceJesus',
    title: 'La croyance musulmane au sujet de Jésus',
    audioSrc: 'audio/teasers/teaser-04-erreur-croyance-sur-jesus.wav',
    sourceStart: 270.163,
    duration: 16.731125,
    overlays: [
      {
        sourceStart: 278.044,
        sourceEnd: 281.384,
        kind: 'quran',
        arabic: 'وَمَا قَتَلُوهُ وَمَا صَلَبُوهُ',
        french: '« Ils ne l’ont ni tué ni crucifié. »',
        referenceFr: 'Sourate An-Nisa, 4:157',
        referenceAr: 'سورة النساء، الآية ١٥٧',
      },
      {
        sourceStart: 281.984,
        sourceEnd: 283.904,
        kind: 'quran',
        arabic: 'بَل رَّفَعَهُ اللَّهُ إِلَيْهِ',
        french: '« Bien plutôt, Allah l’a élevé vers Lui. »',
        referenceFr: 'Sourate An-Nisa, 4:158',
        referenceAr: 'سورة النساء، الآية ١٥٨',
      },
    ],
  },
  {
    id: 'Teaser05PointBascule',
    title: 'La place de Jésus en islam',
    audioSrc: 'audio/teasers/teaser-05-point-de-bascule.wav',
    sourceStart: 439.037,
    duration: 23.741563,
    overlays: [],
  },
  {
    id: 'Teaser06Enjeu',
    title: 'L’attribution d’un enfant au Tout Miséricordieux',
    audioSrc: 'audio/teasers/teaser-06-enjeu-attribution-enfant.wav',
    sourceStart: 576.769,
    duration: 30.334688,
    overlays: [
      {
        sourceStart: 604.552,
        sourceEnd: 606.992,
        kind: 'quran',
        arabic: 'لَقَدْ جِئْتُمْ شَيْئًا إِدًّا',
        french: '« Vous avancez certes là une chose abominable. »',
        referenceFr: 'Sourate Maryam, 19:89',
        referenceAr: 'سورة مريم، الآية ٨٩',
      },
      {
        sourceStart: 607.012,
        sourceEnd: 615.733,
        kind: 'quran',
        arabic:
          'تَكَادُ السَّمَاوَاتُ يَتَفَطَّرْنَ مِنْهُ وَتَنْشَقُّ الْأَرْضُ وَتَخِرُّ الْجِبَالُ هَدًّا',
        french:
          '« Peu s’en faut que les cieux ne se fendent à ces mots, que la terre ne se fende et que les montagnes ne s’écroulent. »',
        referenceFr: 'Sourate Maryam, 19:90',
        referenceAr: 'سورة مريم، الآية ٩٠',
      },
      {
        sourceStart: 615.753,
        sourceEnd: 618.753,
        kind: 'quran',
        arabic: 'أَنْ دَعَوْا لِلرَّحْمَٰنِ وَلَدًا',
        french: '« Parce qu’ils ont attribué un enfant au Tout Miséricordieux. »',
        referenceFr: 'Sourate Maryam, 19:91',
        referenceAr: 'سورة مريم، الآية ٩١',
      },
      {
        sourceStart: 618.793,
        sourceEnd: 622.273,
        kind: 'quran',
        arabic: 'وَمَا يَنْبَغِي لِلرَّحْمَٰنِ أَنْ يَتَّخِذَ وَلَدًا',
        french:
          '« Alors qu’il ne convient nullement au Tout Miséricordieux d’avoir un enfant. »',
        referenceFr: 'Sourate Maryam, 19:92',
        referenceAr: 'سورة مريم، الآية ٩٢',
      },
    ],
  },
];

export const mapSourceOverlaysToVideoTime = (
  teaser: Teaser,
): TranscriptDisplayOverlay[] =>
  teaser.overlays.map((overlay) => ({
    kind: overlay.kind,
    arabic: overlay.arabic,
    french: overlay.french,
    referenceFr: overlay.referenceFr,
    referenceAr: overlay.referenceAr,
    start: (overlay.sourceStart - teaser.sourceStart) / teaserTimeScale,
    end: (overlay.sourceEnd - teaser.sourceStart) / teaserTimeScale,
  }));
