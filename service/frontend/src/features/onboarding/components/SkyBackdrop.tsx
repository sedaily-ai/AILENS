// 홈 배경 하늘(2026-12-16) — 투표 질문 1에서 고른 시간대(<html data-sky>)에 따라 사이트 배경이 천천히 바뀐다.
// 세 겹이다: 하늘 그라데이션 / 해·달 빛 / 별. 화면에 고정(fixed)이라 스크롤해도 유지되고, 고르기 전에는 지금 홈 배경(#f3f2ee)과 같다.
// 색만 바꾼다. 카드·그림·지면·헤더는 그대로다. 보라색 없이 파랑·살구·코랄만 쓰고, 움직임 줄이기 설정이면 전환 없이 바로 바뀐다.
// data-sky는 MomentPicker가 정한다(고른 장면, 없으면 이 기기에 저장된 장면).
const CSS = `
  @property --sky-a   { syntax: '<color>'; inherits: true; initial-value: #f3f2ee; }
  @property --sky-b   { syntax: '<color>'; inherits: true; initial-value: #f3f2ee; }
  @property --sky-orb { syntax: '<color>'; inherits: true; initial-value: rgba(255,255,255,0); }
  @property --sky-ox  { syntax: '<percentage>'; inherits: true; initial-value: 50%; }
  @property --sky-oy  { syntax: '<percentage>'; inherits: true; initial-value: -10%; }
  @property --sky-st  { syntax: '<number>'; inherits: true; initial-value: 0; }
  .sky { --sky-a: #f3f2ee; --sky-b: #f3f2ee; --sky-orb: rgba(255,255,255,0); --sky-ox: 50%; --sky-oy: -10%; --sky-st: 0; position: fixed; inset: 0; z-index: -1; pointer-events: none;
    transition: --sky-a 1.6s ease, --sky-b 1.6s ease, --sky-orb 1.6s ease, --sky-ox 1.8s cubic-bezier(.4,.1,.2,1), --sky-oy 1.8s cubic-bezier(.4,.1,.2,1), --sky-st 1.6s ease; }
  html[data-sky='walk'] .sky         { --sky-a: #dcecff; --sky-b: #fff1e0; --sky-orb: rgba(255,214,150,.75); --sky-ox: 20%; --sky-oy: 6%; }
  html[data-sky='lunch'] .sky        { --sky-a: #d8ecff; --sky-b: #f4faff; --sky-orb: rgba(255,240,170,.8);  --sky-ox: 50%; --sky-oy: -4%; }
  html[data-sky='commute-home'] .sky { --sky-a: #ffd9cc; --sky-b: #fff0dd; --sky-orb: rgba(255,170,120,.7);  --sky-ox: 82%; --sky-oy: 8%; }
  html[data-sky='bed'] .sky          { --sky-a: #cdd8ee; --sky-b: #eef1f8; --sky-orb: rgba(255,244,205,.9);  --sky-ox: 78%; --sky-oy: 4%; --sky-st: .35; }
  .sky-grad { position: absolute; inset: 0; background: linear-gradient(180deg, var(--sky-a) 0%, var(--sky-b) 70%); }
  .sky-orb  { position: absolute; inset: 0; background: radial-gradient(circle at var(--sky-ox) var(--sky-oy), var(--sky-orb) 0, rgba(255,255,255,0) 42%); }
  .sky-star { position: absolute; inset: 0; opacity: var(--sky-st);
    background-image:
      radial-gradient(1.4px 1.4px at 8% 12%, #fff 50%, transparent 52%), radial-gradient(1px 1px at 17% 30%, #fff 50%, transparent 52%),
      radial-gradient(1.6px 1.6px at 29% 8%, #fff 50%, transparent 52%), radial-gradient(1px 1px at 41% 22%, #fff 50%, transparent 52%),
      radial-gradient(1.4px 1.4px at 55% 10%, #fff 50%, transparent 52%), radial-gradient(1px 1px at 63% 34%, #fff 50%, transparent 52%),
      radial-gradient(1.6px 1.6px at 72% 16%, #fff 50%, transparent 52%), radial-gradient(1px 1px at 84% 6%, #fff 50%, transparent 52%),
      radial-gradient(1.4px 1.4px at 92% 26%, #fff 50%, transparent 52%), radial-gradient(1px 1px at 35% 44%, #fff 50%, transparent 52%); }
  @media (prefers-reduced-motion: reduce) { .sky { transition: none; } }
`;

export function SkyBackdrop() {
  return (
    <div className="sky" aria-hidden>
      <style>{CSS}</style>
      <div className="sky-grad" />
      <div className="sky-orb" />
      <div className="sky-star" />
    </div>
  );
}
