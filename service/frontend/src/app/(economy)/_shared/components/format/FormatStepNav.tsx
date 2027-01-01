'use client';

import type { WebtoonVariant } from '@/shared/lib/tracking/webtoonVariant';
import { lensFormatFor, lensPerspectiveFor, lensTabId } from '@/shared/constants/lensPerspectives';
import type { CmsLensItem } from '@/shared/lib/api/cmsPostsApi';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';

// 탭 전환은 형식 탭 버튼을 대신 눌러(LensViewClient.select가 처리) 상태·계측·스크롤 로직을 한 곳에 둔다.
// 크롤러 영향 없음: 네 형식 패널은 항상 DOM에 있고, 여기 요소는 링크가 아니라 버튼이다.
export function FormatStepNav({
  index,
  lenses,
  articleId,
  category,
  webtoonVariant,
}: {
  index: number;
  lenses: CmsLensItem[];
  articleId: string;
  category?: string | null;
  /** 웹툰 패널에서만 의미 — 웹툰→레터 이동을 기존 지표(webtoon_cta_click)로도 계속 센다 */
  webtoonVariant?: WebtoonVariant;
}) {
  if (lenses.length < 2) return null;

  const go = (to: number, direction: 'prev' | 'next') => {
    trackEvent('format_step_click', {
      article_id: articleId,
      from_format: lensFormatFor(lenses[index], index),
      to_format: lensFormatFor(lenses[to], to),
      direction,
      ...(category ? { category } : {}),
    });
    if (lensFormatFor(lenses[index], index) === 'webtoon' && lensFormatFor(lenses[to], to) === 'letter' && webtoonVariant) {
      trackEvent('webtoon_cta_click', { article_id: articleId, variant: webtoonVariant, target: 'letter', ...(category ? { category } : {}) });
    }
    document.getElementById(lensTabId(to))?.click();
  };

  return (
    <nav className="format-links" aria-label="다른 형식으로 이어 보기">
      {lenses.map((item, i) => {
        if (i === index) return null;
        const { icon: Icon, short } = lensPerspectiveFor(item, i);
        return <button key={i} type="button" onClick={() => go(i, i < index ? 'prev' : 'next')}>
          <Icon size={19} aria-hidden/>{short}
        </button>;
      })}
    </nav>
  );
}
