'use client';

import { TokyoEconomy } from './TokyoEconomy';
import { Rain } from './Rain';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readTrip, travelKey as key, emptyPlan as initial, day, places, report, todayKST, canSave, validQuote, type City, type Plan, type Quote, type Saved } from './trip';
import s from './travel.module.css';

const fmt = (n: number) => n.toLocaleString('ko-KR');
type Props = { today: string; quote: Quote | null; letters: { title: string; date: string; path: string }[] };

export function TravelReport({ today, quote, letters }: Props) {
  const [ja, setJa] = useState(false);
  const [date, setDate] = useState(today);
  const [plan, setPlan] = useState<Plan>(initial);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [status, setStatus] = useState<'saved'|'deleted'|'blocked'|null>(null);
  const t = (k: string, j: string) => ja ? j : k;
  useEffect(() => {
    const restore = () => {
      setDate(todayKST());
      setJa(navigator.language.startsWith('ja'));
      try {
        const stored = readTrip();
        if (stored) {
          setSaved(stored);
          setPlan(stored.plan);
          if (typeof stored.ja === 'boolean') setJa(stored.ja);
        }
      } catch { setStatus('blocked'); }
    };
    const frame = requestAnimationFrame(restore);
    const timer = setInterval(() => setDate(todayKST()), 60000);
    return () => { cancelAnimationFrame(frame); clearInterval(timer); };
  }, []);
  const kr = plan.city === 'seoul';
  const preview = process.env.NODE_ENV === 'development' && plan.city === 'tokyo';
  const reading = letters.length ? letters.map(l => <Link key={l.path} href={l.path} lang="ko">
    <b>{t('레터','レター')}</b><span>{l.title} → <small>{l.date}</small></span>
  </Link>) : <Link href="/letter">{t('서울경제 레터 둘러보기','レター一覧')} →</Link>;
  const city = places[plan.city];
  const unit = kr ? t('원', 'ウォン') : t('엔', '円');
  const home = kr ? t('엔', '円') : t('원', 'ウォン');
  const rate = validQuote(quote, date) && day(date) - day(quote.date) <= 7 ? quote : null;
  const baseline = saved && (saved.plan.city === 'seoul') === kr ? saved.quote : null;
  const summary = report(plan, date, rate, baseline);
  const change = (patch: Partial<Plan>) => {
    setPlan({ ...plan, ...patch });
    setStatus(null);
  };
  function save() {
    if (!canSave(plan)) return;
    const next = { plan, quote: rate ?? baseline, ja };
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(next);
      setStatus('saved');
    } catch { setStatus('blocked'); }
  }
  function clear() {
    try {
      localStorage.removeItem(key);
      setSaved(null);
      setPlan(initial);
      setStatus('deleted');
    } catch { setStatus('blocked'); }
  }
  const amount = (field: 'budget'|'exchanged'|'spent', label: string) =>
    <label>{label} ({unit})
      <input type="text" inputMode="numeric" maxLength={10} value={plan[field]}
        placeholder={field === 'budget' ? t('금액 입력', '金額を入力') : '0'}
        onChange={e => { if (/^\d*$/.test(e.target.value)) change({ [field]: e.target.value }); }} />
    </label>;
  const until = day(plan.start) - day(date);
  const validDates = day(plan.end) >= day(plan.start);
  const phase = !validDates ? '' : until > 0 ? t('출발까지 '+until+'일', '出発まであと'+until+'日')
    : plan.end >= date ? t('여행 '+(1-until)+'일째', '旅行'+(1-until)+'日目') : t('여행 결산', '旅の振り返り');
  return <main data-clarity-mask="true" id="main-content" className={s.page} lang={ja ? 'ja' : 'ko'}>
    <div className={s.top}>
      <Link href="/mylens#destinations">{t("여행지·데이터 선택","旅行先・データ選択")}</Link>
      <Link href="/mylens#reports">{t("← 내 리포트","← マイレポート")}</Link>
      <button onClick={() => setJa(!ja)} lang={ja ? 'ko' : 'ja'}>{ja ? '한국어' : '日本語'}</button>
    </div>
    <header className={s.hero} data-preview={preview} data-korea={kr}>
      <span>MY LENS　/　TRAVEL</span>
      <h1>{city[ja ? 1 : 0]} {preview ? t('여행 경제 리포트','旅行経済レポート') : t('여행 리포트', '旅行レポート')}</h1>
      <p>{validDates && plan.start+' – '+plan.end+' · '}{phase || t('여행지와 날짜를 고르면 하루 예산과 환전 비용을 계산해 드려요.', '行き先と日程から、1日の予算と両替費用を計算します。')}</p>
      <a href="#travel-plan">{t('내 예산으로 계산하기', '日程・予算の設定')} ↓</a>
    </header>
    {preview && <TokyoEconomy ja={ja} plan={plan}>{reading}</TokyoEconomy>}
    {preview && plan.likes?.includes('후지산') && <Rain city="fuji" ja={ja} date={date} />}
    <div className={s.columns} id="travel-plan">
      <form onSubmit={e => { e.preventDefault(); save(); }} autoComplete="off">
        <h2>{t('여행 예산 설정', '予算の設定')}</h2>
        <label>{t('여행지', '行き先')}
          <select value={plan.city} onChange={e => {
            const city = e.target.value as City;
            change({ city, fields:undefined, likes:[], companion:'all', ...((city === 'seoul') !== kr ? {budget:'',exchanged:'',spent:''} : {}) });
          }}>
            {Object.entries(places).map(([id, names]) => <option key={id} value={id}>{names[ja ? 1 : 0]}</option>)}
          </select>
        </label>
        <div className={s.dates}>
          <label>{t('출발일','出発日')}<input type="date" required value={plan.start} onChange={e => change({ start: e.target.value })} /></label>
          <label>{t('귀국일','帰国日')}<input type="date" min={plan.start} required value={plan.end} onChange={e => change({ end: e.target.value })} /></label>
        </div>
        {amount('budget',t('현지에서 쓸 총예산','現地で使う総予算'))}
        {amount('exchanged',t('이미 환전한 총액','両替済みの総額'))}
        {amount('spent',t('환전한 돈에서 쓴 금액','両替したお金から使った額'))}
        {Number(plan.spent) > Number(plan.exchanged) && <p role="alert">{t('지출이 환전액보다 큽니다. 두 금액을 확인하세요.', '使った額が両替済みの金額を超えています。')}</p>}
        <button className={s.save} disabled={!canSave(plan)}>{t('이 기기에 저장','この端末に保存')}</button>
        {saved && <button type="button" onClick={clear}>{t('기록 삭제','記録を削除')}</button>}
        <p role="status">{status === 'blocked' ? t('기기 저장소를 사용할 수 없어요.', '保存できません。') :
          status === 'deleted' ? t('삭제했습니다.', '削除しました。') : status === 'saved' ? t('저장했습니다.', '保存しました。') :
          t('저장하면 이전 여행 한 건과 환율 비교 기준이 바뀝니다.', '保存すると前のプランと比較レートを上書きします。')}</p>
      </form>
      <section className={s.report} aria-live="polite">
        <h2>{t('여행 경비 브리핑', '旅費のまとめ')}</h2>
        {summary ? <>
          <p>{summary.remaining < 0 ? t('예산 초과', '予算超過') : !summary.days ? t('남은 예산','残った予算') : t('남은 '+summary.days+'일 동안 하루에', '残り'+summary.days+'日間の1日あたりの予算')}</p>
          <strong>{fmt(summary.remaining < 0 || !summary.days ? Math.abs(summary.remaining) : summary.daily)}{unit}</strong>
          {summary.remaining >= 0 && !!summary.days && <p>{t('남은 예산 ', '残り予算 ')}{fmt(summary.remaining)}{unit}</p>}
          <hr />
          {!!summary.days && <><p>{t('목표 예산까지 남은 환전액','目標までの未両替額')}　{fmt(summary.needed)}{unit}</p>
            {summary.cost !== null && <strong>{t('약 ', '約')}{fmt(summary.cost)}{home}</strong>}
            {summary.diff !== null && summary.needed > 0 && <p>{baseline?.date} {t('저장 환율로 같은 금액을 바꿀 때보다 ', 'に保存したレートと比べ、同じ額の両替費用は')}
              {summary.diff === 0 ? t('차이가 없어요.', '同じです。') : fmt(Math.abs(summary.diff))+home+(summary.diff > 0 ? t(' 더 들어요.', '高くなります。') : t(' 덜 들어요.', '安くなります。'))}</p>}
          </>}
        </> : <p>{t('출발일과 귀국일, 예산을 입력해 주세요. 출발일과 귀국일을 모두 포함합니다.', '出発日、帰国日、予算を入力してください。出発日と帰国日も日数に含めます。')}</p>}
        <hr />
        {rate ? <><b>100{t('엔','円')} = {fmt(rate.now)}{t('원','ウォン')}</b>
          <p>{rate.date} · {t('한국은행 매매기준율 · 수수료 제외','韓国銀行の基準レート・手数料別')}</p></> :
          <p>{t('최근 7일 이내 환율을 확인할 수 없어요.', '直近7日間のレートがありません。')}</p>}
        <a href="https://ecos.bok.or.kr/">ECOS ↗</a>
        {!kr && <p><Link href="/mylens?topic=fx&card=fx-jpy">{t('엔화 1년 추이와 여행 준비 안내', '円相場の推移と旅行準備（韓国語）')} →</Link></p>}
      </section>
    </div>
    {plan.city !== 'seoul' && <Rain key={plan.city} city={plan.city} ja={ja} date={date} />}
    <section className={s.links}>
      <h2>{t('내 리포트 관리','レポートの管理')}</h2>
      <Link href="/mylens#discover">{t('관심사·동행자 편집','関心・同行者の編集')} →</Link>
      <Link href="/mylens#delivery">{t('이메일·피클 수신 예시','配信イメージ')} →</Link>
    </section>
    <section className={s.links}>
      <h2>{t('출발 전 확인할 공식 정보', '出発前に確認する公式情報')}</h2>
      <a href={kr ? 'https://www.weather.go.kr/w/index.do' : 'https://www.jma.go.jp/bosai/forecast/'}>{kr ? t('기상청 예보','韓国気象庁') : t('일본 기상청 예보','気象庁の予報')} ↗</a>
      <a href={city[2]}>{city[ja ? 4 : 3]} · {t('교통 안내','交通案内')} ↗</a>
      <a href={kr ? 'https://japanese.visitkorea.or.kr/' : 'https://services.digital.go.jp/ko/visit-japan-web/'}>{kr ? 'VISITKOREA' : 'Visit Japan Web'} ↗</a>
    </section>
    {!preview && !!letters.length && <section className={s.links}>
      <h2>{t('엔화 흐름을 이해하는 레터','円相場を読むレター（韓国語）')}</h2>
      {reading}
    </section>}
  </main>;
}
