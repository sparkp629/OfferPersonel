export type Word = {start: number; end: number; word: string};
export type SceneKind = 'invocation' | 'series' | 'catalog' | 'meaning' | 'survey' | 'opening'
  | 'exception' | 'basmala' | 'frequency' | 'opinion' | 'prayer' | 'response' | 'transmission'
  | 'kinship' | 'name' | 'derivation' | 'debate' | 'names' | 'closing';
export type Cue = {id: string; at: number; text: string; sourceSegment: number};
export type Scene = {
  id: string; start: number; end: number; sourceSegment: number;
  headline: string; chapter: number; kind: SceneKind; dark: boolean;
  cues: Cue[]; events?: {id: string; at: number; sourceSegment: number}[]; direction: string; previewAt: number;
};
export type Storyboard = {
  name: string; duration: number; fps: number; narration: string;
  language: 'ar'; direction: 'rtl'; accent: string; accent2: string;
  chapters: {label: string; start: number}[]; scenes: Scene[];
};
