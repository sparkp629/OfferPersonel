import React from 'react';
import {
  Composition,
  staticFile,
  type CalculateMetadataFunction,
} from 'remotion';

import {FacelessVideo} from './Video';
import {
  TranscriptVideo,
  type TranscriptVideoProps,
  type TranscriptData,
  type TranscriptDisplayOverlay,
} from './TranscriptionVideo';

import raw from './storyboard.json';
import type {Storyboard} from './types';
import {transcriptionCourse, historicalTeaserTranscriptSrc} from './transcription-course.config';
import {
  teaserTimeScale,
  teasers,
  mapSourceOverlaysToVideoTime,
} from './transcription-teasers.config';

const storyboard = raw as Storyboard;
const fps = storyboard.fps || 30;
const durationInFrames = Math.ceil(Math.max(1, storyboard.duration) * fps);
const speakerName = transcriptionCourse.speakerName;


const calculateTranscriptMetadata: CalculateMetadataFunction<TranscriptVideoProps> =
  async ({props, abortSignal}) => {
    const response = await fetch(
      staticFile(props.courseHeader ? transcriptionCourse.transcriptSrc : historicalTeaserTranscriptSrc),
      {signal: abortSignal},
    );

    if (!response.ok) {
      throw new Error(
        `Impossible de charger la transcription : ${response.status}`,
      );
    }

    const transcript = (await response.json()) as TranscriptData;

    if (
      !Array.isArray(transcript.segments) ||
      !Number.isFinite(transcript.duration) ||
      transcript.duration <= 0 ||
      transcript.word_count <= 0
    ) {
      throw new Error('Fichier de transcription invalide.');
    }

    const recovered = transcript.segments.reduce(
      (total, segment) => total + segment.words.length,
      0,
    );

    if (recovered !== transcript.word_count) {
      throw new Error('Le nombre de mots ne correspond pas.');
    }

    let duration = props.clipDuration;
    let overlays = props.displayOverlays;
    if (props.courseHeader) {
      const metadataResponse = await fetch(staticFile(transcriptionCourse.metadataSrc), {signal: abortSignal});
      if (!metadataResponse.ok) throw new Error('Fiche locale du cours absente : ' + transcriptionCourse.metadataSrc);
      const metadata = await metadataResponse.json() as {audioDuration: number; citationsReviewed: boolean; overlays: TranscriptDisplayOverlay[]};
      if (!Number.isFinite(metadata.audioDuration) || metadata.audioDuration <= 0 ||
          Math.abs(metadata.audioDuration - transcript.duration) > 2 ||
          metadata.citationsReviewed !== true || !Array.isArray(metadata.overlays)) {
        throw new Error('Vérifier la durée réelle et valider les citations avant le rendu du cours.');
      }
      duration = metadata.audioDuration;
      overlays = metadata.overlays;
      let previousEnd = 0;
      for (const quote of metadata.overlays) {
        if (!['quran','bible','hadith'].includes(quote.kind) ||
            !Number.isFinite(quote.start) || !Number.isFinite(quote.end) ||
            quote.start < previousEnd || quote.end <= quote.start || quote.end > duration ||
            ![quote.arabic,quote.french,quote.referenceAr,quote.referenceFr].every(v => typeof v === 'string' && v.trim()) ||
            (quote.highlightArabic !== undefined && (!quote.highlightArabic || !quote.arabic.includes(quote.highlightArabic))) ||
            (quote.highlightFrench !== undefined && (!quote.highlightFrench || !quote.french.includes(quote.highlightFrench)))) {
          throw new Error('Citation invalide, non chronologique ou incomplète : ' + quote.referenceFr);
        }
        previousEnd = quote.end;
      }
    }
    if (typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0) throw new Error('Durée invalide.');

    return {
      durationInFrames: Math.ceil(duration * 30),
      props: {
        ...props,
        transcript,
        displayOverlays: overlays,
      },
    };
  };

export const Root: React.FC = () => (
  <>
    <Composition
      id="FacelessVideo"
      component={FacelessVideo}
      defaultProps={{storyboard}}
      fps={fps}
      durationInFrames={durationInFrames}
      width={1920}
      height={1080}
    />

    <Composition
      id="FacelessShort"
      component={FacelessVideo}
      defaultProps={{storyboard}}
      fps={fps}
      durationInFrames={durationInFrames}
      width={1080}
      height={1920}
    />

    <Composition
      id="TranscriptionFRAR"
      component={TranscriptVideo}
      defaultProps={{
        transcript: null,
        audioSrc: transcriptionCourse.audioSrc,
        timeScale: transcriptionCourse.timeScale,
        title: transcriptionCourse.title,
        speakerName: transcriptionCourse.speakerName,
        showArabicOriginal: transcriptionCourse.showArabicOriginal,
        courseHeader: true,
      }}
      calculateMetadata={calculateTranscriptMetadata}
      fps={30}
      durationInFrames={30}
      width={1920}
      height={1080}
    />

    <Composition
      id="TranscriptionFRARVertical"
      component={TranscriptVideo}
      defaultProps={{
        transcript: null,
        audioSrc: transcriptionCourse.audioSrc,
        timeScale: transcriptionCourse.timeScale,
        title: transcriptionCourse.title,
        speakerName: transcriptionCourse.speakerName,
        showArabicOriginal: transcriptionCourse.showArabicOriginal,
        courseHeader: true,
      }}
      calculateMetadata={calculateTranscriptMetadata}
      fps={30}
      durationInFrames={30}
      width={1080}
      height={1920}
    />

    {teasers.map((teaser) => (
      <Composition
        key={teaser.id}
        id={teaser.id}
        component={TranscriptVideo}
        defaultProps={{
          transcript: null,
          audioSrc: teaser.audioSrc,
          sourceStart: teaser.sourceStart,
          timeScale: teaserTimeScale,
          clipDuration: teaser.duration,
          title: teaser.title,
          speakerName,
          showArabicOriginal: true,
          displayOverlays: mapSourceOverlaysToVideoTime(teaser),
        }}
        calculateMetadata={calculateTranscriptMetadata}
        fps={30}
        durationInFrames={30}
        width={1080}
        height={1920}
      />
    ))}
  </>
);
