import { useId } from 'react';
import type { GlanceId } from '../lib/moments';

type Paint = (name: string) => string;
const colors = {
  silver: ['#eee6d9','#b5b6b7','#777986'],
  ivory: ['#fffefa','#fff0cc','#dea972'],
  sea: ['#a9c4cd','#638999','#284960'],
  ink: ['#506694','#242442','#100f2a'],
  red: ['#edc4a1','#cc775c','#974e49'],
  sky: ['#50668e','#97a7c3','#ebc5a1'],
};

export function GlanceObject({ id, size = 96 }: { id: GlanceId; size?: number }) {
  const uid = useId();
  const paint: Paint = name => `url(#${uid}-${name})`;
  return (
    <svg style={{ display: 'block' }} viewBox="0 0 120 100" width={size} height={size * 5 / 6} aria-hidden
      fill="none" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        {Object.entries(colors).map(([name, stops]) =>
          <linearGradient key={name} id={uid+'-'+name} x1="0" y1="0" x2=".45" y2="1">
            {stops.map((color,i) => <stop key={color} offset={i/2} stopColor={color}/>)}
          </linearGradient>)}
        <pattern id={uid+'-dots'} width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".85" fill="#fff" opacity=".5"/>
        </pattern>
      </defs>
      {id === 'text' && <Press paint={paint}/>}
      {id === 'comic' && <Comic paint={paint}/>}
      {id === 'sound' && <Audio paint={paint}/>}
      {id === 'video' && <Cinema paint={paint}/>}
    </svg>
  );
}

function Press({ paint }: { paint: Paint }) {
  return <g transform="rotate(-5 60 50)">
    <path fill={paint('silver')} stroke="#fff5c2" d="M20 19h84l-5 63q0 6-7 6H23Z"/>
    <path fill={paint('ivory')} stroke="#fff8cf" strokeWidth="2" d="M15 11h77l-2 68q0 7 5 8H23q-6 0-6-7Z"/>
    <path d="M95 26l-2 52q0 5 3 5t3-5l2-52" stroke="#96684b" strokeWidth="2"/>
    <path d="M22 17h63M22 37h63m-63 3h63" stroke="#303653"/>
    <text x="53" y="34" textAnchor="middle" fontFamily="Georgia,serif" fontSize="19" fontWeight="900" letterSpacing="1" fill="#18223b">LENS</text>
    <path d="M23 45h42" stroke="#29253a" strokeWidth="3"/>
    <path d="M71 45h13" stroke="#be4b42" strokeWidth="3"/>
    <path fill={paint('sky')} d="M23 50h34v24H23Z"/>
    <circle cx="47" cy="57" r="5" fill="#fff6b2"/>
    <path fill="#283555" d="M23 69l10-5 6 3 6-2 12 4v5H23Z"/>
    <path d="M33 66V54m-2 4h4" stroke="#24334f" strokeWidth="1.8"/>
    <path d="M61 51h23m-23 5h20m-20 5h23m-23 5h21m-21 5h15M24 79h60" stroke="#796155" strokeWidth="2"/>
    <path fill={paint('red')} stroke="#fcbe77" d="M75 11h10v20l-5-5-5 5Z"/>
  </g>;
}

function Comic({ paint }: { paint: Paint }) {
  return <g transform="rotate(6 60 50)">
    <path fill={paint('red')} stroke="#ffe1a5" strokeWidth="2" d="M8 25q31-6 51 5 22-11 52-5l-3 62q-26-4-47 5h-6q-19-9-44-5Z"/>
    <path fill={paint('ivory')} stroke="#fffada" strokeWidth="2" d="M12 19q27-4 47 6 26-11 48-7l-3 63q-26-3-45 7-16-9-44-8Z"/>
    <path d="M59 26v60" stroke="#b69773" strokeWidth="2"/>
    <path fill={paint('sea')} stroke="#29213f" strokeWidth="2" d="M17 24q21-1 37 5v40l-35-9Z"/>
    <path fill={paint('dots')} d="M18 25l35 5v38l-34-9Z"/>
    <path fill="#25243d" d="M21 60q-2-25 14-25 16 0 16 32Z"/>
    <path fill="white" d="M24 60q-1-22 12-15 11-6 12 21Z"/>
    <path stroke="#24223c" strokeWidth="2.5" d="M31 51v2m11-2v2"/>
    <path fill="#ff9e23" d="M32 56q4-4 9 0l-5 4Z"/>
    <path fill="#df9981" stroke="#28233f" strokeWidth="1.8" d="M64 30l37-5-1 27-36 5Z"/>
    <path fill="#f2d9ac" stroke="#27243f" strokeWidth="1.8" d="M65 62l34-6v20l-34 4Z"/>
    <path d="M22 68l27 7m20-4 23-8m-13 10 16-6" stroke="#312445" strokeWidth="3"/>
    <path fill="#534e68" d="M65 51l11-12 5 5 8-9 11 13v3l-35 5Z"/>
    <circle cx="73" cy="35" r="4" fill="#ffeed6"/>

  </g>;
}

function Audio({ paint }: { paint: Paint }) {
  return <g transform="rotate(-2 60 50)">
    <path d="M18 63C5-9 113-9 102 63" stroke="#182235" strokeWidth="13"/>
    <path d="M18 63C5-9 113-9 102 63" stroke={paint('silver')} strokeWidth="10"/>
    <path d="M21 44C29 2 91 2 99 44" stroke={paint('ink')} strokeWidth="9"/>
    <path d="M30 24Q58-6 90 24" stroke="#d5dbe3" strokeWidth="2"/>
    {[false,true].map(flip => <g key={String(flip)} transform={flip ? 'translate(120) scale(-1 1)' : undefined}>
      <g transform="rotate(-14 26 70)">
        <rect x="11" y="51" width="27" height="35" rx="13" fill={paint('sea')} stroke="#bccad3" strokeWidth="1.7"/>
        <rect x="24" y="46" width="16" height="45" rx="8" fill={paint('ink')} stroke="#929eb4" strokeWidth="2"/>
        <path d="M29 53v29" stroke="#829ec1" strokeWidth="2"/>
        <circle cx="15" cy="67" r="8" fill={paint('silver')} stroke="#fff1b1"/>
        <circle cx="15" cy="67" r="4" fill="#363f54"/>
      </g>
    </g>)}
  </g>;
}

function Cinema({ paint }: { paint: Paint }) {
  return <g transform="rotate(-3 60 55)">
    <rect x="15" y="32" width="90" height="59" rx="8" fill={paint('ink')} stroke="#a5afc3" strokeWidth="2"/>
    <rect x="21" y="48" width="78" height="36" rx="4" fill={paint('sky')}/>
    <path fill="#4c3968" d="M21 78l19-10 21 10 27-13 11 6v11H21Z"/>
    <circle cx="60" cy="66" r="15" fill="#1b173f" stroke="#fff1bc" strokeWidth="2"/>
    <path d="M56 58l12 8-12 8Z" fill="#fff4c1"/>
    <path d="M22 38h77" stroke="#ffebbe" strokeWidth="8" strokeDasharray="10 8" transform="skewX(-20) translate(14)"/>
    <g transform="rotate(-9 19 32)">
      <rect x="15" y="20" width="90" height="12" rx="3" fill="#252343" stroke="#b8bacc" strokeWidth="2"/>
      <path d="M19 26h82" stroke="#fff0cb" strokeWidth="8" strokeDasharray="10 8" transform="skewX(20) translate(-9)"/>
    </g>
    <circle cx="19" cy="33" r="5" fill={paint('silver')}/>
  </g>;
}
