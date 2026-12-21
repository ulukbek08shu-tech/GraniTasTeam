import React from "react";
import { Composition } from "remotion";
import { Montage, MontageProps } from "./Montage";
import { Promo, PromoProps } from "./Promo";
import { Story, StoryProps } from "./Story";
import { Fashion, FashionProps } from "./Fashion";
import { ComboDemo, ComboDemoProps } from "./ComboText";
import { CrackCartoon, CrackCartoonProps } from "./CrackCartoon";
import { CrackFlat, CrackFlatProps } from "./CrackFlat";
import { StoryNY, StoryNYProps } from "./StoryNY";
import { StoryKit, StoryKitProps } from "./StoryKit";

const demo: MontageProps = {
  video: "", fps: 30, width: 1080, height: 1920, durationInFrames: 150, srcW: 1920, srcH: 1080,
  title: { text: "Заголовок ролика", duration: 3 },
  captions: { pages: [], position: 0.7, uppercase: true, color: "#fff", activeColor: "#FFE14D", highlightBg: "#FF2E63", enabled: true },
  cuts: [], zooms: [], drift: true, focusY: 0.38, focusX: 0.5, inserts: [], progressBar: true, jobDir: "",
};

export const Root: React.FC = () => (
  <>
  <Composition
    id="StoryKit"
    component={StoryKit}
    defaultProps={{} as StoryKitProps}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={300}
    calculateMetadata={({ props }) => ({ fps: props.fps ?? 30, durationInFrames: props.durationInFrames ?? 300 })}
  />
  <Composition
    id="StoryNY"
    component={StoryNY}
    defaultProps={{} as StoryNYProps}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={300}
    calculateMetadata={({ props }) => ({ fps: props.fps ?? 30, durationInFrames: props.durationInFrames ?? 300 })}
  />
  <Composition
    id="ComboDemo"
    component={ComboDemo}
    defaultProps={{} as ComboDemoProps}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={300}
    calculateMetadata={({ props }) => ({ fps: props.fps ?? 30, durationInFrames: props.durationInFrames ?? 300 })}
  />
  <Composition
    id="Fashion"
    component={Fashion}
    defaultProps={{} as FashionProps}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={900}
    calculateMetadata={({ props }) => ({ fps: props.fps ?? 30, durationInFrames: props.durationInFrames ?? 900 })}
  />
  <Composition
    id="CrackFlat"
    component={CrackFlat}
    defaultProps={{} as CrackFlatProps}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={900}
    calculateMetadata={({ props }) => ({ fps: props.fps ?? 30, durationInFrames: props.durationInFrames ?? 900 })}
  />
  <Composition
    id="CrackCartoon"
    component={CrackCartoon}
    defaultProps={{} as CrackCartoonProps}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={900}
    calculateMetadata={({ props }) => ({ fps: props.fps ?? 30, durationInFrames: props.durationInFrames ?? 900 })}
  />
  <Composition
    id="Story"
    component={Story}
    defaultProps={{} as StoryProps}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={900}
    calculateMetadata={({ props }) => ({ fps: props.fps ?? 30, durationInFrames: props.durationInFrames ?? 900 })}
  />
  <Composition
    id="Promo"
    component={Promo}
    defaultProps={{} as PromoProps}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={540}
    calculateMetadata={({ props }) => ({ fps: props.fps ?? 30, durationInFrames: props.durationInFrames ?? 540 })}
  />
  <Composition
    id="Montage"
    component={Montage}
    defaultProps={demo}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={150}
    calculateMetadata={({ props }) => ({
      width: props.width, height: props.height, fps: props.fps, durationInFrames: Math.max(1, props.durationInFrames),
    })}
  />
  </>
);
