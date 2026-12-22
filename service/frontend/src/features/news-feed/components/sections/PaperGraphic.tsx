import { Building2, CircleDollarSign, KeyRound, RadioTower, Plane, Smartphone, GraduationCap, Microscope, House } from 'lucide-react';
import type { CmsLens, LetterPanel } from '@/shared/lib/api/cmsPostTypes';
import { amountOf } from '@/shared/lib/content/letterPanel';
import s from './PaperGraphic.module.css';

const concepts = {
  rent: [[Building2, '물량'], [CircleDollarSign, '가격'], [KeyRound, '계약 형태']],
  campus: [[GraduationCap, '대학'], [Microscope, '연구소'], [House, '주거시설']],
  signal: [[Plane, '공항'], [RadioTower, '전파 교란'], [Smartphone, '주변 통신']],
} as const;

function Substrate({ round }: { round: boolean }) {
  return <svg viewBox="0 0 64 64" width="62" height="62" aria-hidden>
    {round ? <circle cx="32" cy="32" r="31" fill="#faac79"/> : <rect x="1" y="1" width="62" height="62" rx="2" fill="#385771"/>}
    {Array.from({ length: 36 }, (_, i) => {
      const x = i%6*10 + 3, y = Math.floor(i/6)*10 + 3;
      if (round && Math.hypot(Math.abs(x-28)+4, Math.abs(y-28)+4) > 31) return null;
      return <rect key={i} x={x} y={y} width="8" height="8" rx="1" fill="#7ce6d6" stroke="#173954" strokeWidth=".8"/>;
    })}
  </svg>;
}

function Preview({ kind, title, rows }: LetterPanel) {
  if (kind === 'wafer') return <span className={s.chips}>
    <span><Substrate round/>둥근 웨이퍼</span>
    <span><Substrate round={false}/>사각 패널</span>
    <span><strong>칩 배치와 가장자리 손실</strong>같은 크기의 칩을 놓은 개념도</span>
  </span>;
  if (kind === 'rent' || kind === 'campus' || kind === 'signal') return <>
    <strong>{title}</strong>
    <span className={s.concepts}>{concepts[kind].map(([Icon, label]) =>
      <span key={label}><Icon size={21} aria-hidden/>{label}</span>)}</span>
  </>;
  if (kind === 'outlook') return <>
    <strong>{title}</strong>
    <span className={s.table}>
      <span>지표</span><span>올해</span><span>내년</span>
      {[0,2].map(i => <span className={s.line} key={i}>
        <span>{rows[i][0]}</span><span>{rows[i][1]}</span><b>{rows[i+1][1]}</b>
      </span>)}
    </span>
  </>;
  if (kind === 'amounts' || kind === 'limits') {
    const values = rows.map(([,v]) => amountOf(v)?.amount ?? 0);
    const max = Math.max(...values);
    if (!max) return null;
    return <>
      <strong>{title}</strong>
      {rows.map(([label, value], i) => <span key={label} className={s.bar}>
        <span>{label}</span><b>{value}</b>
        <span aria-hidden><span style={{width: 100 * values[i] / max + '%'}}/></span>
      </span>)}
      {rows[0][0] === '지난해 연간' && <small>올해 누적액과 지난해 연간 실적 비교</small>}
    </>;
  }
  return <><strong>{title}</strong>{rows.map(([label, value]) =>
    <span className={s.pair} key={label}><span>{label}</span><b>{value}</b></span>)}</>;
}

// 지면 링크 안에 버튼을 중첩하지 않는다. 조작형 도해는 상세에서 제공한다.
export function PaperGraphic({ post }: { post: CmsLens }) {
  const letter = post.lenses?.find(f => f.format === 'letter' || f.label === '레터');
  const panel = letter?.panels?.find(p => p.slot === 'intro');
  if (!panel) return null;
  return <span className={s.graphic} data-paper-panel={panel.kind}><Preview {...panel}/></span>;
}
