'use client';

import Link from 'next/link';
import { normalizeCategory, type NewsRecommendation } from '../lib/news/newsModel';

// 내 분야의 새 뉴스 — 번호·분야·제목 한 줄씩. 추천 기준 설명은 'LENS가 아는 나'의 '어디서 왔나요'로 옮겼다.
export function PersonalNews({ recommendations, loading, available, historyAvailable, unmatched, onRetry }: {
  recommendations: NewsRecommendation[];
  loading: boolean; available: boolean; historyAvailable: boolean; unmatched: number; onRetry: () => void;
}) {
  return <section id="ml-news" className="ml2-news" aria-labelledby="ml-news-title" aria-busy={loading}>
    <h3 id="ml-news-title" className="ml2-sub">내 분야의 새 뉴스</h3>
    {loading ? <p className="ml-helper" role="status">새 뉴스를 불러오고 있어요.</p>
      : !available ? <p className="ml-helper">새 뉴스를 불러오지 못했어요. <button type="button" className="ml-text-link" onClick={onRetry}>다시 불러오기</button></p>
      : recommendations.length ? <ol className="ml2-news-list">{recommendations.slice(0, 5).map((article, i) => <li key={article.id}>
          <Link href={article.href}>
            <span className="ml2-num">{String(i + 1).padStart(2, '0')}</span>
            <span className="ml2-news-body">
              <span className="ml2-cat">{normalizeCategory(article.category)?.label ?? (article.category || '뉴스')}</span>
              <span className="ml2-news-title">{article.title}</span>
            </span>
          </Link>
        </li>)}</ol>
      : <p className="ml-helper">지금 볼 새 뉴스가 없어요. <Link href="/lens" className="ml-text-link">전체 뉴스 보기</Link></p>}
    {!loading && !historyAvailable && <p className="ml-helper">열람 분야를 불러오지 못해 최신 뉴스로 채웠어요.</p>}
    {unmatched > 0 && <p className="ml-helper">이전 자료 {unmatched}편은 집계에서 제외했어요.</p>}
  </section>;
}
