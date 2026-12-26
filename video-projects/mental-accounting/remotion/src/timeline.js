import {Easing, interpolate} from "remotion";

export const FPS = 60;
export const WIDTH = 1080;
export const HEIGHT = 1920;
export const DURATION = 60 * FPS;

export const scenes = [
  {id:"hook", cue:0, lead:0, tail:0},
  {id:"choice", cue:7.655, lead:.34, tail:.35},
  {id:"result", cue:13.865, lead:.20, tail:.53},
  {id:"mechanism", cue:19.136, lead:.31, tail:.42},
  {id:"life", cue:29.17, lead:.30, tail:.36},
  {id:"budget", cue:34.44, lead:.32, tail:.52},
  {id:"breath", cue:37.79, lead:.31, tail:.38},
  {id:"merge", cue:41.375, lead:0, tail:.49},
  {id:"reframe", cue:46.87, lead:.28, tail:.44},
  {id:"ending", cue:52.872, lead:.38, tail:.65},
].map((scene) => ({
  ...scene,
  frame:Math.round(scene.cue * FPS),
  from:Math.round((scene.cue - scene.lead) * FPS),
  until:Math.round((scene.cue + scene.tail) * FPS),
}));

export const clamped = {extrapolateLeft:"clamp", extrapolateRight:"clamp"};
const dissolve = Easing.bezier(.46, 0, .25, 1);
export const move = Easing.bezier(.22, .68, .27, 1);

export function ramp(frame, start, end, easing=dissolve) {
  return interpolate(frame,[start,end],[0,1],{...clamped,easing});
}

export function layersAt(frame) {
  const next = scenes.findIndex(({until}, i) => i && frame < until);
  if(next<0) return [{index:scenes.length-1,weight:1}];
  const {from,until} = scenes[next];
  if(frame<=from) return [{index:next-1,weight:1}];
  const u=ramp(frame,from,until);
  return [{index:next-1,weight:1-u},{index:next,weight:u}];
}
