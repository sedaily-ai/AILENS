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
import { ResultCarousel } from './ResultCarousel';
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
// /start 결과 화면의 형식 칩과 같은 이름.
const LABEL = ['읽기', '웹툰', '팟캐스트', '영상'];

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

// 투표판 선택지 하나 — 그림, 이름, 설명. 고르면 먹색 테두리.
function Option({ on, art, title, desc, onPick }: { on: boolean; art: ReactNode; title: string; desc: string; onPick: () => void }) {
  return (
  <li>
    <button type="button" className="mpk-a" aria-pressed={on} onClick={onPick}>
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
        .mpk-a { display: flex; flex-direction: column; width: 100%; height: 100%; padding: 8px 8px 10px; border: 1px solid ${HAIR}; background: #fbfaf6; color: ${INK}; text-align: left; font: inherit; cursor: pointer; transition: border-color .15s ease, box-shadow .15s ease; }
        .mpk-a:hover { border-color: ${INK}; }
        .mpk-a[aria-pressed='true'] { border-color: ${INK}; box-shadow: inset 0 0 0 1px ${INK}; }
        .mpk-a:focus-visible { outline: 1px solid ${INK}; outline-offset: 2px; }
        .mpk-art { display: flex; justify-content: center; padding: 4px 0 8px; border-bottom: 1px solid ${HAIR}; }
        .mpk-art svg { width: 100%; max-width: 150px; height: auto; }
        .mpk-t { margin: 10px 2px 0; font-size: 14px; font-weight: 700; letter-spacing: -0.01em; line-height: 1.35; word-break: keep-all; }
        .mpk-d { margin: 4px 2px 0; font-size: 12px; line-height: 1.5; color: ${META}; word-break: keep-all; flex: 1; }
        .mpk-n { display: block; margin-top: 4px; font-size: 11.5px; color: ${META}; }
        .mpk-res { grid-column: 1 / -1; margin-top: 18px; padding-top: 18px; border-top: 1px solid ${INK}; text-align: center; }
        .mpk-hint { margin: 0; font-size: 13.5px; color: #444; word-break: keep-all; }
        @media (max-width: 1000px) {
          .mpk { grid-template-columns: 1fr; row-gap: 22px; }
          .mpk-col + .mpk-col::before { display: none; }
          .mpk-res { margin-top: 0; }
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

      {/* 투표 결과 — /start 결과 화면과 같은 디자인(ResultCarousel·형식 칩)을 그대로 쓴다. 두 질문에 모두 답하면 이 자리에 나온다. */}
      <div className="mpk-res" aria-live="polite">
        {both ? (() => {
          const r = resolveFormat(both.m, both.g);
          const name = FORMATS[r.formatIndex].name;
          const line = r.reason ? `${both.g.hook} 다만 ${r.reason} ${name}${euro(name)} 보여드릴게요.` : `${both.g.hook} ${name}${euro(name)} 보여드릴게요.`;
          return (
            <>
              <ResultCarousel moment={both.m} glance={both.g} persona={PERSONAS[both.m.id][both.g.id]} title={resultTitle(both.m, both.g)} line={line} shares={dist?.shares ?? null} />
              <p style={{ margin: '30px 0 0', fontSize: 13, fontWeight: 700, color: '#374151' }}>오늘 1면, 이렇게 볼 수 있어요</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 10 }}>
                {FORMATS.map((f, i) => {
                  const on = i === r.formatIndex;
                  return (
                    <Link
                      key={f.glance}
                      href={formatHref ? formatHref(i) : '/start'}
                      onClick={() => trackEvent('home_format_select', { format: i, recommended: on })}
                      style={{ padding: '7px 14px', borderRadius: 999, fontSize: 13, fontWeight: 600, textDecoration: 'none', border: `1px solid ${on ? '#5b8def' : '#e5e7eb'}`, background: on ? '#f4f7fe' : '#ffffff', color: on ? '#3d70de' : '#6b7280' }}
                    >
                      {LABEL[i]}
                    </Link>
                  );
                })}
              </div>
            </>
          );
        })() : (
          <p className="mpk-hint">{pickM || pickG ? '남은 질문 하나만 골라 주세요. 결과가 바로 여기에 나와요.' : '두 질문에 답하면, 나와 같은 사람이 얼마나 되는지와 나에게 맞는 형태를 바로 보여 드려요.'}</p>
        )}
      </div>
    </section>
  );
}
