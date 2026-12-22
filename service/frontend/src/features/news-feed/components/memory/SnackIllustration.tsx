/** 포장지와 한 입 크기의 과자를 함께 그린 과자 지도 전용 삽화. */
function Pie() {
  return <>
    <path fill="#522a22" d="M-30-8v16a30 11 0 0 0 60 0V-8Z" />
    <path fill="#fff8de" d="M-30-4a30 11 0 0 0 60 0v7a30 11 0 0 1-60 0Z" />
    <ellipse cy="-8" rx="30" ry="12" fill="#8c462e" />
    <path d="M-24-9Q-18-16 2-16" fill="none" stroke="#c58254" strokeWidth="3" strokeLinecap="round" />
    <path d="M-16-8l6 2m2-6 8 3m6 2 6 2m-1-9 7 3" stroke="#632c23" strokeWidth="2" strokeLinecap="round" />
  </>;
}

function Chip() {
  return <>
    <path d="M-26 2Q-11-21 10-12Q26-5 25 11Q-1 23-26 2" fill="#ed9f22" />
    <path d="M-26 0Q-14-23 11-15Q25-10 25 8Q-1 17-26 0" fill="#ffdc69" stroke="#ffec96" strokeWidth="2" />
    <path d="M-16-4q16 8 32 3M-10-9q12 5 21 3" stroke="#f4b236" strokeWidth="2" fill="none" />
  </>;
}

function Stick() {
  return <>
    <path d="M-20 0q20-10 40 0" stroke="#dd7c25" fill="none" strokeWidth="13" strokeLinecap="round" />
    <path d="M-20-2q20-10 40 0" stroke="#ffdd85" fill="none" strokeWidth="11" strokeLinecap="round" />
    <path d="M-16-7v7m8-10v8m8-9v8m8-7v8m8-5v7" stroke="#eea044" strokeWidth="3" />
  </>;
}

function Packet({ chips }: { chips: boolean }) {
  const color = chips ? '#2053a0' : '#d63f26';
  return <>
    <g transform="rotate(7 78 68)">
      <path d="M31 10h94l-5 14q9 42 0 78l6 15H30l5-15q-9-36 0-78Z" fill={color} />
      <path d="M35 25Q79 37 120 25l4 10q-49 10-92 0Z" fill={chips ? '#76c5e7' : '#ffac39'} />
      <path d="M32 13h92M32 114h92" stroke="#fff" opacity=".44" strokeWidth="5" strokeDasharray="1 3" />
      <path d="M35 24q21 38 1 78Q25 63 35 24" fill="white" opacity=".14" />
      <path d="M120 24q-20 39 0 78 10-33 0-78" opacity=".14" />
      <path d="M34 92q48-44 88-10l-2 18q-39-16-85 5Z" fill={chips ? '#ffca3b' : '#ffe5a1'} />
      <g transform="rotate(-10 78 54)">
        <text x="78" y="58" textAnchor="middle" fill="white" fontSize="25" letterSpacing="-2" fontWeight="1000">{chips ? '감자칩' : '새우깡'}</text>
      </g>
      <g transform="translate(78 84) scale(.8) rotate(-14)">{chips ? <Chip /> : <Stick />}</g>
      <g transform="translate(96 91) scale(.6) rotate(24)">{chips ? <Chip /> : <Stick />}</g>
    </g>
    <g transform="translate(40 96) rotate(-22)">{chips ? <Chip /> : <Stick />}</g>
    <g transform="translate(54 110) rotate(10) scale(.87)">{chips ? <Chip /> : <Stick />}</g>
  </>;
}

export function SnackIllustration({ index }: { index: number }) {
  return <svg viewBox="0 0 160 136" aria-hidden="true" width="148" fontFamily="Pretendard, sans-serif">
    {index === 0 ? <>
      <g transform="rotate(-9 80 64)">
        <path fill="#a32730" d="M14 38l17-12h110v72l-17 11H14Z" />
        <path fill="#f77756" d="M14 38l17-12h110l-17 12Z" />
        <path fill="#e3433e" d="M14 38h110v71H14Z" />
        <path fill="#ffbd53" d="M14 83q54 28 110-7v33H14Z" />
        <path d="M20 44h98v59H20Z" fill="none" stroke="#fff4cf" strokeWidth="1.5" />
        <text x="69" y="72" fill="#fffae9" fontWeight="1000" fontSize="24" textAnchor="middle" letterSpacing="-2">초코파이</text>
        <path d="M49 80h40" stroke="#ffdd88" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform="translate(111 102) rotate(12) scale(1.18)"><Pie /></g>
    </> : index === 2 ? <>
      <g transform="rotate(12 80 70)">
        <path d="M41 50V30h85v20" fill="#f7a9c2" />
        <path d="M37 45h92v15H37Z" fill="#b4c9d8" />
        <path d="M37 45l15 14 23-14 25 15 29-15" fill="#fff" />
      </g>
      <g transform="rotate(-17 80 70)">
        <path d="M22 46h119v54H22Z" fill="#075356" />
        <path d="M15 39h119v54H15Z" fill="#009577" />
        <path d="M15 43h119M15 89h119" stroke="#9ae9af" strokeWidth="4" />
        <path d="M22 84l16-36h11L33 84M97 84l16-36h12l-16 36" fill="#08725a" />
        <text x="73" y="80" textAnchor="middle" fontSize="40" fontWeight="1000" fontStyle="italic" fill="#fff">GUM</text>
      </g>
      <g transform="translate(113 106) rotate(-12)">
        <rect x="-27" y="-9" width="56" height="19" rx="3" fill="#eb85ab" />
        <rect x="-27" y="-13" width="56" height="18" rx="3" fill="#ffc0d8" />
        <path d="M-18-8h38" stroke="#ffe3e9" strokeWidth="3" />
      </g>
    </> : <Packet chips={index === 3} />}
    <path d="M19 9q1 11 10 12-9 1-10 12-1-11-10-12 9-1 10-12M142 65q0 8 8 9-8 1-8 10-1-9-9-10 8-1 9-9" fill="#ef9a24" />
  </svg>;
}

export function CandyJar() {
  return <svg aria-hidden="true" viewBox="0 0 96 108" width="92">
    <ellipse cx="48" cy="100" rx="43" ry="6" fill="#754729" opacity=".16" />
    <path d="M24 16v8Q9 30 9 40v48q0 12 12 12h54q12 0 12-12V40q0-10-15-16v-8Z" fill="#d6f2e9" stroke="#80b2ac" strokeWidth="2" />
    <path d="M24 23h48M11 41h74M11 90h74" stroke="#a3d1cb" strokeWidth="3" />
    {[0,1,2,3,4,5,6,7,8].map(i =>
      <g key={i} transform={`translate(${26 + i%3*22} ${49 + Math.floor(i/3)*18}) rotate(${i*41})`}>
        <circle r="10" fill={['#f76c52','#ffbd30','#0e907e','#fb88a4'][i%4]} />
        <path d="M-9-1Q-2-5 0 0T9 1" stroke="#fff9da" strokeWidth="4" fill="none" />
      </g>
    )}
    <rect x="16" y="34" width="7" height="50" rx="4" fill="white" opacity=".62" />
    <rect x="17" y="8" width="62" height="12" rx="4" fill="#c24f31" />
    <path d="M21 11h54" stroke="#ff9c74" strokeWidth="3" />
  </svg>;
}
