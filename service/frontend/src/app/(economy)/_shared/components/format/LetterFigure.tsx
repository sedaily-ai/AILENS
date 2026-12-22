import { ChartNoAxesColumn, CalendarDays, Columns2, Footprints, Hash } from 'lucide-react';
import type { LetterVisual } from '@/shared/lib/api/cmsPostTypes';
import { datePrefix, percent, quantity, visualLabel } from './letterVisual';
import styles from './LetterFigure.module.css';

const icons = { bars: ChartNoAxesColumn, timeline: CalendarDays, compare: Columns2, steps: Footprints, metric: Hash };

export function LetterFigure({ visual }: { visual: LetterVisual }) {
  const { kind, items } = visual;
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
