'use client';

import { useState } from 'react';
import type { StoryConfig } from '../engine/types';
import { myeongdongBundle as bundle } from '@/shared/constants/myeongdongBundle';
import s from './myeongdong.module.css';


const [street, home] = bundle.sources.map((x) => ({ date: '2026.12.18', title: x.title, url: x.url }));

function SpendingLab() {
  const [change, setChange] = useState(10);
  const total = 47 + 53 * (1 + change / 100);
  return (
    <div className={s.lab}>
      <small>가정 실험　/　명동 카드 결제액 기준값 100</small>
      <p>외국인 결제액만 바뀐다면 명동 전체 결제액은 얼마나 달라질까요? 나머지 결제액은 47로 고정했습니다.</p>
      <div className={s.bar} aria-hidden>
        {Array.from({ length: 100 }, (_, i) => (
          <i key={i} data-foreign={i < 53} />
        ))}
      </div>
      <div className={s.legend}>
        <b>외국인 53</b>
        <span>그 외 47</span>
      </div>
      <label>
        외국인 결제액 변화율　
        <strong>
          {change > 0 ? '+' : ''}
          {change}%
        </strong>
        <input
          type="range"
          min="-30"
          max="30"
          step="5"
          value={change}
          onChange={(e) => setChange(Number(e.target.value))}
        />
      </label>
      <div className={s.legend}>
        <span>−30%</span>
        <button onClick={() => setChange(0)}>변화 없음</button>
        <span>+30%</span>
      </div>
      <output aria-live="polite">
        전체 결제액 지수 <b>100 → {total.toFixed(2)}</b> {change > 0 ? '+' : ''}
        {(total - 100).toFixed(2)}%
      </output>
      <small>한 칸은 기준 결제액의 1%입니다. 변화율은 독자가 설정한 가정이며 실제 증감률과 무관합니다.</small>
    </div>
  );
}

export const myeongdong: StoryConfig = {
  slug: 'myeongdong-spending',
  kicker: 'LENS 인터랙티브 · 2026.12.18',
  cover: bundle.image,
  title: bundle.title,
  sub: bundle.deck,
  accent: '#096656',
  dark: '#102e32',
  intro: [
    '명동에 사람이 가득하면, 우리 살림도 좀 나아진 걸까요?',
    '가게 주인은 하루 매출을 세고, 손님은 월급으로 살 수 있는 물건을 셉니다. 같은 거리에 서 있어도 두 사람이 보는 숫자는 다릅니다.',
  ],
  stops: [
    {
      label: '명동',
      question: '결제액 100원 중 53원은 누구 몫일까',
      talk: '서울경제가 인용한 CBRE 집계에서 최근 1년간 명동 카드 결제액의 절반 이상은 외국인이 쓴 돈이었습니다. 매장에 들어온 사람 수나 결제 건수로는 이 비중을 알 수 없어요.',
      card: { kind: 'ticket', head: '명동 · 최근 1년', big: '53%', bigLabel: '카드 결제액 중 외국인 비중' },
      src: street,
    },
    {
      label: '가계',
      question: '가구의 통장에 찍힌 금액은?',
      talk: '시선을 전국 가구로 옮겨볼게요. 2026년 3분기 가구당 월평균 총소득은 548만 원으로 늘었습니다. 여기에는 물가가 얼마나 올랐는지 반영돼 있지 않아요.',
      card: { kind: 'ticket', head: '전국 · 2026년 3분기', big: '548만 원', bigLabel: '가구당 월평균 총소득' },
      src: home,
    },
    {
      label: '물가',
      question: '그 돈으로 더 많이 살 수 있었을까',
      talk: '물가 변화를 반영한 가구 실질소득은 오히려 2.1% 줄었습니다. 같은 장바구니를 채우는 데 드는 돈이 소득보다 빠르게 늘면, 통장에 더 많이 들어와도 살 수 있는 양은 줄어요.',
      card: { kind: 'ticket', head: '전국 · 2026년 3분기', big: '−2.1%', bigLabel: '가구 실질소득 변화율' },
      src: home,
    },
  ],
  after:
    '명동의 53%는 누가 얼마나 결제했는지 보여주는 비중이고, 가계의 −2.1%는 구매력이 얼마나 달라졌는지 보여주는 변화율입니다. 이 숫자만으로 명동 매출이 늘었다거나 국내 소비가 줄었다고 단정할 수는 없어요.',
  sections: [{ title: '명동의 매출을 움직여 보세요', node: <SpendingLab /> }],
  panel: {
    question: '내수가 살아났는지 보려면 어떤 숫자가 더 필요할까요?',
    remarks: [
      {
        who: 'minchul',
        role: '상권',
        line: '작년 같은 기간의 명동 카드 결제액부터 보고 싶어요. 비중만으로는 전체 매출이 늘었는지 모르니까요.',
      },
      {
        who: 'haeun',
        role: '가계',
        line: '가구 평균보다 소득 구간별 구매력이 궁금해요. 내 주변의 살림살이는 평균과 다를 수 있잖아요.',
      },
      {
        who: 'junseo',
        role: '점포',
        line: '결제 건수와 건당 금액도 나눠 볼래요. 손님이 많아진 건지 한 번에 더 많이 산 건지 알 수 있게요.',
      },
      {
        who: 'soyul',
        role: '지역',
        line: '관광객이 자주 찾는 명동과 주택가 상점의 같은 기간 매출을 나란히 놓고 싶어요.',
      },
    ],
  },
  sources: [street, home],
  rewindNote: '자료는 12월 18일 LENS에 실린 서울경제 보도 두 건의 재구성입니다. 날짜는 LENS 게재일입니다.',
};
