import React from 'react';
import {Composition} from 'remotion';
import {FacelessVideo} from './Video';
import raw from './storyboard.json';
import type {Storyboard} from './types';

const storyboard = raw as Storyboard;
const fps = storyboard.fps || 30;
const durationInFrames = Math.ceil(Math.max(1, storyboard.duration) * fps);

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
  </>
);
