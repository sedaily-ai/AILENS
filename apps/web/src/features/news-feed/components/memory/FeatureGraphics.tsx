'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { editionUrl } from './lib/editionUrl';
import s from './featureGraphics.module.css';

const number = (value: number) => value.toLocaleString('ko-KR');
const slots = 48;
const packsPerSlot = 124800 / slots;

export function GumFreight() {
  const [filled, setFilled] = useState(12);
  const count = filled * packsPerSlot;
  return <figure className={s.freight} aria-label="껌 적재 실험">
    <strong>버스 한 대 자리에 껌을 실어 보세요</strong>
    <svg viewBox="0 0 520 176" aria-hidden="true" className={s.truck}>
      <path d="M12 151H505" stroke="#96cabc" strokeWidth="3" strokeLinecap="round"/>
      <path d="M12 60Q22 44 39 49Q53 20 84 42L102 60M422 33Q437 18 450 23Q467 1 481 23Q499 21 507 33" fill="#fff"/>
      <path d="M27 128H487V140H27Z" fill="#134338"/>
      <path d="M405 128V56Q405 50 412 50H457L490 94V128Z" fill="#ff8059"/>
      <path d="M423 59H453L477 92H423Z" fill="#183e47"/>
      <path d="M430 88L445 63M440 88L453 67" stroke="#527782" strokeWidth="5"/>
      <path d="M425 101H438M484 115H491" stroke="#fff5c4" strokeWidth="6"/>
      <rect x="26" y="13" width="372" height="114" rx="5" fill="#165a50"/>
      {Array.from({ length: slots }, (_, i) =>
        <g key={i} transform={`translate(${33 + i % 12 * 30} ${95 - Math.floor(i / 12) * 25})`}>
          <rect width="27" height="22" rx="2" fill={i < filled ? '#ffdf91' : '#33766c'}/>
          {i < filled && <path d="M0 17H27V22H0ZM10 0H17V8L14 6L10 8Z" fill="#db9342"/>}
        </g>)}
      {[76,122,447].map(x => <g key={x}><circle cx={x} cy="133" r="19" fill="#173d40"/>
        <circle cx={x} cy="133" r="10" fill="#f7f3e0"/><circle cx={x} cy="133" r="5" fill="#69948e"/></g>)}
    </svg>
    <div className={s.total}><span>{number(count)}통</span><strong>{number(count * 5000)}원</strong></div>
    <input type="range" min={0} max={slots} value={filled} aria-label="껌 적재량"
      aria-valuetext={number(count) + '통'} onChange={e => setFilled(e.target.valueAsNumber)} />
    <div className={s.actions}>
      {[0, slots / 2, slots].map((value, i) => <button type="button" key={value} aria-pressed={filled === value}
        onClick={() => setFilled(value)}>{['비우기', '절반', '가득 싣기'][i]}</button>)}
    </div>
    <small>2007년 기사 속 적재량을 48칸으로 나눴어요. 한 칸은 껌 2,600통, 한 통은 5,000원입니다.</small>
  </figure>;
}

const costs = [
  { name: '입장권', initial: 50000, max: 80000 },
  { name: '왕복 교통비', initial: 80000, max: 200000 },
  { name: '내 몫의 먹거리', initial: 20000, max: 100000 },
];
const initialCosts = costs.map(cost => cost.initial);

export function AwayTicket() {
  const [prices, setPrices] = useState(initialCosts);
  const [jacket, setJacket] = useState(false);
  const total = prices.reduce((sum, price) => sum + price, jacket ? 150000 : 0);
  const difference = total - 300000;
  return <figure className={s.ticket} aria-label="원정 관람비 계산기">
    <div className={s.stub}>
      <span>2013 한국시리즈　·　서울 → 대구</span>
      <strong>나의 원정 하루 경비</strong>
      <i aria-hidden="true" />
    </div>
    <div className={s.bill}>
      <small>1인 기준 가상 예산입니다. 세 항목은 예시 금액으로 시작해요.</small>
      {costs.map(({ name, max }, i) => <label key={name}>
        <span>{name}</span><b>{number(prices[i])}원</b>
        <input type="range" aria-label={name} min={0} max={max} step={5000} value={prices[i]}
          aria-valuetext={number(prices[i]) + '원'} onChange={e => {
            const value = e.target.valueAsNumber;
            setPrices(previous => previous.map((price, index) => index === i ? value : price));
          }}/>
      </label>)}
      <label><span><input type="checkbox" checked={jacket} onChange={e => setJacket(e.target.checked)} />한정판 재킷</span><b>150,000원</b></label>
      <div className={s.total}><span>합계</span><strong>{number(total)}원</strong></div>
      <small aria-live="polite">{difference === 0 ? '신문이 추산한 박 씨의 하루 지출 30만 원과 같아요.'
        : `박 씨의 하루 지출 추정액 30만 원보다 ${number(Math.abs(difference))}원 ${difference > 0 ? '많아요' : '적어요'}.`}</small>
      <button type="button" onClick={() => { setPrices(initialCosts); setJacket(false); }}><RotateCcw size={14}/> 예시 금액으로</button>
    </div>
  </figure>;
}

// 500px 너비로 본 1면의 사진 영역. 두 사진은 시점과 구도가 다르다.
const scenes = [
  { date: '2003-06-30', title: '철거 전', alt: '청계고가를 따라 길게 이어진 자동차 불빛', x: 225, y: 93, w: 118, h: 220 },
  { date: '2005-10-01', title: '복원 후', alt: '다리 아래로 이어진 청계천의 새벽 물길', x: 152, y: 266, w: 134, h: 211 },
];

export function StreamPhotos() {
  const [focus, setFocus] = useState<number | null>(null);
  return <figure className={s.photos} aria-label="청계천 복원 전후 사진">
    <strong>불빛이 흐르던 길, 물이 흐르는 길</strong>
    <div className={s.actions}>
      <button type="button" aria-pressed={focus === 0} onClick={() => setFocus(0)}><ChevronLeft size={16}/>철거 전</button>
      <button type="button" aria-pressed={focus === null} onClick={() => setFocus(null)}>함께 보기</button>
      <button type="button" aria-pressed={focus === 1} onClick={() => setFocus(1)}>복원 후<ChevronRight size={16}/></button>
    </div>
    <div className={s.pair} data-focus={focus !== null}>
      {scenes.map(({ date, title, alt, x, y, w, h }, i) =>
        <div key={date} hidden={focus !== null && focus !== i}>
          <button type="button" aria-label={focus === null ? title + ' 사진 확대' : '두 사진 함께 보기'}
            onClick={() => setFocus(focus === null ? i : null)}>
            <span style={{ aspectRatio: w / h }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={editionUrl(date)} width={1600} height={2235} alt={alt}
                style={{ width: 50000 / w + '%', left: -100 * x / w + '%', top: -100 * y / h + '%' }}/>
            </span>
            <b>{date.slice(0, 4)}　{title}</b>
          </button>
          <Link prefetch={false} href={'/timemachine/result#date=' + date}>{date.replaceAll('-', '.')} 1면 <ArrowUpRight size={13}/></Link>
        </div>)}
    </div>
    <small>서울경제 1면에 실린 두 사진은 촬영 위치가 다릅니다. 날짜는 신문 발행일입니다.</small>
  </figure>;
}
