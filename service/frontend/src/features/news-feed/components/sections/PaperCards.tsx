'use client';

import { useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { pickLensPhoto } from '@/shared/constants/lensPerspectives';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';
import { ArticlePending } from '@/shared/ui/effects/ArticlePending';
import { postedAgo } from '../../lib/postedAgo';
import { PhotoFormats } from './ArticleLenses';
import s from './PaperCards.module.css';

const MINUTE = 60000;
const everyMinute = (update: () => void) => {
  const timer = setInterval(update, MINUTE);
  return () => clearInterval(timer);
};

const SIZE = 320; // 아래 sizes와 같은 값
/** 원본이 작은 이미지는 대부분 기사 속 표·그래프다. naturalWidth는 화면 배율에 맞춰 줄어든 값이라 받은 폭(w)으로 되돌려 잰다. */
function isSmallOriginal(img: HTMLImageElement): boolean {
  const width = Number(new URL(img.currentSrc, location.href).searchParams.get('w'));
  return width > 0 && img.naturalWidth * width / SIZE < Math.min(400, width * 0.9);
}

/** 홈 지면의 기사 카드 — 고른 면의 기사 4건을 두 줄에 두 건씩, 왼쪽 사진 옆에 제목·본문 앞부분·분류·시각을 붙여 보여 준다. */
export function PaperCards({ posts, hrefOf, titleOf, excerptOf }: { posts: CmsLens[]; hrefOf: (post: CmsLens) => string; titleOf: (headline: string) => string; excerptOf: (post: CmsLens) => string }) {
  // 서버 화면은 캐시되므로 "몇 분 전"은 브라우저에서만 계산한다.
  const minute = useSyncExternalStore(everyMinute, () => Math.floor(Date.now() / MINUTE), () => null);
  return (
    <ul className={s.cards}>
      {posts.map((post, i) => {
        const photo = pickLensPhoto(post);
        const href = hrefOf(post);
        return (
          <li key={post.id}>
            <Link href={href} prefetch data-lead-article={i === 0 ? '' : undefined}>
              <span className={`${s.photo} sp-ht`} data-hero-img={i === 0 ? '' : undefined}>
                {photo
                  ? <Image src={photo} alt="" fill sizes={`${SIZE}px`} loading={i < 2 ? 'eager' : undefined}
                      onLoad={(e) => { e.currentTarget.toggleAttribute('data-small', isSmallOriginal(e.currentTarget)); }} />
                  : <span className={s.blank}>{post.subcategory ?? post.category ?? '서울경제'}</span>}
                <PhotoFormats quiet href={href} formats={(post.lenses ?? []).map((f) => f.label)} />
              </span>
              <span className={s.text}>
                <h3>{titleOf(post.headline)}</h3>
                <p>{excerptOf(post)}</p>
                <span className={s.meta}>
                  {post.category && <b>{post.category}</b>}
                  <time dateTime={post.published_at ?? post.date}>{postedAgo(post.published_at, post.date, minute === null ? null : minute * MINUTE)}</time>
                </span>
              </span>
              <ArticlePending />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
