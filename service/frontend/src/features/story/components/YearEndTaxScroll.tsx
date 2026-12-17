'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { RECEIPTS, SLIPS, cardLimit } from '../data/yearEndTaxScroll';
import { PANEL, TALK_SOURCES, guideOf } from '../data/yearEndTaxTalk';
import s from './yearEndTaxScroll.module.css';
import { StoryBack, StoryNext } from './StoryNav';

/** 스크롤 위치에 따라 활성 단계를 알려 주는 관찰자. */
function useActiveStep(count: number) {
  const refs = useRef<(HTMLElement | null)[]>([]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i)); }),
      { rootMargin: '-48% 0px -48% 0px' },
    );
    refs.current.slice(0, count).forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [count]);
  return { refs, active };
}

/** 오프닝 서랍이 열리는 정도(0~1). */
function useOpenProgress() {
  const ref = useRef<HTMLElement | null>(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = ref.current; if (!el) return;
        const r = el.getBoundingClientRect();
        const total = el.offsetHeight - window.innerHeight;
        setP(Math.min(1, Math.max(0, -r.top / Math.max(1, total))));
      });
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);
  return { ref, p };
}

const won = (n: number) => `${n.toLocaleString()}만 원`;

export function YearEndTaxScroll() {
  const { ref: openRef, p: openP } = useOpenProgress();
  const { refs: stepRefs, active } = useActiveStep(RECEIPTS.length);
  const [pay, setPay] = useState<'low' | 'high'>('low');
  const [kids, setKids] = useState<0 | 1 | 2>(2);
  const lim = cardLimit(pay, kids);
  const [spoken, setSpoken] = useState(1);
  const [inDrawer, setInDrawer] = useState<string[]>([]);
  const toggle = (id: string) => setInDrawer((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  const thisYear = inDrawer.filter((id) => id !== 'gym').length;

  return (
    <article className={s.page}>
      <StoryBack />
      {/* ── 1. 서랍 오프닝 (스크롤로 열림) ── */}
      <section ref={openRef} className={s.openWrap}>
        <div className={s.openStage} style={{ ['--p' as string]: openP }}>
          <div className={s.openText}>
            <p className={s.kicker}>LENS 인터랙티브 · 2026.12.17</p>
            <h1>연말정산은 4년째<br />어디를 보고 있을까</h1>
            <p className={s.openSub}>서랍 속 영수증으로 되감아 보는 연말정산</p>
          </div>
          <div className={s.desk}>
            <div className={s.drawer}>
              <div className={s.drawerInside}>
                {RECEIPTS.map((r, i) => (
                  <div key={r.year} className={s.miniSlip} style={{ ['--i' as string]: i }}>
                    <b>{r.year}</b><span>{r.focus}</span>
                  </div>
                ))}
              </div>
              <div className={s.drawerFront}><i className={s.handle} /></div>
            </div>
          </div>
          <p className={s.scrollHint} style={{ opacity: 1 - openP * 2 }}>스크롤해서 서랍을 열어 보세요</p>
        </div>
      </section>

      <section className={s.prose}>
        <p className={s.lead}>자, 연말정산 얘기 좀 해 봅시다.</p>
        <p>
          홈택스 들어가서 공제 항목 체크하고, 회사에 서류 내고, 2월 월급날에 &ldquo;어? 토해 냈네?&rdquo; 하는 그거요.
          이번엔 올해 바뀐 것만 보지 말고, 지난 4년 동안 연말정산이 <em>새로</em> 챙겨 준 영수증을 한 장씩 꺼내 볼게요.
        </p>
      </section>

      {/* ── 2. 되감기 스크롤리텔링 ── */}
      <section className={s.scrolly}>
        <div className={s.stickyStage}>
          <div className={s.yearBig} aria-hidden>{RECEIPTS[active].year}</div>
          <div className={s.pile}>
            {RECEIPTS.map((r, i) => {
              const state = i < active ? s.under : i === active ? s.top : s.waiting;
              return (
                <div key={r.year} className={`${s.receipt} ${state}`} style={{ ['--i' as string]: i }} aria-hidden={i !== active}>
                  <p className={s.rHead}>연말정산 새 혜택</p>
                  <p className={s.rYear}>{r.year}년 귀속</p>
                  <p className={s.rDash} />
                  {r.lines.map((l) => (
                    <p key={l.label} className={s.rLine}><span>{l.label}</span><b>{l.value}</b></p>
                  ))}
                  <p className={s.rDash} />
                  <p className={s.rFocus}>이해의 키워드 <b>{r.focus}</b></p>
                  <p className={s.rSrc}>서울경제 {r.src.date}</p>
                  <span className={s.stamp}>{r.year}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className={s.steps}>
          {RECEIPTS.map((r, i) => (
            <div
              key={r.year} data-i={i} ref={(el) => { stepRefs.current[i] = el; }}
              className={`${s.step} ${active === i ? s.stepOn : ''}`}
            >
              <div className={s.stepCard}>
              <p className={s.stepQ}><span>{r.year}년의 질문</span>{r.question}</p>
              <p>{r.talk}</p>
              <a href={r.src.url} target="_blank" rel="noreferrer" className={s.stepSrc}>기자가 쓴 사실 · 「{r.src.title}」</a>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={s.prose}>
        <p>
          쭉 놓고 보면 <strong>밥 먹는 사람 → 결혼하는 사람 → 아이 낳는 사람 → 아이 키우고 집 구하는 사람</strong>.
          해마다 한 칸씩 옮겨 왔어요.
        </p>
        <p className={s.aside}>기사를 나란히 놓고 읽은 해석이에요. 2023~2025년은 기사 도입부 기준이라 그해 다른 혜택이 빠졌을 수 있어요.</p>
      </section>

      {/* ── 3. 카드 한도 슬라이드 ── */}
      <section className={s.limit}>
        <h2 className={s.h2}><span>01</span>내 카드 한도는 얼마나 늘었나</h2>
        <div className={s.limitBox}>
          <div className={s.toggles}>
            <div>
              <p>총급여</p>
              <div className={s.seg}>
                <button type="button" aria-pressed={pay === 'low'} onClick={() => setPay('low')}>7천만 원 이하</button>
                <button type="button" aria-pressed={pay === 'high'} onClick={() => setPay('high')}>7천만 원 초과</button>
              </div>
            </div>
            <div>
              <p>자녀</p>
              <div className={s.seg}>
                {([0, 1, 2] as const).map((k) => (
                  <button key={k} type="button" aria-pressed={kids === k} onClick={() => setKids(k)}>{k === 2 ? '2명 이상' : `${k}명`}</button>
                ))}
              </div>
            </div>
          </div>
          <div className={s.bars}>
            <div className={s.barRow}>
              <span>작년까지</span>
              <div className={s.barTrack}><i style={{ width: `${(lim.before / 400) * 100}%` }} /></div>
              <b>{won(lim.before)}</b>
            </div>
            <div className={s.barRow}>
              <span>올해</span>
              <div className={s.barTrack}>
                <i className={s.barNew} style={{ width: `${((lim.after ?? lim.before) / 400) * 100}%`, opacity: lim.after == null ? 0.25 : 1 }} />
              </div>
              <b>{lim.after == null ? '확인 안 됨' : won(lim.after)}</b>
            </div>
          </div>
          <p className={s.limitNote}>
            {lim.after == null
              ? '기사는 자녀가 있을 때 한도가 늘어나는 것만 설명해요. 자녀가 없을 때 올해 한도는 기사로 확인되지 않아요.'
              : `기본한도가 ${won(lim.after - lim.before)} 늘어요. 공제 한도이지 돌려받는 금액이 아니에요.`}
          </p>
          <p className={s.srcSmall}>기자가 쓴 사실 · 서울경제 2026.12.17</p>
        </div>
      </section>

      {/* ── 4. 패널 토크 ── */}
      <section className={s.panel}>
        <h2 className={s.h2}><span>02</span>그래서 넷이 모였습니다</h2>
        <p className={s.panelQ}>&ldquo;연말정산이 자녀 있는 집 쪽으로 가는 거, 어떻게 보세요?&rdquo;</p>
        <ol className={s.talk}>
          {PANEL.slice(0, spoken).map((r) => {
            const g = guideOf(r.who);
            return (
              <li key={r.who} className={s.bRow} style={{ ['--c' as string]: g.color, ['--t' as string]: g.tint }}>
                <Image className={s.bAva} src={g.illustration} alt="" width={52} height={52} />
                <div className={s.bubble}>
                  <b>{g.name} <small>{r.role}</small></b>
                  <p>{r.line}</p>
                  {r.fact ? <p className={s.bFact}><span>기사 속 사실</span>{r.fact}</p> : <p className={s.bOp}>의견·질문</p>}
                </div>
              </li>
            );
          })}
        </ol>
        {spoken < PANEL.length && (
          <button type="button" className={s.next} onClick={() => setSpoken(spoken + 1)}>
            <Image src={guideOf(PANEL[spoken].who).illustration} alt="" width={28} height={28} />
            {guideOf(PANEL[spoken].who).name} 얘기도 들어 보기
          </button>
        )}
      </section>

      {/* ── 5. 내 서랍 채우기 ── */}
      <section className={s.mine}>
        <h2 className={s.h2}><span>03</span>내 서랍에 넣어 보기</h2>
        <p className={s.mineLead}>나한테 있는 종이만 눌러서 서랍에 넣어 보세요.</p>
        <div className={s.slips}>
          {SLIPS.map((x, i) => {
            const on = inDrawer.includes(x.id);
            return (
              <button
                key={x.id} type="button" aria-pressed={on}
                className={`${s.slip} ${on ? s.slipIn : ''}`} style={{ ['--r' as string]: `${((i * 37) % 7) - 3}deg` }}
                onClick={() => toggle(x.id)}
              >
                <span className={s.slipKind}>{x.kind}</span>
                <span className={s.slipLabel}>{x.label}</span>
                <span className={s.slipHint}>{x.hint}</span>
              </button>
            );
          })}
        </div>
        <div className={s.myDrawer} aria-live="polite">
          <div className={s.myFront}>
            <i className={s.handle} />
            <span className={s.count}>{inDrawer.length}</span>
          </div>
          <p>
            {inDrawer.length === 0
              ? '아직 비어 있어요. 하나도 해당 안 된다면, 내년엔 어디를 볼지 같이 지켜보죠.'
              : `${thisYear}장이 올해 새로 돈이 되는 종이예요.${inDrawer.includes('gym') ? ' 헬스장 영수증은 작년부터 이어진 혜택이에요.' : ''} 1월 15일 간소화 서비스에서 확인해 보세요. 실제 환급액은 소득과 지출에 따라 달라요.`}
          </p>
        </div>
      </section>

      <StoryNext current="/story/year-end-tax-scroll" />

      <footer className={s.foot}>
        <p className={s.footH}>이 글이 기댄 서울경제 기사</p>
        <ul>
          {TALK_SOURCES.map((x) => (
            <li key={x.title}><a href={x.url} target="_blank" rel="noreferrer"><span>{x.date}</span>{x.title}</a></li>
          ))}
        </ul>
        <p className={s.footNote}>사실과 수치는 위 기사에서 가져왔어요. 진행 멘트와 패널 발언은 AI LENS가 쓴 해석·질문이에요.</p>
      </footer>
    </article>
  );
}
