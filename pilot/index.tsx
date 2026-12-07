import React from 'react';
import {AbsoluteFill, Composition, Img, Sequence, registerRoot, staticFile, useCurrentFrame} from 'remotion';
import edit from './edit.json';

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
    end = Math.round(shot.endSeconds * edit.fps);
    return <Sequence key={shot.name} from={from} durationInFrames={end-from}>
      <Shot {...shot} length={end-from}/>
    </Sequence>;
  })}</AbsoluteFill>;
};
registerRoot(() => <Composition id="Opening" component={Opening} fps={edit.fps} width={edit.width} height={edit.height}
  durationInFrames={Math.round(edit.shots[edit.shots.length-1].endSeconds*edit.fps)}/>);
