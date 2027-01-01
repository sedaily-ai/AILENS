import Link from 'next/link';
import { useState } from 'react';
import s from './economy.module.css';

import data from './tokyo.json';
import { companions, day, type Plan } from './trip';

const foods = [
  { label: ['라멘 한 그릇', 'ラーメン1杯'], values: data.prices[2102], query: '일본 라멘' },
  { label: ['돈카츠 정식', '豚カツ定食'], values: data.prices[2142], query: '일본 외식' },
  { label: ['다방 커피 한 잔', '喫茶店のコーヒー'], values: data.prices[2162], query: '일본 커피' },
];
const expenses = [
  ['宿泊費','숙박'], ['飲食費','식음료'], ['買物費','쇼핑'], ['都内交通費','도쿄 교통'],
] as const;

const fmt = (n: number) => Math.round(n).toLocaleString('ko-KR');
const last = (values: number[]) => values[values.length - 1];
export function TokyoEconomy({ ja, children, plan }: { plan: Plan; ja: boolean; children: React.ReactNode }) {
  const [index, select] = useState(0);
  const [count, setCount] = useState(1);
  const lang = ja ? 1 : 0;
  const t = (ko: string, jp: string) => ja ? jp : ko;
  const { values, label, query } = foods[index];
  const companion = plan.companion ?? 'all';
  const { items, matched, valid } = data.survey[companion];
  const nights = day(plan.end) - day(plan.start);
  const unit = t('엔','円');
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values.map((v,i) => [12 + i * 400 / (values.length - 1), 112 - (v - min) / range * 96]);
  const month = (i: number) => (i === 0 ? '25.12' : i === 12 ? '26.12' : i + t('월','月'));
  const basket = (i: number) => foods.reduce((sum, food) => sum + food.values[i], 0) * count;
  return <>
    <section className={s.preview} data-nosnippet="">
      <div className={s.meta}><b>{t('도쿄 23구', '東京都区部')}</b>
        {t('2026년 12월 · 전년 동월 대비', '2026年12月・前年同月比')}</div>
      <h2>{t('라멘과 돈카츠, 커피까지 지난해보다 ', 'ラーメン、豚カツ定食、コーヒーで前年比')}
        {basket(12) / count - basket(0) / count}{unit}{t(' 더 들어요','増')}</h2>
      <div className={s.grid}>
        <div className={s.list}>
          {foods.map((item,i) => {
            const now = last(item.values);
            const delta = (now / item.values[0] - 1) * 100;
            return <button key={item.query} aria-pressed={index === i} onClick={() => select(i)}>
              <span>{item.label[lang]}</span><strong>{fmt(now)}{unit}</strong>
              <b className={delta < 0 ? s.down : s.up}>{delta > 0 ? '+' : ''}{delta.toFixed(1)}%</b>
            </button>;
          })}
        </div>
        <figure aria-live="polite">
          <figcaption>{label[lang]} · {t('13개월 추이','13か月の推移')}<b>{fmt(values[0])} → {fmt(last(values))}{unit}</b></figcaption>
          <svg viewBox="0 0 424 132" role="img" aria-label={values.map((v,i) => month(i)+' '+fmt(v)+unit).join(', ')}>
            <path d="M12 16H412 M12 64H412 M12 112H412" stroke="currentColor" strokeDasharray="4 5" opacity=".22"/>
            <polygon points={'12,130 '+points.join(' ')+' 412,130'} fill="currentColor" opacity=".08"/>
            <polyline points={points.join(' ')} stroke="currentColor" strokeWidth="3" strokeLinejoin="round" fill="none"/>
            {points.map(([x,y],i) => <circle key={x} cx={x} cy={y} r={i===12?6:4} fill="currentColor"><title>{fmt(values[i])+unit}</title></circle>)}
          </svg>
          <div className={s.months}>{[0,3,6,9,12].map(i => <span key={i}>{month(i)}</span>)}</div>
        </figure>
      </div>
      <div className={s.cost}>
        <div>
          <b>{t('세 품목을 한 번씩 주문하면', '3品を1人1つずつ注文すると')}</b>
          <div className={s.choices}>{[1,2,3].map(n => <button key={n} aria-pressed={count === n} onClick={() => setCount(n)}>{n}{t('인','人')}</button>)}</div>
        </div>
        <div aria-live="polite">
          <strong>{fmt(basket(12))}{unit} · +{fmt(basket(12)-basket(0))}{unit}</strong>
          <p>{t('지난해 12월 같은 구성', '前年12月の同じ組み合わせ')}　{fmt(basket(0))}{unit}</p>
        </div>
      </div>
      <p className={s.source}><a href={data.priceSource}>{t('일본 총무성 소매물가통계 표 2 (XLS)', '総務省 小売物価統計調査 第2表 (XLS)')} ↗</a>
        {' · '}{t('서울경제 재계산. 조사 규격별 가격으로 개별 식당 메뉴와 다를 수 있습니다.', 'ソウル経済が再集計。各店舗の価格とは異なる場合があります。')}</p>
      <details><summary>{t('월별 가격 전체 보기', '月別価格一覧')}</summary>
        <table><thead><tr><th>{t('연월','年月')}</th>{foods.map(f => <th key={f.query}>{f.label[lang]}</th>)}</tr></thead>
          <tbody>{values.map((_,i) => <tr key={i}><th>{month(i)}</th>{foods.map(f => <td key={f.query}>{fmt(f.values[i])}{unit}</td>)}</tr>)}</tbody>
        </table>
      </details>
    </section>
    <section className={s.preview} data-nosnippet="">
      {nights !== 3 && <p className={s.source}>{t('참고 자료 · 지출 비교는 현재 도쿄 3박 표본만 제공합니다.', '参考情報・支出比較は現在、都内3泊の調査のみです。')}</p>}
      <div className={s.meta}><b>{t('2025년 도쿄도 조사','2025年 東京都調査')}</b>{t('한국 국적 · 관광 · 도쿄 3박 · 개별 여행','韓国籍・観光・都内3泊・個別手配')} · {companions[companion][lang]}</div>
      <h2>{t('도쿄에서 3박, 1인 지출 중앙값은 ', '東京に3泊、1人の支出中央値は')}{fmt(items.支出総額.median)}{unit}</h2>
      <div className={s.expenses}>{expenses.map(([key, ko]) => <div key={key}>
        {ja ? key : ko}<strong>{fmt(items[key].median)}{unit}</strong>{items[key].n}{t('명 응답','人回答')}
      </div>)}</div>
      <p className={s.source}>{t('조건에 맞는 '+matched+'명 중 유효 응답 '+valid+'명의 총지출을 작은 순으로 정렬한 가운데 값입니다. 항목별로 응답자가 달라 중앙값의 합과 총지출 중앙값은 다릅니다.',
        '条件に合う'+matched+'人のうち有効回答'+valid+'人の総支出の中央値です。項目ごとに回答者が異なり、各中央値の合計とは一致しません。')}</p>
      <p className={s.source}><a href={data.surveySource}>{t('도쿄도 외국인 여행자 행동특성조사','東京都 国・地域別外国人旅行者行動特性調査')} ↗</a>
        {' · '}{t('서울경제 자체 집계 · 항공 운임 별도 · 가중치 미적용','ソウル経済独自集計・航空運賃別・重み付けなし')}</p>
    </section>
    <section className={s.read}>
      <h2>{t('서울경제로 읽는 일본 경제','ソウル経済で読む日本経済（韓国語）')}</h2>
      <Link href={'/search?q='+encodeURIComponent(query)}><b>{t('뉴스','ニュース')}</b>{query} {t('관련 기사 찾기','関連記事を検索')} →</Link>
      {plan.likes?.map(like => <Link key={like} href={'/search?q='+encodeURIComponent(like === '후지산' ? like : '도쿄 '+like)}>
        <b>{t('내 관심사','関心')}</b>{like} {t('관련 기사 찾기','関連記事を検索')} →</Link>)}
      {children}
    </section>
  </>;
}
