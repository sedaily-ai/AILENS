'use client';

import { useEffect, useState } from 'react';
import { fetchLetterDetail } from '@/features/letter';

type Basis = { points: string[]; sources: { title: string; outlet: string }[] };

// 대표 레터 아래에 '핵심 요약'과 '근거 기사'를 붙인다 — 레터 상세에 이미 있는 값이라 새 생성 비용이 없다(레터 1편당 요청 1회).
export function LeadBasis({ slug }: { slug: string }) {
  const [state, setState] = useState<{ slug: string; basis: Basis | null } | null>(null);
  useEffect(() => {
    let alive = true;
    void fetchLetterDetail(slug).then(letter => {
      if (!alive) return;
      setState({ slug, basis: letter ? { points: (letter.summary ?? []).slice(0, 3), sources: (letter.sources ?? []).slice(0, 4).map(source => ({ title: source.title, outlet: source.outlet })) } : null });
    }).catch(() => { if (alive) setState({ slug, basis: null }); });
    return () => { alive = false; };
  }, [slug]);
  const basis = state?.slug === slug ? state.basis : null;
  if (!basis || (!basis.points.length && !basis.sources.length)) return null;
  return <div className="lb">
    {basis.points.length > 0 && <div><h4>핵심 요약</h4><ul>{basis.points.map(point => <li key={point}>{point}</li>)}</ul></div>}
    {basis.sources.length > 0 && <div><h4>근거 기사</h4><ul className="lb-src">{basis.sources.map(source => <li key={source.title}><span>{source.outlet}</span>{source.title}</li>)}</ul></div>}
  </div>;
}

export const LEAD_BASIS_CSS = `
.lb{display:grid;grid-template-columns:1fr 1fr;gap:20px 28px;margin-top:2px;padding:16px 26px 20px;border:1px solid var(--ml-border);border-top:0;border-radius:0 0 10px 10px;background:#fff}
.lb h4{margin:0 0 8px;font-size:12px;font-weight:700;color:var(--ml-muted)}
.lb ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:7px}
.lb li{font-size:13.5px;line-height:1.65;color:#3b3935;word-break:keep-all}
.lb li:not(.lb-src li)::before{content:'·';margin-right:6px;color:var(--ml-muted)}
.lb-src li{display:flex;gap:8px;font-size:13px;color:var(--ml-muted)}
.lb-src li span{flex:none;color:var(--ml-ink);font-weight:600}
.ml2-lead .ml-featured,.ml2-lead .ml-letter{border-radius:10px 10px 0 0}
@media(max-width:700px){.lb{grid-template-columns:1fr;padding:14px 20px 18px}}
`;
