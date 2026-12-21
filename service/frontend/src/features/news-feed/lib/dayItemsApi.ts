import { CMS_API_URL } from '@/shared/config/apiClient';
import type { DayItem } from './paperLenses';

// 오늘 지면 취향 탭이 쓰는 문장 재료 — 홈 데이터는 레터 핵심 1문장만 남겨 재료가 모자라서, 탭을 눌렀을 때만 목록 API를 한 번 더 불러 레터+웹툰 문장을 쓴다(날짜별 캐시).
// 예전에는 최신 100건(limit=100, 원문 약 340KB)을 받아 클라이언트에서 그날 기사만 걸렀다. API가 date 필터를 지원하므로 그 날짜 글만 요청한다(2026-12-21 2026-12-21자: 13건·약 40KB로 같은 결과 확인).
interface RawLens { label?: string; bullets?: string[] }
interface RawPost { id: string; date?: string; headline: string; context?: string; paper_section?: string; lenses?: RawLens[] }

const cache = new Map<string, Promise<DayItem[]>>();

export function loadDayItems(date: string): Promise<DayItem[]> {
  const hit = cache.get(date);
  if (hit) return hit;
  const p = fetch(`${CMS_API_URL}/api/v2/posts?channel=lens&date=${encodeURIComponent(date)}&limit=100`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((j: { posts?: RawPost[]; items?: RawPost[] }) => (j.posts ?? j.items ?? []).filter((x) => x.paper_section && x.date === date).map((x): DayItem => ({
      key: x.id,
      headline: x.headline,
      sentences: [
        ...(x.lenses ?? []).filter((f) => f.label === '레터' || f.label === '웹툰').flatMap((f) => f.bullets ?? []).map((b) => b.replace(/^서울경제(?:신문)?에 따르면\s*/, '').trim()),
        ...String(x.context ?? '').split(/\n+/).map((t) => t.trim()),
      ].filter(Boolean),
    })));
  p.catch(() => cache.delete(date));
  cache.set(date, p);
  return p;
}
