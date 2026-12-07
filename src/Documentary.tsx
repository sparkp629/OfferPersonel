import React from 'react';
import {AbsoluteFill, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Audio} from '@remotion/media';
import transcript from '../data/transcript.json';
import policy from './caption-policy.json';
import {arabicNumber, clamp, font, palette as p} from './design';
import {sceneComponents} from './scenes';
import {captionAt} from './timing';
import type {Scene, Storyboard} from './types';

const hidden = new Set(policy.suppressed.flatMap(group => group.segments));
const Captions: React.FC<{dark: boolean; duration: number}> = ({dark, duration}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const active = captionAt(transcript.segments, frame / fps, duration, hidden);
  if (!active) return null;
  const portrait = height > width;
  const opacity = interpolate(frame / fps - active.segment.start, [0, 0.12], [0, 1], clamp);
  return <div data-caption dir="rtl" lang="ar" style={{position: 'absolute', left: portrait ? 95 : 210,
    right: portrait ? 95 : 210, bottom: portrait ? 205 : 100, textAlign: 'center', color: dark ? p.paper : p.ink,
    fontSize: portrait ? 43 : 37, lineHeight: 1.65, fontWeight: 400, opacity,
    borderTop: `1px solid ${dark ? '#4E5D48' : p.line}`, paddingTop: 24}}>{active.segment.text}</div>;
};
const SceneView: React.FC<{scene: Scene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const Component = sceneComponents[scene.kind];
  const reveal = interpolate(frame, [0, fps * 0.38], [0, 1], clamp);
  return <AbsoluteFill data-scene={scene.id} style={{opacity: scene.start === 0 ? 1 : reveal,
    transform: `translateY(${scene.start === 0 ? 0 : (1 - reveal) * 12}px)`}}><Component scene={scene}/></AbsoluteFill>;
};
export const FacelessVideo: React.FC<{storyboard: Storyboard}> = ({storyboard}) => {
  const frame = useCurrentFrame();
  const {fps, width, height, durationInFrames} = useVideoConfig();
  const portrait = height > width;
  const active = storyboard.scenes.find(scene => frame >= Math.round(scene.start * fps)
    && frame < Math.round(scene.end * fps)) ?? storyboard.scenes[storyboard.scenes.length - 1];
  const dark = active.dark;
  const ink = dark ? p.paper : p.ink;
  const margin = portrait ? 76 : 100;
  const finish = interpolate(frame, [durationInFrames - fps, durationInFrames - 1], [1, 0], clamp);
  return <AbsoluteFill dir="rtl" lang="ar" style={{backgroundColor: p.deep, fontFamily: font, overflow: 'hidden'}}>
    <Audio src={staticFile(storyboard.narration)}/>
    <AbsoluteFill style={{opacity: finish, backgroundColor: dark ? p.ink : p.paper, color: ink}}>
      <AbsoluteFill style={{background: dark
        ? 'radial-gradient(ellipse at 65% 40%, #294D383D, transparent 65%)'
        : 'radial-gradient(ellipse at 30% 20%, #FFFBF3, transparent 70%)'}}/>
      <AbsoluteFill style={{opacity: dark ? 0.045 : 0.065,
        backgroundImage: `radial-gradient(${dark ? p.paper : p.ink} 0.7px, transparent 0.7px)`, backgroundSize: '11px 11px'}}/>
      <div style={{position: 'absolute', top: 35, bottom: 35, left: 35, right: 35,
        border: `1px solid ${dark ? '#6E765B44' : '#B3A88766'}`}}/>
      {storyboard.scenes.map((scene, i) => {
        const from = Math.round(scene.start * fps);
        const end = i === storyboard.scenes.length - 1 ? durationInFrames : Math.round(scene.end * fps);
        return <Sequence key={scene.id} name={scene.headline} from={from} durationInFrames={end - from}>
          <SceneView scene={scene}/>
        </Sequence>;
      })}
      <div style={{position: 'absolute', top: portrait ? 112 : 70, left: margin, right: margin,
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 25,
        borderBottom: `1px solid ${dark ? '#54634D' : p.line}`, fontSize: portrait ? 32 : 27}}>
        <div style={{display: 'flex', gap: 19, alignItems: 'center'}}>
          <div style={{width: 12, height: 12, border: `1px solid ${p.gold}`, transform: 'rotate(45deg)'}}/>
          <span>{storyboard.name}</span>
        </div><span style={{color: dark ? '#B4B89A' : '#687A65'}}>{storyboard.chapters[active.chapter].label}</span>
      </div>
      <Captions dark={dark} duration={storyboard.duration}/>
      <div style={{position: 'absolute', bottom: portrait ? 106 : 54, left: margin, right: margin,
        display: 'flex', alignItems: 'center', gap: 22}}>
        <span style={{color: p.gold, fontSize: portrait ? 27 : 22, width: 28}}>{arabicNumber(active.chapter + 1)}</span>
        <div style={{display: 'flex', gap: 10, flex: 1}}>
          {storyboard.chapters.map((chapter, i) => {
            const end = storyboard.chapters[i + 1]?.start ?? storyboard.duration;
            const value = interpolate(frame / fps, [chapter.start, end], [0, 1], clamp);
            return <div key={i} style={{height: 2, flex: end - chapter.start, background: dark ? '#425744' : '#CEC4AE'}}>
              <div style={{height: 2, width: `${value * 100}%`, background: p.gold}}/>
            </div>;
          })}
        </div>
      </div>
    </AbsoluteFill>
  </AbsoluteFill>;
};
