import React from 'react';
import {AbsoluteFill, Composition, Img, Sequence, registerRoot, staticFile, useCurrentFrame} from 'remotion';
import edit from './timeline.json';

const Shot = ({id, frames, index}: {id:string; frames:number; index:number}) => {
  const frame = useCurrentFrame();
  const p = frame / Math.max(1, frames - 1);
  const ease = p*p*(3-2*p);
  const direction = index % 2 === 0 ? 1 : -1;
  const zoom = 1.035 + (index % 4 === 0 ? 1-ease : ease)*.065;
  const pan = direction*(ease-.5)*28;
  return <AbsoluteFill style={{overflow:'hidden',background:'#151512'}}>
    <Img src={staticFile(id+'/'+String(frame+1).padStart(4,'0')+'.jpg')} style={{width:'100%',height:'100%',transform:'translateX('+pan+'px) scale('+zoom+')'}}/>
  </AbsoluteFill>;
};
const Film = () => <AbsoluteFill>{edit.map(({id,start,end},index)=>
  <Sequence key={id} from={start} durationInFrames={end-start}><Shot id={id} index={index} frames={end-start}/></Sequence>)}</AbsoluteFill>;
registerRoot(()=> <Composition id="Film" component={Film} width={1280} height={720}
  fps={30} durationInFrames={edit[edit.length-1].end}/>);


