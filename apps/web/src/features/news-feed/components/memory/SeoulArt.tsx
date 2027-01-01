// 다소리 SeoulArt의 서울 삽화와 저녁 풍경을 타임머신용으로 구성했다.
import { memo, useId } from 'react';

function Tower() {
  return (
    <g>
      <ellipse cy="1" rx="16" ry="5" fill="#305846" opacity=".2" />
      <path d="M-12 0Q0-16 12 0Z" fill="#317e6a" />
      <path d="M-4-2L-2-39H2L4-2Z" fill="#fff5dd" stroke="#274658" strokeWidth="1.4" />
      <path d="M0-37V-3H3L2-37" fill="#b3c6c7" />
      <path stroke="#214360" strokeWidth="2" d="M0-50V-74" />
      <path stroke="#f5714b" strokeWidth="2" strokeDasharray="4 3" d="M0-52V-73" />
      <path d="M-8-48H8V-36H-8Z" fill="#28475c" />
      <path d="M-10-46H10M-10-39H10M-5-51H5" stroke="#faf2cd" strokeWidth="2.5" />
      <path d="M-8-42H8" stroke="#ff8461" strokeWidth="3" />
      <circle cy="-75" r="2" fill="#fc7045" />
    </g>
  );
}
function Gate() {
  return (
    <g>
      <path fill="#a38e6a" d="M-26 0L-12-7L28-1L15 5Z" opacity=".55" />
      <path fill="#fff0cb" d="M-21 0L-19-12H19L21 0Z" />
      <path fill="#a3997d" d="M21 0L19-12L27-16L28-4Z" />
      <path fill="#334554" d="M-14 0V-4a3 3 0 0 1 6 0V0M-4 0v-6a4 4 0 0 1 8 0v6M8 0v-4a3 3 0 0 1 6 0v4" />
      {[0, 1].map((i) => (
        <g key={i} transform={`translate(0 ${-12 - i * 11}) scale(${1 - i * 0.19} 1)`}>
          <path fill="#bc5739" d="M-18 0V-8H18V0Z" />
          <path stroke="#ffdf89" strokeWidth="2" d="M-14 0v-6m7 6v-6m7 6v-6m7 6v-6m7 6v-6" />
          <path fill="#1c6764" d="M-25-7H24L20-4H-20Z" />
          <path fill="#18384c" d="M-28-10Q-20-8-14-15H14Q20-8 28-10L23-6H-23Z" />
          <path stroke="#f3ae60" fill="none" d="M-17-15Q0-13 17-15" />
        </g>
      ))}
    </g>
  );
}
function GlassTower() {
  return (
    <g>
      <ellipse rx="16" ry="5" fill="#34535a" opacity=".23" />
      <path fill="#f9fcf4" stroke="#366884" strokeWidth="1.2" d="M-9 0Q-7-58-2-71L3-74Q7-56 10-4L1 2Z" />
      <path fill="#5389a5" d="M1 1L2-73Q7-49 9-4Z" />
      <path fill="#95c5d1" d="M-8-1L-3-57L-2-1Z" />
      <path stroke="#fff5cc" strokeWidth="1.5" strokeDasharray="1 3" d="M5-6L3-51" />
    </g>
  );
}
function Trees({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[-10, 2, 12].map((dx, i) => (
        <g key={i} transform={`translate(${dx} ${i === 1 ? -4 : 1})`}>
          <ellipse cx="4" rx="8" ry="2.7" fill="#406f55" opacity=".2" />
          <path d="M0 0V-14" stroke="#765440" strokeWidth="2.5" />
          <path d="M-7-6L0-26L7-6Z" fill={i === 1 ? '#1e6c57' : '#53a669'} />
          <path d="M0-26L7-6H0Z" fill="#204c52" opacity=".32" />
        </g>
      ))}
    </g>
  );
}
function Village({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[-12, 3, 15].map((dx, i) => (
        <g key={i} transform={`translate(${dx} ${i === 1 ? 3 : -4})`}>
          <path d="M-6 0V-12L0-18L6-12V0Z" fill="#ffedc3" />
          <path fill="#c38056" d="M6 0V-12L13-16V-4Z" />
          <path fill={i === 1 ? '#cd6140' : '#31546c'} d="M-9-11L-1-20L8-23L16-15L6-11L-1-17Z" />
          <path stroke="#4c5662" strokeWidth="3" d="M0 0V-7" />
        </g>
      ))}
    </g>
  );
}
export const MiniSeoul = memo(function MiniSeoul() {
  return (
    <g aria-hidden="true" pointerEvents="none">
      {[
        [39, 219],
        [111, 282],
        [213, 122],
        [372, 106],
        [446, 102],
        [301, 354],
        [533, 268],
        [169, 365],
        [412, 388],
        [237, 417],
        [463, 393],
        [146, 246],
      ].map(([x, y], i) => (
        <Trees key={i} x={x!} y={y!} s={i % 2 ? 0.8 : 1.05} />
      ))}
      <Village x={194} y={202} s={0.83} />
      <Village x={269} y={125} s={0.86} />
      <Village x={442} y={147} s={0.75} />
      <Village x={126} y={361} s={0.72} />
      <Village x={369} y={391} s={0.91} />
      <g transform="translate(304 204) scale(.7)">
        <Gate />
      </g>
      <g transform="translate(320 243) scale(.62)">
        <Tower />
      </g>
      <g transform="translate(484 327) scale(.94)">
        <GlassTower />
      </g>
      <g transform="translate(351 293)">
        <path d="M-16-1H16L10 7H-11Z" fill="#204060" />
        <rect x="-11" y="-10" width="22" height="10" rx="2" fill="white" stroke="#204060" strokeWidth="1.5" />
        <path d="M-8-5H9" stroke="#20586e" strokeWidth="4" strokeDasharray="4 2" />
        <path d="M-7-12H6" stroke="#ed7946" strokeWidth="4" />
      </g>
    </g>
  );
});

export function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      fill="white"
      opacity=".82"
      d="M0 0a12 12 0 0 1 14-11a18 18 0 0 1 34 1a13 13 0 0 1 16 10Z"
    />
  );
}

// 지역별 기사 목록에 쓰는 풍경 삽화. 특정 발행일의 수위나 건물을 재현한 사진은 아니다.
export function WaterView({ river }: { river: boolean }) {
  const id = useId();
  return (
    <svg viewBox="0 0 480 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={river ? '#6a94b0' : '#91ced0'} />
          <stop offset="1" stopColor={river ? '#ffcd96' : '#ffedbc'} />
        </linearGradient>
      </defs>
      <rect width="480" height="150" fill={'url(#' + id + ')'} />
      <circle cx={river ? 340 : 215} cy="59" r="34" fill="#fff2bd" />
      <Cloud x={98} y={43} s={1.2} />
      <Cloud x={366} y={38} s={0.9} />
      <path fill="#71908a" d="M0 84L97 46 151 67 195 52 260 83 388 58 480 84V105H0Z" />
      {Array.from({ length: 24 }, (_, i) => {
        const h = 12 + ((i * 31) % 38);
        return (
          <g key={i} transform={`translate(${i * 21} 98)`}>
            <rect y={-h} width={19} height={h} fill={i % 2 ? '#4f7686' : '#406477'} />
            <path stroke="#f5d69f" strokeWidth="3" strokeDasharray="2 5" d={`M5 ${5 - h}V0M12 ${5 - h}V0`} />
          </g>
        );
      })}
      {river ? (
        <>
          <path d="M114 100L121 15L142 11L150 100" fill="#f5b34f" />
          <path d="M133 100V13L142 11L150 100" fill="#b55d32" />
          <path stroke="#ffde87" strokeWidth="11" strokeDasharray="2 3" d="M127 18L122 94" />
          <path d="M0 96H480V150H0Z" fill="#307b96" />
          <path
            d="M0 103H480M5 115H480M-20 137H480M20 143H480"
            stroke="#9ad9dc"
            strokeWidth="2"
            strokeDasharray="12 28 25 10"
          />
          <path d="M304 104h69m-58 7h44m-57 12h58m-39 9h47m-65 11h40" stroke="#ffd287" strokeWidth="3" />
          <path d="M0 96H267L121 108H0Z" fill="#1e5d58" />
          <path d="M0 150V118L480 75V82L0 127" fill="#233e56" />
          <path d="M0 117L480 74" stroke="#eb7942" strokeWidth="4" />
          <path d="M68 117V150M191 107V137M296 97V119M395 86V103" stroke="#304155" strokeWidth="9" />
        </>
      ) : (
        <>
          <path fill="#52afbd" d="M0 86H480V150H0Z" />
          <path fill="#457b58" d="M0 149V54L207 96ZM480 150V48L273 96Z" />
          <path fill="#ffdfa1" d="M0 118L208 96L60 150H0ZM480 118L272 96L410 150H480Z" />
          <path d="M0 63H480V89H350Q244 56 125 89H0Z" fill="#9e7753" />
          <path d="M0 65H480M0 58H480" stroke="#674533" strokeWidth="3" />
          <path d="M0 59H480" stroke="#674533" strokeWidth="10" strokeDasharray="3 12" />
          <path d="M196 106h36m16 5h40m-123 20h68m29-7h43m-74 18h72" stroke="#fff2ca" strokeWidth="3" />
          {[10, 52, 91, 389, 430, 470].map((x) => (
            <g key={x} transform={`translate(${x} ${50 + Math.min(x, 480 - x) * 0.28})`}>
              <path stroke="#6b482e" strokeWidth="6" d="M0 0V40" />
              <circle r="31" fill="#337b55" />
              <circle cx="-7" cy="-10" r="24" fill="#8faf4d" />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}
