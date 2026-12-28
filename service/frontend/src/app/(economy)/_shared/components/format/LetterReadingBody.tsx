'use client';

import Image from 'next/image';
import { validPanel } from '@/shared/lib/content/letterPanel';
import { LetterPanelView } from './LetterPanelView';
import { renderEvidenceLine, LetterFigure } from './LetterFigure';
import { focusParts, readingLines } from './readingLines';
import { visualFor } from './letterVisual';
import { metricIn } from '../article/storyDesign';
import type { LetterGraphics } from '../article/figures/bodyFigure';

import { ChevronDown } from 'lucide-react';
import { MyLensArticleCard } from './MyLensArticleCard';
import { myLensPlacement } from './myLensPlacement';
import { InlineWebtoon } from './InlineWebtoon';
import { PostVote, parseVoteChoices } from './PostVote';
import { renderInline } from './renderInline';
import type { CSSProperties } from 'react';
import { chapterId } from './lensChapters';
import { BADGE_HEAD, type LetterBlock } from './lensBlocks';
import { SentenceSelectionPopover } from '@/widgets/SentenceSelectionPopover';
import { READING_ACCENT } from '@/shared/constants/lensPerspectives';
import type { CmsLens, CmsLensItem } from '@/shared/lib/api/cmsPostsApi';

// 좌우 비교 칸 안의 글은 문장마다 문단으로 나눠 샘플 HTML처럼 짧게 끊어 보여 준다.
const splitSentences = (text: string) => text.split(/(?<=[.!?다요죠])\s+(?=[가-힣A-Z0-9"'“‘(])/u).map((t) => t.trim()).filter(Boolean);

/** 레터 형식의 본문(읽기 폭 상한·1분 요약·소제목 번호·비교/투표 박스·사인오프). LensFormatPanel.tsx 에서 분리(리팩토링 5단계, 내용 불변). */
export function LetterReadingBody({
  relay,
  relayHref,
  sampleStart,
  graphic,
  lens,
  l,
  on,
  letterBlocks,
  isNewFormat,
}: {
  relay?: boolean;
  relayHref?: string;
  sampleStart?: number;
  graphic?: LetterGraphics;
  lens: CmsLens;
  l: CmsLensItem;
  on: boolean;
  letterBlocks: LetterBlock[] | null;
  isNewFormat: boolean;
}) {
  return (
  <article data-letter-body={relay ? undefined : true}>
    <div className="lread" data-tpl={isNewFormat ? 'v2' : undefined} style={{ ['--lc' as string]: READING_ACCENT } as CSSProperties}>
      {/* 본문 블록 렌더 — parseLetterBlocks가 소제목·목록·인용·구분선을 읽어 풀어 주므로 프롬프트 출력 형식이 바뀌어도 기호가 그대로 노출되지 않는다.
          소제목 id는 오른쪽 구간 목차의 앵커이다. */}
      {(() => {
        const blocks = letterBlocks ?? [];
        const chTotal = blocks.filter((x) => x.type === 'sub').length;
        const kw = l.keywords ?? [];
        // 렌더마다 새로 시작한다. 다른 기사나 탭 재방문에 이전 표시가 섞이지 않는다.
        const seen = new Set<string>();
        // 요약 박스는 두지 않는다 — 요약 문장은 본문을 복제해 읽을 이유를 지운다(2026-12-20 레터 점검 기준선 3-5). 상단 한 줄 덱만 남긴다.
        const renderPlain = (b: LetterBlock, bi: number, seenTerms: Set<string>) => {
          if (b.type === 'ul' || b.type === 'ol') {
            const Tag = b.type;
            return (
              <Tag key={bi}>
                {b.items.map((it, ii) => (
                  <li key={ii}>{renderInline(it, kw, { numbers: true, seen: seenTerms })}</li>
                ))}
              </Tag>
            );
          }
          if (b.type === 'quote') return <blockquote key={bi}>{renderInline(b.text, kw, { seen })}</blockquote>;
          if (b.type === 'p' || b.type === 'lead') return <p key={bi}>{renderInline(b.text, kw, { numbers: true, seen: seenTerms })}</p>;
          return null;
        };
        const panels = !graphic && Array.isArray(l.panels)
          ? l.panels.slice(0, 2).filter(p => validPanel(p, l.paragraphs ?? [])) : [];
        const intro = panels.find(p => p.slot === 'intro');
        const leadFigure = !graphic && !intro && l.paragraphs?.[0]
          ? visualFor(l.visuals, l.paragraphs[0]) : undefined;
        const bodyPanel = panels.find(p => p.slot === 'body');
        const visuals = blocks.map(block =>
          !graphic && block.type === 'p' && block.text !== leadFigure?.anchor ? visualFor(l.visuals, block.text) : undefined
        );
        const embedded = visuals.map(v => v && ['quote', 'context', 'topics'].includes(v.kind) ? v : undefined);
        const focus = !graphic && !visuals.some(Boolean) ? l.inline_focus : undefined;
        const focusIndex = focus ? blocks.findIndex(block =>
          block.type === 'p' && block.text === focus.anchor && focusParts(block.text, focus.text)
        ) : -1;
        const illustrations = l.illustrations;
        const metricIndex = illustrations?.length || graphic || panels.length || leadFigure || visuals.some(Boolean) || focusIndex >= 0 ? -1 : blocks.findIndex(block =>
          block.type === 'p' && metricIn(block.text) !== undefined
        );
        const rendered = blocks.map((b, bi) => {
        if (b.type === 'p' || b.type === 'lead') {
          const illustration = illustrations?.find(item => item.text === b.text);
          if (illustration) {
            return <Image key={bi} src={`/letters/${illustration.edition ?? '20261225'}/${illustration.file}`} unoptimized
              width={720} height={illustration.height} alt={b.text}
              style={{ display: 'block', width: '100%', height: 'auto', marginBlock: '1.5rem' }} />;
          }
          const beat = graphic?.beats?.find(item => item.text === b.text);
          if (beat) return <div key={bi}>{beat.content}</div>;
          if (bi === metricIndex) {
            const metric = metricIn(b.text);
            if (metric) return <p key={bi}>
              {renderInline(metric.before, kw, { seen })}<strong className="metric-value">{metric.value}</strong>{renderInline(metric.after, kw, { seen })}
            </p>;
          }
          if (isNewFormat || bi === focusIndex || embedded[bi]) {
            const sentences = readingLines(b.text);
            if (sentences.length > 1 || bi === focusIndex || embedded[bi]) {
              const renderLine = (line: string) => {
                const evidence = embedded[bi];
                if (evidence && line.includes(evidence.items.join('·'))) {
                  return renderEvidenceLine({ visual: evidence, line, render: value => renderInline(value, kw, { seen }) });
                }
                const parts = bi === focusIndex && focusParts(line, focus?.text);
                if (!parts) return renderInline(line, kw, { seen, numbers: bi !== focusIndex && b.type === 'p' });
                return <>
                  {renderInline(parts.before, kw, { seen })}
                  <strong className="reading-focus">{renderInline(parts.text, kw, { seen })}</strong>
                  {renderInline(parts.after, kw, { seen })}
                </>;
              };
              return <p key={bi} className={b.type === 'lead' ? 'lread-lead' : undefined}>
                {sentences.map((line, i) => <span className="reading-line" key={i}>
                  {renderLine(line)}
                </span>)}
              </p>;
            }
          }
        }
        switch (b.type) {
          case 'compare':
            return (
              <div key={bi} className="lread-compare">
                {b.intro && <p>{renderInline(b.intro, kw, { seen })}</p>}
                <div className="lread-compare-cols">
                  <div className="lread-compare-col lread-compare-a">
                    <div className="lread-box-title">{b.a.label}</div>
                    {splitSentences(b.a.text).map((t, ti) => (
                      <p key={ti}>{renderInline(t, kw, { numbers: true, seen })}</p>
                    ))}
                  </div>
                  <div className="lread-compare-col lread-compare-b">
                    <div className="lread-box-title">{b.b.label}</div>
                    {splitSentences(b.b.text).map((t, ti) => (
                      <p key={ti}>{renderInline(t, kw, { numbers: true, seen })}</p>
                    ))}
                  </div>
                </div>
                {b.outro && <p>{renderInline(b.outro, kw, { seen })}</p>}
              </div>
            );
          case 'box': {
            const choices = b.kind === 'vote' ? parseVoteChoices(b.children.flatMap((c) => (c.type === 'p' ? [c.text] : []))) : null;
            const title = [b.head, b.question].filter(Boolean).join(b.kind === 'vote' ? ' ' : ': ');
            if (b.kind === 'more') {
              const extraTerms = new Set(seen);
              return (
                <details key={bi} className="lread-more">
                  <summary><span>{title}</span><ChevronDown size={18} aria-hidden /></summary>
                  <div className="lread-more-content">{b.children.map((child, i) => renderPlain(child, i, extraTerms))}</div>
                </details>
              );
            }
            // 투표는 선택지 3개 이상일 때만 그린다. 0~2개면 빈 투표가 노출되므로 블록 자체를 숨긴다(2026-12-20 레터 점검 기준선 3-5).
            if (b.kind === 'vote') {
              let voteTitle = title;
              let filled = (choices ?? []).filter((c) => c && c.trim());
              // 질문과 보기가 소제목 한 줄에 붙어 온 글("투표: 질문 ① … ② … ③ …")은 ① 앞까지를 질문으로, 뒤를 보기로 나눈다.
              const mark = b.question.search(/[①-⑨]/);
              if (filled.length === 0 && mark >= 0) {
                filled = parseVoteChoices([b.question.slice(mark)]);
                voteTitle = [b.head, b.question.slice(0, mark).trim()].filter(Boolean).join(' ');
              }
              return filled.length >= 3 ? <PostVote relay={relay} key={bi} slug={lens.id} title={voteTitle} choices={filled} /> : null;
            }
            return (
              <div key={bi} className={`lread-box lread-box-${b.kind}`}>
                <div className="lread-box-title">{title}</div>
                {b.children.map((child, i) => renderPlain(child, i, seen))}
              </div>
            );
          }
          case 'lead':
            return (
              <p key={bi} className="lread-lead">
                {renderInline(b.text, kw, { seen })}
              </p>
            );
          case 'sub':
            return (
              <h3 key={bi} id={relay ? undefined : chapterId(b.no)} className="lread-sub" data-badge={BADGE_HEAD.test(b.head) && b.question ? String(b.no % 4) : undefined}>
                <span className="ch-no">
                  {String(b.no + 1).padStart(2, '0')}
                  <i>/ {String(chTotal).padStart(2, '0')}</i>
                </span>
                <span className="ch-t">{renderInline(b.head, [])}</span>
                {b.question && <span className="ch-q">{renderInline(b.question, [])}</span>}
              </h3>
            );
          case 'ul':
            return (
              <ul key={bi}>
                {b.items.map((it, ii) => (
                  <li key={ii}>{renderInline(it, kw, { numbers: true, seen })}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={bi}>
                {b.items.map((it, ii) => (
                  <li key={ii}>{renderInline(it, kw, { numbers: true, seen })}</li>
                ))}
              </ol>
            );
          case 'quote':
            return <blockquote key={bi}>{renderInline(b.text, kw, { seen })}</blockquote>;
          case 'hr':
            return (
              <div key={bi} className="lread-hr" aria-hidden>
                ···
              </div>
            );
          default:
            return <p key={bi}>{renderInline(b.text, kw, { numbers: true, seen })}</p>;
        }
        });
        const firstHeading = blocks.findIndex(block => block.type === 'sub');
        const secondHeading = blocks.findIndex(block => block.type === 'sub' && block.no === 1);
        const previewBefore = secondHeading > 0 ? secondHeading : blocks.findIndex(
          (block, i) => i > 0 && block.type === 'box' && block.kind === 'vote'
        );
        // 소제목·투표가 없는 짧은 레터도 본문 중간의 문단 경계에 한 번만 넣는다.
        const previewIndex = previewBefore > 0 ? previewBefore : Math.ceil(blocks.length / 2);
        const preview = <InlineWebtoon relayHref={relayHref} start={sampleStart} key={lens.id} lens={lens} />;
        const detail = graphic?.detail;
        const figureIndex = detail
          ? blocks.findIndex(block => block.type === 'p' && block.text.includes(detail.anchor))
          : -1;
        const content = rendered.map((node, index) => {
          if (index === firstHeading && graphic) {
            return [<section key="intro" className="exhibit insight" aria-label="한눈에 보기">{graphic.intro}</section>, node];
          }
          if (intro && index === firstHeading) {
            return [<LetterPanelView key="plan-intro" panel={intro} />, node];
          }
          if (leadFigure && index === firstHeading) {
            return [<LetterFigure key="model-intro" visual={leadFigure} />, node];
          }
          const block = blocks[index];
          if (bodyPanel && block.type === 'p' && block.text === bodyPanel.anchor) {
            return [node, <LetterPanelView key="plan-body" panel={bodyPanel} />];
          }
          const visual = visuals[index];
          if (visual && !embedded[index]) return [node, <LetterFigure key={`visual-${index}`} visual={visual} />];
          if (detail && index === figureIndex) {
            return [node, <div key="body-figure" id={relay ? undefined : "story-figure"}>{detail.figure}</div>];
          }
          return [node];
        });
        const hasPreview = blocks.length > 0 && !illustrations?.some(item => item.includesComic !== false);
        if (hasPreview) content.splice(previewIndex, 0, [preview]);
        const placement = !relay && on ? myLensPlacement(lens, blocks) : null;
        if (placement) {
          const {index, entry} = placement;
          const offset = hasPreview && previewIndex < index ? 1 : 0;
          content.splice(index + offset, 0, [<MyLensArticleCard key={entry.anchorId} entry={entry} />]);
        }
        return content.flat();
      })()}
    </div>
    {on && <SentenceSelectionPopover letter={{ id: lens.id, headline: lens.headline, publishedAt: lens.date }} glossary={l.keywords} />}
  </article>
  );
}
