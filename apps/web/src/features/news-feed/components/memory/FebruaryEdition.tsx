import { useState } from 'react';
import { PriceComparison } from './ArchiveSequence';
import { editionUrl } from './lib/editionUrl';
import s from './februaryEdition.module.css';

const won = (price: number) => price.toLocaleString('ko-KR') + '원';
const noodles = [{ name: '신라면', price: 730 }, { name: '안성탕면', price: 650 }];

function Basket() {
  const [item, pick] = useState(noodles[0]);
  const total = item.price * 5 + 3000;
  return <section className={s.basket} aria-label="2010년 장바구니">
    <h2>7천 원을 들고 동네 슈퍼에 간다면</h2>
    <p>초코파이 한 상자와 라면 다섯 봉지. 라면을 골라 보세요.</p>
    <div className={s.choices}>
      {noodles.map(row => <button type="button" key={row.name} aria-pressed={row === item}
        onClick={() => pick(row)}>{row.name} · {won(row.price)}</button>)}
    </div>
    <div className={s.receipt}>
      <header><b>서울경제</b> 2010. 02. 03</header>
      <div>{item.name} × 5 <span>{won(item.price * 5)}</span></div>
      <div>롯데 초코파이 × 1 <span>3,000원</span></div>
      <output aria-live="polite" aria-atomic="true">
        <span>합계 <b>{won(total)}</b></span>
        <span>거스름돈 <b>{won(7000 - total)}</b></span>
      </output>
    </div>
    <small>라면은 2월 3일, 초코파이는 2월 중순부터 내리기로 한 가격을 적용한 예시입니다.</small>
  </section>;
}

const views = [
  { label: '차 전체', box: [1005, 1515, 548, 296], alt: '보라색 바탕에 노란 글자로 그린 자동차' },
  { label: '문짝', box: [1165, 1620, 275, 149], alt: '문짝에 쓰인 스타일 777 당첨' },
  { label: '광고 하단', box: [1340, 2050, 232, 125], alt: '나란히 놓인 흰 차와 연두색 차' },
];

function Advertisement() {
  const [view, select] = useState(views[0]);
  const [x, y, width, height] = view.box;
  return <section className={s.ad} aria-label="GM대우 광고 자세히 보기">
    <div className={s.choices}>
      {views.map(v => <button key={v.label} type="button" aria-pressed={view === v}
        onClick={() => select(v)}>{v.label}</button>)}
    </div>
    <div className={s.detail} aria-live="polite">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={editionUrl('2010-02-03')} alt={view.alt}
        style={{width: 160000 / width + '%', left: -100 * x / width + '%', top: -100 * y / height + '%'}} />
    </div>
  </section>;
}

export function FebruaryEdition({ topic }: { topic: string }) {
  if (topic === 'cur-ramen') return <Basket />;
  if (topic === 'cur-car') return <Advertisement />;
  if (topic === 'cur-snack') return <div className={s.snack}><PriceComparison /></div>;
  return null;
}
