'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { MomentArt } from './MomentArt';
import { GlanceArt } from './GlanceArt';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import { GLANCES, MOMENTS, resolveFormat, resultTitle, type Glance, type GlanceId, type Moment } from '../lib/moments';
import { toShares, type Shares } from '../lib/distribution';
import { fetchOnboardingDistribution, recordOnboardingChoice } from '@/shared/lib/api/onboardingApi';
import { getVoterId } from '@/shared/lib/device/voterId';
import { PERSONAS } from '../lib/personas';
import { euro } from '../lib/korean';
import { clearChoice, markOnboardingCompleted, readChoice, saveChoice, saveFormat } from '@/shared/lib/onboardingStorage';

// 홈 지면 위 소개 영역(2026-12-16) — /start에 숨어 있던 두 가지 선택을 홈 밖으로 꺼냈다.
//  왼쪽 "언제" = 하루의 틈 장면 4개(라이프사이클). 누르면 그 장면을 고른 채 /start 두 번째 질문부터 이어진다(?m=장면 id).
//  오른쪽 "어떻게" = 형태 4개. 누르면 오늘의 1면 기사를 그 형태로 바로 연다(formatHref, 없으면 /start).
// 둘은 서로 묶지 않고 따로 고른다. 톤은 홈 지면(먹색·회색 선·직각)에 맞춘다.
const INK = '#111111';
const META = '#666666';
const HAIR = '#d9d7d0';

// 형태 순서 = 기사 페이지 탭 순서(?v=1~4). 그림은 /start 두 번째 질문의 형태 그림(GlanceArt).
const FORMATS: { glance: GlanceId; name: string; desc: string }[] = [
  { glance: 'text', name: '레터', desc: '제목과 글로 결론부터 읽기' },
  { glance: 'comic', name: '웹툰', desc: '컷으로 넘겨 보기' },
  { glance: 'sound', name: '팟캐스트', desc: '귀로 듣기' },
  { glance: 'video', name: '영상', desc: '자막과 그래픽으로 훑기' },
];

// 실제 응답 분포(서버 집계, 기기당 최신 1건). 표본이 기준(서버 min_sample) 미만이면 숨긴다.
function useDistribution() {
  const [d, setD] = useState<{ shares: Shares; total: number } | null>(null);
  useEffect(() => {
    let alive = true;
    fetchOnboardingDistribution().then((r) => {
      const shares = toShares(r);
      if (alive && shares && r) setD({ shares, total: r.total });
    });
    return () => {
      alive = false;
    };
  }, []);
  return [d, setD] as const;
}

// 이전에 /start를 마친 사람 — 저장된 장면·유형. 서버 HTML과 어긋나지 않게 마운트 후에 읽는다.
function useSavedChoice() {
  const [c, setC] = useState<{ moment: Moment; glance: Glance } | null>(null);
  useEffect(() => {
    const raw = readChoice();
    const moment = MOMENTS.find((m) => m.id === raw?.moment);
    const glance = GLANCES.find((g) => g.id === raw?.glance);
    if (moment && glance) void Promise.resolve().then(() => setC({ moment, glance }));
  }, []);
  return [c, () => setC(null)] as const;
}

// 투표 결과 카드 — /start 결과 화면 DistributionCard와 같은 모양(연한 둥근 카드, 파란 막대, 내 것 강조 + '· 나').
// 고르기 전에도 막대는 보이고, 고르면 위에 그림 + 큰 퍼센트 한 줄 결론이 붙는다.
const BLUE = '#5b8def';
const FIRST: Record<GlanceId, string> = { text: '글부터', comic: '그림부터', sound: '소리부터', video: '영상부터' };
function VoteCard({ title, rows, mine, total, art, tail }: { title: string; rows: { id: string; label: string; pct?: number }[]; mine: string | null; total?: number; art: ReactNode; tail: string }) {
  const me = rows.find((r) => r.id === mine);
  return (
    <section aria-label={title} style={{ boxSizing: 'border-box', padding: '18px 18px 16px', borderRadius: 18, background: '#f8fafc', border: '1px solid #eef1f6', textAlign: 'left' }}>
      {me && me.pct !== undefined ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <div style={{ flexShrink: 0 }}>{art}</div>
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: '#9ca3af' }}>전체 중</p>
            <p style={{ margin: '2px 0 0', display: 'flex', alignItems: 'baseline', gap: 3, flexWrap: 'wrap' }}>
              <span style={{ fontFamily: '"Noto Serif KR", serif', fontSize: 30, fontWeight: 700, color: BLUE, letterSpacing: '-0.02em' }}>{me.pct}%</span>
              <span style={{ fontSize: 13, color: '#4b5563', wordBreak: 'keep-all' }}>{tail}</span>
            </p>
          </div>
        </div>
      ) : null}
      <p style={{ margin: '0 0 2px', fontSize: 12.5, fontWeight: 700, color: '#374151' }}>{title}</p>
      <p style={{ margin: '0 0 10px', fontSize: 11.5, color: '#9ca3af' }}>{total ? `지금까지 ${total}명 응답` : '응답을 모으는 중이에요'}</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows.map((r, i) => {
          const on = r.id === mine;
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 60, fontSize: 12.5, fontWeight: on ? 700 : 500, color: on ? '#0f172a' : '#6b7280' }}>{r.label}</span>
              <span style={{ flex: 1, height: 9, borderRadius: 5, background: '#e8edf5', overflow: 'hidden' }}>
                <span className="dc-bar" style={{ display: 'block', width: `${r.pct ?? 0}%`, height: '100%', borderRadius: 5, background: on ? BLUE : '#b8c6e4', animationDelay: `${i * 0.06}s` }} />
              </span>
              <span style={{ width: 54, fontSize: 12.5, fontWeight: on ? 700 : 500, color: on ? BLUE : '#8b95a5', textAlign: 'right' }}>
                {r.pct === undefined ? '—' : `${r.pct}%${on ? ' · 나' : ''}`}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// 투표판 선택지 하나 — 그림, 이름, 설명. 고르면 아래 막대 카드와 같은 파랑(테두리·옅은 바탕·체크).
function Option({ on, art, title, desc, onPick }: { on: boolean; art: ReactNode; title: string; desc: string; onPick: () => void }) {
  return (
  <li>
    <button type="button" className="mpk-a" aria-pressed={on} onClick={onPick}>
      <span className="mpk-chk" aria-hidden>
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      <span className="mpk-art">{art}</span>
      <span className="mpk-t">{title}</span>
      <span className="mpk-d">{desc}</span>
    </button>
  </li>
);
}

export function MomentPicker({ formatHref }: { /** 형태 i(0~3)로 오늘의 1면을 여는 주소. 없으면 /start로 보낸다. */ formatHref?: (i: number) => string }) {
  const [dist, setDist] = useDistribution();
  const [saved, resetSaved] = useSavedChoice();
  const [pickM, setPickM] = useState<Moment['id'] | null>(null);
  const [pickG, setPickG] = useState<GlanceId | null>(null);
  // 두 질문에 모두 답하면 /start 결과와 같은 처리 — 투표 집계에 더하고(기기당 최신 1건), 내 선택·형식을 저장해 다음 방문 개인화에 쓴다.
  useEffect(() => {
    const m = MOMENTS.find((x) => x.id === pickM);
    const g = GLANCES.find((x) => x.id === pickG);
    if (!m || !g) return;
    const f = resolveFormat(m, g).formatIndex;
    saveFormat(f);
    saveChoice({ moment: m.id, glance: g.id });
    markOnboardingCompleted();
    trackEvent('onboarding_result', { moment: m.id, glance: g.id, format: f, source: 'home' });
    const voterId = getVoterId();
    if (!voterId) return;
    let alive = true;
    recordOnboardingChoice(voterId, m.id, g.id).then((r) => {
      const shares = toShares(r);
      if (alive && shares && r) setDist({ shares, total: r.total });
    });
    return () => {
      alive = false;
    };
  }, [pickM, pickG, setDist]);

  if (saved) {
    const f = resolveFormat(saved.moment, saved.glance).formatIndex;
    const share = dist?.shares.situation[saved.moment.id];
    return (
      <section className="mpk-me" aria-label="내 뉴스 습관">
        <style>{`
          .mpk-me { margin-bottom: clamp(26px, 3.6vw, 38px); display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 8px 24px; align-items: center; padding: 14px 0; border-top: 2px solid ${INK}; border-bottom: 1px solid ${INK}; }
          .mpk-me-art { display: flex; gap: 8px; }
          .mpk-me-art svg { width: 120px; height: auto; border: 1px solid ${HAIR}; background: #fbfaf6; }
          .mpk-me-k { font-size: 11px; font-weight: 700; letter-spacing: .16em; color: ${META}; }
          .mpk-me-h { margin: 4px 0 0; font-family: 'Noto Serif KR', serif; font-size: clamp(20px, 2.2vw, 26px); font-weight: 800; letter-spacing: -0.02em; color: ${INK}; }
          .mpk-me-d { margin: 4px 0 0; font-size: 13px; color: #444; word-break: keep-all; }
          .mpk-me-cta { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
          .mpk-me-go { display: inline-flex; align-items: center; height: 38px; padding: 0 16px; background: ${INK}; color: #fbfaf6; font-size: 14px; font-weight: 700; text-decoration: none; }
          .mpk-me-re { background: none; border: none; padding: 0; font-size: 12.5px; font-weight: 600; color: ${META}; cursor: pointer; border-bottom: 1px solid ${HAIR}; }
          .mpk-me-re:hover { color: ${INK}; border-bottom-color: ${INK}; }
          @media (max-width: 760px) { .mpk-me { grid-template-columns: 1fr; } .mpk-me-art svg { width: 96px; } .mpk-me-cta { flex-direction: row; align-items: center; justify-content: space-between; } }
        `}</style>
        <div className="mpk-me-art" aria-hidden>
          <MomentArt id={saved.moment.id} size={120} />
          <GlanceArt id={FORMATS[f].glance} size={120} />
        </div>
        <div>
          <span className="mpk-me-k">내 뉴스 습관</span>
          <p className="mpk-me-h">{resultTitle(saved.moment, saved.glance)}</p>
          <p className="mpk-me-d">
            {saved.moment.tag} · 오늘 지면은 {FORMATS[f].name}로 열어 드려요.
            {share !== undefined && dist ? ` 응답 ${dist.total}명 중 ${share}%가 같은 때 뉴스를 봐요.` : ''}
          </p>
        </div>
        <div className="mpk-me-cta">
          <Link href={formatHref ? formatHref(f) : '/start'} className="mpk-me-go" onClick={() => trackEvent('home_saved_go', { format: f })}>
            오늘 1면 {FORMATS[f].name}로 보기 →
          </Link>
          <button
            type="button"
            className="mpk-me-re"
            onClick={() => {
              clearChoice();
              resetSaved();
              trackEvent('home_saved_reset', {});
            }}
          >
            다시 고르기
          </button>
        </div>
      </section>
    );
  }

  const both = pickM && pickG ? { m: MOMENTS.find((x) => x.id === pickM)!, g: GLANCES.find((x) => x.id === pickG)! } : null;
  // 투표판 — 질문 두 개를 홈에서 따로 고른다. 선택지마다 지금까지의 응답 비율(실데이터)을 막대로 보여 주고, 둘 다 고르면 결과로 간다.
  return (
    <section className="mpk" aria-label="뉴스 습관 투표">
      <style>{`
        .mpk { margin-bottom: clamp(26px, 3.6vw, 38px); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 28px; }
        .mpk-col + .mpk-col { position: relative; }
        .mpk-col + .mpk-col::before { content: ''; position: absolute; left: -14px; top: 0; bottom: 0; border-left: 1px solid ${HAIR}; }
        .mpk-head { padding-bottom: 10px; margin-bottom: 12px; border-bottom: 2px solid ${INK}; }
        .mpk-k { display: block; font-size: 11px; font-weight: 700; letter-spacing: .16em; color: ${META}; }
        .mpk-h { margin: 4px 0 0; font-family: 'Noto Serif KR', serif; font-size: clamp(19px, 2vw, 23px); font-weight: 800; letter-spacing: -0.02em; color: ${INK}; word-break: keep-all; }
        .mpk-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
        .mpk-a { position: relative; display: flex; flex-direction: column; width: 100%; height: 100%; padding: 8px 8px 10px; border: 1px solid ${HAIR}; border-radius: 12px; background: #fbfaf6; color: ${INK}; text-align: left; font: inherit; cursor: pointer; transition: border-color .18s ease, background .18s ease, box-shadow .18s ease, transform .18s ease; }
        .mpk-a:hover { border-color: #b8c6e4; transform: translateY(-1px); box-shadow: 0 6px 16px -10px rgba(61,112,222,.35); }
        .mpk-a[aria-pressed='true'] { border-color: #5b8def; background: #f4f7fe; box-shadow: 0 0 0 3px rgba(91,141,239,.14); }
        .mpk-a[aria-pressed='true'] .mpk-art { border-bottom-color: #dbe6fb; }
        .mpk-a:focus-visible { outline: 2px solid #5b8def; outline-offset: 2px; }
        .mpk-chk { position: absolute; top: 8px; right: 8px; display: flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 50%; background: #5b8def; color: #fff; opacity: 0; transform: scale(.6); transition: opacity .18s ease, transform .18s ease; }
        .mpk-a[aria-pressed='true'] .mpk-chk { opacity: 1; transform: scale(1); }
        @media (prefers-reduced-motion: reduce) { .mpk-a, .mpk-chk { transition: none; } .mpk-a:hover { transform: none; } }
        .mpk-art { display: flex; justify-content: center; padding: 4px 0 8px; border-bottom: 1px solid ${HAIR}; }
        .mpk-art svg { width: 100%; max-width: 150px; height: auto; }
        .mpk-t { margin: 10px 2px 0; font-size: 14px; font-weight: 700; letter-spacing: -0.01em; line-height: 1.35; word-break: keep-all; }
        .mpk-d { margin: 4px 2px 0; font-size: 12px; line-height: 1.5; color: ${META}; word-break: keep-all; flex: 1; }
        .mpk-n { display: block; margin-top: 4px; font-size: 11.5px; color: ${META}; }
        .mpk-res { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr); gap: 16px 20px; align-items: start; margin-top: 18px; padding-top: 18px; border-top: 1px solid ${INK}; }
        .mpk-rt { margin: 4px 0 0; font-family: 'Noto Serif KR', serif; font-size: clamp(20px, 2.2vw, 26px); font-weight: 800; letter-spacing: -0.02em; color: ${INK}; word-break: keep-all; }
        .mpk-rl { margin: 6px 0 0; font-size: 13.5px; line-height: 1.65; color: #333; word-break: keep-all; }
        .mpk-rx { margin: 6px 0 0; font-size: 13px; line-height: 1.65; color: ${META}; word-break: keep-all; }
        @keyframes dc-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .dc-bar { transform-origin: left center; animation: dc-grow .7s cubic-bezier(.22,.8,.22,1) both; }
        @media (prefers-reduced-motion: reduce) { .dc-bar { animation: none; } }
        @media (max-width: 1000px) {
          .mpk { grid-template-columns: 1fr; row-gap: 22px; }
          .mpk-col + .mpk-col::before { display: none; }
          .mpk-res { grid-template-columns: 1fr; margin-top: 0; }
        }
        @media (max-width: 560px) {
          .mpk-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
      `}</style>

      <div className="mpk-col">
        <div className="mpk-head">
          <span className="mpk-k">질문 1 · 언제</span>
          <p className="mpk-h">뉴스, 주로 언제 보게 되나요?</p>
        </div>
        <ul className="mpk-list">
          {MOMENTS.map((m) => (
            <Option
              key={m.id}
              on={pickM === m.id}
              art={<MomentArt id={m.id} size={150} />}
              title={m.tag.replace(/^#/, '')}
              desc={m.scene}
              onPick={() => {
                setPickM(m.id);
                trackEvent('home_moment_select', { moment: m.id });
              }}
            />
          ))}
        </ul>
      </div>

      <div className="mpk-col">
        <div className="mpk-head">
          <span className="mpk-k">질문 2 · 무엇부터</span>
          <p className="mpk-h">그때 뉴스를 열면, 무엇이 먼저 보이나요?</p>
        </div>
        <ul className="mpk-list">
          {GLANCES.map((g) => (
            <Option
              key={g.id}
              on={pickG === g.id}
              art={<GlanceArt id={g.id} size={150} />}
              title={g.label}
              desc={g.hint}
              onPick={() => {
                setPickG(g.id);
                trackEvent('home_glance_select', { glance: g.id });
              }}
            />
          ))}
        </ul>
      </div>

      {/* 투표 결과 — 질문 아래에 항상 보인다. 막대는 /start 결과 화면(DistributionCard)과 같은 디자인. 둘 다 답하면 왼쪽에 내 유형이 나온다. */}
      <div className="mpk-res" aria-live="polite">
        <div className="mpk-me2">
          {both ? (() => {
            const r = resolveFormat(both.m, both.g);
            const name = FORMATS[r.formatIndex].name;
            return (
              <>
                <span className="mpk-k">내 결과 · {both.m.tag}</span>
                <p className="mpk-rt">{resultTitle(both.m, both.g)}</p>
                <p className="mpk-rl">{PERSONAS[both.m.id][both.g.id].life}</p>
                <p className="mpk-rx">{r.reason ? `${both.g.hook} 다만 ${r.reason} ${name}${euro(name)} 보여드릴게요.` : `${both.g.hook} ${name}${euro(name)} 보여드릴게요.`}</p>
              </>
            );
          })() : (
            <>
              <span className="mpk-k">투표 결과</span>
              <p className="mpk-rt">{pickM || pickG ? '남은 질문 하나만 골라 주세요' : '두 질문에 답해 보세요'}</p>
              <p className="mpk-rl">답하면 나와 같은 사람이 얼마나 되는지, 나에게 맞는 뉴스 형태가 무엇인지 바로 보여 드려요. 정답은 없어요.</p>
            </>
          )}
        </div>
        <VoteCard
          title="다들 언제 뉴스를 볼까요"
          rows={MOMENTS.map((m) => ({ id: m.id, label: m.short, pct: dist?.shares.situation[m.id] }))}
          mine={pickM}
          total={dist?.total}
          art={pickM ? <MomentArt id={pickM as Moment['id']} size={84} /> : null}
          tail="가 이 시간에 뉴스를 봐요"
        />
        <VoteCard
          title="다들 무엇부터 볼까요"
          rows={GLANCES.map((g) => ({ id: g.id, label: FIRST[g.id], pct: dist?.shares.glance[g.id] }))}
          mine={pickG}
          total={dist?.total}
          art={pickG ? <GlanceArt id={pickG} size={96} /> : null}
          tail={pickG ? `가 나처럼 ${FIRST[pickG]} 봐요` : ''}
        />
      </div>
    </section>
  );
}
