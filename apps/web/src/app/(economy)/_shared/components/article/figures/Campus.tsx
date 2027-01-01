import styles from './story.module.css';

function Tree({x,y}: {x:number;y:number}) {
  return <g transform={`translate(${x} ${y})`}>
    <ellipse cx="4" rx="14" ry="5" fill="#247b6650"/>
    <path d="M0 0V-22" stroke="#674e44" strokeWidth="4"/>
    <path d="M0 -10C-25 -10 -9 -48 0 -48C10 -48 25 -10 0 -10" fill="#278970"/>
    <path d="M0 -48C-9 -47 -24 -10 0 -10Z" fill="#50b886"/>
  </g>;
}

export function Campus({ generic = false }: { generic?: boolean } = {}) {
  return (
    <figure className={`${styles.figure} ${styles.campus}`}>
      <figcaption>대학도시 안에 들어설 공간</figcaption>
      <svg viewBox="0 0 560 289" aria-hidden="true">
        <rect width="560" height="289" fill="#daefff"/>
        <circle cx="363" cy="71" r="28" fill="#fff6ce"/>
        <path d="M0 150Q105 29 220 154Q366 78 560 121V289H0Z" fill="#abdace"/>
        <path d="M0 197Q140 139 311 169T560 148V289H0Z" fill="#7fca9b"/>
        <path d="M-6 255L158 186M50 209L400 289M348 245L505 194M232 292L271 194" stroke="#f5f3dd" strokeWidth="23"/>
        <g transform="translate(43 109)">
          <path d="M0 7L50 -8L117 8L67 26Z" fill="#fff"/>
          <path d="M0 7L67 26V112L0 93Z" fill="#fff6da"/>
          <path d="M67 26L117 8V94L67 112Z" fill="#dbc9aa"/>
          {[0,1,2].map(i=><g key={i} transform={`translate(0 ${i*22})`}>
            <path d="M0 19L67 38V50L0 31Z" fill="#379abb"/>
            <path d="M67 38L117 20V32L67 50Z" fill="#266396"/>
          </g>)}
          <path d="M27 18V101M51 23V107" stroke="#fff7df" strokeWidth="5"/>
          <path d="M14 8L51 -2L100 9L65 20Z" fill="#70beb4"/>
        </g>
        <g transform="translate(200 130)">
          <path d="M15 72L161 72L181 89L-5 89Z" fill="#72aa8e"/>
          <path d="M0 0H149V75H0Z" fill="#f4c28c"/>
          <path d="M149 0L177 -14V57L149 75Z" fill="#d58465"/>
          <path d="M-10 0L74 -45L159 0Z" fill="#c86148"/>
          <path d="M74 -45L102 -55L187 -14L159 0Z" fill="#91473b"/>
          <path d="M12 -6L74 -36L137 -6Z" fill="#fff2d1"/>
          <circle cx="74" cy="-18" r="8" fill="#174469"/>
          <path d="M74 -23V-18L78 -15" fill="none" stroke="#fff" strokeWidth="2"/>
          <path d="M74 -45V-67L101 -62L74 -54" fill="#2867d2" stroke="#245ebe" strokeWidth="2"/>
          <rect x="16" y="7" width="117" height="60" fill="#854435"/>
          {[10,34,58,82,106,130].map(x=><rect key={x} x={x} y="5" width="10" height="62" fill="#fff2d1"/>)}
          <path d="M-5 0H154M-5 69H154M-10 77H159" stroke="#fff4dc" strokeWidth="7"/>
        </g>
        {[0,1].map(i=><g key={i} transform={i?'translate(414 97)':'translate(482 74)'}>
          <path d="M0 0L53 8V118L0 109Z" fill="#fff"/>
          <path d="M53 8L72 -3V106L53 118Z" fill="#899dc1"/>
          <path d="M0 0L20 -9L72 -3L53 8Z" fill="#7591be"/>
          {[0,1,2,3,4].map(j=><path key={j} d={`M6 ${13+j*19}l40 6v10l-40 -6Z`} fill="#4a73af"/>)}
          <path d="M22 5V111M33 7V113" stroke="#fff" strokeWidth="4"/>
        </g>)}
        {[[19,207],[160,226],[185,207],[390,230],[519,221],[543,231],[87,256],[425,257],[453,266]].map(([x,y])=><Tree key={x} x={x} y={y}/>)}
        {['기업 연구소','대학','주거시설'].map((text,i)=><g key={text} transform={['translate(93 64)','translate(273 33)','translate(475 34)'][i]}>
          <rect x="-55" y="-17" width="110" height="34" rx="17" fill="#133750"/>
          <path d="M-7 15L0 23L7 15Z" fill="#133750"/>
          <text fill="white" fontSize="19" textAnchor="middle" y="7" fontWeight="700">{text}</text>
        </g>)}
      </svg>
      <p>{generic ? "캠퍼스에 기업 연구소와 주거시설을 함께 두는 구상입니다. 그림 속 건물 위치는 예시입니다." : "교육·연구 시설 옆에 기업이 일할 공간과 학생·교직원·입주 기업 직원이 살 공간을 함께 두는 구상입니다."}</p>
      <small>이해를 돕기 위한 개념도입니다.</small>
    </figure>
  );
}
