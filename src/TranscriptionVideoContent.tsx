import { fullCourseIdentity } from './course-identity.config';
import React from 'react';
import {
  Audio,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

type TranscriptWord = {
  word: string;
  start: number;
  end: number;
  score?: number | null;
  language?: string | null;
  source_chunk?: number | null;
};

type TranscriptSegment = {
  start: number;
  end: number;
  text: string;
  script: 'arabic' | 'latin' | 'mixed' | 'unknown';
  language: string | null;
  words: TranscriptWord[];
};

export type TranscriptData = {
  schema_version: number;
  duration: number;
  word_count: number;
  segment_count: number;
  language: string | null;
  direction: string;
  segments: TranscriptSegment[];
};

export type TranscriptDisplayOverlay = {
  /** Temps local de la vidéo, après accélération audio, en secondes. */
  start: number;
  end: number;
  kind: 'quran' | 'hadith' | 'bible';
  /** Facultatif : passage exact prononcé, dans chaque langue. */
  highlightArabic?: string;
  highlightFrench?: string;
  /** Marqueurs bibliques validés pour cette série, si nécessaires. */
  markerStart?: string;
  markerEnd?: string;
  arabic: string;
  french: string;
  referenceFr: string;
  referenceAr: string;
};

export type TranscriptVideoProps = {
  transcript: TranscriptData | null;
  audioSrc?: string;
  sourceStart?: number;
  timeScale?: number;
  clipDuration?: number;
  title?: string;
  speakerName?: string;
  /** Active le bandeau de cours aligné à droite en paysage. */
  courseHeader?: boolean;
  coursePane?: boolean;
  showArabicOriginal?: boolean;
  displayOverlays?: TranscriptDisplayOverlay[];
};

type DisplayWord = {
  word: string;
  start: number;
  end: number;
};

const isArabic = (text: string) =>
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);

const normalizeTerm = (value: string) =>
  value
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/^[^a-z]+/i, '')
    .replace(/[^a-z'-]+$/i, '')
    .replace(/^'+/, '')
    .replace(/'+$/, '');

const ARABIC_PHRASES: Array<{tokens: string[]; text: string}> = [
  {
    tokens: ['sallallahu', 'alayhi', 'wa', 'sallam'],
    text: 'صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ',
  },
  {
    tokens: ['tabaraka', 'wa', "ta'ala"],
    text: 'تَبَارَكَ وَتَعَالَى',
  },
  {
    tokens: ['azza', 'wa', 'jal'],
    text: 'عَزَّ وَجَلَّ',
  },
  {
    tokens: ['issa', 'alayhi', 'salam'],
    text: 'عِيسَى عَلَيْهِ السَّلَامُ',
  },
  {
    tokens: ['isa', 'alayhi', 'salam'],
    text: 'عِيسَى عَلَيْهِ السَّلَامُ',
  },
  {
    tokens: ['alayhi', 'salam'],
    text: 'عَلَيْهِ السَّلَامُ',
  },
  {
    tokens: ['cheikh', 'mohammed', 'taqi', 'd-din', 'al-hilali'],
    text: 'الشَّيْخُ مُحَمَّدٌ تَقِيُّ الدِّينِ الْهِلَالِيُّ',
  },
  {
    tokens: ['al-anbiya', 'ikhwatun', "li'allat"],
    text: 'الْأَنْبِيَاءُ إِخْوَةٌ لِعَلَّاتٍ',
  },
  {
    tokens: ['ikhwatun', "li'allat"],
    text: 'إِخْوَةٌ لِعَلَّاتٍ',
  },
  {
    tokens: ['al-masih', 'ad-dajjal'],
    text: 'الْمَسِيحُ الدَّجَّالُ',
  },
];

const ARABIC_WORDS: Record<string, string> = {
  allah: 'اللَّهُ',
  tabaraka: 'تَبَارَكَ',
  wa: 'وَ',
  "ta'ala": 'تَعَالَى',
  issa: 'عِيسَى',
  isa: 'عِيسَى',
  kun: 'كُنْ',
  "l'allama": 'العَلَّامَةُ',
  cheikh: 'الشَّيْخُ',
  mohammed: 'مُحَمَّدٌ',
  muhammad: 'مُحَمَّدٌ',
  taqi: 'تَقِيُّ',
  'd-din': 'الدِّينِ',
  'al-hilali': 'الْهِلَالِيُّ',
  rahimahoullah: 'رَحِمَهُ اللَّهُ',
  rahimahullah: 'رَحِمَهُ اللَّهُ',
  sallallahu: 'صَلَّى اللَّهُ',
  alayhi: 'عَلَيْهِ',
  salam: 'السَّلَامُ',
  sallam: 'سَلَّمَ',
  'al-anbiya': 'الْأَنْبِيَاءُ',
  ikhwatun: 'إِخْوَةٌ',
  "li'allat": 'لِعَلَّاتٍ',
  azza: 'عَزَّ',
  jal: 'جَلَّ',
  'al-masih': 'الْمَسِيحُ',
  'ad-dajjal': 'الدَّجَّالُ',
  'al-bukhari': 'الْبُخَارِيُّ',
  muslim: 'مُسْلِمٌ',
  maryam: 'مَرْيَمُ',
  adam: 'آدَمُ',
  nuh: 'نُوحٌ',
};

const arabicPunctuation = (value: string) =>
  value
    .replace(/,/g, '،')
    .replace(/;/g, '؛')
    .replace(/\?/g, '؟')
    .replace(/\./g, '۔');

const buildDisplayWords = (words: TranscriptWord[]): DisplayWord[] => {
  const output: DisplayWord[] = [];
  const normalized = words.map((item) => normalizeTerm(item.word));

  for (let i = 0; i < words.length; ) {
    const phrase = ARABIC_PHRASES.find((candidate) =>
      candidate.tokens.every(
        (token, offset) => normalized[i + offset] === token,
      ),
    );

    if (phrase) {
      const last = words[i + phrase.tokens.length - 1];
      const punctuation = last.word.match(/[,.!?;:]+$/)?.[0] ?? '';
      output.push({
        word: phrase.text + arabicPunctuation(punctuation),
        start: words[i].start,
        end: last.end,
      });
      i += phrase.tokens.length;
      continue;
    }

    const current = words[i];
    const normalizedWord = normalized[i];
    const replacement = ARABIC_WORDS[normalizedWord];

    if (replacement) {
      const punctuation = current.word.match(/[,.!?;:]+$/)?.[0] ?? '';
      output.push({
        word: replacement + arabicPunctuation(punctuation),
        start: current.start,
        end: current.end,
      });
    } else {
      output.push({
        word: current.word,
        start: current.start,
        end: current.end,
      });
    }

    i += 1;
  }

  return output;
};

const ARABIC_FONT =
  '"Traditional Arabic", "Amiri", "Noto Naskh Arabic", "Segoe UI", Tahoma, serif';

export const TranscriptVideo: React.FC<TranscriptVideoProps> = ({
  transcript,
  audioSrc = 'audio/transcription-source.mp3',
  sourceStart = 0,
  timeScale = 1,
  title,
  speakerName,
  courseHeader = false,
  coursePane = false,
  showArabicOriginal = false,
  displayOverlays = [],
}) => {
  const frame = useCurrentFrame();
  const {fps, width, height, durationInFrames} = useVideoConfig();

  const videoDuration = durationInFrames / fps;
  const seconds = frame / fps;
  const sourceSeconds = sourceStart + seconds * timeScale;
  const portrait = height > width;
  // Le cours complet en paysage utilise deux colonnes : transcription à gauche,
  // identification du cours centrée verticalement dans la colonne droite.
  const landscapeCourse = courseHeader && !portrait;

  if (!transcript) {
    throw new Error('Transcription non chargée.');
  }

  const segment = transcript.segments.find(
    (item) => sourceSeconds >= item.start && sourceSeconds < item.end,
  );

  const displayWords = segment
    ? showArabicOriginal
      ? buildDisplayWords(segment.words)
      : segment.words
    : [];

  const arabic = segment?.script === 'arabic';
  const direction = arabic ? 'rtl' : 'ltr';

  const activeOverlay = displayOverlays.find(
    (item) => seconds >= item.start && seconds <= item.end,
  );

  const fontSize = Math.min(
    width * (coursePane ? 0.6 : 1) * (portrait ? 0.055 : 0.045),
    portrait ? 76 : 92,
  );

  const overlayFadeIn = activeOverlay
    ? interpolate(
        seconds,
        [
          activeOverlay.start,
          Math.min(activeOverlay.start + 0.3, activeOverlay.end),
        ],
        [0, 1],
        {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
      )
    : 0;

  const overlayFadeOut = activeOverlay
    ? interpolate(
        seconds,
        [
          Math.max(activeOverlay.start, activeOverlay.end - 0.45),
          activeOverlay.end,
        ],
        [1, 0],
        {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
      )
    : 0;

  const overlayOpacity = Math.min(overlayFadeIn, overlayFadeOut);
  const overlayTranslateY = interpolate(overlayOpacity, [0, 1], [14, 0]);

  const arabicOverlayFontSize = activeOverlay
    ? activeOverlay.arabic.length > 105
      ? 28
      : activeOverlay.arabic.length > 70
        ? 32
        : activeOverlay.arabic.length > 45
          ? 38
          : 44
    : 40;

  const frenchOverlayFontSize = activeOverlay
    ? activeOverlay.french.length > 145
      ? 19
      : activeOverlay.french.length > 105
        ? 20
        : activeOverlay.french.length > 70
          ? 22
          : 25
    : 23;

  const isQuranOverlay = activeOverlay?.kind === 'quran';
  const marked = (text: string, highlight?: string) => {
    const index = highlight ? text.indexOf(highlight) : -1;
    const prefix = isQuranOverlay ? '۝ ' : activeOverlay?.kind === 'bible' ? (activeOverlay.markerStart ?? '«') + ' ' : '';
    const suffix = isQuranOverlay ? ' ۝' : activeOverlay?.kind === 'bible' ? ' ' + (activeOverlay.markerEnd ?? '»') : '';
    // Les teasers existants conservent leur présentation.
    return <>{prefix}{coursePane && highlight && index >= 0 ? <>{text.slice(0,index)}<span style={{color:'#D7B66F',fontWeight:700}}>{highlight}</span>{text.slice(index+highlight.length)}</> : text}{suffix}</>;
  };

  return (
    <>
      <Audio src={staticFile(audioSrc)} />

      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse at 50% 42%, #173733 0%, #091D1C 75%)',
          color: '#F1EADC',
          fontFamily: '"Segoe UI", Tahoma, Arial, sans-serif',
          display: 'flex',
          flexDirection: landscapeCourse ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: landscapeCourse ? 'space-between' : 'center',
          padding: coursePane ? '6% 6% 9%' : landscapeCourse ? '7% 5% 9%' : portrait ? '12% 8%' : '8% 10%',
          boxSizing: 'border-box',
        }}
      >
        {!coursePane && <div
          style={{
            position: landscapeCourse ? 'relative' : 'absolute',
            top: landscapeCourse ? undefined : portrait ? '5.5%' : '5%',
            right: undefined,
            left: landscapeCourse ? undefined : 0,
            width: landscapeCourse ? '40%' : '90%',
            height: landscapeCourse ? '76%' : undefined,
            maxWidth: landscapeCourse ? 760 : 1500,
            flexShrink: landscapeCourse ? 0 : undefined,
            order: landscapeCourse ? 2 : undefined,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            color: '#C4A46A',
            textAlign: 'center',
            fontWeight: 700,
          }}
        >
          {courseHeader && !landscapeCourse ? (
            <div
              style={{
                width: '100%',
                color: '#D7B66F',
                fontSize: 34,
                fontWeight: 700,
                lineHeight: 1.25,
                textAlign: 'center',
                overflowWrap: 'break-word',
              }}
            >
              {fullCourseIdentity.heading}
            </div>
          ) : null}

          <div
            style={{
              width: landscapeCourse ? '100%' : undefined,
              fontSize: landscapeCourse ? 50 : courseHeader ? 48 : title ? 12 : 14,
              lineHeight: 1.2,
              letterSpacing: landscapeCourse ? 1.1 : title ? 0.35 : 2,
              textTransform: 'uppercase',
              textAlign: 'center',
            }}
          >
            {title ?? 'TRANSCRIPTION'}
          </div>

          {courseHeader && !landscapeCourse ? (
            <div
              style={{
                width: '100%',
                color: '#F1EADC',
                fontSize: 32,
                fontWeight: 500,
                lineHeight: 1.3,
                textAlign: 'center',
                overflowWrap: 'break-word',
              }}
            >
              {fullCourseIdentity.author}
            </div>
          ) : null}

          {courseHeader && !landscapeCourse ? (
            <div
              style={{
                width: '100%',
                color: '#D7CBB6',
                fontSize: 28,
                fontWeight: 400,
                lineHeight: 1.3,
                textAlign: 'center',
              }}
            >
              {fullCourseIdentity.mercy}
            </div>
          ) : null}

          {speakerName ? (
            <div
              dir="rtl"
              style={{
                width: landscapeCourse ? '100%' : undefined,
                fontFamily: ARABIC_FONT,
                fontSize: landscapeCourse ? 45 : courseHeader ? 34 : 10,
                lineHeight: 1.3,
                fontWeight: 600,
                color: '#F1EADC',
                unicodeBidi: 'plaintext',
                textAlign: 'center',
              }}
            >
              {speakerName}
            </div>
          ) : null}
        </div>}

        {activeOverlay ? (
          <div
            style={{
              width: landscapeCourse ? '52%' : '100%',
              maxWidth: 940,
              flexShrink: landscapeCourse ? 0 : undefined,
              order: landscapeCourse ? 1 : undefined,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 13,
              padding: portrait ? '36px 30px' : '28px 34px',
              boxSizing: 'border-box',
              background: 'rgba(4, 18, 17, 0.9)',
              border: '1px solid #C4A46A77',
              borderRadius: 22,
              boxShadow: '0 18px 55px #00000055',
              opacity: overlayOpacity,
              transform: `translateY(${overlayTranslateY}px)`,
            }}
          >
            <div
              dir="rtl"
              style={{
                width: '100%',
                color: '#F1EADC',
                fontFamily: ARABIC_FONT,
                fontSize: arabicOverlayFontSize,
                lineHeight: 1.85,
                fontWeight: 600,
                textAlign: 'center',
                unicodeBidi: 'plaintext',
              }}
            >
              {marked(activeOverlay.arabic, activeOverlay.highlightArabic)}
            </div>

            <div
              dir="ltr"
              style={{
                width: '100%',
                color: '#F1EADC',
                fontSize: frenchOverlayFontSize,
                lineHeight: 1.55,
                fontWeight: 500,
                textAlign: 'center',
              }}
            >
              {marked(activeOverlay.french, activeOverlay.highlightFrench)}
            </div>

            <div
              style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                paddingTop: 12,
                color: '#C4A46A',
                fontSize: 14,
                lineHeight: 1.4,
                flexWrap: 'wrap',
                whiteSpace: 'normal',
              }}
            >
              <span dir="ltr" style={{textAlign: 'center'}}>
                {activeOverlay.referenceFr}
              </span>
              <span aria-hidden="true">·</span>
              <span
                dir="rtl"
                style={{
                  textAlign: 'center',
                  fontFamily: ARABIC_FONT,
                  fontSize: 16,
                  unicodeBidi: 'plaintext',
                }}
              >
                {activeOverlay.referenceAr}
              </span>
            </div>
          </div>
        ) : (
          <div
            style={{
              width: landscapeCourse ? '52%' : '100%',
              maxWidth: landscapeCourse ? 970 : 1550,
              minHeight: landscapeCourse ? '70%' : portrait ? 360 : 220,
              flexShrink: landscapeCourse ? 0 : undefined,
              order: landscapeCourse ? 1 : undefined,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: '0.12em 0.28em',
              direction,
              textAlign: 'center',
              fontSize,
              lineHeight: 1.8,
              fontWeight: 500,
            }}
          >
            {displayWords.map((word, index) => {
              const active =
                sourceSeconds >= word.start && sourceSeconds < word.end;
              const wordIsArabic = isArabic(word.word);

              return (
                <span
                  key={`${word.start}-${index}`}
                  dir={wordIsArabic ? 'rtl' : 'ltr'}
                  style={{
                    unicodeBidi: 'isolate',
                    color: active ? '#C4A46A' : '#F1EADC',
                    opacity: active ? 1 : 0.78,
                    textShadow: active ? '0 0 24px #C4A46A55' : 'none',
                    fontFamily: wordIsArabic ? ARABIC_FONT : 'inherit',
                  }}
                >
                  {word.word}
                </span>
              );
            })}
          </div>
        )}

        <div
          style={{
            position: 'absolute',
            bottom: portrait ? '13%' : '10%',
            color: '#95AAA0',
            fontSize: portrait ? 22 : 24,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {Math.floor(seconds / 60)
            .toString()
            .padStart(2, '0')}
          :
          {Math.floor(seconds % 60)
            .toString()
            .padStart(2, '0')}
        </div>

        <div
          style={{
            position: 'absolute',
            bottom: portrait ? '10%' : '7%',
            left: '10%',
            right: '10%',
            height: 2,
            background: '#95AAA033',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${Math.min(100, (seconds / videoDuration) * 100)}%`,
              background: '#C4A46A',
            }}
          />
        </div>
      </div>
    </>
  );
};
