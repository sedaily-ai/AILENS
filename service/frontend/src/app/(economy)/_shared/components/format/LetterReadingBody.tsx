'use client';

import { metricIn } from '../article/storyDesign';
import type { LetterGraphics } from '../article/figures/bodyFigure';

import { ChevronDown } from 'lucide-react';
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
  sampleStart,
  graphic,
  lens,
  l,
  on,
  letterBlocks,
  isNewFormat,
}: {
  relay?: boolean;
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
        // 요약 박스는 두지 않는다 — 요약 문장은 본문을 복제해 읽을 이유를 지운다(2026-12-20 레터 점검 기준선 3-5). 상단 한 줄 덱만 남긴다.
        const renderPlain = (b: LetterBlock, bi: number) => {
          if (b.type === 'ul' || b.type === 'ol') {
            const Tag = b.type;
            return (
              <Tag key={bi}>
                {b.items.map((it, ii) => (
                  <li key={ii}>{renderInline(it, kw, { numbers: true })}</li>
                ))}
              </Tag>
            );
          }
          if (b.type === 'quote') return <blockquote key={bi}>{renderInline(b.text, kw)}</blockquote>;
          if (b.type === 'p' || b.type === 'lead') return <p key={bi}>{renderInline(b.text, kw, { numbers: true })}</p>;
          return null;
        };
        const metricIndex = graphic ? -1 : blocks.findIndex(block =>
          block.type === 'p' && metricIn(block.text) !== undefined
        );
        const rendered = blocks.map((b, bi) => {
        if (b.type === 'p' || b.type === 'lead') {
          const beat = graphic?.beats?.find(item => item.text === b.text);
          if (beat) return <div key={bi}>{beat.content}</div>;
          if (bi === metricIndex) {
            const metric = metricIn(b.text);
            if (metric) return <div className="data-scene auto-metric" key={bi}>
              <strong aria-hidden="true">{metric.value}</strong>
              <span className="metric-context">{metric.before}<mark>{metric.value}</mark>{metric.after}</span>
            </div>;
          }
          if (isNewFormat && b.text.length >= 80 && !/["“‘*]/.test(b.text)) {
            const sentences = b.text.split(/(?<=다[.!?])\s+/u);
            if (sentences.length > 1) {
              return <p key={bi} className={b.type === 'lead' ? 'lread-lead' : undefined}>
                {sentences.map((line, i) => <span className="reading-line" key={i}>
                  {renderInline(line, kw, {numbers: b.type === 'p'})}{' '}
                </span>)}
              </p>;
            }
          }
        }
        switch (b.type) {
          case 'compare':
            return (
              <div key={bi} className="lread-compare">
                {b.intro && <p>{renderInline(b.intro, kw)}</p>}
                <div className="lread-compare-cols">
                  <div className="lread-compare-col lread-compare-a">
                    <div className="lread-box-title">{b.a.label}</div>
                    {splitSentences(b.a.text).map((t, ti) => (
                      <p key={ti}>{renderInline(t, kw, { numbers: true })}</p>
                    ))}
                  </div>
                  <div className="lread-compare-col lread-compare-b">
                    <div className="lread-box-title">{b.b.label}</div>
                    {splitSentences(b.b.text).map((t, ti) => (
                      <p key={ti}>{renderInline(t, kw, { numbers: true })}</p>
                    ))}
                  </div>
                </div>
                {b.outro && <p>{renderInline(b.outro, kw)}</p>}
              </div>
            );
          case 'box': {
            const choices = b.kind === 'vote' ? parseVoteChoices(b.children.flatMap((c) => (c.type === 'p' ? [c.text] : []))) : null;
            const title = [b.head, b.question].filter(Boolean).join(b.kind === 'vote' ? ' ' : ': ');
            if (b.kind === 'more') {
              return (
                <details key={bi} className="lread-more">
                  <summary><span>{title}</span><ChevronDown size={18} aria-hidden /></summary>
                  <div className="lread-more-content">{b.children.map(renderPlain)}</div>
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
                {b.children.map(renderPlain)}
              </div>
            );
          }
          case 'lead':
            return (
              <p key={bi} className="lread-lead">
                {renderInline(b.text, kw)}
              </p>
            );
          case 'sub':
            return (
              <h3 key={bi} id={relay ? undefined : chapterId(b.no)} className="lread-sub" data-badge={BADGE_HEAD.test(b.head) && b.question ? String(b.no % 4) : undefined}>
                <span className="ch-no">
                  {String(b.no + 1).padStart(2, '0')}
                  <i>/ {String(chTotal).padStart(2, '0')}</i>
                </span>
                <span className="ch-t">{renderInline(b.head, kw)}</span>
                {b.question && <span className="ch-q">{renderInline(b.question, kw)}</span>}
              </h3>
            );
          case 'ul':
            return (
              <ul key={bi}>
                {b.items.map((it, ii) => (
                  <li key={ii}>{renderInline(it, kw, { numbers: true })}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={bi}>
                {b.items.map((it, ii) => (
                  <li key={ii}>{renderInline(it, kw, { numbers: true })}</li>
                ))}
              </ol>
            );
          case 'quote':
            return <blockquote key={bi}>{renderInline(b.text, kw)}</blockquote>;
          case 'hr':
            return (
              <div key={bi} className="lread-hr" aria-hidden>
                ···
              </div>
            );
          default:
            return <p key={bi}>{renderInline(b.text, kw, { numbers: true })}</p>;
        }
        });
        const firstHeading = blocks.findIndex(block => block.type === 'sub');
        const secondHeading = blocks.findIndex(block => block.type === 'sub' && block.no === 1);
        const detail = graphic?.detail;
        const figureIndex = detail
          ? blocks.findIndex(block => block.type === 'p' && block.text.includes(detail.anchor))
          : -1;
        return rendered.flatMap((node, index) => {
          if (index === firstHeading && graphic) {
            return [<section key="intro" className="exhibit insight" aria-label="한눈에 보기">{graphic.intro}</section>, node];
          }
          if (!relay && index === secondHeading && secondHeading > 0) {
            return [<InlineWebtoon start={sampleStart} key={lens.id} lens={lens} />, node];
          }
          if (detail && index === figureIndex) {
            return [node, <div key="body-figure" id="story-figure">{detail.figure}</div>];
          }
          return [node];
        });
      })()}
    </div>
    {on && <SentenceSelectionPopover letter={{ id: lens.id, headline: lens.headline, publishedAt: lens.date }} glossary={l.keywords} />}
  </article>
  );
}
