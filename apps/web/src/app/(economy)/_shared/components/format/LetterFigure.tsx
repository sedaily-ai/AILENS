import { useState, type ReactNode } from 'react';
import { Quote, Layers, ChartNoAxesColumn, CalendarDays, Columns2, Footprints, Hash } from 'lucide-react';
import type { LetterVisual } from '@/shared/lib/api/cmsPostTypes';
import { plainMarks } from '@/shared/lib/content/plainMarks';
import { datePrefix, percent, quantity, visualLabel } from './letterVisual';
import styles from './LetterFigure.module.css';

const icons = { topics: Layers, quote: Quote, context: Hash, bars: ChartNoAxesColumn, timeline: CalendarDays, compare: Columns2, steps: Footprints, metric: Hash };

// 원문 문장은 한 번만 렌더링한다. 수치의 조건과 발언 주체가 같은 줄에 남는다.
export function renderEvidenceLine({ visual, line, render }: {
  visual: LetterVisual; line: string; render: (value: string) => ReactNode;
}) {
  const target = visual.items.join('·');
  const offset = line.indexOf(target);
  if (offset < 0) return render(line);
  const Icon = icons[visual.kind];
  return <span className={styles.evidence} data-kind={visual.kind}>
    <Icon size={19} aria-hidden />
    {render(line.slice(0, offset))}
    {visual.kind === 'topics' ? <span className={styles.chips}>
      {visual.items.map(item => <strong key={item}>{render(item)}</strong>)}
    </span> : <strong>{render(target)}</strong>}
    {render(line.slice(offset + target.length))}
  </span>;
}

function ShapeComparison({ items }: { items: string[] }) {
  const [active, setActive] = useState(0);
  return <figure className={styles.figure}>
    <figcaption><Columns2 size={17} aria-hidden />모양에 따른 가장자리 차이</figcaption>
    <div className={styles.switches}>
      {items.map((item, index) => <button type="button" key={item}
        aria-pressed={index === active} onClick={() => setActive(index)}>{item}</button>)}
    </div>
    <div className={styles.substrate} data-round={active === 0} aria-hidden />
    <small>형태를 비교하는 개념도입니다. 실제 크기와 칩 수량은 표시하지 않습니다.</small>
  </figure>;
}

export function LetterFigure({ visual: raw }: { visual: LetterVisual }) {
  const visual = plainMarks(raw);
  const { kind, items } = visual;
  if (kind === 'compare' && /^(둥근|원형) 웨이퍼 대신 사각형? 패널$/.test(items.join(' 대신 ')) &&
      visual.anchor.includes(items.join(' 대신 '))) return <ShapeComparison items={items} />;
  const Icon = icons[kind];
  return (
    <figure className={styles.figure} data-kind={kind}>
      <figcaption><Icon size={17} aria-hidden />{kind === 'timeline' && visual.subject ? visual.subject + ' 추이' : visualLabel[kind]}</figcaption>
      <div className={styles.rows}>
        {items.map((item, i) => {
          if (kind === 'bars') {
            const match = item.match(percent);
            if (!match) return null;
            return <div className={styles.bar} key={item}>
              <span>{match[1]}</span><strong>{match[2]}%</strong>
              <div aria-hidden><div style={{ width: Number(match[2]) + '%' }} /></div>
            </div>;
          }
          if (kind === 'metric' || kind === 'timeline') {
            const match = item.match(kind === 'metric' ? quantity : datePrefix);
            if (!match) return null;
            const start = match.index ?? 0;
            return <div key={item}>
              {item.slice(0, start)}<strong>{match[0]}</strong>{item.slice(start + match[0].length)}
            </div>;
          }
          return <div key={item}>{kind === 'steps' && <strong>{i + 1}</strong>}{item}</div>;
        })}
      </div>
    </figure>
  );
}
