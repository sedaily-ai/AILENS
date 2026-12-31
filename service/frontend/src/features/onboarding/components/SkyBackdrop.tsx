// 홈 배경 하늘(2026-12-16) — 투표 질문 1에서 고른 시간대(<html data-sky>)에 따라 사이트 배경과 '빛'이 천천히 바뀐다.
// 하늘은 여러 겹이다: 그라데이션(위는 짙고 아래는 밝고 따뜻하게, oklab 보간) / 지평선 글로우 / 색 덩이·물결 띠 / 해·달 빛 / 구름·별 / 필름 그레인. 화면에 고정(fixed)이라 스크롤해도 유지되고, 고르기 전에는 지금 홈 배경(#f3f2ee)과 같다.
// 빛 색(--sky-shadow·rim·wash), 제목 잉크(--sky-ink), 선택 포인트(--sky-accent)도 같은 변수라 투표 카드가 같은 빛 아래 놓인다(MomentPicker가 읽는다).
// 변수는 html에 둔다(자식이 상속). 전환은 등록 속성(@property)이라 색이 부드럽게 섞인다. 보라색 없이 파랑·살구·코랄만 쓰고, 움직임 줄이기 설정이면 전환·움직임이 없다.
// data-sky는 MomentPicker가 정한다(고른 장면, 없으면 이 기기에 저장된 장면).
import { SkySync } from './SkySync';

const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .6 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>\")";

const CSS = `
  @property --sky-a      { syntax: '<color>'; inherits: true; initial-value: #f3f2ee; }
  @property --sky-m      { syntax: '<color>'; inherits: true; initial-value: #f3f2ee; }
  @property --sky-b      { syntax: '<color>'; inherits: true; initial-value: #f3f2ee; }
  @property --sky-orb    { syntax: '<color>'; inherits: true; initial-value: rgba(255,255,255,0); }
  @property --sky-ox     { syntax: '<percentage>'; inherits: true; initial-value: 50%; }
  @property --sky-oy     { syntax: '<percentage>'; inherits: true; initial-value: -10%; }
  @property --sky-st     { syntax: '<number>'; inherits: true; initial-value: 0; }
  @property --sky-cl     { syntax: '<number>'; inherits: true; initial-value: 0; }
  @property --sky-gr     { syntax: '<number>'; inherits: true; initial-value: 0; }
  @property --sky-h      { syntax: '<color>'; inherits: true; initial-value: rgba(255,255,255,0); }
  @property --sky-p1     { syntax: '<color>'; inherits: true; initial-value: rgba(255,255,255,0); }
  @property --sky-p2     { syntax: '<color>'; inherits: true; initial-value: rgba(255,255,255,0); }
  @property --sky-p3     { syntax: '<color>'; inherits: true; initial-value: rgba(255,255,255,0); }
  @property --sky-shadow { syntax: '<color>'; inherits: true; initial-value: rgba(0,0,0,0); }
  @property --sky-rim    { syntax: '<color>'; inherits: true; initial-value: rgba(255,255,255,0); }
  @property --sky-wash   { syntax: '<color>'; inherits: true; initial-value: rgba(255,255,255,0); }
  @property --sky-ink    { syntax: '<color>'; inherits: true; initial-value: #111111; }
  @property --sky-accent { syntax: '<color>'; inherits: true; initial-value: #5b8def; }
  html { transition: --sky-a 1.8s ease, --sky-m 1.8s ease, --sky-b 1.8s ease, --sky-orb 1.8s ease, --sky-ox 2s cubic-bezier(.4,.1,.2,1), --sky-oy 2s cubic-bezier(.4,.1,.2,1),
    --sky-h 2s ease, --sky-p1 2s ease, --sky-p2 2s ease, --sky-p3 2s ease, --sky-st 1.8s ease, --sky-cl 1.8s ease, --sky-gr 1.8s ease, --sky-shadow 1.8s ease, --sky-rim 1.8s ease, --sky-wash 1.8s ease, --sky-ink 1.4s ease, --sky-accent 1.4s ease; }
  html[data-sky='walk'] {
    --sky-p1: #ffd9a8; --sky-p2: #ffe6c4; --sky-p3: #cfe2fb; --sky-a: #a7c7ee; --sky-m: #f3e8de; --sky-b: #ffe2c4; --sky-h: rgba(255,201,143,.6); --sky-orb: rgba(255,208,140,.7); --sky-ox: 20%; --sky-oy: 6%; --sky-cl: .6; --sky-gr: .07;
    --sky-shadow: rgba(232,160,90,.5); --sky-rim: rgba(255,255,255,.95); --sky-wash: rgba(255,205,140,.35); --sky-ink: #1c2a3d; --sky-accent: #4a7fe6; }
  html[data-sky='lunch'] {
    --sky-p1: #9fd0ff; --sky-p2: #d8f0ff; --sky-p3: #f4fbff; --sky-a: #8fc3f4; --sky-m: #cfe6fb; --sky-b: #eaf5ff; --sky-h: rgba(255,255,255,.65); --sky-orb: rgba(255,238,160,.85); --sky-ox: 50%; --sky-oy: -4%; --sky-cl: .75; --sky-gr: .06;
    --sky-shadow: rgba(80,150,230,.4); --sky-rim: rgba(255,255,255,.95); --sky-wash: rgba(170,215,255,.3); --sky-ink: #14233a; --sky-accent: #3f84ee; }
  html[data-sky='commute-home'] {
    --sky-p1: #ffb09c; --sky-p2: #ffcb9c; --sky-p3: #f6b3c0; --sky-a: #f0a89c; --sky-m: #ffc9a4; --sky-b: #ffe3c2; --sky-h: rgba(255,179,107,.62); --sky-orb: rgba(255,170,120,.6); --sky-ox: 82%; --sky-oy: 8%; --sky-cl: .55; --sky-gr: .08;
    --sky-shadow: rgba(230,110,90,.5); --sky-rim: rgba(255,246,236,.95); --sky-wash: rgba(255,150,120,.3); --sky-ink: #3a2420; --sky-accent: #e0694f; }
  html[data-sky='bed'] {
    --sky-p1: #7f9bdc; --sky-p2: #5f7fd0; --sky-p3: #b9ccf2; --sky-a: #7a94cc; --sky-m: #a9bbe3; --sky-b: #d9e4f4; --sky-h: rgba(185,224,234,.65); --sky-orb: rgba(255,244,214,.5); --sky-ox: 78%; --sky-oy: 4%; --sky-st: .6; --sky-cl: .22; --sky-gr: .09;
    --sky-shadow: rgba(60,80,150,.5); --sky-rim: rgba(220,232,255,.9); --sky-wash: rgba(110,140,210,.34); --sky-ink: #1d2640; --sky-accent: #5a7fe0; }

  /* 홈은 실제 시각을 따르므로 밤을 밤답게 짙은 남색으로 칠한다. 다른 화면의 'bed'는 글자가 하늘 위에 놓여 밝은 색을 그대로 쓴다. */
  html[data-sky='bed']:has(.sky-clock) {
    --sky-p1: #2c4a86; --sky-p2: #1f3a72; --sky-p3: #3d5f9c; --sky-a: #0b1733; --sky-m: #182c58; --sky-b: #34508a; --sky-h: rgba(96,132,190,.4); --sky-orb: rgba(255,240,200,.34); --sky-ox: 94%; --sky-oy: 14%; --sky-st: 1; --sky-cl: .07; }

  .sky { position: fixed; inset: 0; z-index: -1; pointer-events: none; overflow: hidden; }
  /* 기사 상세 등: 시간대를 고르기 전에는 그 화면의 원래 배경 그대로, 고르면 하늘이 나타나고 바탕·본문 상자가 같은 톤으로 바뀐다(.sky-shell 바깥 바탕, .sky-panel 본문 유리판). */
  .sky-detail { opacity: 0; transition: opacity 1.4s ease; }
  html[data-sky] .sky-detail { opacity: 1; }
  html[data-sky] .sky-shell { background: transparent; }
  html[data-sky] .sky-panel { margin-top: 12px; padding-bottom: 28px !important; border-radius: 18px; background: rgba(255,255,255,.7); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); box-shadow: 0 24px 44px -32px var(--sky-shadow); }
  .sky-grad { position: absolute; inset: 0; background: linear-gradient(180deg, var(--sky-a) 0%, var(--sky-m) 38%, var(--sky-b) 78%); }
  /* 지평선 글로우 — 아래쪽에 번지는 빛 한 줄(노을은 주황, 낮은 안개 흰빛, 밤은 옅은 청록). 하늘을 그림처럼 보이게 한다. */
  .sky-horizon { position: absolute; left: 0; right: 0; bottom: 0; height: 58%; background: radial-gradient(130% 100% at 50% 100%, var(--sky-h) 0%, rgba(255,255,255,0) 72%); }
  /* oklab 보간 — 기본 보간(sRGB)은 중간이 어둡고 탁해진다. var()가 든 선언은 폴백이 안 되므로 @supports로 감싼다. */
  @supports (background: linear-gradient(in oklab, red, blue)) {
    .sky-grad { background: linear-gradient(in oklab 180deg, var(--sky-a) 0%, var(--sky-m) 38%, var(--sky-b) 78%); }
    .sky-ribbon.r1 { background: linear-gradient(in oklab 90deg, rgba(255,255,255,0) 0%, var(--sky-p1) 26%, var(--sky-p2) 58%, var(--sky-p3) 84%, rgba(255,255,255,0) 100%); }
    .sky-ribbon.r2 { background: linear-gradient(in oklab 90deg, rgba(255,255,255,0) 0%, var(--sky-p3) 22%, var(--sky-p1) 54%, var(--sky-p2) 82%, rgba(255,255,255,0) 100%); }
  }
  /* 메시 그라데이션 — 크게 번진 색 덩이 셋이 천천히 떠다니며 하늘색을 섞는다(Pinterest 참고: 그레인 얹은 부드러운 색 번짐). */
  .sky-blob { position: absolute; width: 58vmax; height: 58vmax; border-radius: 50%; filter: blur(70px); opacity: .36; will-change: transform; animation: sky-float 46s ease-in-out infinite alternate; }
  .sky-blob.b1 { left: -14%; top: -22%; background: var(--sky-p1); }
  .sky-blob.b2 { right: -20%; top: 2%; background: var(--sky-p2); animation-duration: 58s; animation-delay: -20s; }
  .sky-blob.b3 { left: 22%; top: 28%; width: 44vmax; height: 44vmax; background: var(--sky-p3); animation-duration: 52s; animation-delay: -34s; }
  /* 물결 띠 — 길게 늘인 색 띠 둘이 서로 가로지르며 일렁인다(색이 흘러 '재생되는' 느낌). 시간대를 고를 때마다 한 번 크게 일렁인다(data-sky-pulse a/b 번갈아 바뀌며 애니메이션이 다시 시작됨). */
  .sky-ribbon { position: absolute; left: -12vw; width: 124vw; height: 28vh; border-radius: 50%; filter: blur(38px); will-change: transform; }
  .sky-ribbon.r1 { top: 14vh; opacity: .45; background: linear-gradient(90deg, rgba(255,255,255,0) 0%, var(--sky-p1) 26%, var(--sky-p2) 58%, var(--sky-p3) 84%, rgba(255,255,255,0) 100%); transform: rotate(-18deg); animation: sky-sway1 26s ease-in-out infinite alternate; }
  .sky-ribbon.r2 { top: 52vh; opacity: .4; background: linear-gradient(90deg, rgba(255,255,255,0) 0%, var(--sky-p3) 22%, var(--sky-p1) 54%, var(--sky-p2) 82%, rgba(255,255,255,0) 100%); transform: rotate(14deg); animation: sky-sway2 34s ease-in-out infinite alternate; }
  html[data-sky-pulse='a'] .sky-ribbon { animation-name: var(--sway), sky-surge-a; animation-duration: var(--swd), 1.4s; animation-iteration-count: infinite, 1; animation-direction: alternate, normal; }
  html[data-sky-pulse='b'] .sky-ribbon { animation-name: var(--sway), sky-surge-b; animation-duration: var(--swd), 1.4s; animation-iteration-count: infinite, 1; animation-direction: alternate, normal; }
  .sky-ribbon.r1 { --sway: sky-sway1; --swd: 26s; } .sky-ribbon.r2 { --sway: sky-sway2; --swd: 34s; }
  .sky-orb  { position: absolute; inset: 0; background: radial-gradient(circle at var(--sky-ox) var(--sky-oy), var(--sky-orb) 0, rgba(255,255,255,0) 36%); animation: sky-breathe 7s ease-in-out infinite alternate; transform-origin: var(--sky-ox) var(--sky-oy); }
  .sky-cloud { position: absolute; left: -40vw; width: 46vw; max-width: 620px; height: 150px; border-radius: 50%; opacity: var(--sky-cl); will-change: transform;
    background: radial-gradient(closest-side, rgba(255,255,255,.95), rgba(255,255,255,0)); animation: sky-drift 140s linear infinite; }
  .sky-cloud.c1 { top: 7%; }
  .sky-cloud.c2 { top: 21%; width: 36vw; height: 110px; animation-duration: 190s; animation-delay: -70s; }
  .sky-cloud.c3 { top: 34%; width: 52vw; height: 130px; animation-duration: 230s; animation-delay: -150s; }
  .sky-star { position: absolute; inset: 0; opacity: var(--sky-st); }
  .sky-star i { position: absolute; inset: 0; animation: sky-twinkle 3.6s ease-in-out infinite alternate; }
  .sky-star i.s1 { background-image:
      radial-gradient(1.4px 1.4px at 8% 12%, #fff 50%, transparent 52%), radial-gradient(1px 1px at 29% 8%, #fff 50%, transparent 52%),
      radial-gradient(1.6px 1.6px at 55% 10%, #fff 50%, transparent 52%), radial-gradient(1px 1px at 72% 16%, #fff 50%, transparent 52%),
      radial-gradient(1.4px 1.4px at 92% 26%, #fff 50%, transparent 52%); }
  .sky-star i.s2 { animation-duration: 5.2s; animation-delay: -1.8s; background-image:
      radial-gradient(1px 1px at 17% 30%, #fff 50%, transparent 52%), radial-gradient(1.6px 1.6px at 41% 22%, #fff 50%, transparent 52%),
      radial-gradient(1px 1px at 63% 34%, #fff 50%, transparent 52%), radial-gradient(1px 1px at 84% 6%, #fff 50%, transparent 52%),
      radial-gradient(1.4px 1.4px at 35% 44%, #fff 50%, transparent 52%); }
  /* 홈은 지면이 가운데를 덮으므로 별 무늬를 작게 반복해 양옆에도 별이 보이게 한다. */
  .sky-clock .sky-star i.s1 { background-size: 330px 410px; }
  .sky-clock .sky-star i.s2 { background-size: 430px 530px; }
  /* ── 홈(clock): 해와 달 ── 색과 자리는 SkySync가 1분마다 조금씩 옮긴다. 지면 양옆 여백(--edge)의 가운데를 따라 오르내린다. */
  html:has(.sky-clock) { transition-duration: 3s; }
  html[data-sky-start], html[data-sky-start] .sky-body { transition: none; }
  .sky-clock { --edge: max((100vw - 1232px) / 2, 24px); opacity: 0; transition: opacity 1.6s ease; }
  html[data-sky] .sky-clock { opacity: 1; }
  .sky-clock .sky-orb { display: none; }
  /* 여백이 좁아 떠다니는 색이 크게 보인다. 밝기가 출렁이지 않게 옅게 둔다. */
  .sky-clock .sky-blob { opacity: .16; }
  .sky-clock .sky-ribbon { opacity: .14; }
  .sky-body { position: absolute; left: 0; top: 0; width: 0; height: 0; transition: transform 3s linear, opacity 3s ease; will-change: transform; }
  .sky-sun { opacity: var(--sun-on, 0); transform: translate(calc(50vw + var(--sun-x, -1) * (50vw - var(--edge) / 2)), calc((1 - var(--sun-y, 0)) * (100vh + 40px) + var(--sun-y, 0) * 210px)); }
  .sky-moon { opacity: var(--moon-on, 0); transform: translate(calc(50vw + var(--moon-x, -1) * (50vw - var(--edge) / 2)), calc((1 - var(--moon-y, 0)) * (100vh + 40px) + var(--moon-y, 0) * 210px)); }
  .sky-body::before, .sky-body i { content: ''; position: absolute; border-radius: 50%; translate: -50% -50%; }
  .sky-body i { width: clamp(30px, var(--edge) * .5, 84px); aspect-ratio: 1; }
  /* 또렷한 원이 아니라 옅은 구름 뒤에서 비치는 빛처럼 번지게 한다. */
  .sky-body i { filter: blur(clamp(5px, var(--edge) * .07, 11px)); opacity: .72; }
  .sky-body::before { width: clamp(150px, var(--edge) * 3.4, 560px); aspect-ratio: 1; }
  /* 낮게 뜬 해는 붉고, 높이 오르면 밝은 노랑이 된다. */
  .sky-sun { --sun: color-mix(in oklab, #ff8a4c, #ffd75e calc(min(var(--sun-y, 0) * 1.6, 1) * 100%)); }
  .sky-sun i { background: radial-gradient(circle at 42% 38%, color-mix(in oklab, var(--sun), white 55%), var(--sun) 72%); box-shadow: 0 0 26px color-mix(in srgb, var(--sun) 70%, transparent); }
  /* 푸른 하늘 위의 노란 빛은 연두로 보여, 높이 오를수록 흰빛으로 바꾼다. */
  .sky-sun::before { --glow: color-mix(in oklab, var(--sun), #fffaf0 calc(var(--sun-y, 0) * 85%)); background: radial-gradient(closest-side, color-mix(in srgb, var(--glow) 55%, transparent), color-mix(in srgb, var(--glow) 0%, transparent)); }
  .sky-moon i { background:
      radial-gradient(circle at 66% 32%, #d9d2b8 0 9%, transparent 10%), radial-gradient(circle at 36% 62%, #ded7bf 0 13%, transparent 14%), radial-gradient(circle at 66% 70%, #ded7bf 0 7%, transparent 8%),
      radial-gradient(circle at 40% 36%, #fffdf2, #efe8cf 78%); box-shadow: 0 0 22px rgba(255,246,214,.55); }
  .sky-moon::before { background: radial-gradient(closest-side, rgba(214,226,255,.34), transparent); }
  .sky-grain { position: absolute; inset: 0; opacity: var(--sky-gr); mix-blend-mode: multiply; background-image: ${GRAIN}; background-size: 160px 160px; }
  @keyframes sky-sway1 { 0% { transform: translate(-7vw, 4vh) rotate(-23deg) scaleY(.88); } 50% { transform: translate(3vw, -4vh) rotate(-12deg) scaleY(1.22); } 100% { transform: translate(9vw, 7vh) rotate(-20deg) scaleY(.96); } }
  @keyframes sky-sway2 { 0% { transform: translate(8vw, -3vh) rotate(16deg) scaleY(1.1); } 50% { transform: translate(-4vw, 5vh) rotate(9deg) scaleY(.85); } 100% { transform: translate(-9vw, -5vh) rotate(18deg) scaleY(1.2); } }
  @keyframes sky-surge-a { 0% { scale: 1; opacity: .45; } 35% { scale: 1.22 1.5; opacity: .75; } 100% { scale: 1; opacity: .45; } }
  @keyframes sky-surge-b { 0% { scale: 1; opacity: .45; } 35% { scale: 1.22 1.5; opacity: .75; } 100% { scale: 1; opacity: .45; } }
  @keyframes sky-float   { from { transform: translate(0, 0) scale(1); } to { transform: translate(7vw, 5vh) scale(1.12); } }
  @keyframes sky-drift   { from { transform: translateX(0); } to { transform: translateX(190vw); } }
  @keyframes sky-breathe { from { transform: scale(1); opacity: .88; } to { transform: scale(1.07); opacity: 1; } }
  @keyframes sky-twinkle { from { opacity: .35; } to { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) {
    html { transition: none; }
    .sky-body { transition: none; }
    .sky-orb, .sky-cloud, .sky-star i, .sky-blob, .sky-ribbon { animation: none !important; }
  }
`;

// detail = 기사 상세 등 다른 화면용. 시간대를 고르기 전에는 보이지 않고(그 화면의 원래 배경), 고르면 같은 하늘이 천천히 나타난다.
// clock = 홈용. 고른 시간대 대신 실제 시각에 맞춰 색이 조금씩 섞이고 해와 달이 왼쪽에서 떠 오른쪽으로 진다.
export function SkyBackdrop({ detail, clock }: { detail?: boolean; clock?: boolean } = {}) {
  return (
    <div className={`sky${detail ? ' sky-detail' : ''}${clock ? ' sky-clock' : ''}`} aria-hidden>
      <SkySync clock={clock} />
      <style>{CSS}</style>
      <div className="sky-grad" />
      <div className="sky-horizon" />
      <div className="sky-blob b1" />
      <div className="sky-blob b2" />
      <div className="sky-blob b3" />
      <div className="sky-ribbon r1" />
      <div className="sky-ribbon r2" />
      <div className="sky-orb" />
      {clock && <><div className="sky-body sky-sun"><i /></div><div className="sky-body sky-moon"><i /></div></>}
      <div className="sky-cloud c1" />
      <div className="sky-cloud c2" />
      <div className="sky-cloud c3" />
      <div className="sky-star"><i className="s1" /><i className="s2" /></div>
      <div className="sky-grain" />
    </div>
  );
}
