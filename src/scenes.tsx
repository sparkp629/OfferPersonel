import React from 'react';
import {useVideoConfig} from 'remotion';
import {CueText, Folio, Reveal, Rosette, Stage, Trace, displayFont, palette as p, useMotion} from './design';
import type {Scene, SceneKind} from './types';

type Props = {scene: Scene};
const Split: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {width, height} = useVideoConfig();
  return <div style={{display: 'flex', flexDirection: height > width ? 'column' : 'row',
    alignItems: 'center', justifyContent: 'space-between', gap: height > width ? 75 : 100, width: '100%'}}>{children}</div>;
};
const Book: React.FC<Props & {closed?: boolean}> = ({scene, closed}) => {
  const m = useMotion(scene);
  const e = m.enter(scene.start);
  return <div style={{position: 'relative', width: m.portrait ? 660 : 700, height: 435, flexShrink: 0,
    transform: `perspective(1600px) rotateY(${(1 - e) * -18}deg) translateY(${Math.sin(m.frame / 170) * 5}px)`}}>
    {[3, 2, 1, 0].map(i => <div key={i} style={{position: 'absolute', inset: 0,
      transform: `translate(${i * 7}px, ${i * 7}px)`, border: `1px solid ${p.line}`, background: '#DDD4BF', borderRadius: 5}}/>)}
    <div style={{position: 'absolute', inset: 0, display: 'flex', gap: 2, direction: 'rtl'}}>
      {[0, 1].map(i => <Folio key={i} dark={scene.dark} progress={m.progress(scene.start + i * 0.25, 2.8)}
        style={{width: '50%', height: '100%', borderRadius: i ? '4px 0 0 4px' : '0 4px 4px 0',
          transformOrigin: i ? 'right center' : 'left center',
          transform: `rotateY(${closed ? (i ? -1 : 1) * m.progress(scene.end - 5, 4) * 72 : 0}deg)`}}/>) }
    </div>
    <div style={{position: 'absolute', top: -8, bottom: -8, right: '50%', width: 1, background: p.gold}}/>
  </div>;
};
const Rule: React.FC<{value: number; width?: number}> = ({value, width = 170}) =>
  <div style={{height: 2, width: width * value, background: p.gold, margin: '22px 0'}}/>;

const Invocation: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage centered>
    <div style={{position: 'absolute', opacity: 0.65, transform: `scale(${1 + m.progress(scene.start, 10) * 0.06})`}}>
      <Rosette size={m.portrait ? 790 : 720} progress={m.progress(scene.start, 3.5)} dark/>
    </div>
    <CueText scene={scene} id="main" size={m.portrait ? 103 : 153} style={{position: 'relative'}}/>
    <Rule value={m.progress(scene.start, 2)}/>
    <CueText scene={scene} id="second" size={m.portrait ? 50 : 51} gold/>
  </Stage>;
};
const Series: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage><Split><div style={{flex: 1}}><CueText scene={scene} id="main" size={m.portrait ? 126 : 144}/>
    <Rule value={m.progress(scene.start, 2)}/></div><Book scene={scene}/></Split></Stage>;
};
const Catalog: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage><Split><div style={{flex: 1}}><CueText scene={scene} id="small" size={46} gold display={false}/>
    <CueText scene={scene} id="main" size={m.portrait ? 137 : 153}/><Rule value={m.progress(scene.start, 3)}/></div>
    <div style={{width: 620, height: 470, position: 'relative', flexShrink: 0}}>
      {[0, 1, 2].map(i => <div key={i} style={{position: 'absolute', left: 160 + (i - 1) * 105 * m.enter(scene.start + 0.2 * i),
        top: 30 + Math.abs(i - 1) * 22, transform: `rotate(${(i - 1) * 9 * m.progress(scene.start, 4)}deg)`}}>
        <Folio progress={m.progress(scene.start + i * 0.35, 3)} dark={scene.dark}/></div>)}
    </div></Split></Stage>;
};
const Meaning: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  const items = ['main', 'name', 'meaning'];
  return <Stage centered><div style={{display: 'flex', flexDirection: m.portrait ? 'column' : 'row',
    alignItems: 'center', gap: m.portrait ? 40 : 65, width: '100%', justifyContent: 'center'}}>
    {items.map((id, i) => <React.Fragment key={id}>
      {i > 0 && <svg width={m.portrait ? 70 : 110} height={m.portrait ? 70 : 40} viewBox="0 0 110 40"
        style={{transform: m.portrait ? 'rotate(-90deg)' : undefined, flexShrink: 0}}>
        <Trace value={m.visible(id)} path="M105 20 H5 M22 5 L5 20 L22 35"/>
      </svg>}
      <Reveal value={i === 0 ? m.enter(scene.start) : m.visible(id)} style={{width: m.portrait ? 610 : 370,
        textAlign: 'center', padding: '40px 18px', borderTop: `1px solid ${p.gold}`, borderBottom: `1px solid ${p.line}`}}>
        {i === 0 && <div style={{fontSize: 28, color: p.olive, marginBottom: 15}}>◇</div>}
        <CueText scene={scene} id={id} size={m.portrait ? 90 : 78}/>
      </Reveal>
    </React.Fragment>)}
  </div></Stage>;
};
const Survey: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage><Split><div style={{flex: 1}}><CueText scene={scene} id="main" size={88}/>
    <CueText scene={scene} id="second" size={100}/><CueText scene={scene} id="small" size={47} gold/></div>
    <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 18, width: 650, flexShrink: 0}}>
      {Array.from({length: 6}, (_, i) => <Reveal key={i} value={m.enter(scene.start + i * 0.25)}>
        <Folio progress={m.progress(scene.start + i * 1.8, 4)} style={{width: 202, height: 235,
          padding: '22px 24px', borderRadius: '45px 3px 3px 3px', overflow: 'hidden'}}/>
      </Reveal>)}
    </div></Split></Stage>;
};
const Opening: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage centered>
    <CueText scene={scene} id="main" size={m.portrait ? 83 : 100} style={{marginBottom: m.portrait ? 75 : 35}}/>
    <div style={{display: 'flex', gap: 28, justifyContent: 'center', direction: 'rtl'}}>
      {[0, 1, 2].map(i => <Reveal key={i} value={m.enter(scene.start + i * 0.2)}
        style={{transform: `translateY(${i === 2 ? m.visible('exception') * 24 : Math.sin(m.frame / 150 + i) * 4}px)`,
          opacity: i === 2 ? 1 - m.visible('exception') * 0.55 : 1}}>
        <Folio dark={scene.dark} progress={m.progress(scene.start + i * 0.4, 2.5)}
          style={{width: m.portrait ? 215 : 300, height: m.portrait ? 320 : 360, padding: '32px 26px', overflow: 'hidden'}}/>
      </Reveal>)}
    </div>
    <CueText scene={scene} id="exception" size={m.portrait ? 57 : 53} gold style={{marginTop: 30}}/>
  </Stage>;
};
const Exception: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage><Split><div style={{flex: 1}}><CueText scene={scene} id="main" size={75} gold/>
    <CueText scene={scene} id="exception" size={m.portrait ? 137 : 130}/></div>
    <div style={{position: 'relative', width: 620, height: 430, flexShrink: 0}}>
      {[2, 1, 0].map(i => <div key={i} style={{position: 'absolute', top: i * 15,
        right: i * 60 + (i === 0 ? m.visible('exception') * -45 : 75), opacity: i ? 0.22 : 1,
        transform: `rotate(${i ? -i * 6 : m.visible('exception') * 4}deg)`}}>
        <Folio dark progress={1} exception={i === 0}/>
      </div>)}
    </div></Split></Stage>;
};
const Basmala: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage centered><div style={{width: '100%', padding: m.portrait ? '100px 0' : '65px 0',
    borderTop: `1px solid ${p.gold}`, borderBottom: `1px solid ${p.gold}`, position: 'relative'}}>
    <div style={{position: 'absolute', width: 16, height: 16, border: `1px solid ${p.gold}`, top: -9, right: '50%',
      background: p.ink, transform: 'rotate(45deg)'}}/>
    <CueText scene={scene} id="main" size={m.portrait ? 108 : 141}/>
    <CueText scene={scene} id="second" size={m.portrait ? 132 : 141} gold/>
  </div></Stage>;
};
const Frequency: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage><Split><div style={{flex: 1}}><CueText scene={scene} id="small" size={m.portrait ? 62 : 51}/>
    <CueText scene={scene} id="main" size={m.portrait ? 250 : 255} style={{lineHeight: 1.15}}/>
    <CueText scene={scene} id="second" size={m.portrait ? 64 : 55} gold/></div>
    <div style={{width: 680, height: 480, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
      gap: '20px 32px', flexShrink: 0, transform: `translateY(${-m.progress(scene.start, 20) * 18}px)`}}>
      {Array.from({length: 16}, (_, i) => <div key={i} style={{borderBottom: `1px solid ${p.line}`,
        fontSize: 61, fontFamily: displayFont, textAlign: 'center',
        opacity: m.progress(scene.start + i * 0.55, 1.5) * (0.2 + (i % 4) * 0.15), color: p.ink}}>{m.text('main')}</div>)}
    </div></Split></Stage>;
};
const Opinion: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage centered><div style={{display: 'flex', gap: 18, justifyContent: 'center'}}><CueText scene={scene} id="qualifier" size={m.portrait ? 61 : 48} gold display={false}/>{m.cue('scholars') && <CueText scene={scene} id="scholars" size={m.portrait ? 61 : 48} gold display={false}/>}</div>
    <div style={{marginTop: 40, width: m.portrait ? '100%' : '85%', borderTop: `1px solid ${p.gold}`,
      borderBottom: `1px solid ${p.gold}`, padding: m.portrait ? '60px 0' : '32px 0'}}>
      <CueText scene={scene} id="main" size={m.portrait ? 143 : 176}/>
    </div><CueText scene={scene} id="second" size={m.portrait ? 101 : 104} style={{marginTop: 25}}/>
  </Stage>;
};
const Prayer: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage centered>
    <svg style={{position: 'absolute', inset: '-45px -20px', width: 'calc(100% + 40px)', height: 'calc(100% + 90px)'}} viewBox="0 0 1000 700" preserveAspectRatio="none">
      <Trace value={m.progress(scene.start, 3)} path="M480 25 H25 V675 H480 M520 25 H975 V675 H520" width={1}/>
      <Trace value={m.progress(scene.start + 0.8, 3)} path="M420 45 H45 V655 H420 M580 45 H955 V655 H580" width={0.6}/>
    </svg>
    <CueText scene={scene} id="main" size={m.portrait ? 102 : 116}/>
    <CueText scene={scene} id="name" size={m.portrait ? 213 : 180} gold style={{lineHeight: 1.3}}/>
    <CueText scene={scene} id="names" size={m.portrait ? 66 : 68}/>
  </Stage>;
};
const Response: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage centered><CueText scene={scene} id="main" size={m.portrait ? 128 : 154}/>
    <svg width={m.portrait ? 760 : 1040} height={m.portrait ? 470 : 270} viewBox="0 0 1040 270" style={{marginTop: 35}}>
      <Trace value={m.progress(scene.start, 6)} path="M900 35 C760 35 730 135 520 135 C310 135 280 235 140 235"/>
      <Trace value={m.progress(scene.start + 1, 6)} path="M900 235 C760 235 730 135 520 135 C310 135 280 35 140 35"/>
      <circle cx="520" cy="135" r={18 + 6 * m.progress(m.event('answer'), 3)} fill={p.paper} stroke={p.gold}/>
      <circle cx="520" cy="135" r={45 + m.progress(m.event('answer'), 4) * 65} fill="none" stroke={p.gold} opacity={0.22}/>
    </svg></Stage>;
};
const Transmission: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage centered><div style={{width: '100%', display: 'flex', flexDirection: m.portrait ? 'column' : 'row',
    gap: m.portrait ? 60 : 70, alignItems: 'center', justifyContent: 'center'}}>
    {['main', 'second'].map((id, i) => <React.Fragment key={id}>{i > 0 && <svg width={110} height={60}
      viewBox="0 0 110 60" style={{transform: m.portrait ? 'rotate(90deg)' : undefined}}>
      <Trace value={m.progress(scene.start, 4)} path="M5 30 H105"/><circle cx="55" cy="30" r="6" fill={p.gold}/></svg>}
      <div style={{transform: `translateY(${Math.sin(m.frame / 180 + i) * 7}px)`, width: m.portrait ? 720 : 590, border: `1px solid ${p.line}`, padding: '65px 35px',
        background: '#FBF6EA', borderRadius: '75px 3px 3px 3px', boxSizing: 'border-box'}}>
        <div style={{width: 36, height: 36, border: `1px solid ${p.gold}`, margin: '0 auto 35px', transform: 'rotate(45deg)'}}/>
        <CueText scene={scene} id={id} size={id === 'main' ? 111 : 77}/>
      </div></React.Fragment>)}
  </div></Stage>;
};
const Kinship: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  const cut = m.progress(m.event('separate'), 2);
  return <Stage centered><div style={{display: 'flex', width: '100%', flexDirection: m.portrait ? 'column' : 'row',
    alignItems: 'center', justifyContent: 'space-around', gap: 40}}>
    <CueText scene={scene} id="main" size={m.portrait ? 172 : 185}/>
    <div style={{width: m.portrait ? 500 : 360, height: m.portrait ? 250 : 230, position: 'relative',
      transform: m.portrait ? 'rotate(90deg)' : undefined}}>
      <svg width="100%" height="100%" viewBox="0 0 360 230">
        <Trace value={m.progress(scene.start, 4)} path="M5 90 C70 90 90 160 180 160 S290 90 355 90"/>
        <Trace value={m.progress(scene.start + 0.4, 4)} path="M5 140 C70 140 90 70 180 70 S290 140 355 140"/>
        <rect x={180 - cut * 17} y="0" width={cut * 34} height="230" fill={p.ink}/>
      </svg>
    </div><CueText scene={scene} id="second" size={m.portrait ? 172 : 185} gold/>
  </div></Stage>;
};
const Name: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage centered><div style={{position: 'absolute', opacity: 0.75,
    transform: `scale(${1 + m.progress(scene.start, scene.end - scene.start) * 0.07})`}}>
    <Rosette size={m.portrait ? 800 : 750} progress={m.progress(scene.start, 4)} dark/></div>
    <CueText scene={scene} id="small" size={m.portrait ? 56 : 49} gold/>
    <CueText scene={scene} id="main" size={m.text('main') === 'الله' ? 300 : 227} style={{position: 'relative'}}/>
  </Stage>;
};
const Derivation: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage centered><CueText scene={scene} id="qualifier" size={m.portrait ? 66 : 56} gold display={false}/>
    <CueText scene={scene} id="main" size={m.portrait ? 290 : 310}/>
    <svg width={m.portrait ? 660 : 850} height="60" viewBox="0 0 850 60">
      <Trace value={m.progress(scene.start, 4)} path="M840 5 V40 H10 V5"/>
    </svg></Stage>;
};
const Debate: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage><Split><div style={{flex: 1, textAlign: 'center'}}><CueText scene={scene} id="main" size={280}/>
    <CueText scene={scene} id="small" size={59} gold/></div>
    <div style={{width: m.portrait ? 750 : 710, flexShrink: 0, padding: '46px 35px',
      borderRight: `2px solid ${p.gold}`, background: '#E8DFCD', boxSizing: 'border-box'}}>
      <CueText scene={scene} id="qualifier" size={m.portrait ? 48 : 46} display={false}/>
      <CueText scene={scene} id="second" size={m.portrait ? 137 : 139}/>
    </div></Split></Stage>;
};
const Names: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage centered><div style={{display: 'flex', flexDirection: m.portrait ? 'column' : 'row',
    width: '100%', justifyContent: 'space-around', alignItems: 'center', gap: m.portrait ? 40 : 100}}>
    <CueText scene={scene} id="main" size={m.portrait ? 253 : 245}/>
    <div style={{width: m.portrait ? 240 : 1, height: m.portrait ? 1 : 160, background: p.gold}}/>
    <CueText scene={scene} id="second" size={m.portrait ? 192 : 205}/>
  </div><div style={{height: 2, width: `${m.visible('small') * 70}%`, background: p.gold, margin: '35px 0'}}/>
    <CueText scene={scene} id="small" size={m.portrait ? 74 : 88} gold/>
  </Stage>;
};
const Closing: React.FC<Props> = ({scene}) => {
  const m = useMotion(scene);
  return <Stage centered><CueText scene={scene} id="main" size={m.portrait ? 85 : 93} style={{marginBottom: 50}}/>
    <Book scene={scene} closed/><CueText scene={scene} id="second" size={m.portrait ? 69 : 65}
      gold style={{marginTop: 45}}/>
  </Stage>;
};
export const sceneComponents: Record<SceneKind, React.FC<Props>> = {
  invocation: Invocation, series: Series, catalog: Catalog, meaning: Meaning, survey: Survey,
  opening: Opening, exception: Exception, basmala: Basmala, frequency: Frequency, opinion: Opinion,
  prayer: Prayer, response: Response, transmission: Transmission, kinship: Kinship, name: Name,
  derivation: Derivation, debate: Debate, names: Names, closing: Closing,
};
