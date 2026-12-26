import React, {useEffect, useRef} from "react";
import {createRoot} from "react-dom/client";
import {Player} from "@remotion/player";
import {MentalAccounting} from "./MentalAccounting.jsx";
import {FPS,DURATION,WIDTH,HEIGHT} from "./timeline.js";
import "./preview.css";

function poster() {
  return <div className="remotion-cover" style={{position:"absolute",inset:0}}>
    <div className="cover-folio"><span>1分钟经济学</span><span>MENTAL ACCOUNTING</span></div>
    <div className="cover-book" aria-hidden="true"/><div className="cover-medal" aria-hidden="true">¥</div>
    <h1 className="cover-title">心理账户</h1>
    <p className="cover-deck">为什么同一笔钱，花起来会不一样？</p>
  </div>;
}

const audioData = document.getElementById("audio-payload").textContent;
const mediaBytes = typeof Uint8Array.fromBase64 === "function"
  ? Uint8Array.fromBase64(audioData)
  : Uint8Array.from(atob(audioData), (c)=>c.charCodeAt(0));
const audioSrc = URL.createObjectURL(new Blob([mediaBytes],{type:"audio/flac"}));

const markers = [
  {name:"票根变账页",start:6.95},
  {name:"88% 与 46%",start:13.40},
  {name:"留白与合账",start:39.68},
];

function Preview() {
  const player=useRef(null);
  useEffect(()=>{
    if(new URLSearchParams(location.search).has("review")) window.__previewPlayer=player.current;
  },[]);
  return <main className="preview">
    <Player ref={player} component={MentalAccounting} inputProps={{audioSrc}}
      fps={FPS} durationInFrames={DURATION} compositionWidth={WIDTH} compositionHeight={HEIGHT}
      controls showPosterWhenUnplayed renderPoster={poster}
      style={{width:"100%",aspectRatio:"9 / 16"}} />
    <nav aria-label="关键转场" className="markers">
      {markers.map(({name,start})=><button key={start} type="button" onClick={()=>{
        player.current?.seekTo(Math.round(start*FPS));
        player.current?.play();
      }}>{name}</button>)}
    </nav>
  </main>;
}
createRoot(document.getElementById("app")).render(<Preview/>);
