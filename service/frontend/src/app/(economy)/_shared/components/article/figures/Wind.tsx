import styles from './story.module.css';

function Turbine({x,y,scale,angle}: {x:number;y:number;scale:number;angle:number}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-5 90L-2 0H2L5 90Z" fill="#fff"/>
      <path d="M0 0H2L5 90H0Z" fill="#b7d8e9"/>
      <path d="M-5 90H5" stroke="#f9a832" strokeWidth="10"/>
      <ellipse cy="97" rx="16" ry="2" fill="#94e7f1"/>
      {[0,120,240].map(a=><path key={a} transform={`rotate(${a+angle})`} d="M-1 0L-5 -18Q-3 -45 1 -66L2 -18L1 0Z" fill="white"/>)}
      <circle r="5" fill="#ddedff" stroke="#fff" strokeWidth="2"/>
    </g>
  );
}

export function Wind() {
  return (
    <figure className={`${styles.figure} ${styles.wind}`}>
      <figcaption>바뀐 준공 목표, 5개 단지 한눈에</figcaption>
      <svg viewBox="0 0 560 195" aria-hidden="true">
        <defs>
          <linearGradient id="ln-sky" x2="0" y2="1"><stop stopColor="#77c5ff"/><stop offset="1" stopColor="#ffefc6"/></linearGradient>
          <linearGradient id="ln-sea" x2="1" y2=".3"><stop stopColor="#2ba5cc"/><stop offset="1" stopColor="#1569ac"/></linearGradient>
        </defs>
        <rect width="560" height="165" fill="url(#ln-sky)"/>
        <circle cx="392" cy="87" r="34" fill="#fff4c8"/>
        <path d="M0 126L50 106L132 137L235 120L354 144L470 130L560 114V150H0Z" fill="#87b9d2"/>
        <path d="M0 139H560V195H0Z" fill="url(#ln-sea)"/>
        <path d="M361 144h61m-74 6h93m-58 8h47m-77 8h64m-33 9h20" stroke="#ffe4ad" strokeWidth="3" opacity=".8"/>
        <path d="M0 169h85m43-13h97m-19 30h55m27-16h42m102-15h82m-32 23h90" stroke="#78d7ec" strokeWidth="2"/>
        <Turbine x={58} y={99} scale={.53} angle={20}/>
        <Turbine x={168} y={77} scale={1.04} angle={-12}/>
        <Turbine x={280} y={92} scale={.75} angle={37}/>
        <Turbine x={332} y={112} scale={.36} angle={-15}/>
        <Turbine x={484} y={88} scale={.84} angle={21}/>
      </svg>
      <ol>
        <li><time>2035년 4분기</time>신안 해금 1·2단지</li>
        <li><time>2036년 8월</time>울산 해울이 2·3단지</li>
        <li><time>2037년 8월</time>울산 해울이 1단지</li>
      </ol>
      <small>전력거래소 · 2026년 12월 21일 기준</small>
    </figure>
  );
}
