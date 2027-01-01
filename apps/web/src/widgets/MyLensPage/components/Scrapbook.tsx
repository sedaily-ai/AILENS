'use client';

import Link from 'next/link';
import { Quote } from 'lucide-react';
import { formatLetterDate, type IssueLetter } from '@/features/letter';
import type { ArticleBookmark } from '@/entities/user';
import type { useDashboardArchive } from '../lib/news/useDashboardArchive';
import type { NewsArticle } from '../lib/news/newsModel';
import { sentenceSourceHref } from '../lib/drawerModel';
import { TimeVaultCard } from './TimeVaultCard';

// 스크랩북 — 담아 둔 레터·밑줄 그은 문장·타임머신 지면을 오려 붙인 종이처럼 한 판에 모은다.
export function Scrapbook({ savedArticles = [], letters, loading, failed, onRetry, onRemove, archive, articles, allLetters }: {
  savedArticles?: ArticleBookmark[]; letters: IssueLetter[]; loading: boolean; failed: boolean; onRetry: () => void; onRemove: (slug: string) => void;
  archive: ReturnType<typeof useDashboardArchive>; articles: NewsArticle[]; allLetters: IssueLetter[];
}) {
  const sentence = archive.sentences[0];
  return <div className="sb">
    {sentence && <article className="sb-clip sb-quote">
      <Quote size={18} aria-hidden />
      <Link href={sentenceSourceHref(sentence, articles, allLetters)} prefetch={false}><blockquote>{sentence.text}</blockquote></Link>
      {sentence.article_title && <p className="sb-src">{sentence.article_title}</p>}
    </article>}
    {loading ? <p className="sb-clip sb-note" role="status">담아 둔 레터를 불러오고 있어요.</p>
      : failed ? <p className="sb-clip sb-note">담아 둔 레터를 불러오지 못했어요. <button type="button" className="ml-text-link" onClick={onRetry}>다시 불러오기</button></p>
      : letters.slice(0, 5).map(letter => <article key={letter.slug} className="sb-clip sb-letter">
        <div className="sb-meta"><span>{letter.categories[0] ?? '레터'}</span>{letter.publishedAt && <time dateTime={letter.publishedAt}>{formatLetterDate(letter.publishedAt)}</time>}</div>
        <Link href={`/letter/${encodeURIComponent(letter.slug)}`} prefetch={false}><h3>{letter.title}</h3>{letter.deck && <p>{letter.deck}</p>}</Link>
        <button type="button" className="sb-remove" onClick={() => onRemove(letter.slug)} aria-label={`${letter.title} 스크랩 빼기`}>빼기</button>
      </article>)}
    {savedArticles.filter(a => a.content.available && a.content.href).slice(0, 4).map(a => <article key={a.article_id} className="sb-clip sb-letter">
      <div className="sb-meta"><span>저장한 기사</span></div>
      <Link href={a.content.href!} prefetch={false}><h3>{a.content.title}</h3>{a.content.summary && <p>{a.content.summary}</p>}</Link>
    </article>)}
    <div className="sb-clip sb-vault"><TimeVaultCard /></div>
    {!loading && !failed && !letters.length && !savedArticles.length && <p className="sb-clip sb-note sb-empty">마음에 든 레터를 스크랩하면 여기에 모여요.</p>}
  </div>;
}

export const SCRAPBOOK_CSS = `
.sb{columns:3 250px;column-gap:22px}
.sb-clip{position:relative;display:block;break-inside:avoid;margin:0 0 26px;padding:22px 22px 20px;background:#fffdf8;color:var(--ml-ink);box-shadow:0 1px 0 #00000008,0 14px 28px -18px #3a281640;transform:rotate(var(--tilt,0deg));transition:transform .35s cubic-bezier(.22,1,.36,1),box-shadow .35s}
.sb-clip:nth-child(3n+1){--tilt:-.8deg}.sb-clip:nth-child(3n+2){--tilt:.6deg}.sb-clip:nth-child(3n){--tilt:-.3deg}
.sb-clip:hover{transform:rotate(0) translateY(-3px);box-shadow:0 1px 0 #00000008,0 22px 36px -20px #3a281655}
/* 마스킹 테이프 */
.sb-clip::before{content:'';position:absolute;top:-9px;left:50%;width:74px;height:20px;background:#e8d9a8b3;transform:translateX(-50%) rotate(-3deg);box-shadow:0 1px 1px #0000000d;mix-blend-mode:multiply}
.sb-clip:nth-child(even)::before{left:auto;right:18px;transform:rotate(4deg);background:#c9d6c8b3}
/* 오린 가장자리 */
.sb-letter{clip-path:polygon(0 0,100% 0,100% calc(100% - 6px),94% 100%,86% calc(100% - 5px),77% 100%,66% calc(100% - 4px),55% 100%,44% calc(100% - 5px),33% 100%,22% calc(100% - 4px),11% 100%,0 calc(100% - 5px))}
.sb-letter::before{display:none}
.sb-letter{padding-top:26px;border-top:3px double var(--ml-ink)}
.sb-meta{display:flex;justify-content:space-between;gap:8px;margin-bottom:10px;font:600 11.5px ui-monospace,'SF Mono',Menlo,monospace;letter-spacing:.04em;color:var(--ml-gold)}
.sb-meta time{color:var(--ml-muted);font-weight:400}
.ml-page .sb-letter h3{font:800 19px/1.45 'Noto Serif KR',serif;letter-spacing:-.02em;word-break:keep-all}
.ml-page .sb-letter p{margin-top:10px;font-size:13.5px;line-height:1.75;color:#4a4038;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.ml-page .sb-remove{margin-top:14px;padding:0;border:0;background:none;font-size:12px;color:var(--ml-muted);text-decoration:underline;text-underline-offset:3px;opacity:0;transition:opacity .2s}
.sb-letter:hover .sb-remove,.sb-remove:focus-visible{opacity:1}
.sb-quote{background:#f3ecdc}
.sb-quote svg{color:var(--ml-gold)}
.ml-page .sb-quote blockquote{margin:8px 0 0;font:500 17px/1.85 'Noto Serif KR',serif;color:var(--ml-ink);background:linear-gradient(transparent 62%,#e8d9a880 62%);display:inline}
.ml-page .sb-src{margin-top:14px;font-size:12.5px;color:var(--ml-muted)}
.sb-vault{padding:0;background:none;box-shadow:none}
.sb-vault::before{z-index:1}
.sb-note{font-size:13.5px;color:var(--ml-muted)}
.sb-empty{border:1px dashed var(--ml-border);background:transparent;box-shadow:none}
.sb-empty::before{display:none}
@media(pointer:coarse){.ml-page .sb-remove{opacity:1}}
@media(prefers-reduced-motion:reduce){.sb-clip{transition:none}}
`;
