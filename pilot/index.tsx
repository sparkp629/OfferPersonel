import React from 'react';
import {AbsoluteFill, Composition, Img, Sequence, registerRoot, staticFile, useCurrentFrame} from 'remotion';
import edit from './edit.json';

// Match the even-frame tie convention used by the edit preparation and Blender.
const frameAt = (seconds:number) => {
  const value = seconds * edit.fps;
  const lower = Math.floor(value);
  return value - lower === 0.5 && lower % 2 === 0 ? lower : Math.round(value);
};
const Shot = ({name, length, push}: {name:string; length:number; push:number}) => {
  const frame = useCurrentFrame();
  const zoom = 1 + push * frame / Math.max(1, length - 1);
  const image = String(frame + 1).padStart(4, '0');
  return <Img src={staticFile(name + '/' + image + '.jpg')} style={{width:'100%', height:'100%', transform:'scale(' + zoom + ')'}}/>;
};
const Opening = () => {
  let end = 0;
  return <AbsoluteFill>{edit.shots.map(shot => {
    const from = end;
    end = frameAt(shot.endSeconds);
    return <Sequence key={shot.name} from={from} durationInFrames={end-from}>
      <Shot {...shot} length={end-from}/>
    </Sequence>;
  })}</AbsoluteFill>;
};
registerRoot(() => <Composition id="Opening" component={Opening} fps={edit.fps} width={edit.width} height={edit.height}
  durationInFrames={frameAt(edit.shots[edit.shots.length-1].endSeconds)}/>);

