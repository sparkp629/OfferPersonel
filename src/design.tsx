import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Scene} from './types';

export const palette = {ink: '#102D2A', deep: '#091D1C', paper: '#F1EADC', gold: '#C4A46A', soft: '#95AAA0', olive: '#627C69', line: '#D2C6AF'};
export const font = '"Segoe UI", Tahoma, Arial, sans-serif';
export const displayFont = '"Times New Roman", "Segoe UI", serif';
export const clamp = {extrapolateLeft: 'clamp' as const, extrapolateRight: 'clamp' as const};
export const arabicNumber = (n: number) => String(n).replace(/\d/g, v => '٠١٢٣٤٥٦٧٨٩'[Number(v)]);
export const useMotion = (scene: Scene) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const absoluteFrame = frame + Math.round(scene.start * fps);
  const cue = (id: string) => scene.cues.find(item => item.id === id);
  const progress = (at: number, duration = 0.9) => interpolate(absoluteFrame,
    [Math.round(at * fps), Math.round((at + duration) * fps)], [0, 1], clamp);
  return {frame, fps, width, height, portrait: height > width, seconds: absoluteFrame / fps,
    ink: scene.dark ? palette.paper : palette.ink, muted: scene.dark ? '#A3B6AA' : '#65796D',
    progress, cue, event: (id: string) => scene.events?.find(item => item.id === id)?.at ?? scene.start, text: (id: string) => cue(id)?.text ?? '',
    visible: (id: string) => cue(id) ? progress(cue(id)!.at) : 0,
    enter: (at: number) => absoluteFrame < Math.round(at * fps) ? 0 : spring({
      frame: absoluteFrame - Math.round(at * fps), fps, config: {damping: 26, stiffness: 95, mass: 1.2}})};
};
export const Reveal: React.FC<{value: number; children: React.ReactNode; style?: React.CSSProperties}> =
  ({value, children, style}) => <div style={{opacity: Math.min(1, value), transform: `translateY(${(1 - value) * 24}px)`, ...style}}>{children}</div>;
export const Stage: React.FC<{children: React.ReactNode; centered?: boolean}> = ({children, centered}) => {
  const {width, height} = useVideoConfig();
  const portrait = height > width;
  return <div data-stage style={{position: 'absolute', left: portrait ? 92 : 150, right: portrait ? 92 : 150,
    top: portrait ? 290 : 206, bottom: portrait ? 450 : 240, display: 'flex', flexDirection: 'column',
    justifyContent: 'center', alignItems: centered ? 'center' : 'stretch', textAlign: centered ? 'center' : 'right'}}>{children}</div>;
};
export const CueText: React.FC<{scene: Scene; id: string; size?: number; gold?: boolean; style?: React.CSSProperties; display?: boolean}> =
  ({scene, id, size = 82, gold, style, display = true}) => {
  const m = useMotion(scene);
  return <Reveal value={m.visible(id)} style={{fontFamily: display ? displayFont : font, fontSize: size,
    lineHeight: 1.45, color: gold ? (scene.dark ? palette.gold : '#8C713F') : m.ink, ...style}}><span data-arabic-text dir="rtl">{m.text(id)}</span></Reveal>;
};
// Ornamental rules are not imitation Arabic or invented verses.
export const Folio: React.FC<{progress: number; dark?: boolean; exception?: boolean; children?: React.ReactNode; style?: React.CSSProperties}> =
  ({progress, dark, exception, children, style}) => <div style={{position: 'relative', width: 300, height: 390,
    background: dark ? '#173733' : '#FCF7EB', border: `1px solid ${dark ? '#4D6352' : palette.line}`,
    borderRadius: '80px 5px 5px 5px', padding: '52px 32px', boxSizing: 'border-box', boxShadow: '12px 18px 0 #00000008', ...style}}>
    <div style={{height: 65, borderBottom: `1px solid ${palette.gold}`, color: palette.gold,
      fontFamily: displayFont, textAlign: 'center', fontSize: 39}}>{children}</div>
    {Array.from({length: 6}, (_, i) => <div key={i} style={{height: 2, marginTop: 26, marginRight: 0,
      width: `${(i === 5 ? 60 : 100) * Math.max(0, Math.min(1, progress * 2 - i * 0.12))}%`,
      background: dark ? '#A7B19A' : '#B8B59F', opacity: 0.55}}/>)}
    {exception && <div style={{position: 'absolute', top: 23, right: 23, width: 10, height: 10,
      border: `2px solid ${palette.gold}`, transform: 'rotate(45deg)'}}/>}
  </div>;
export const Rosette: React.FC<{size?: number; progress?: number; dark?: boolean}> = ({size = 520, progress = 1, dark}) =>
  <svg width={size} height={size} viewBox="0 0 600 600" style={{overflow: 'visible'}} aria-hidden="true">
    <circle cx="300" cy="300" r="276" fill="none" stroke={palette.gold} strokeWidth="0.9" opacity="0.4"/>
    <circle cx="300" cy="300" r="250" fill="none" stroke={palette.gold} strokeWidth="0.8" opacity="0.35"/>
    {Array.from({length: 8}, (_, i) => <path key={i} transform={`rotate(${i * 45} 300 300)`}
      d="M300 32 Q355 134 420 180 Q355 226 300 300 Q245 226 180 180 Q245 134 300 32Z"
      fill="none" stroke={dark ? '#8F986F' : '#B4A77F'} strokeWidth="1.15" pathLength={1}
      strokeDasharray={1} strokeDashoffset={1 - progress} opacity="0.52"/>)}
  </svg>;
export const Trace: React.FC<{value: number; path: string; color?: string; width?: number}> =
  ({value, path, color = palette.gold, width = 2}) => <path d={path} fill="none" stroke={color}
    strokeWidth={width} strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - value}/>;
