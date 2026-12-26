import React, {useLayoutEffect, useRef} from "react";
import {
  AbsoluteFill, Sequence, Html5Audio, staticFile, useCurrentFrame,
  useCurrentScale, useRemotionEnvironment, useVideoConfig, interpolate,
} from "remotion";
import {createLedger} from "./ledger-art.js";
import {clamped, layersAt, move, ramp, scenes} from "./timeline.js";
import levels from "./audio-energy.json";
import copy from "./copy.json";
import "./film.css";

function envelope(t) {
  const frame = Math.min(levels.length / 3 - 1, t * 120);
  const a = Math.floor(frame), b = Math.min(a + 1, levels.length / 3 - 1);
  const read = (k) => (levels[a * 3 + k] * (1 - frame + a) + levels[b * 3 + k] * (frame - a)) / 255;
  return {low:read(0),mid:read(1),high:read(2)};
}

function Ledger({time, energy, layers}){
  const canvas = useRef(null);
  const drawing = useRef(null);
  const scale = useCurrentScale({dontThrowIfOutsideOfRemotion:true});
  const {isRendering}=useRemotionEnvironment();
  const backing = isRendering ? 1 : Math.min(1,Math.max(.34,scale * (globalThis.devicePixelRatio ?? 1) * 1.12));
  useLayoutEffect(()=>{
    if(!drawing.current) drawing.current=createLedger(canvas.current);
    drawing.current.fitCanvas(backing);
    drawing.current.paint(time,energy,layers);
  },[time,energy,layers,backing]);
  return <canvas className="ledger-art" ref={canvas} aria-hidden="true"/>;
}

const opening=(frame,spans)=>ramp(frame, spans[0],spans[1],move);

function Caption({frame,index,weight,entering,whenChanging}){
  const {id,frame:cue,from,until}=scenes[index];
  const row=copy[id];
  const hush = id==="breath" ? 1-ramp(frame,2428,2442) : 1;
  const editorial = index===0 ? opening(frame,[0,18]) : 1;
  const settle=index===0 ? editorial : entering ? opening(frame,[from,until]) : weight;
  const opacity=whenChanging ? ramp(weight,.43,.94) : index===0 ? editorial : 1;
  const direction=entering?1:-1;
  const y=whenChanging?direction*(1-weight)*41:0;
  const cueDelay = id==="result" ? 52 : id==="merge" ? 37 : 28;
  const beatCopy=opening(frame,[cue+cueDelay,cue+cueDelay+24]);
  const headlineRise = id==="ending" ? 44 : 24;
  return (
    <section className={"film-scene "+id} style={{opacity:opacity*hush}} aria-hidden={weight<.45}>
      <div className="copy-head" style={{translate:"0 "+y+"px"}}>
        {row.kicker && <p className="kicker">{row.kicker}</p>}
        <h2>{row.head.map((line,i)=>{
          const offset=i*(id==="hook"?20:5);
          const phase=index===0 ? opening(frame,[offset,offset+24]) : opening(frame,[from+offset,Math.max(from+offset+8,until)]);
          const lineY=(1-phase)*headlineRise+(index===0?(1-settle)*25:0);
          return <span key={i} className="film-line"><b style={{translate:"0 "+lineY+"px",opacity:phase}}
             dangerouslySetInnerHTML={{__html:line}}/></span>;
        })}</h2>
        {id==="ending" && <p className="signoff" style={{opacity:opening(frame,[cue+31,cue+71])}}>心理账户 / MENTAL ACCOUNTING</p>}
      </div>
      {row.copy && <div className="film-copy" style={{opacity:beatCopy,translate:"0 "+(y*.34+17*(1-beatCopy))+"px"}}>
        <div className="copy-rule"/>
        <strong dangerouslySetInnerHTML={{__html:row.copy}}/>
        {row.detail && <p>{row.detail}</p>}
      </div>}
    </section>
  );
}

export function MentalAccounting({audioSrc}){
  const frame = useCurrentFrame();
  const {fps,durationInFrames} = useVideoConfig();
  const t = frame / fps, layers=layersAt(frame), energy=envelope(t);
  const seconds=(Math.floor(t*10)/10).toFixed(1).padStart(4,"0");
  return (
    <AbsoluteFill className="film-stage">
      <Html5Audio src={audioSrc ?? staticFile("score.flac")} />
      <Ledger time={t} energy={energy} layers={layers}/>
      <div className="film-vignette"/>
      <div className="film-border"/>
      <div className="film-progress" style={{scale:interpolate(frame,[0,durationInFrames-1],[0,1],clamped)+" 1"}}/>
      <header className="film-folio">
        <span>1分钟经济学</span><time>00:{seconds}</time>
        <div className="meter" aria-hidden="true">{Array.from({length:15},(_,i)=>{
          const level=.14+.83*Math.min(1,energy.mid*.46+energy.high*.43*Math.sin(t*14+i*.72)**2+energy.low*.37);
          return <i key={i} style={{scale:"1 "+level,opacity:.30+level*.61}}/>;
        })}</div>
      </header>
      {scenes.map(({id,from},index)=>{
        const entry=layers.findIndex(layer=>layer.index===index);
        const stop=scenes[index+1]?.until??durationInFrames;
        return <Sequence key={id} from={from} durationInFrames={stop-from} name={copy[id].kicker||"结束语"} layout="none">
          {entry>=0 && <Caption frame={frame} index={index} weight={layers[entry].weight}
            entering={entry===1} whenChanging={layers.length>1}/>}
        </Sequence>;
      })}
    </AbsoluteFill>
  );
}
