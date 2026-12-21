import React from 'react';
import { Composition } from 'remotion';
import { NewsVideo, scriptDurationInFrames } from './compositions/NewsVideo';
import { parseNewsScript, FORMAT_DIMENSIONS, COMPOSITION_ID, PAPER_COMPOSITION_ID } from './lib/schema';
import { PaperVideo, paperDurationInFrames } from './paper/PaperVideo';
import { ensureKoreanFontLoaded } from './lib/fonts';
import { WebtoonVideo } from './compositions/WebtoonVideo';
import { WEBTOON_FPS, WebtoonScript, webtoonDurationInFrames } from './lib/webtoon';
import webtoonSample from '../data/webtoon-sample.json';
import sampleJson from '../data/sample.json';

// 렌더 시작 전에 한글 폰트를 반드시 로드한다(lib/fonts.ts 참고). 없으면 한글이 군데군데 깨진다.
ensureKoreanFontLoaded();

const FPS = 30;
const sampleScript = parseNewsScript(sampleJson);

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id={COMPOSITION_ID.vertical}
        component={NewsVideo}
        fps={FPS}
        width={FORMAT_DIMENSIONS.vertical.width}
        height={FORMAT_DIMENSIONS.vertical.height}
        durationInFrames={scriptDurationInFrames(sampleScript, FPS)}
        defaultProps={{ script: sampleScript }}
        calculateMetadata={async ({ props }) => ({
          durationInFrames: scriptDurationInFrames(props.script, FPS),
        })}
      />
      <Composition
        id={COMPOSITION_ID.horizontal}
        component={NewsVideo}
        fps={FPS}
        width={FORMAT_DIMENSIONS.horizontal.width}
        height={FORMAT_DIMENSIONS.horizontal.height}
        durationInFrames={scriptDurationInFrames(sampleScript, FPS)}
        defaultProps={{ script: sampleScript }}
        calculateMetadata={async ({ props }) => ({
          durationInFrames: scriptDurationInFrames(props.script, FPS),
        })}
      />
      <Composition
        id={PAPER_COMPOSITION_ID}
        component={PaperVideo}
        fps={FPS}
        width={FORMAT_DIMENSIONS.horizontal.width}
        height={FORMAT_DIMENSIONS.horizontal.height}
        durationInFrames={paperDurationInFrames(sampleScript, FPS)}
        defaultProps={{ script: { ...sampleScript, design: { theme: 'paper' as const } } }}
        calculateMetadata={async ({ props }) => ({
          durationInFrames: paperDurationInFrames(props.script, FPS),
        })}
      />
      <Composition
        id="WebtoonVideo"
        component={WebtoonVideo}
        fps={WEBTOON_FPS}
        width={FORMAT_DIMENSIONS.vertical.width}
        height={FORMAT_DIMENSIONS.vertical.height}
        durationInFrames={webtoonDurationInFrames(webtoonSample as WebtoonScript)}
        defaultProps={{ script: webtoonSample as WebtoonScript }}
        calculateMetadata={async ({ props }) => ({ durationInFrames: webtoonDurationInFrames(props.script) })}
      />
    </>
  );
};
