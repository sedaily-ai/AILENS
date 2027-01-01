'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  CHECKS, PANEL, TALK_KICKER, TALK_SOURCES, TALK_TITLE, YEARS, guideOf,
} from '../data/yearEndTaxTalk';
import s from './yearEndTaxTalk.module.css';

/** 연말정산 토크 레터 시안 — 친근한 진행 + 4년 되감기 + 패널 토크 + 내 서랍 체크. */
export function YearEndTaxTalk() {
  const [yi, setYi] = useState(0);
  const [spoken, setSpoken] = useState(1);
  const [pick, setPick] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const year = YEARS[yi];
  const n = Object.values(checked).filter(Boolean).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest?.('[data-rewind]')) return;
      if (e.key === 'ArrowRight') setYi((i) => Math.min(YEARS.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setYi((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <article className={s.page}>
      {/* ── 오프닝 ── */}
      <header className={s.open}>
        <p className={s.kicker}>{TALK_KICKER}</p>
        <h1 className={s.title}>{TALK_TITLE}</h1>
        <div className={s.hostRow}>
          {PANEL.map((r) => {
            const g = guideOf(r.who);
            return (
              <span key={r.who} className={s.face} style={{ ['--c' as string]: g.color }}>
                <Image src={g.illustration} alt="" width={40} height={40} />
              </span>
            );
          })}
          <span className={s.hostTxt}>민철 · 하은 · 준서 · 소율이 같이 봅니다</span>
        </div>
      </header>

      <section className={s.prose}>
        <p className={s.lead}>자, 연말정산 얘기 좀 해 봅시다.</p>
        <p>
          다들 이 단어만 들어도 피곤하죠. 홈택스 들어가서 공제 항목 체크하고, 회사에 서류 내고,
          2월 월급날에 &ldquo;어? 토해 냈네?&rdquo; 하는 그거요.
        </p>
        <p>
          근데 이번엔 좀 다르게 볼게요. 올해 뭐가 바뀌었는지만 보면 재미가 없어요. 대신 지난 4년 동안
          연말정산이 <em>새로</em> 챙겨 준 걸 쭉 놓고 보면, 이상하게 이야기 하나가 보이거든요.
          이 제도가 해마다 어디를 보고 있었는지요.
        </p>
      </section>

      {/* ── 4년 되감기 ── */}
      <section className={s.rewind} data-rewind>
        <div className={s.secHead}>
          <span className={s.secNo}>01</span>
          <h2>4년을 되감아 보면</h2>
        </div>

        <div className={s.track} role="tablist" aria-label="연도 선택">
          <div className={s.rail}><i style={{ width: `${(yi / (YEARS.length - 1)) * 100}%` }} /></div>
          {YEARS.map((y, i) => (
            <button
              key={y.year} type="button" role="tab" aria-selected={i === yi}
              className={`${s.stop} ${i === yi ? s.on : ''} ${i < yi ? s.past : ''}`}
              onClick={() => setYi(i)}
            >
              <b aria-hidden />
              <em>{y.year}</em>
              <span>{y.focus}</span>
            </button>
          ))}
        </div>

        <div key={year.year} className={s.yearCard} role="tabpanel">
          <p className={s.yq}><span>{year.year}년의 질문</span>{year.question}</p>
          <ul className={s.facts}>
            {year.facts.map((f) => <li key={f}>{f}</li>)}
          </ul>
          <a className={s.src} href={year.src.url} target="_blank" rel="noreferrer">
            기자가 쓴 사실 · 서울경제 {year.src.date} 「{year.src.title}」
          </a>
          <div className={s.yNav}>
            <button type="button" disabled={yi === 0} onClick={() => setYi(yi - 1)}>← 이전 해</button>
            <button type="button" disabled={yi === YEARS.length - 1} onClick={() => setYi(yi + 1)}>다음 해 →</button>
          </div>
        </div>

        <div className={s.prose}>
          <p>
            이렇게 놓고 보면 그림이 하나 그려져요. <strong>밥 먹는 사람</strong>에서 <strong>결혼하는 사람</strong>으로,
            <strong> 아이 낳는 사람</strong>으로, 이제는 <strong>아이를 키우고 집을 구하는 사람</strong>으로.
            카메라가 한 사람의 인생을 따라가듯 해마다 한 칸씩 옮겨 가요.
          </p>
          <p className={s.aside}>
            물론 이건 기사를 나란히 놓고 읽은 해석이에요. 정부가 &lsquo;4개년 인생 시나리오&rsquo;를 짠 건 아니겠죠.
            2023~2025년은 기사 도입부 기준이라 그해 다른 혜택이 빠졌을 수 있어요.
          </p>
        </div>
      </section>

      {/* ── 패널 토크 ── */}
      <section className={s.panel}>
        <div className={s.secHead}>
          <span className={s.secNo}>02</span>
          <h2>그래서 넷이 모였습니다</h2>
        </div>
        <p className={s.panelQ}>&ldquo;연말정산이 자녀 있는 집 쪽으로 가는 거, 어떻게 보세요?&rdquo;</p>

        <div className={s.table}>
          {PANEL.map((r, i) => {
            const g = guideOf(r.who);
            return (
              <button
                key={r.who} type="button"
                className={`${s.seat} ${i < spoken ? s.seatOn : ''}`}
                style={{ ['--c' as string]: g.color, ['--t' as string]: g.tint }}
                onClick={() => setSpoken(Math.max(spoken, i + 1))}
              >
                <Image src={g.illustration} alt="" width={72} height={72} />
                <b>{g.name}</b>
                <span>{r.role}</span>
              </button>
            );
          })}
        </div>

        <ol className={s.talk}>
          {PANEL.slice(0, spoken).map((r) => {
            const g = guideOf(r.who);
            return (
              <li key={r.who} className={s.bubbleRow} style={{ ['--c' as string]: g.color, ['--t' as string]: g.tint }}>
                <Image className={s.bAva} src={g.illustration} alt="" width={44} height={44} />
                <div className={s.bubble}>
                  <b>{g.name}</b>
                  <p>{r.line}</p>
                  {r.fact ? <p className={s.bFact}><span>기사 속 사실</span>{r.fact}</p> : <p className={s.bOpinion}>의견·질문</p>}
                </div>
              </li>
            );
          })}
        </ol>

        {spoken < PANEL.length ? (
          <button type="button" className={s.next} onClick={() => setSpoken(spoken + 1)}>
            {guideOf(PANEL[spoken].who).name} 얘기도 들어 보기
          </button>
        ) : (
          <div className={s.vote}>
            <p>누구 말에 가장 고개가 끄덕여지나요?</p>
            <div className={s.voteRow}>
              {PANEL.map((r) => {
                const g = guideOf(r.who);
                return (
                  <button
                    key={r.who} type="button" aria-pressed={pick === r.who}
                    className={pick === r.who ? s.voted : ''}
                    style={{ ['--c' as string]: g.color }}
                    onClick={() => setPick(r.who)}
                  >
                    {g.name}
                  </button>
                );
              })}
            </div>
            {pick && (
              <p className={s.voteNote}>
                넷 다 틀린 말은 아니에요. 같은 표를 보고도 어디에 서 있느냐에 따라 보이는 게 달라요.
                연말정산은 결국 &lsquo;올해 이 나라가 어떤 지출을 격려하고 싶은가&rsquo;를 보여 주는 제도라서요.
              </p>
            )}
          </div>
        )}
      </section>

      {/* ── 내 서랍 ── */}
      <section className={s.drawer}>
        <div className={s.secHead}>
          <span className={s.secNo}>03</span>
          <h2>마지막으로, 내 얘기</h2>
        </div>
        <p className={s.drawerLead}>복잡한 건 내려놓고, 해당하는 것만 눌러 보세요.</p>
        <ul className={s.checks}>
          {CHECKS.map((c) => (
            <li key={c.id}>
              <label className={checked[c.id] ? s.chkOn : ''}>
                <input
                  type="checkbox" checked={!!checked[c.id]}
                  onChange={(e) => setChecked({ ...checked, [c.id]: e.target.checked })}
                />
                <span className={s.box} aria-hidden />
                <span className={s.cl}>{c.label}</span>
                {checked[c.id] && <span className={s.ch}>{c.hint}</span>}
              </label>
            </li>
          ))}
        </ul>
        <div className={s.result} aria-live="polite">
          {n === 0 ? (
            <p>하나도 해당 안 된다고요? 그럼 내년엔 어디를 볼지 같이 지켜보죠. 4년 동안 해마다 한 칸씩 움직였으니까요.</p>
          ) : (
            <p>
              <strong>{n}개</strong> 찾았어요. 내년 1월 15일 간소화 서비스가 열리는 날, 이 항목부터 확인해 보세요.
              실제 돌려받는 금액은 소득과 지출에 따라 달라요.
            </p>
          )}
        </div>
      </section>

      <footer className={s.foot}>
        <p className={s.footH}>이 글이 기댄 서울경제 기사</p>
        <ul>
          {TALK_SOURCES.map((x) => (
            <li key={x.title}>
              <a href={x.url} target="_blank" rel="noreferrer"><span>{x.date}</span>{x.title}</a>
            </li>
          ))}
        </ul>
        <p className={s.footNote}>
          사실과 수치는 위 기사에서 가져왔어요. 진행 멘트와 패널 발언은 AI LENS가 쓴 해석·질문이에요.
        </p>
      </footer>
    </article>
  );
}
