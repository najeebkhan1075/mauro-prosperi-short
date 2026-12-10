import React from "react";
import { Composition } from "remotion";
import { MauroShort, MAURO_FRAMES } from "./videos/mauro/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="MauroShort" component={MauroShort} durationInFrames={MAURO_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
