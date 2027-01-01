'use client';

import { useId, useState } from 'react';
import { Building2, ChartNoAxesCombined, CircleDollarSign, House, KeyRound, Layers3 } from 'lucide-react';
import type { LetterPanel } from '@/shared/lib/api/cmsPostTypes';
import { Campus } from '../article/figures/Campus';
import { Signal } from '../article/figures/Signal';
import { plainMarks } from '@/shared/lib/content/plainMarks';
import { amountOf } from '@/shared/lib/content/letterPanel';
import s from './LetterPanelView.module.css';

function Wafer() {
  const [round, setRound] = useState(true);
  const uid = useId().replaceAll(':', '');
  const shape = round ? <circle cx="170" cy="121" r="102"/> : <rect x="68" y="19" width="204" height="204" rx="3"/>;
  return <>
    <div role="group" aria-label="기판 형태 선택" className={s.control}>
      {['둥근 웨이퍼', '사각 패널'].map((name, i) =>
        <button type="button" key={name} aria-pressed={round === (i === 0)} onClick={() => setRound(i === 0)}>{name}</button>)}
    </div>
    <svg viewBox="0 0 340 242" width="100%" aria-hidden="true">
      <defs>
        <clipPath id={uid+'edge'}>{shape}</clipPath>
        <linearGradient id={uid+'chip'} x2=".7" y2="1">
          <stop stopColor="#a7fff0"/><stop offset="1" stopColor="#3dccbc"/>
        </linearGradient>
        <pattern id={uid+'lost'} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="5" fill="#683d48"/><path d="M0 0V5" stroke="#ffb28c" strokeWidth="3"/>
        </pattern>
      </defs>
      <g fill="#071833" stroke="#7599cb" strokeWidth="3">{shape}</g>
      <g clipPath={'url(#'+uid+'edge)'}>
        {Array.from({length: 36}, (_, i) => {
          const x = 70 + (i%6)*34, y = 21 + Math.floor(i/6)*34;
          const complete = !round || Math.hypot(Math.abs(x+15-170)+15, Math.abs(y+15-121)+15) <= 102;
          return <g key={i} transform={'translate('+x+' '+y+')'}>
            <rect width="30" height="30" rx="2" fill={'url(#'+uid+(complete?'chip':'lost')+')'}/>
            {complete && <path d="M5 5H25V25H5ZM10 5V25M10 15H25M17 15V25" stroke="#246e79" opacity=".6" fill="none"/>}
          </g>;
        })}
      </g>
    </svg>
    <div className={s.key}><span>온전한 칩</span><span>경계에 걸린 부분</span></div>
    <div className={s.note} aria-live="polite">{round ? '곡선에 걸린 자리는 직사각형 칩을 온전히 담지 못합니다.' :
      '칩 크기와 간격을 유지하고 모서리까지 채운 모습입니다.'}</div>
    <small>배치 원리를 보여 주는 개념도입니다. 실제 생산량이나 수율을 나타내지 않습니다.</small>
  </>;
}

function Rent() {
  return <div className={s.rent}>
    {([[Building2, '물량', '빌릴 수 있는 집이 얼마나 있나'], [CircleDollarSign, '가격', '보증금과 월세는 얼마나 드나'],
      [KeyRound, '계약 형태', '전세에서 월세로 바뀌고 있나']] as const).map(([Icon, name, text]) =>
      <div key={name}><Icon aria-hidden size={24}/><strong>{name}</strong><span>{text}</span></div>)}
  </div>;
}

export function LetterPanelView({ panel: raw }: { panel: LetterPanel }) {
  const panel = plainMarks(raw);
  const { kind, rows } = panel;
  if (kind === 'signal') return <div data-panel={kind}><Signal/></div>;
  if (kind === 'campus') return <div data-panel={kind}><Campus generic/></div>;
  const value = (i: number) => amountOf(rows[i][1])?.amount ?? 0;
  const max = Math.max(...rows.map((_, i) => value(i)), 0);
  const Icon = kind === 'rent' ? House : kind === 'wafer' ? Layers3 : ChartNoAxesCombined;
  return <figure className={s.panel} data-panel={kind}>
    <figcaption><Icon size={20} aria-hidden/>{panel.title}</figcaption>
    {kind === 'wafer' && <Wafer/>}
    {kind === 'rent' && <Rent/>}
    {kind === 'conditions' && <dl className={s.conditions}>{rows.map(([label,phrase]) =>
      <div key={label}><dt>{label}</dt><dd>{phrase}</dd></div>)}</dl>}
    {kind === 'outlook' && <table className={s.forecast}>
      <thead><tr><th scope="col">지표</th><th scope="col">올해</th><th scope="col">내년</th></tr></thead>
      <tbody>{[0,2].map(i => <tr key={i}><th scope="row">{rows[i][0]}</th><td>{rows[i][1]}</td>
        <td>{value(i+1) > value(i) ? '↑ ' : value(i+1) < value(i) ? '↓ ' : ''}{rows[i+1][1]}</td></tr>)}</tbody>
    </table>}
    {kind === 'budget' && <div className={s.budget}>{rows.map(([label,v]) =>
      <div key={label}>{label}<strong>{v}</strong></div>)}</div>}
    {(kind === 'status' || kind === 'schedule') && <ol className={s.timeline}>{rows.map(([label,date],i) =>
      <li key={i}><span>{label}</span><strong>{date}</strong></li>)}</ol>}
    {(kind === 'amounts' || kind === 'limits') && rows.map(([label,v],i) =>
      <div key={i} className={s.row}><span>{label}</span><strong>{v}</strong>
        <div aria-hidden><i style={{width: (100*value(i)/max)+'%'}}/></div>
      </div>)}
    {kind === 'amounts' && rows[0][0] === '지난해 연간' && <small>올해 누적액과 지난해 전체를 비교했습니다. 두 기간의 길이가 다릅니다.</small>}
  </figure>;
}
