import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ensureKoreanFontLoaded } from '../lib/fonts';
import { COLORS, FONT_FAMILY, FONT_WEIGHT } from '../styles/tokens';
import { END_CARD_SECONDS, WebtoonCut, WebtoonScript, webtoonCutFrames } from '../lib/webtoon';

ensureKoreanFontLoaded();

const resolve = (p: string) => (/^https?:\/\//.test(p) ? p : staticFile(p));
const FRAME_TOP = 170;
const FRAME_H = 1200; // 그림 창 높이(1080x1920 기준)

// 웹툰 한 컷: 배경은 같은 그림을 확대·블러, 전경은 그림 영역만 잘라(아래 자막 띠 제외) 느리게 패닝·줌한다.
const CutScene: React.FC<{ cut: WebtoonCut; index: number; total: number; script: WebtoonScript; frames: number }> = ({ cut, index, total, script, frames }) => {
  const f = useCurrentFrame();
  const { width } = useVideoConfig();
  const t = f / frames;
  const fade = interpolate(f, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  const imgH = FRAME_H / script.pictureRatio; // 그림 영역이 창 높이가 되도록 원본 전체 높이를 정한다
  const imgW = imgH * script.imageAspect;
  const pan = Math.max(imgW - width, 0);
  const dir = index % 2 === 0 ? 1 : -1;
  const left = -(dir === 1 ? pan * t : pan * (1 - t));
  const zoom = 1 + 0.08 * t;
  const labelIn = interpolate(f, [6, 20], [0, 1], { extrapolateRight: 'clamp', extrapolateLeft: 'clamp' });
  const src = resolve(cut.image);

  return (
    <AbsoluteFill style={{ background: COLORS.background, opacity: fade }}>
      <Img src={src} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(36px) brightness(0.4)', transform: 'scale(1.25)' }} />
      <div style={{ position: 'absolute', top: FRAME_TOP, left: 0, width, height: FRAME_H, overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}>
        <Img src={src} style={{ position: 'absolute', top: 0, left, width: imgW, height: imgH, maxWidth: 'none', transform: `scale(${zoom})`, transformOrigin: dir === 1 ? '30% 40%' : '70% 40%' }} />
      </div>
      <div style={{ position: 'absolute', top: 76, left: 64, right: 64, display: 'flex', justifyContent: 'space-between', fontFamily: FONT_FAMILY, color: COLORS.text }}>
        <span style={{ fontWeight: FONT_WEIGHT.extrabold, fontSize: 34, letterSpacing: 2 }}>{script.brand}</span>
        <span style={{ fontWeight: FONT_WEIGHT.medium, fontSize: 28, color: COLORS.muted }}>{index + 1} / {total}</span>
      </div>
      <div style={{ position: 'absolute', top: FRAME_TOP + FRAME_H + 44, left: 64, right: 64, fontFamily: FONT_FAMILY, opacity: labelIn, transform: `translateY(${(1 - labelIn) * 18}px)` }}>
        <div style={{ display: 'inline-block', fontWeight: FONT_WEIGHT.extrabold, fontSize: 70, color: COLORS.accent, lineHeight: 1.15 }}>{cut.label}</div>
      </div>
      <div style={{ position: 'absolute', top: FRAME_TOP + FRAME_H + 140, left: 64, right: 64, fontFamily: FONT_FAMILY, fontWeight: FONT_WEIGHT.medium, fontSize: 52, lineHeight: 1.5, color: COLORS.text, wordBreak: 'keep-all', textWrap: 'pretty' as never }}>
        {cut.narration}
      </div>
      <div style={{ position: 'absolute', left: 0, bottom: 0, height: 8, width: `${((index + t) / total) * 100}%`, background: COLORS.accent }} />
      {cut.audioFile && !script.audioFile ? <Audio src={resolve(cut.audioFile)} /> : null}
    </AbsoluteFill>
  );
};

// 엔딩: 서비스 제호 LENS(2026-12-16 통일)와 한 줄 문구만. 고지 문구·로고 장식 없이 깔끔하게.
const EndCard: React.FC<{ script: WebtoonScript }> = ({ script }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 12], [0, 1], { extrapolateRight: 'clamp' });
  const line = interpolate(f, [8, 30], [0, 1], { extrapolateRight: 'clamp', extrapolateLeft: 'clamp' });
  const sub = interpolate(f, [18, 36], [0, 1], { extrapolateRight: 'clamp', extrapolateLeft: 'clamp' });
  return (
    <AbsoluteFill style={{ background: COLORS.background, opacity: o, justifyContent: 'center', alignItems: 'center', fontFamily: FONT_FAMILY, color: COLORS.text }}>
      <div style={{ fontWeight: FONT_WEIGHT.extrabold, fontSize: 168, letterSpacing: 18, paddingLeft: 18 }}>{script.brand}</div>
      <div style={{ marginTop: 40, height: 4, width: 120 * line, background: COLORS.accent }} />
      <div style={{ marginTop: 40, opacity: sub, fontWeight: FONT_WEIGHT.medium, fontSize: 44, letterSpacing: 2 }}>{script.tagline ?? '같은 뉴스, 다른 시선'}</div>
      <div style={{ position: 'absolute', bottom: 140, opacity: sub, fontWeight: FONT_WEIGHT.medium, fontSize: 30, color: COLORS.muted, letterSpacing: 1 }}>{script.source}</div>
    </AbsoluteFill>
  );
};

export const WebtoonVideo: React.FC<{ script: WebtoonScript }> = ({ script }) => {
  const { fps } = useVideoConfig();
  let at = 0;
  return (
    <AbsoluteFill style={{ background: COLORS.background }}>
      {script.audioFile ? <Audio src={resolve(script.audioFile)} /> : null}
      {script.cuts.map((cut, i) => {
        const frames = webtoonCutFrames(cut, fps, !!script.audioFile);
        const from = at;
        at += frames;
        return (
          <Sequence key={i} from={from} durationInFrames={frames}>
            <CutScene cut={cut} index={i} total={script.cuts.length} script={script} frames={frames} />
          </Sequence>
        );
      })}
      <Sequence from={at} durationInFrames={Math.round(END_CARD_SECONDS * fps)}>
        <EndCard script={script} />
      </Sequence>
    </AbsoluteFill>
  );
};
