'use client';

import { GlanceArt } from './GlanceArt';
import { GlanceOption, GLANCE_OPTION_CSS } from './GlanceOption';
import { MomentClock } from './MomentViews';
import { PeopleDots } from './MomentViews';
import { GLANCES, MOMENTS } from '../lib/moments';
import type { Shares } from '../lib/distribution';

// 대화 화면에서 홈 투표판의 그림(하루 시계, 형태 카드)을 그대로 다시 보여 주는 읽기 전용 조각이다.
// 값은 홈이 넘긴 비율(MOMENTS·GLANCES 순서의 숫자 4개)로 다시 만든다.
const zeroGlance = Object.fromEntries(GLANCES.map((g) => [g.id, 0])) as Shares['glance'];

export function MomentRecap({ activeIndex, values, total, onPick }: { activeIndex: number; values: number[]; total: number; /** 다른 시간대를 눌러 다시 고른다(순서 번호). */ onPick?: (index: number) => void }) {
  const situation = Object.fromEntries(MOMENTS.map((m, i) => [m.id, values[i] ?? 0])) as Shares['situation'];
  const active = MOMENTS[activeIndex];
  if (!active) return null;
  return (
    <div className="vr">
      <MomentClock pickM={active.id} onPick={(id) => onPick?.(MOMENTS.findIndex((x) => x.id === id))} dist={{ shares: { situation, glance: zeroGlance }, total }} compact />
    </div>
  );
}

export function GlanceRecap({ activeIndex, values, total, onPick }: { activeIndex: number; values: number[]; total: number; /** 다른 형태를 눌러 다시 고른다(순서 번호). */ onPick?: (index: number) => void }) {
  const active = GLANCES[activeIndex];
  if (!active) return null;
  return (
    <div className="vr mpk-fq" style={{ ['--stage' as string]: '#e8eef9' }}>
      <style>{GLANCE_OPTION_CSS}</style>
      <ul className="mpk-list">
        {GLANCES.map((g, i) => (
          <GlanceOption key={g.id} on={g.id === active.id} tone={g.id} art={<GlanceArt id={g.id} size={56} />} title={g.label} pct={values[i]} onPick={() => onPick?.(i)} />
        ))}
      </ul>
      <div className="mpk-fq-people">
        <PeopleDots pct={values[activeIndex]} />
        <p className="mpk-fq-cap">
          <b>{values[activeIndex]}%</b> · {total}명 중 같은 형태를 골라요
        </p>
      </div>
    </div>
  );
}
