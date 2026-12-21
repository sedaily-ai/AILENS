'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { GUIDES } from '../data/yearEndTax';
import type { Card, StoryConfig } from './types';
import s from './scrollStory.module.css';
import { StoryBack, StoryNext } from '../components/StoryNav';

const guideOf = (id: string) => GUIDES.find((g) => g.id === id)!;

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

function useOpenProgress() {
  const ref = useRef<HTMLElement | null>(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = ref.current; if (!el) return;
        const total = el.offsetHeight - window.innerHeight;
        setP(Math.min(1, Math.max(0, -el.getBoundingClientRect().top / Math.max(1, total))));
      });
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf); };
  }, []);
  return { ref, p };
}

/** 실물 카드 한 장(영수증·대화창·주문표). */
export function CardView({ card, stamp }: { card: Card; stamp?: string }) {
  if (card.kind === 'chat') {
    return (
      <div className={s.phone}>
        <p className={s.phoneHead}>{card.head}</p>
        <div className={s.msgs}>
          {card.msgs.map((m, i) => (
            <p key={i} className={`${s.msg} ${s[m.from]}`} style={{ ['--d' as string]: `${i * 0.18}s` }}>{m.text}</p>
          ))}
        </div>
      </div>
    );
  }
  if (card.kind === 'ticket') {
    return (
      <div className={s.ticket}>
        <p className={s.tHead}>{card.head}</p>
        <p className={s.tBig}>{card.big}</p>
        <p className={s.tBigL}>{card.bigLabel}</p>
        {card.lines && <p className={s.rDash} />}
        {card.lines?.map((l) => <p key={l.label} className={s.rLine}><span>{l.label}</span><b>{l.value}</b></p>)}
        {stamp && <span className={s.stamp}>{stamp}</span>}
      </div>
    );
  }
  return (
    <div className={s.receipt}>
      <p className={s.rHead}>{card.head}</p>
      <p className={s.rTitle}>{card.title}</p>
      <p className={s.rDash} />
      {card.lines.map((l) => <p key={l.label} className={s.rLine}><span>{l.label}</span><b>{l.value}</b></p>)}
      {card.foot && <><p className={s.rDash} /><p className={s.rFoot}>{card.foot}</p></>}
      {stamp && <span className={s.stamp}>{stamp}</span>}
    </div>
  );
}

export function ScrollStory({ c }: { c: StoryConfig }) {
  const { ref: openRef, p } = useOpenProgress();
  const { refs: stepRefs, active } = useActiveStep(c.stops.length);
  const [spoken, setSpoken] = useState(1);
  const remarks = c.panel.remarks;

  return (
    <article className={s.page} style={{ ['--accent' as string]: c.accent, ['--dark' as string]: c.dark }}>
      <StoryBack />
      {/* 오프닝 — 스크롤하면 실물 카드들이 펼쳐진다 */}
      <section ref={openRef} className={s.openWrap}>
        <div className={s.openStage} style={{ ['--p' as string]: p }}>
          {c.cover && <Image src={c.cover} alt="" fill priority sizes="100vw" className={s.cover} />}
          <div className={s.openText}>
            <p className={s.kicker}>{c.kicker}</p>
            <h1>{c.title}</h1>
            <p className={s.openSub}>{c.sub}</p>
          </div>
          <div className={s.fan}>
            {c.stops.map((st, i) => (
              <div key={i} className={s.fanItem} style={{ ['--i' as string]: i, ['--n' as string]: c.stops.length }}>
                <CardView card={st.card} />
              </div>
            ))}
          </div>
          <p className={s.scrollHint} style={{ opacity: 1 - p * 2 }}>스크롤해서 펼쳐 보세요</p>
        </div>
      </section>

      <section className={s.prose}>
        {c.intro.map((t, i) => <p key={i} className={i === 0 ? s.lead : undefined}>{t}</p>)}
      </section>

      {/* 되감기 */}
      <section className={s.scrolly}>
        <div className={s.stickyStage}>
          <div className={s.bigLabel} aria-hidden>{c.stops[active].label}</div>
          <div className={s.pile}>
            {c.stops.map((st, i) => {
              const state = i < active ? s.under : i === active ? s.top : s.waiting;
              return (
                <div key={i} className={`${s.pileItem} ${state}`} style={{ ['--i' as string]: i }} aria-hidden={i !== active}>
                  <CardView card={st.card} stamp={st.label} />
                </div>
              );
            })}
          </div>
        </div>
        <div className={s.steps}>
          {c.stops.map((st, i) => (
            <div key={i} data-i={i} ref={(el) => { stepRefs.current[i] = el; }} className={`${s.step} ${active === i ? s.stepOn : ''}`}>
              <div className={s.stepCard}>
              <p className={s.stepQ}><span>{st.label}</span>{st.question}</p>
              <p>{st.talk}</p>
              <a href={st.src.url} target="_blank" rel="noreferrer" className={s.stepSrc}>기자가 쓴 사실 · 서울경제 {st.src.date} 「{st.src.title}」</a>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={s.prose}>
        <p>{c.after}</p>
        {c.aside && <p className={s.aside}>{c.aside}</p>}
      </section>

      {c.sections.map((sec, i) => (
        <section key={sec.title} className={s.block}>
          <h2 className={s.h2}><span>{String(i + 1).padStart(2, '0')}</span>{sec.title}</h2>
          {sec.node}
        </section>
      ))}

      {/* 패널 토크 */}
      <section className={s.block}>
        <h2 className={s.h2}><span>{String(c.sections.length + 1).padStart(2, '0')}</span>그래서 넷이 모였습니다</h2>
        <p className={s.panelQ}>&ldquo;{c.panel.question}&rdquo;</p>
        <ol className={s.talk}>
          {remarks.slice(0, spoken).map((r) => {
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
        {spoken < remarks.length && (
          <button type="button" className={s.next} onClick={() => setSpoken(spoken + 1)}>
            <Image src={guideOf(remarks[spoken].who).illustration} alt="" width={28} height={28} />
            {guideOf(remarks[spoken].who).name} 얘기도 들어 보기
          </button>
        )}
      </section>

      <StoryNext current={`/story/${c.slug}`} />

      <footer className={s.foot}>
        <p className={s.footH}>이 글이 기댄 서울경제 기사</p>
        <ul>
          {c.sources.map((x) => (
            <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer"><span>{x.date}</span>{x.title}</a></li>
          ))}
        </ul>
        <p className={s.footNote}>
          사실과 수치는 위 기사에서 가져왔어요. 진행 멘트, 대화창 연출, 패널 발언은 AI LENS가 쓴 해석·질문이에요.
          {c.rewindNote ? ` ${c.rewindNote}` : ''}
        </p>
      </footer>
    </article>
  );
}
