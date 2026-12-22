import { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, X } from 'lucide-react';
import { CandyJar, SnackIllustration } from './SnackIllustration';
import s from './snackMap.module.css';

const trademark = {
  tag: '남북관계', title: '북한에 낸 두 과자의 상표 출원서',
  text: '농심은 새우깡을, 동양제과는 오리온 초코파이를 북한에 상표 출원했다.',
  date: '1997-07-14', pair: [0, 1],
};
const china = {
  tag: '중국 시장', title: '초코파이를 앞지른 껌',
  text: '2012년 오리온의 중국 매출은 껌 1,700억 원, 초코파이 1,400억 원이었다.',
  date: '2013-11-02', pair: [0, 2],
};
type Branch = { tag: string; title: string; text: string; date: string; href?: string; action?: string; pair?: number[] };
const snacks: { name: string; color: string; branches: Branch[] }[] = [
  { name: '초코파이', color: '#af3538', branches: [
    { tag: '세계 물가', title: '한 상자로 11개국을 비교하다', text: '오리온은 각국의 초코파이 가격을 달러로 바꿔 비교한 ‘초코파이 지수’를 발표했다.', date: '2005-05-04', href: '#story-5', action: '5화 읽기' },
    { tag: '수출 명단', title: '초코파이와 비단잉어', text: '2002년 세계 일류상품 명단에서 만난 뜻밖의 이웃들.', date: '2002-02-23', href: '#story-4', action: '4화 읽기' },
    trademark,
    { tag: '죠리퐁', title: '200원 할인과 9g 증량의 차이', text: '롯데 초코파이는 가격을 내리고 죠리퐁은 같은 값에 더 담기로 했다.', date: '2010-02-03', href: '#price', action: '3화 읽기' },
    china,
  ] },
  { name: '새우깡', color: '#b03c1b', branches: [
    { tag: '신라면', title: '라면값 기사에 새우깡이 등장한 이유', text: '농심이 신라면과 새우깡 출고가를 각각 4.5%, 6.9% 내리겠다고 발표했다.', date: '2023-06-28', href: '/timemachine/topic/cur-ramen', action: '라면 이야기' },
    { tag: '꼬깔콘', title: '한 봉지 크기는 누가 정할까?', text: '할인점이 새우깡과 꼬깔콘의 용량과 수요량을 분석해 제조사에 알려 주던 사례가 소개됐다.', date: '2001-10-20' },
    trademark,
  ] },
  { name: '껌', color: '#077763', branches: [
    { tag: '꼬깔콘', title: '한 상자에 1만 원과 12만 원', text: '꼬깔콘 20개와 자일리톨 껌 24개. 신문은 두 상자의 가격을 비교해 껌의 가치를 설명했다.', date: '2007-04-21', href: '#gum', action: '1화 읽기' },
    { tag: '식후 습관', title: '껌의 경쟁자는 커피와 빵', text: '국내 껌 시장이 줄어들자 업계는 점심을 먹고 커피나 빵을 즐기는 습관에 주목했다.', date: '2013-11-02' },
    china,
  ] },
  { name: '감자칩', color: '#375dab', branches: [
    { tag: '한일 합작', title: '해태의 공장과 가루비의 기술', text: '해태제과가 일본 가루비와 합작을 추진하며 문막공장을 출자하기로 했다. 업계는 가루비 감자칩의 국내 출시를 예상했다.', date: '2011-05-11' },
    { tag: '해태그룹', title: '과자 회사에서 야구단까지', text: '해태제과가 속한 해태그룹은 자금난 속에 타이거즈 매각을 검토했다. 이듬해에는 구단을 남기는 안도 나왔다.', date: '1998-05-23', href: '#team', action: '2화 읽기' },
    { tag: '프로야구', title: '해태타이거즈가 뛰던 야구장으로', text: '해태제과 등 네 회사의 화의 신청을 전한 신문에서 출발해, 야구장에 모였던 팬들의 시대로 건너간다.', date: '1997-11-03', href: '/timemachine/topic/cur-baseball#scene', action: '야구장 가기' },
  ] },
];

export function SnackMap() {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, select] = useState(0);
  const selected = snacks[index];
  return <>
    <button type="button" aria-haspopup="dialog" className={s.open} onClick={() => ref.current?.showModal()}>
      <span>{snacks.map((item, i) => <SnackIllustration index={i} key={item.name} />)}</span>
      과자가게 열기 <ArrowRight size={17} />
    </button>
    <dialog className={s.map} ref={ref} aria-label="골목 과자가게">
      <header>
        <div className={s.sign}><h2>골목 과자가게</h2></div>
        <button type="button" aria-label="과자가게 닫기" onClick={() => ref.current?.close()}><X /></button>
      </header>
      <p className={s.guide}>과자를 고르면 신문 속 이야기가 열려요</p>
      <div className={s.picker}>
        <CandyJar />
        {snacks.map((item, i) => <button type="button" key={item.name} aria-pressed={index === i} onClick={() => select(i)}>
          <SnackIllustration index={i} /><span>{item.name}</span>
        </button>)}
        <CandyJar />
      </div>
      <div className={s.tree} style={{ '--accent': selected.color } as React.CSSProperties}>
        <strong aria-live="polite">{selected.name} 이야기 <span>{selected.branches.length}편</span></strong>
        <ul>
          {selected.branches.map((branch, i) => <li key={branch.title}>
            <small><b>{String(i + 1).padStart(2, '0')}</b>{branch.tag}</small>
            <h3>{branch.title}</h3>
            <p>{branch.text}</p>
            <div>
              <Link href={`/timemachine/result#date=${branch.date}`} prefetch={false} onClick={() => ref.current?.close()}>{branch.date.replaceAll('-', '.')} 신문 <ArrowUpRight size={14} /></Link>
              {branch.pair?.filter(i => i !== index).map(i =>
                <button key={i} type="button" onClick={() => { select(i); ref.current?.scrollTo(0, 0); }}>{snacks[i].name} 보기 <ArrowRight size={14} /></button>
              )}
              {branch.href && (branch.href.startsWith('#')
                ? <a href={branch.href} onClick={() => ref.current?.close()}>{branch.action} <ArrowRight size={14} /></a>
                : <Link href={branch.href} prefetch={false} onClick={() => ref.current?.close()}>{branch.action} <ArrowRight size={14} /></Link>)}
            </div>
          </li>)}
        </ul>
      </div>
    </dialog>
  </>;
}
