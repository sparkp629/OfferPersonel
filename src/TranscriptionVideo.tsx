import * as React from 'react';
import * as LegacyModule from './TranscriptionVideoContent';
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { transcriptionCourse } from './transcription-course.config';
import { fullCourseIdentity } from './course-identity.config';
export type { TranscriptData, TranscriptDisplayOverlay } from './TranscriptionVideoContent';

/**
 * Présentation du cours complet :
 * - ouverture centrée avec identité du cours en haut à droite ;
 * - transition vers deux colonnes ;
 * - transcription à gauche et identité du cours à droite.
 *
 * Le composant historique continue de gérer les paroles, le minutage,
 * le surlignage des mots et la lecture audio.
 */
export type TranscriptVideoProps = Record<string, any> & {
  title?: string;
  speakerName?: string;
};

export type TranscriptionVideoProps = TranscriptVideoProps;

type LegacyComponent = React.ComponentType<any>;

const legacyExports = LegacyModule as unknown as {
  default?: LegacyComponent;
  TranscriptionVideo?: LegacyComponent;
  TranscriptVideo?: LegacyComponent;
};

const LegacyTranscriptionVideo =
  legacyExports.default ??
  legacyExports.TranscriptionVideo ??
  legacyExports.TranscriptVideo;

export const TranscriptionVideo: React.FC<TranscriptVideoProps> = (props) => {
  const { height, fps } = useVideoConfig();
  const frame = useCurrentFrame();

  if (!LegacyTranscriptionVideo) {
    throw new Error(
      'Le composant historique est introuvable. Vérifie les exports de TranscriptionVideoContent.tsx.',
    );
  }

  // Les compositions verticales restent inchangées.
  if (height > 1080) {
    return <LegacyTranscriptionVideo {...props} />;
  }

  const courseTitle =
    typeof props.title === 'string' && props.title.trim()
      ? props.title
      : transcriptionCourse.title;

  const professorName =
    typeof props.speakerName === 'string' && props.speakerName.trim()
      ? props.speakerName
      : transcriptionCourse.speakerName;

  const introDuration = transcriptionCourse.introDuration;
  const transitionDuration = 0.7;

  // Transition déclenchée au début de « Cette nuit... ».
  const progress = interpolate(
    frame,
    [
      introDuration * fps,
      (introDuration + transitionDuration) * fps,
    ],
    [0, 1],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    },
  );

  const transcriptWidth = interpolate(progress, [0, 1], [100, 60]);
  const headerLeft = interpolate(progress, [0, 1], [45, 60]);
  const headerWidth = interpolate(progress, [0, 1], [50, 40]);
  const headerTop = interpolate(progress, [0, 1], [5, 0]);
  const headerHeight = interpolate(progress, [0, 1], [36, 100]);
  const headingFontSize = interpolate(progress, [0, 1], [20, 28]);
  const courseTitleFontSize = interpolate(progress, [0, 1], [32, 50]);
  const authorFontSize = interpolate(progress, [0, 1], [20, 28]);
  const mercyFontSize = interpolate(progress, [0, 1], [19, 25]);
  const professorFontSize = interpolate(progress, [0, 1], [30, 45]);
  const headerGap = interpolate(progress, [0, 1], [4, 12]);

  return (
    <AbsoluteFill
      style={{
        background:
          'radial-gradient(ellipse at 50% 45%, #1b3d35 0%, #102d27 74%)',
        overflow: 'hidden',
      }}
    >
      {/* Une seule instance du lecteur historique et de l'audio. */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: `${transcriptWidth}%`,
          height: '100%',
          overflow: 'hidden',
          isolation: 'isolate',
        }}
      >
        <LegacyTranscriptionVideo
          {...props}
          title=""
          speakerName={undefined}
          courseHeader={false}
        />
      </div>

      {/* Identité du cours : en haut au début, centrée à droite ensuite. */}
      <div
        style={{
          position: 'absolute',
          left: `${headerLeft}%`,
          top: `${headerTop}%`,
          width: `${headerWidth}%`,
          height: `${headerHeight}%`,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5% 3.5%',
          overflow: 'hidden',
          zIndex: 2,
        }}
      >
        <div
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: headerGap,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: '100%',
              color: '#D7B66F',
              fontSize: headingFontSize,
              fontWeight: 700,
              lineHeight: 1.25,
              textAlign: 'center',
              overflowWrap: 'break-word',
            }}
          >
            {fullCourseIdentity.heading}
          </div>

          <div
            style={{
              width: '100%',
              color: '#D7B66F',
              fontSize: courseTitleFontSize,
              fontWeight: 600,
              lineHeight: 1.2,
              letterSpacing: 1.1,
              textAlign: 'center',
              overflowWrap: 'break-word',
              fontFamily: 'inherit',
            }}
          >
            {courseTitle}
          </div>

          <div
            style={{
              width: '100%',
              color: '#F1EADC',
              fontSize: authorFontSize,
              fontWeight: 500,
              lineHeight: 1.3,
              textAlign: 'center',
              overflowWrap: 'break-word',
            }}
          >
            {fullCourseIdentity.author}
          </div>

          <div
            style={{
              width: '100%',
              color: '#D7CBB6',
              fontSize: mercyFontSize,
              fontWeight: 400,
              lineHeight: 1.3,
              textAlign: 'center',
            }}
          >
            {fullCourseIdentity.mercy}
          </div>

          <div
            dir="rtl"
            style={{
              width: '100%',
              color: '#F1EADC',
              fontSize: professorFontSize,
              fontWeight: 400,
              lineHeight: 1.55,
              textAlign: 'center',
              overflowWrap: 'break-word',
              fontFamily: 'inherit',
            }}
          >
            {professorName}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export default TranscriptionVideo;
export const TranscriptVideo = TranscriptionVideo;