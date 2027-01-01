import { DATA } from '../catalog.js';
import { pct, bigWon } from '../observationsView.js';
import { tone, num, round, dateKey, actualKSTDate } from '../format.js';
import { LIVE } from '../observations.js';

export function stock(model, v, context, H) {
  const s = DATA.stocks[context.stockCode],
    q = s.quarter ? `${s.quarter.slice(0, 4)}년 ${s.quarter.slice(5)}분기` : '최근 분기';
  model.reading = { key:'stock-'+context.stockCode, label:s.company+' 영업이익 증가율', amount:s.operatingProfitChange, unit:'%', date:s.quarter, source:'금융감독원 DART · 전년 동기 대비' };
  const op = s.operatingProfitChange,
    rev = s.revenueChange;
  H.setDisplay(
    `${s.company} 영업이익`,
    pct(op),
    `${q} · 전년 동기 대비`,
    `${s.ticker} ${pct(op)}`,
    `매출 ${pct(rev)} · 주가 연결 전`,
    `${s.company} 영업익`,
    pct(op),
  );
  model.valueTone = op == null ? '' : tone(op);
  model.pinTone = model.valueTone;
  H.setReport(
    [
      ['매출액', pct(rev)],
      ['영업비용', pct(s.operatingCostChange)],
      ['영업이익', pct(op)],
    ],
    `${s.company} · ${q} 연결 기준`,
    `매출 ${bigWon(s.rev)} · 영업이익 ${bigWon(s.op)}`,
    `${s.company}의 ${q} 연결 기준 매출은 전년 동기보다 ${pct(rev)}, 영업이익은 ${pct(op)} 달라졌습니다(OpenDART 주요계정). 영업비용은 매출에서 영업이익을 뺀 값으로 계산했습니다.${s.derived ? ' 이 분기 값은 사업보고서 연간에서 3분기 누적을 뺀 계산값입니다.' : ''} 주가는 아직 연결하지 못해 싣지 않았습니다.`,
    '매출과 영업이익의 변화, 공시 원문, 비용 증가 원인을 함께 확인하세요. 단일 분기 숫자만으로 매매를 결정하지 마세요.',
  );
}
export function profitability(model, v, context, H) {
  const P = LIVE.profit,
    n = P.diverged.length,
    q = P.quarter ? `${P.quarter.slice(0, 4)}년 ${P.quarter.slice(5)}분기` : '최근 분기';
  const excluded = P.excluded || [],
    count = P.total + excluded.length;
  H.setDisplay(
    '매출↑ 이익↓ 기업',
    n + '곳',
    `관찰 ${count}곳 중 비교 가능 ${P.total}곳 · ${q}`,
    `매출↑ 이익↓ ${n}곳`,
    `비교 가능 ${P.total}곳 중 · 상장사 전체 아님`,
    '수익성 엇갈림',
    n + '곳',
  );
  H.setReport(
    [
      ['비교 가능', P.total + '곳'],
      ['엇갈린 기업', n + '곳'],
      ['해당 비율', num(round((n / P.total) * 100, 1)) + '%'],
    ],
    '매출 증가·영업이익 감소 기업',
    n ? P.diverged.join(', ') : '해당 기업 없음',
    `관찰 기업 ${count}곳 중 매출과 영업이익을 모두 비교할 수 있는 ${P.total}곳(${P.observed.join(', ')})의 ${q} 실적을 전년 동기와 비교했습니다. ${excluded.length ? excluded.join(', ') + '은 매출 또는 영업이익 증감률을 계산할 수 없어 제외했습니다. ' : ''}전체 상장사 통계가 아닙니다.`,
    '원가율과 판매관리비, 일회성 비용을 차례로 확인하세요. 초기 투자 비용과 본업의 경쟁력 약화를 구분해서 볼 필요가 있습니다.',
  );
}
export function disclosure(model, v, context, H) {
  const s = DATA.stocks[context.stockCode],
    f = s.filings,
    rules = H.rules;
  const cov = LIVE?.dartCoverage;
  if (!f || !cov?.days) {
    H.setDisplay(
      `${s.company} 주요 공시`,
      '확인 전',
      'DART 보관 기간 확인 전',
      '주요 공시 확인 전',
      '자료 없음',
      `${s.company} 공시`,
      '확인 전',
    );
    H.setReport(
      [
        ['주요 공시', '확인 전'],
        ['종속회사', '확인 전'],
        ['보관 전체', '확인 전'],
      ],
      `관심 종목 · ${s.company}`,
      'DART 보관본에 이 종목 자료가 없어요',
      `${s.company}의 공시 보관본을 받지 못했습니다.`,
      'DART 원문에서 직접 확인하세요.',
    );
    return;
  }
  const span = `보관 ${cov.days}일`;
  const onDay = cov.to === dateKey && dateKey === actualKSTDate() ? f.todayDetail : null;
  const status = onDay
    ? `오늘 ${onDay.time} 기준 주요 ${onDay.main}건 · 종속회사 ${onDay.sub}건`
    : '오늘 접수 미확인';
  H.setDisplay(
    `${s.company} 주요 공시`,
    f.main + '건',
    `${span} · 종속회사 ${f.sub}건 별도`,
    `${span} 주요 공시 ${f.main}건`,
    status,
    `${s.company} 공시`,
    f.main + '건',
  );
  H.setReport(
    [
      [`${span} 주요 공시`, f.main + '건'],
      ['종속회사 관련', f.sub + '건'],
      ['보관 전체', f.all + '건'],
    ],
    `관심 종목 · ${s.company}`,
    status,
    `${cov.from}~${cov.to}에 보관한 ${s.company}의 주요사항보고·거래소공시 ${f.all}건 중 회사 자체 주요 공시는 ${f.main}건, 종속회사 관련 주요 공시는 ${f.sub}건입니다. ${f.latest ? `최근 주요 공시 · ${f.latest.date} ${f.latest.title}` : '보관 기간에 주요 공시가 없습니다.'}`,
    'OpenDART 정기판 기준입니다. 발행 이후 접수와 정정 여부는 원문에서 확인하세요.',
  );
  if (onDay?.total) {
    const label = `${s.company} 오늘 주요 공시(종속회사 포함)`;
    H.setChange(
      rules.stockWeight + onDay.total * 2,
      false,
      `${label} ${onDay.total}건`,
      f.latest?.date === dateKey ? f.latest.title : 'DART 원문 확인',
      'dart',
      '원문 확인',
    );
    model.headline = {
      label,
      number: onDay.total + '건',
      basis: `OpenDART · ${onDay.time} 기준`,
      reason: status,
    };
  }
}
