/**
 * 도장 잉크 질감 필터 — 가장자리가 살짝 번지고 군데군데 잉크가 덜 묻은 점이 생긴다.
 * CSS에서 filter: url(#lens-ink)로 쓴다. 화면 어디에도 그려지지 않는 SVG라 한 페이지에 한 번만 둔다.
 */
export function InkFilter() {
  return <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
    <filter id="lens-ink" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="grain" />
      {/* 빨강 채널이 낮은 자리(약 25%)만 잉크가 비게 한다. */}
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  3.2 0 0 0 -0.62" result="speck" />
      <feComposite in="SourceGraphic" in2="speck" operator="in" result="inked" />
      <feTurbulence type="turbulence" baseFrequency="0.035" numOctaves="2" seed="2" result="warp" />
      <feDisplacementMap in="inked" in2="warp" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </svg>;
}
