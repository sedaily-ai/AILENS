'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  EMPTY_ANSWERS, GUIDES, INVEST_OPTIONS, KID_OPTIONS, PAY_OPTIONS, STORY_DECK, STORY_SOURCES, STORY_TITLE, TAX_NOTICE,
  buildResult, sourceUrl,
  type Answers, type InvestKey, type KidKey, type PayKey, type QuestionId,
} from '../data/yearEndTax';
import { PodcastView, ReadView, VideoView, WebtoonView } from './FormatViews';
import s from './yearEndTaxStory.module.css';

type Stage = 'enter' | 'ask' | 'result';
const ORDER: QuestionId[] = ['kids', 'pay', 'couple', 'invest'];
const SAVE_KEY = 'lens-story-year-end-tax';

function toggle<T>(list: T[], v: T): T[] { return list.includes(v) ? list.filter((x) => x !== v) : [...list, v]; }

export function YearEndTaxStory() {
  const [stage, setStage] = useState<Stage>('enter');
  const [gi, setGi] = useState(0);
  const [step, setStep] = useState(0);
  const [a, setA] = useState<Answers>(EMPTY_ANSWERS);
  const [saved, setSaved] = useState(false);
  const guide = GUIDES[gi];
  const q = ORDER[step];
  const items = useMemo(() => buildResult(a), [a]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') window.history.back(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const canNext = q === 'pay' ? a.pay !== null : q === 'couple' ? a.couple !== null : true;
  const next = () => { if (step < ORDER.length - 1) setStep(step + 1); else setStage('result'); };
  const back = () => { if (step > 0) setStep(step - 1); else setStage('enter'); };
  const restart = () => { setA(EMPTY_ANSWERS); setStep(0); setSaved(false); setStage('ask'); };
  const save = () => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ at: Date.now(), answers: a, items: items.map((i) => i.id) })); } catch { /* 저장 실패는 무시 */ }
    setSaved(true);
  };

  const style = { '--g': guide.color, '--gt': guide.tint } as React.CSSProperties;
  const view = { guide, items };

  return (
    <div className={s.page} style={style}>
      <header className={s.bar}>
        <Link className={s.exit} href="/">← 이야기에서 나가기</Link>
        <span className={s.kicker}>오늘의 이야기 · 12월 17일</span>
        <span className={s.dots} aria-label="진행">
          {(['enter', 'ask', 'result'] as Stage[]).map((k) => <i key={k} data-on={stage === k || undefined} />)}
        </span>
      </header>

      {stage !== 'enter' && (
        <nav className={s.switch} aria-label="보는 방식">
          {GUIDES.map((g, i) => (
            <button key={g.id} data-on={i === gi || undefined} style={{ '--c': g.color, '--ct': g.tint } as React.CSSProperties} onClick={() => setGi(i)}>
              <span className={s.sFace}><Image src={g.illustration} alt="" width={40} height={40} /></span>
              <b>{g.mode}</b><small>{g.name}</small>
            </button>
          ))}
        </nav>
      )}

      {stage === 'enter' && (
        <main className={s.enter}>
          <p className={s.eyebrow}>연말정산</p>
          <h1 className={s.title}>{STORY_TITLE}</h1>
          <p className={s.deck}>{STORY_DECK}</p>
          <div className={s.pickRow} role="group" aria-label="보는 방식">
            {GUIDES.map((g, i) => (
              <button key={g.id} className={s.mini} data-on={i === gi || undefined} style={{ '--c': g.color, '--ct': g.tint } as React.CSSProperties} onClick={() => setGi(i)}>
                <span className={s.sFace}><Image src={g.illustration} alt="" width={40} height={40} /></span>
                <b>{g.mode}</b><small>{g.duration}</small>
              </button>
            ))}
          </div>
          <ul className={s.srcs}>
            {STORY_SOURCES.map((x) => (
              <li key={x.key}><a href={sourceUrl(x.key)} target="_blank" rel="noreferrer">서울경제 · {x.date} · {x.title}</a></li>
            ))}
          </ul>
          <button className={s.go} onClick={() => { setStep(0); setStage('ask'); }}>이야기 들어가기 →</button>
          <p className={s.fine}>보는 방식은 들어가서도 언제든 바꿀 수 있어요. 사실과 수치는 서울경제 기자 기사에서, 안내와 질문은 AI 가이드가 맡아요.</p>
        </main>
      )}

      {stage === 'ask' && (
        <main className={s.ask}>
          <div className={s.talk}>
            <span className={s.face}><Image src={guide.illustration} alt={guide.name} width={96} height={96} /></span>
            <p className={s.bubble}>{step === 0 ? `${guide.say.intro} ` : ''}{guide.say.ask[q]}</p>
          </div>
          <div className={s.opts}>
            {q === 'kids' && (
              <>
                {KID_OPTIONS.map((o) => (
                  <button key={o.key} className={s.opt} data-on={a.kids.includes(o.key) || undefined} onClick={() => setA({ ...a, kids: toggle<KidKey>(a.kids, o.key) })}>
                    {o.label}<small>{o.sub}</small>
                  </button>
                ))}
                <div className={s.count} role="group" aria-label="자녀 수">
                  <span>자녀 수</span>
                  {([0, 1, 2, 3] as const).map((n) => (
                    <button key={n} data-on={a.kidCount === n || undefined} onClick={() => setA({ ...a, kidCount: n })}>{n === 3 ? '3명 이상' : `${n}명`}</button>
                  ))}
                </div>
              </>
            )}
            {q === 'pay' && PAY_OPTIONS.map((o) => (
              <button key={o.key} className={s.opt} data-on={a.pay === o.key || undefined} onClick={() => setA({ ...a, pay: o.key as PayKey })}>{o.label}</button>
            ))}
            {q === 'couple' && (
              <>
                <button className={s.opt} data-on={a.couple === true || undefined} onClick={() => setA({ ...a, couple: true })}>네, 따로 살아요</button>
                <button className={s.opt} data-on={a.couple === false || undefined} onClick={() => setA({ ...a, couple: false })}>아니요 / 해당 없어요</button>
              </>
            )}
            {q === 'invest' && INVEST_OPTIONS.map((o) => (
              <button key={o.key} className={s.opt} data-on={a.invest.includes(o.key) || undefined} onClick={() => setA({ ...a, invest: toggle<InvestKey>(a.invest, o.key) })}>{o.label}</button>
            ))}
          </div>
          <div className={s.nav}>
            <button className={s.ghost} onClick={back}>← 이전</button>
            <span>{step + 1} / {ORDER.length}</span>
            <button className={s.go} disabled={!canNext} onClick={next}>{step === ORDER.length - 1 ? '결과 보기' : '다음'} →</button>
          </div>
        </main>
      )}

      {stage === 'result' && (
        <main className={s.result}>
          <div key={guide.id} className={s.swap}>
            {guide.id === 'minchul' && <ReadView {...view} />}
            {guide.id === 'haeun' && <WebtoonView {...view} />}
            {guide.id === 'junseo' && <PodcastView {...view} />}
            {guide.id === 'soyul' && <VideoView {...view} />}
          </div>
          <p className={s.notice}>{TAX_NOTICE}</p>
          <div className={s.takeaway}>
            <button className={s.go} onClick={save} disabled={saved}>{saved ? '서랍에 담았어요 ✓' : '내 체크리스트 서랍에 담기'}</button>
            <button className={s.ghost} onClick={restart}>답변 다시 하기</button>
          </div>
          <p className={s.fine}>이 이야기의 해설과 질문은 AI 가이드가 정리했고, 사실과 수치는 서울경제 기사에서 가져왔어요.</p>
        </main>
      )}
    </div>
  );
}
