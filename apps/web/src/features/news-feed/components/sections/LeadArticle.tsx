'use client';

import { useEffect, useRef, useState, type TouchEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { inlineSegments, lensPath } from '@ailens/domain';
import { pickLensPhoto, type LensFormat } from '@/shared/constants/lensPerspectives';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';
import { kstDateTimeLabel } from '@/shared/lib/date/date';
import { clock } from '@/shared/lib/media/mediaPlayerFormat';
import { resolveVideo } from '@/shared/lib/media/videoEmbed';
import { ArticlePending } from '@/shared/ui/effects/ArticlePending';
import { readyFormats } from '../../lib/readyFormats';
import { reporterLabel } from '@/shared/lib/content/reporterLabel';
import s from './PaperDashboard.module.css';

const NAME: Record<LensFormat, string> = { letter: '읽기', webtoon: '웹툰', podcast: '팟캐스트', video: '영상' };
function formatName(post: CmsLens, format: LensFormat) {
  return format === 'webtoon' && post.brief?.cuts === 1 ? '인포그래픽' : NAME[format];
}

export const formatHref = (post: CmsLens, format: LensFormat) => lensPath(post) + `?format=${format}`;

/** 음성·영상 길이(초). 파일 앞부분만 읽어 알아내며, 데이터 절약 모드에서는 받지 않는다. */
function useLength(kind: 'audio' | 'video', src: string | null | undefined): number | undefined {
  const [length, setLength] = useState<number>();
  useEffect(() => {
    if (!src || resolveVideo(src)) return;
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const media = document.createElement(kind);
    media.preload = 'metadata';
    media.onloadedmetadata = () => { if (Number.isFinite(media.duration)) setLength(media.duration); };
    media.src = src;
    return () => { media.onloadedmetadata = null; media.removeAttribute('src'); media.load(); };
  }, [kind, src]);
  return length;
}

/** 홈 대표 기사 — 제목, 요약, 형식 탭, 사진 순서다. 형식은 탭을 누르거나 사진을 옆으로 밀어 바꾸며 저절로 넘어가지 않는다. */
export function LeadArticle({ post, title }: { post: CmsLens; title: string }) {
  const { brief } = post;
  const formats = readyFormats(post);
  // 홈은 읽기로 시작한다. 탭을 직접 고른 경우에만 상세의 저장 형식을 덮어쓴다.
  const [selected, setSelected] = useState<number | null>(null);
  const at = selected ?? 0;
  const touch = useRef<{ x: number; y: number } | null>(null);
  const audio = useLength('audio', brief?.audio);
  const video = useLength('video', brief?.video);
  const format = formats[at] ?? 'letter';
  const photo = pickLensPhoto(post);
  const href = selected === null ? lensPath(post) : formatHref(post, format);
  const reporter = reporterLabel(post.reporter_name);
  const amount: Record<LensFormat, string> = {
    letter: brief ? `약 ${brief.minutes}분` : '',
    webtoon: brief?.cuts === 1 ? '1장' : brief?.cuts ? `${brief.cuts}컷` : '',
    podcast: audio ? clock(audio) : '',
    video: video ? clock(video) : '',
  };
  const go = (step: number) => {
    const next = at + step;
    if (next >= 0 && next < formats.length) setSelected(next);
  };
  const swipe = (e: TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start || e.touches.length || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x, dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };
  const still = format === 'webtoon' ? brief?.cut?.url : photo;
  const infographic = format === 'webtoon' && brief?.cuts === 1;
  const action: Record<LensFormat, string> = {
    letter: '이어서 읽기', webtoon: infographic ? '인포그래픽 크게 보기' : '웹툰 보기',
    podcast: '팟캐스트 듣기', video: '영상 보기',
  };
  const direct = format === 'video' && brief?.video && !resolveVideo(brief.video);

  return (
    <article className={s.lead} data-lead-article>
      <div className={s.credit}>
        <span>
          {post.category && <b>{post.category}</b>}
          <time dateTime={post.published_at ?? post.date}>{kstDateTimeLabel(post.published_at) ?? post.date.replaceAll('-', '.')}</time>
          {reporter && <span>{reporter}</span>}
        </span>
        <span>
          {post.source_url && <a href={post.source_url} target="_blank" rel="noopener noreferrer">서울경제 원문 ↗</a>}
          <em className={s.ai}>AI 재구성</em>
        </span>
      </div>
      <h3><Link href={href} prefetch>{title}<ArticlePending /></Link></h3>

      {brief?.summary && (
        <section className={s.brief}>
          <h4><i aria-hidden>✦</i>AI 요약</h4>
          <p>{inlineSegments(brief.summary, { numbers: true }).map((seg, i) => (seg.kind === 'text' ? seg.text : <b key={i}>{seg.text}</b>))}</p>
        </section>
      )}

      <div className={s.tabs} role="group" aria-label="이 기사를 볼 형식">
        {formats.map((f, i) => (
          <button key={f} type="button" aria-pressed={i === at} data-format={f} onClick={() => setSelected(i)}>
            <i className={s.icon} data-format={f} aria-hidden />
            <span>{formatName(post, f)}<small>{amount[f] || '\u00a0'}</small></span>
          </button>
        ))}
      </div>

      <div className={s.stage} data-fade={direct || infographic ? undefined : ''} data-own-swipe>
        <div className={s.media} data-format={format} data-infographic={infographic || undefined}>
          {direct ? (
            <video key="video" controls playsInline preload="none" poster={brief.videoThumb ?? photo ?? undefined} src={brief.video!} aria-label={`${title} 영상`} />
          ) : (
            <Link href={href} prefetch={false} tabIndex={infographic ? undefined : -1} aria-hidden={infographic ? undefined : true}
              onTouchStart={({ touches }) => {
                touch.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
              }}
              onTouchEnd={swipe} onTouchCancel={() => { touch.current = null; }}>
              {still
                ? <Image key={still} src={still} alt={infographic ? brief?.cut?.caption || title : ''} fill loading="eager" sizes="(max-width: 700px) 100vw, 900px" data-hero-img
                    // 세로 인물 사진은 가로 칸에 꽉 채우면 얼굴만 남는다. 사진 전체를 보인다.
                    onLoad={(e) => { const img = e.currentTarget; img.toggleAttribute('data-tall', img.naturalWidth < img.naturalHeight * 1.1); }} />
                : <span className={s.blank}>{post.category ?? '서울경제'}</span>}
            </Link>
          )}
          {!infographic && format === 'webtoon' && brief?.cut?.caption && <p className={s.caption}>{brief.cut.caption.replace('　', ' · ')}</p>}
          {format === 'podcast' && brief?.audio && !resolveVideo(brief.audio) && <audio controls preload="none" src={brief.audio} aria-label={`${title} 팟캐스트`} />}
        </div>
        {/* 사진 끝이 옅어지는 자리에 버튼을 올린다. 재생기는 아래쪽 조작 막대를 가리지 않게 버튼을 그 밑에 둔다. */}
        <Link className={s.cta} href={href} prefetch={false}>{selected === null ? '기사 열기' : action[format]}<ArticlePending /></Link>
      </div>
    </article>
  );
}

/** 라벨이 붙은 형식 아이콘 — 누르면 그 형식으로 기사를 연다. */
export function FormatLinks({ post, title }: { post: CmsLens; title: string }) {
  return (
    <ul className={s.links}>
      {readyFormats(post).map((f) => (
        <li key={f}>
          <Link href={formatHref(post, f)} prefetch={false} aria-label={`${title} — ${formatName(post, f)}`}>
            <i className={s.icon} data-format={f} aria-hidden />{formatName(post, f)}
          </Link>
        </li>
      ))}
    </ul>
  );
}
