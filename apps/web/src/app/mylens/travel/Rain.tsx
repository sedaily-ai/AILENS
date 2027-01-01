'use client';

import { useForecast } from './useForecast';
import { regions } from './forecast';
import s from './travel.module.css';

export function Rain({ city, ja, date }: { city: keyof typeof regions; ja: boolean; date: string }) {
  const data = useForecast(city,date);
  return <section className={s.links}>
    <h2>{regions[city][ja ? 3 : 2]} · {ja ? '直近の降水確率' : '지금부터의 강수확률'}</h2>
    {data ? <>
      <div className={s.rain}>{data.slots.map(({ at, pop }) => {
        const hour = Number(at.slice(11,13));
        return <div key={at}>{at.slice(5,10).replace('-', '/')}<br />{hour}–{hour + 6}{ja ? '時' : '시'}<b>{pop}%</b></div>;
      })}</div>
      <p>{ja ? '気象庁の予報を加工 · ' : '일본 기상청 예보 재구성 · '}{data.issued.slice(0,16).replace('T',' ')} JST</p>
    </> : <p>{data === undefined ? (ja ? '読み込み中…' : '예보 확인 중…') :
      (ja ? '気象庁のサイトでご確認ください。' : '현재 예보를 불러올 수 없습니다. 아래 일본 기상청에서 확인하세요.')}</p>}
  </section>;
}
