'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { lensPath } from '@ailens/domain';
import { pickLensPhoto } from '@/shared/constants/lensPerspectives';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';
import { ArticlePending } from '@/shared/ui/effects/ArticlePending';
import { PostVote } from '@/shared/ui/form/PostVote';
import { plainHeadline } from '../../lib/plainHeadline';
import { postedAgo } from '../../lib/postedAgo';
import { useMinute } from '../../lib/useMinute';
import { FormatLinks, LeadArticle } from './LeadArticle';
import s from './PaperDashboard.module.css';

/** 원본이 작은 이미지는 대부분 기사 속 표·그래프다. naturalWidth는 화면 배율에 맞춰 줄어든 값이라 받은 폭(w)으로 되돌려 잰다. */
const SIZE = 160; // 아래 sizes와 같은 값
function isSmallOriginal(img: HTMLImageElement): boolean {
  const width = Number(new URL(img.currentSrc, location.href).searchParams.get('w'));
  return width > 0 && img.naturalWidth * width / SIZE < Math.min(400, width * 0.9);
}

/**
 * 홈 뉴스 대시보드 — 왼쪽 대표 기사, 오른쪽 최신 글(side)과 그 아래 투표, 맨 아래 나머지 기사 3건.
 * at은 대표 자리에 세울 글의 순번이고(탭 줄의 화살표가 바꾼다), 나머지가 아래 카드가 된다. 아래 카드는 누르면 그 기사 페이지로 간다.
 */
export function PaperDashboard({ posts, at, titleOf, excerptOf, side }: { posts: CmsLens[]; at: number; titleOf: (headline: string) => string; excerptOf: (post: CmsLens) => string; side?: ReactNode }) {
  const now = useMinute();
  const lead = posts[at] ?? posts[0];
  const rest = posts.filter((post) => post !== lead);
  const title = (post: CmsLens) => plainHeadline(titleOf(post.headline));
  const poll = lead.brief?.poll;

  return (
    <div className={s.root} data-side={side || poll ? '' : undefined}>
      <LeadArticle key={lead.id} post={lead} title={title(lead)} />

      {(side || poll) && (
        <div className={s.side}>
          {side}
          {poll && <PostVote key={lead.id} relay place="home" slug={lead.id} {...poll} className={s.poll} />}
        </div>
      )}

      {rest.length > 0 && <ul className={s.cards} data-count={rest.length}>
        {rest.map((post) => {
          const photo = pickLensPhoto(post);
          return (
            <li key={post.id}>
              <Link href={lensPath(post)} prefetch>
                <span className={s.photo}>
                  {photo
                    ? <Image src={photo} alt="" fill sizes={`${SIZE}px`} onLoad={(e) => { e.currentTarget.toggleAttribute('data-small', isSmallOriginal(e.currentTarget)); }} />
                    : <span className={s.blank}>{post.category ?? '서울경제'}</span>}
                </span>
                <span className={s.text}>
                  <h3>{title(post)}<ArticlePending /></h3>
                  <span className={s.excerpt}>{plainHeadline(excerptOf(post))}</span>
                  <span className={s.meta}>{post.category && <b>{post.category}</b>} <time dateTime={post.published_at ?? post.date}>{postedAgo(post.published_at, post.date, now)}</time> <span>· AI 재구성</span></span>
                </span>
              </Link>
              <FormatLinks post={post} title={title(post)} />
            </li>
          );
        })}
      </ul>}
    </div>
  );
}
