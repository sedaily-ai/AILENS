import s from './christmas.module.css';

/** 네 가지 잉크와 망점으로 그린 겨울 나들이 삽화. */
export function WinterLunch() {
  return <svg className={s.lunch} viewBox="0 0 360 226" aria-hidden="true" fill="#193440">
    <defs>
      <pattern id="lunch-dots" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
        <circle r="1.15" cx="2" cy="2"/>
      </pattern>
      <pattern id="lunch-rim" width="16" height="12" patternUnits="userSpaceOnUse">
        <path d="M0 11V1h13v7H6V5h4M3 4v7h13" fill="none" stroke="#fff4d9" strokeWidth="1.6"/>
      </pattern>
    </defs>
    <circle cx="87" cy="82" r="55" fill="#efae39"/>
    <circle cx="87" cy="82" r="55" fill="url(#lunch-dots)" opacity=".21"/>
    <path fill="#79a29a" d="M6 126Q33 96 54 103L93 78Q117 60 131 71L161 91L180 83L224 124Z"/>
    <path fill="#fff3da" d="M70 94l29-22 13-4 13 1 37 23-40-15 2 7-16-9-23 17 8-10z"/>
    <path d="M108 69h8l-2-21h-4zm-3-24h14v5h-14zm2-3h10v-4h-10zm4-22h2v19h-2zM19 116V94h11v13h7V87h9v8h8v13h8V98h19v21zm111 2V89h11v10h7v-7h11v-6h8v17h11v17z"/>
    <ellipse cx="176" cy="193" rx="168" ry="14" fill="url(#lunch-dots)" opacity=".46"/>
    <g stroke="#193440" strokeWidth="2" strokeLinejoin="round" transform="rotate(-5 85 145)">
      <path fill="#fff5db" d="M18 159l4-45q1-12 15-12h93q17 0 21 10l8 37-1 20-137 1Z"/>
      <path fill="#237e79" d="M18 147h141v21H18z"/>
      <path fill="#df4a30" stroke="none" d="M20 140h135v4H20zM24 110q2-7 15-7h96l11 7Z"/>
      <path d="M23 115h79v20H21zm87 0h35l6 20h-41z"/>
      <path stroke="#fff1d3" d="M40 116v19m17-19v19m17-19v19m16-19v19m36-19v19"/>
      <path stroke="#72aba6" strokeWidth="4" d="M32 117l-6 11m42-11-6 11m21-10-6 11m43-12-6 11"/>
      <path fill="#fff0cb" d="M102 161h57v6h-57zm-22-23h14v27H80z"/>
      <path d="M87 139v25m16-50v47"/>
      {[40,112].map(x => <g key={x}><circle cx={x} cy="167" r="12"/><circle cx={x} cy="167" r="5" fill="#e7d6ac"/></g>)}
      <circle cx="149" cy="153" r="4" fill="#ffcf53"/>
    </g>
    <g stroke="#193440" strokeWidth="2.6" strokeLinejoin="round">
      <path d="M196 190v13q34 12 71 0v-13" fill="#e15032"/>
      <path d="M133 132Q145 203 231 201Q311 200 329 132Z" fill="#fff3d9"/>
      <path d="M139 146Q229 183 323 146Q309 182 277 192Q192 213 148 166Z" fill="#cc4029" stroke="none"/>
      <path fill="url(#lunch-rim)" stroke="none" d="M147 157Q231 185 316 157L308 169Q230 195 154 169Z"/>
      <ellipse cx="231" cy="130" rx="99" ry="29" fill="#fff4d9"/>
      <ellipse cx="231" cy="131" rx="90" ry="22" fill="#edb13f"/>
      <path fill="#44271c" d="M149 136q-8-12 18-16 1-12 20-9 16-10 34-6 9-7 27 0 24-2 32 9 26 1 31 19-18 14-40 12-62 15-122-9Z"/>
    </g>
    <g fill="#af6737">{[[178,121],[207,115],[265,121],[286,128],[189,133],[231,140],[247,110],[162,129],[260,137]].map(([x,y]) =>
      <rect key={x} x={x} y={y} width="8" height="6" rx="1" transform={`rotate(${x} ${x} ${y})`}/>)}</g>
    <g fill="none" strokeLinecap="round">
      <path d="M207 60L338 13M207 66L348 29" stroke="#193440" strokeWidth="6"/>
      <path d="M207 59L338 12M207 65L348 28" stroke="#e3492c" strokeWidth="3.5"/>
      {[0,6,12,18,24].map((x,i) => <path key={x} transform={`translate(${x} ${-i*2})`} d="M210 128c-15-13 12-21 2-38s-5-30 1-33c8-4 2 15 7 21" stroke={i%2?'#bf7127':'#f9bf45'} strokeWidth="4"/>)}
      <path stroke="#76a943" strokeWidth="4" d="M218 130l37-19m-29 24 38-17m-17 14-29-21m15-2 16 22"/>
      <path stroke="#ffe79b" strokeWidth="3" d="M220 123l23 10m-48-5q13 6 20-4m-55 14q10 6 24 5"/>
      <g className={s.steam} stroke="#926241" strokeWidth="2.6">
        <path d="M176 91c12-13-13-17 0-33m13 38c14-15-11-19 2-39m88 44c15-13-10-14 1-28"/>
      </g>
    </g>
    <g stroke="#193440" strokeWidth="2">
      <path d="M63 184q4 22 44 22t43-22" fill="#307e79"/>
      <ellipse cx="106" cy="184" rx="44" ry="12" fill="#fff8dc"/>
      <path fill="#ffbe19" d="M76 182q16 19 30-1zm17-4q14 18 29-1zm14 6q13 16 29-1z"/>
    </g>
  </svg>;
}
