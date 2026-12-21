'use client';

// 지면 오른쪽 단 아래 "타임머신" 상자(2026-12-16 시안 B-3) — 같은 날짜의 10·20·30년 전 서울경제 1면 사진과 그날 1면 톱 제목.
// 데이터는 홈 타임머신(생일 신문)과 같은 정적 파일(/timemachine-newspaper/*)을 쓴다(birthday/lib/birthdayNewspaper.ts 참조).
// 일요일자가 없는 시기의 일요일이면 다음 날(월요일)자를 보여 준다(frontRequestDate).
// 날짜는 연·월·일 다이얼(PaperDateWheel)을 굴려 고른다 — 옛 생일 타임머신 다이얼을 지면 톤으로 옮김(2026-12-21). '숫자로 입력'을 누르면 아래 칸 입력으로 바꾼다.
// 칸 입력은 브라우저 기본 달력 대신 종이 서식처럼 "____년 __월 __일" 칸에 숫자를 적고 [1면 보기]를 누르는 방식이다(2026-12-16, 지면 톤 통일).
// 사진이 없는 날은 안내 문구를 보인다.
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { SITE_URL } from '@/shared/constants/site';
import { PaperDateWheel } from './PaperDateWheel';
import { frontRequestDate, loadSedailyNewspaperMonth, newspaperImageUrl } from '../birthday/lib/birthdayNewspaper';

const OFFSETS = [10, 20, 30] as const;
/** 서울경제 창간일 — 입력 가능한 가장 이른 날. */
const FIRST_ISSUE = '1960-08-01';

type Front = { date: string; titles: string[] } | null;

/** N년 전 같은 날(2월 29일이면 28일). 다이얼이 가리킬 날짜. */
function yearsAgo(date: string, years: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const dd = Math.min(d, new Date(Date.UTC(y - years, m, 0)).getUTCDate());
  return `${y - years}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

function dateLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const wd = ['일', '월', '화', '수', '목', '금', '토'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${y}년 ${m}월 ${d}일 ${wd}요일자`;
}

export function PaperTimeMachine({ date, colors }: { date: string; colors: { bg: string; ink: string; inkSoft: string; meta: string; rule: string; hair: string; photoBg: string } }) {
  /** 다이얼이 가리키는 날(굴리는 즉시)과 지면을 불러올 날(멈추고 잠깐 뒤 따라옴). */
  const [sel, setSel] = useState(() => yearsAgo(date, 10));
  const [shown, setShown] = useState(sel);
  useEffect(() => {
    if (sel === shown) return;
    const t = window.setTimeout(() => setShown(sel), 280);
    return () => window.clearTimeout(t);
  }, [sel, shown]);
  function jump(iso: string) {
    setSel(iso);
    setShown(iso);
  }
  const [typing, setTyping] = useState(false);
  const [yy, setYy] = useState('');
  const [mm, setMm] = useState('');
  const [dd, setDd] = useState('');
  const [formError, setFormError] = useState('');
  function submitDate(e: React.FormEvent) {
    e.preventDefault();
    const y = Number(yy), m = Number(mm), d = Number(dd);
    const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const real = new Date(Date.UTC(y, m - 1, d));
    if (!y || !m || !d || real.getUTCMonth() !== m - 1 || real.getUTCDate() !== d) { setFormError('날짜를 다시 확인해 주세요.'); return; }
    if (iso < FIRST_ISSUE || iso > date) { setFormError('1960년 8월 1일부터 오늘까지 볼 수 있어요.'); return; }
    setFormError('');
    jump(iso);
  }
  function toggleTyping() {
    if (!typing) { const [y, m, d] = sel.split('-'); setYy(y); setMm(m); setDd(d); }
    setFormError('');
    setTyping(!typing);
  }
  const [brokenImg, setBrokenImg] = useState('');
  const target = frontRequestDate(shown);
  const pickedDate = shown;
  const [front, setFront] = useState<{ key: string; value: Front }>({ key: '', value: null });

  useEffect(() => {
    if (!target) return;
    let alive = true;
    const [y, m] = target.split('-').map(Number);
    void loadSedailyNewspaperMonth(y, m).then((month) => {
      if (!alive) return;
      const titles = (month?.days[target] ?? []).map((a) => a.title.trim()).filter(Boolean).slice(0, 4);
      setFront({ key: target, value: titles.length ? { date: target, titles } : null });
    });
    return () => {
      alive = false;
    };
  }, [target]);

  if (!target) return null;
  const titles = front.key === target ? front.value?.titles ?? [] : [];

  return (
    <section className="ptm" aria-label="타임머신 — 지난 서울경제 1면">
      <style>{`
        .ptm { flex: 1 1 auto; display: flex; flex-direction: column; margin-top: 18px; padding-top: 10px; border-top: 1px solid ${colors.rule}; }
        .ptm-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
        .ptm-k { font-size: 10px; font-weight: 700; letter-spacing: .16em; color: ${colors.meta}; }
        .ptm-tabs { display: flex; gap: 0; }
        .ptm-tab { position: relative; padding: 2px 8px; border: none; background: transparent; font: inherit; font-size: 12px; font-weight: 600; color: ${colors.meta}; cursor: pointer; font-variant-numeric: tabular-nums; }
        .ptm-tab + .ptm-tab::before { content: ''; position: absolute; left: 0; top: 50%; height: 9px; margin-top: -4px; border-left: 1px solid ${colors.hair}; }
        .ptm-tab:last-child { padding-right: 0; }
        .ptm-tab:hover, .ptm-tab[aria-pressed='true'] { color: ${colors.ink}; }
        .ptm-tab[aria-pressed='true'] { font-weight: 800; text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 2px; }
        .ptm-link { flex: 1 1 auto; display: flex; flex-direction: column; text-decoration: none; color: inherit; }
        .ptm-img { display: block; position: relative; width: 100%; flex: 1 1 240px; min-height: 240px; overflow: hidden; background: ${colors.photoBg}; border: none; }
        .ptm-img::before { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; box-shadow: inset 0 0 0 1px rgba(0,0,0,.09); }
        .ptm-img img { filter: sepia(.18) saturate(.8) contrast(1.02); transition: transform .5s cubic-bezier(.22,.8,.22,1); }
        .ptm-link:hover .ptm-img img { transform: scale(1.03); }
        .ptm-date { display: block; margin-top: 10px; font-size: 11.5px; font-weight: 600; letter-spacing: .02em; color: ${colors.meta}; }
        .ptm-title { display: block; margin-top: 4px; font-family: 'Noto Serif KR', serif; font-size: 16px; font-weight: 800; line-height: 1.45; letter-spacing: -.035em; color: ${colors.ink}; word-break: keep-all; }
        .ptm-link:hover .ptm-title { text-decoration: underline; text-underline-offset: 3px; }
        .ptm-form { display: flex; flex-direction: column; gap: 6px; margin: 0 0 12px; padding: 9px 0 10px; border-top: 1px solid ${colors.hair}; border-bottom: 1px solid ${colors.hair}; }
        .ptm-form-row { display: flex; align-items: baseline; justify-content: space-between; }
        .ptm-typed { display: flex; flex-direction: column; gap: 6px; padding: 8px 0 2px; }
        .ptm-form-k { font-size: 10px; font-weight: 700; letter-spacing: .16em; color: ${colors.meta}; }
        .ptm-fields { display: flex; align-items: baseline; gap: 4px; }
        .ptm-f { width: 2.4em; padding: 0 2px 1px; border: none; border-bottom: 1px solid ${colors.meta}; border-radius: 0; background: transparent; outline: none;
          font-family: 'Noto Serif KR', serif; font-size: 16px; font-weight: 700; color: ${colors.ink}; text-align: center; font-variant-numeric: tabular-nums; letter-spacing: .02em; }
        .ptm-f-y { width: 3.6em; }
        .ptm-f::placeholder { color: ${colors.hair}; font-weight: 600; }
        .ptm-f:focus { border-bottom: 2px solid ${colors.ink}; padding-bottom: 0; }
        .ptm-u { font-family: 'Noto Serif KR', serif; font-size: 13px; font-weight: 600; color: ${colors.inkSoft}; margin-right: 4px; }
        .ptm-go { margin-left: auto; padding: 4px 10px; border: 1px solid ${colors.meta}; border-radius: 0; background: transparent; font: inherit; font-size: 12px; font-weight: 700; letter-spacing: .02em; color: ${colors.ink}; cursor: pointer; transition: background .15s ease, color .15s ease; }
        .ptm-go:hover { background: ${colors.ink}; border-color: ${colors.ink}; color: ${colors.bg}; }
        .ptm-go:focus-visible, .ptm-f:focus-visible { outline: 1px solid ${colors.ink}; outline-offset: 2px; }
        .ptm-form-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .ptm-err { font-size: 11.5px; font-weight: 600; color: #9b2c1f; }
        .ptm-clear { padding: 0; border: none; background: transparent; font: inherit; font-size: 11.5px; font-weight: 600; color: ${colors.meta}; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
        .ptm-clear:hover { color: ${colors.ink}; }
        .ptm-none { display: flex; align-items: center; justify-content: center; height: 100%; padding: 12px; font-size: 12.5px; color: ${colors.meta}; text-align: center; }
        .ptm-list { display: flex; flex-direction: column; margin-top: 8px; border-top: 1px solid ${colors.hair}; }
        .ptm-li { padding: 6px 0; border-bottom: 1px solid ${colors.hair}; font-family: 'Noto Serif KR', serif; font-size: 13px; font-weight: 600; line-height: 1.45; letter-spacing: -.03em; color: ${colors.inkSoft}; word-break: keep-all;
          display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .ptm-more { align-self: flex-start; display: inline-block; margin-top: 8px; font-size: 12px; font-weight: 700; color: ${colors.ink}; border-bottom: 1px solid ${colors.ink}; }
      `}</style>
      <div className="ptm-head">
        <span className="ptm-k">타임머신 · 그날 서울경제 1면</span>
        <div className="ptm-tabs" role="group" aria-label="몇 년 전">
          {OFFSETS.map((o) => (
            <button key={o} type="button" className="ptm-tab" aria-pressed={sel === yearsAgo(date, o)} onClick={() => jump(yearsAgo(date, o))}>
              {o}년 전
            </button>
          ))}
        </div>
      </div>
      {/* 날짜 다이얼 — 연·월·일을 굴려 고른다. 멈추면 아래 1면이 그날로 바뀐다. */}
      <div className="ptm-form">
        <span className="ptm-form-row">
          <span className="ptm-form-k">날짜로 찾기</span>
          <button type="button" className="ptm-clear" onClick={toggleTyping}>{typing ? '다이얼로 고르기' : '숫자로 입력'}</button>
        </span>
        {typing ? (
          <>
      {/* 숫자로 입력 — 종이 서식처럼 연·월·일 칸에 적는다. */}
      <form className="ptm-typed" onSubmit={submitDate} aria-describedby="ptm-date-hint" noValidate>
        <span className="ptm-fields">
          <input className="ptm-f ptm-f-y" inputMode="numeric" maxLength={4} placeholder="1988" value={yy} aria-label="연도"
            onChange={(e) => setYy(e.target.value.replace(/\D/g, '').slice(0, 4))} />
          <span className="ptm-u">년</span>
          <input className="ptm-f" inputMode="numeric" maxLength={2} placeholder="09" value={mm} aria-label="월"
            onChange={(e) => setMm(e.target.value.replace(/\D/g, '').slice(0, 2))} />
          <span className="ptm-u">월</span>
          <input className="ptm-f" inputMode="numeric" maxLength={2} placeholder="17" value={dd} aria-label="일"
            onChange={(e) => setDd(e.target.value.replace(/\D/g, '').slice(0, 2))} />
          <span className="ptm-u">일</span>
          <button type="submit" className="ptm-go">1면 보기</button>
        </span>
        {formError && <span className="ptm-err" role="alert">{formError}</span>}
      </form>
          </>
        ) : (
          <PaperDateWheel value={sel} first={FIRST_ISSUE} last={date} onChange={setSel} colors={colors} />
        )}
      </div>
      <span id="ptm-date-hint" className="sr-only">1960년 8월 1일 창간호부터 오늘까지 고를 수 있습니다.</span>
      {/* 누르면 '그때 그 시절' 타임머신의 그날 결과(/timemachine/result#date=)로 간다 — 그날 1면·추억 영수증(최저시급·환율·물가)·그날 주요 기사.
          2026-12-21 생일 타임머신(/birthday-market)과 기능이 겹쳐 링크를 이쪽으로 옮겼다. 고른 날짜(직접 넣은 날, 아니면 10·20·30년 전 그날)를 그대로 넘긴다. */}
      <Link href={pickedDate ? `/timemachine/result#date=${pickedDate}` : '/timemachine'} className="ptm-link">
        <span className="ptm-img">
          {brokenImg === target ? (
            <span className="ptm-none">이 날짜의 1면 사진이 아직 없어요.</span>
          ) : (
          <Image
            key={target}
            onError={() => setBrokenImg(target)}
            src={`${SITE_URL}${newspaperImageUrl(target)}`}
            alt={`${dateLabel(target)} 서울경제 1면`}
            fill
            sizes="(max-width: 900px) 100vw, 320px"
            style={{ objectFit: 'cover', objectPosition: 'center top' }}
          />
          )}
        </span>
        <span className="ptm-date">{dateLabel(target)} 1면</span>
        {titles[0] && <span className="ptm-title">{titles[0]}</span>}
        {titles.length > 1 && (
          <span className="ptm-list">
            {titles.slice(1).map((t, k) => <span key={k} className="ptm-li">{t}</span>)}
          </span>
        )}
        <span className="ptm-more">이날 그때와 지금 보기 <span aria-hidden>→</span></span>
      </Link>
    </section>
  );
}
