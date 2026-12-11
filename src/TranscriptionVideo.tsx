import * as React from 'react';
import * as LegacyModule from './TranscriptionVideoContent';
import {AbsoluteFill, useVideoConfig} from 'remotion';
import { transcriptionCourse } from './transcription-course.config';
import { fullCourseIdentity } from './course-identity.config';
export type { TranscriptData, TranscriptDisplayOverlay } from './TranscriptionVideoContent';

/**
 * Présentation du cours complet :
 * - volet gauche : transcription ou citation complète ;
 * - volet droit : identité permanente, sans recouvrement.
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
  const { height } = useVideoConfig();

  if (!LegacyTranscriptionVideo) {
    throw new Error(
      'Le composant historique est introuvable. Vérifie les exports de TranscriptionVideoContent.tsx.',
    );
  }

  // Les compositions verticales restent inchangées.
  if (height > 1080 || props.courseHeader === false) {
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

  // Volets indépendants durant TOUT le cours, y compris les citations.
  const transcriptWidth = 60;
  const headerLeft = 60;
  const headerWidth = 40;
  const headerTop = 0;
  const headerHeight = 100;
  const headingFontSize = 28;
  const courseTitleFontSize = 42;
  const authorFontSize = 26;
  const mercyFontSize = 23;
  const professorFontSize = 37;
  const headerGap = 11;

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
          coursePane={true}
        />
      </div>

      {/* Identité du cours toujours visible à droite. */}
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
          borderLeft: '1px solid #D7B66F44',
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
          <div style={{fontSize: 20, color: '#D7B66F'}}>{transcriptionCourse.episodeNumber}/{transcriptionCourse.episodeTotal}</div>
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

          <div dir="rtl" style={{width: '100%', color: '#F1EADC', fontSize: 32, lineHeight: 1.4, fontFamily: '"Traditional Arabic", "Amiri", "Noto Naskh Arabic", "Segoe UI", Tahoma, serif'}}>{fullCourseIdentity.authorArabic}</div>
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

          <div style={{fontSize: 25, color: '#F1EADC'}}>{transcriptionCourse.creditLabel}</div>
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