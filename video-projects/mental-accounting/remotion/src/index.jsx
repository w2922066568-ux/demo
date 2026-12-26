import React from "react";
import {Composition, registerRoot} from "remotion";
import {MentalAccounting} from "./MentalAccounting.jsx";
import {DURATION, FPS, HEIGHT, WIDTH} from "./timeline.js";

function Root() {
  return <Composition id="MentalAccounting" component={MentalAccounting}
    durationInFrames={DURATION} fps={FPS} width={WIDTH} height={HEIGHT} />;
}
registerRoot(Root);
