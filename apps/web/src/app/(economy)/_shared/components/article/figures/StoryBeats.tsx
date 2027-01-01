import { Building2, University, RadioTower, ShieldCheck, Wind, Users, CircleDollarSign, FileText, FilePenLine, type LucideIcon } from 'lucide-react';
import s from './beats.module.css';

function Pair({items, note}: {items: [LucideIcon, string, string][]; note?: string}) {
  return <div className={s.pair}>
    {items.map(([Icon, label, value]) => <div key={label}>
      <Icon aria-hidden size={25} strokeWidth={1.7}/>
      <strong>{label}</strong><span>{value}</span>
    </div>)}
    {note && <small>{note}</small>}
  </div>;
}

const sites = [
  ['원자력발전소', '#e4edff', '#4666d9', <>
    <path d="M35 37q-9-8 0-14t-1-12m32 21q-9-6 0-14" stroke="white" strokeWidth="7" fill="none" strokeLinecap="round"/>
    <path d="M50 33h31q-6 25 7 46H43q13-21 7-46" opacity=".55"/>
    <path d="M21 41h32q-6 19 7 38H14q13-19 7-38"/>
    <path d="M22 47h30M50 39h30" stroke="white" strokeWidth="4"/>
    <path d="M70 79V64a11 11 0 0 1 22 0v15" fill="#173266"/>
  </>],
  ['공항', '#dcf5f0', '#078779', <>
    <path d="M18 79l3-35h10l3 35M11 33h30l-5 14H16zM18 29l5-7h6l5 7" />
    <path d="M14 39h24M26 23V12" stroke="#113e52" strokeWidth="3"/>
    <path d="M39 51l8 1 9 4 13-8-18-11 7-3 23 7 10-6q12-5 9 3L60 63H49z" fill="#123951"/>
    <path d="M41 78h54" stroke="currentColor" strokeWidth="4" strokeDasharray="10 4"/>
  </>],
  ['항만', '#ffe9db', '#dc622d', <>
    <path d="M27 63V23l30 40M16 28h65M29 16l50 12M69 29v13" fill="none" stroke="currentColor" strokeWidth="4"/>
    <path d="M59 39h21v12H59zM38 55h19v10H38zM60 55h19v10H60z"/>
    <path d="M11 66h67l4-7h15L84 80H24zM16 51h16v14H16z" fill="#263552"/>
    <path d="M6 80h94" stroke="#509cff" strokeWidth="5"/>
  </>],
  ['철도 교통관제', '#ede7ff', '#7753cb', <>
    <path d="M31 82l9-16m33 16-9-16M52 26V13H20v66" fill="none" stroke="currentColor" strokeWidth="4"/>
    <rect x="30" y="22" width="46" height="49" rx="11"/>
    <rect x="35" y="30" width="36" height="21" rx="5" fill="#282858"/>
    <path d="M53 30v21" stroke="white" strokeWidth="2"/>
    {[41,65].map(x => <circle key={x} cx={x} cy="61" r="4" fill="white"/>)}
  </>],
] as const;

function Sites() {
  return <div id="story-sites" className={s.sites}>
    <div className={s.kicker}>서울경제가 보도한 초안 기준</div>
    <strong>국가중요시설에 대드론 설비 설치 의무</strong>
    <div className={s.grid}>
      {sites.map(([name, bg, color, art]) => <div key={name} style={{ background: bg }}>
        <svg viewBox="0 0 106 94" color={color} fill="currentColor" aria-hidden="true">
          <circle cx="79" cy="20" r="11" fill="white" opacity=".8"/>{art}
        </svg>{name}
      </div>)}
    </div>
    공공기관 등도 설치 대상에 포함됩니다.
  </div>;
}

function Scale() {
  return <div className={s.scale}>
    <div>울산·신안 5개 단지의 설비용량</div>
    <strong>2.52 GW</strong> <span>목표의 약 10분의 1</span>
    <div aria-hidden="true">{Array.from({length:10},(_,i) => <Wind key={i} strokeWidth={2}/>)}</div>
    <small>2035년 해상풍력 목표 25 GW · 제12차 전력수급기본계획 잠정안</small>
  </div>;
}

// 교열한 문단과 완전히 일치할 때만 대체한다. CMS 수정 시 기본 본문을 유지한다.
const beats = {
  drone: [
    ["서울경제가 전한 초안의 핵심은 드론을 막을 장비를 누가 설치하고 작동시킬 수 있느냐입니다. 보도에 따르면 원자력발전소와 공항 등 국가중요시설은 대드론 설비를 갖춰야 합니다. 항만과 철도 교통관제 시설, 공공기관 등도 설치 대상에 들어갑니다.", <Sites key="sites"/>],
    ["장비를 직접 운용할 권한도 담겼습니다. 군이나 경찰이 출동하기 전에도 시설에서 전파 교란 장비를 켜 드론에 대응할 수 있게 한다는 내용입니다. 서울경제는 민간이 이용하는 국가중요시설이 군·경에 의존하지 않고 직접 방어 체계를 운용할 첫 법적 근거가 될 수 있다고 전했습니다.", <Pair key="operate" items={[
      [RadioTower,'시설이 직접 운용','군·경이 도착하기 전에도 시설에서 전파 교란 장비를 켜 드론에 대응할 수 있게 됩니다.'],
      [ShieldCheck,'첫 법적 근거','서울경제는 민간이 이용하는 국가중요시설이 군·경에 의존하지 않고 직접 방어 체계를 운용할 첫 법적 근거가 될 수 있다고 전했습니다.'],
    ]} note="국무조정실은 초안 작성과 공유를 모두 부인했습니다."/>],
    ["서울경제는 현행 전파법이 국가 안보를 위협하는 상황에서 재밍을 허용하지만 그 과정에서 발생한 피해의 책임 범위까지 정하지는 않았다고 설명했습니다. 보도에 나온 면책 조항은 시설이 재밍 장비를 운용하다 제3자에게 피해를 입혀도 보상 책임을 면제하는 내용입니다.", <Pair key="law" items={[
      [FileText,'현행 전파법','국가 안보를 위협하는 상황에서 재밍을 허용합니다. 피해 책임의 범위는 정해 두지 않았습니다.'],
      [FilePenLine,'보도된 초안','시설이 재밍 장비를 쓰다가 제3자에게 피해를 입혀도 보상 책임을 면제한다는 내용입니다.'],
    ]} note="서울경제 보도 기준 · 국무조정실은 초안 작성·공유 부인"/>],
  ],
  futures: [
    ["올해 하이퍼리퀴드에서 무기한 선물을 거래한 한국인 추정 계정 5388개 가운데 약 70%가 손실을 봤습니다. 투자금이 3000만 원에 못 미치는 계정만 따로 보면 손실을 본 비율은 74%로 높아집니다.", <figure key="loss" className="data-scene loss-scene">
      <figcaption>하이퍼리퀴드 · 무기한 선물</figcaption>
      <div className="big-metric"><span>약</span>70<span>%</span></div>
      <strong>한국인 추정 계정 5,388개 중 손실을 본 비율</strong>
      <div className="loss-grid" aria-hidden>{Array.from({length:100},(_,i)=><i key={i} style={{animationDelay:(i%20)*28+'ms'}}/>)}</div>
      <div>투자금 3,000만 원 미만 계정에서는 <b>74%</b>가 손실을 봤습니다.</div>
      <small>타이거리서치 분석 · 2026. 1. 1. ~ 12. 20.</small>
    </figure>],
    ["조사 기간은 2026년 1월 1일부터 12월 20일까지입니다. 이 기간 한국인으로 추정되는 계정들이 사고판 무기한 선물의 거래대금을 모두 더한 값이 약 40조 원입니다. 손실 비율 70%의 기준은 거래대금이 아니라 조사 대상 계정 수입니다.", <Pair key="volume" items={[
      [CircleDollarSign,'약 40조 원','한국인 추정 계정이 사고판 무기한 선물의 누적 거래대금'],
      [Users,'약 70%','조사 대상 계정 중 손실을 본 계정의 비율'],
    ]} note="하이퍼리퀴드 · 2026년 1월 1일~12월 20일 · 타이거리서치 분석"/>],
    ["12월 21일 오후 3시 15분을 기준으로 직전 24시간 동안 SK하이닉스 연계 상품은 약 8229만 달러어치가 거래됐습니다. 같은 시간 삼성전자 연계 상품의 거래대금은 약 2243만 달러였습니다.", <Pair key="stocks" items={[
      [CircleDollarSign,'약 8229만 달러','SK하이닉스 연계 상품 거래대금'],
      [CircleDollarSign,'약 2243만 달러','삼성전자 연계 상품 거래대금'],
    ]} note="12월 21일 오후 3시 15분 기준 직전 24시간"/>],
  ],
  wind: [
    ["준공 일정이 바뀐 다섯 단지의 설비용량을 합치면 2.52GW입니다. 정부가 제12차 전력수급기본계획 잠정안에서 제시한 2035년 해상풍력 설비용량 목표는 25GW. 다섯 단지를 합친 규모가 그 목표의 약 10분의 1입니다.", <Scale key="capacity"/>],
  ],
  campus: [
    ["국립대에서 검토하는 방안은 기업이 대학 땅을 장기간 빌릴 수 있도록 하고 기부채납 조건을 완화하는 것입니다. 사립대에서는 교육용 재산을 활용할 수 있는 범위를 넓히는 방안이 거론됩니다.", <Pair key="campus" items={[
      [University,'국립대','기업에 대학 땅을 장기 임대하고 기부채납 조건을 완화하는 방안을 검토합니다.'],
      [Building2,'사립대','교육용 재산을 활용할 수 있는 범위를 넓히는 방안이 거론됩니다.'],
    ]}/>],
    ["전북대와 국민연금공단은 기금 운용 전문인력 양성, 경상국립대와 한국토지주택공사(LH)는 건축·도시계획 분야 특화가 거론됩니다.", <Pair key="regions" items={[
      [University,'전북대','국민연금공단과 기금 운용 전문인력 양성'],
      [Building2,'경상국립대','한국토지주택공사(LH)와 건축·도시계획 분야 특화'],
    ]} note="지역별로 거론되는 협력 방안"/>],
  ],
} as const;

export function storyBeats(story: keyof typeof beats, paragraphs: string[]) {
  return beats[story].filter(([text]) => paragraphs.includes(text)).map(([text, content]) => ({text, content}));
}
