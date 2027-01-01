import { LIVE } from '../observations.js';
import { pendingCase, monthLabel } from '../observationsView.js';
import { round, won, formatDate, money, num } from '../format.js';
import { DATA, USER_PROFILE } from '../catalog.js';

export function basket(model, v, context, H) {
  const B = LIVE.basket;
  if (!B) {
    pendingCase(model, H, '장바구니 물가', 'KAMIS 가격 연결 전', '한국농수산식품유통공사 KAMIS');
    return;
  }
  const pct = (c) => (c && c.before ? round(((c.now - c.before) / c.before) * 100) : null);
  const basketKey = B.items.map(item => [item.name,item.unit,item.kind,item.rank].join('/')).sort().join('|');
  model.reading = { key:'basket-'+basketKey, label:'서울 장바구니 '+B.items.length+'품목', amount:B.total, unit:'원', date:B.regday, source:'KAMIS · 서울 소매가' };
  const prevLabel = /^\d{4}-\d{2}-\d{2}$/.test(B.prevCompare.regday || '')
    ? B.prevCompare.regday
    : '이전 가격';
  const dp = pct(B.prevCompare),
    yp = pct(B.yearCompare);
  const sg = (x) => (x == null ? '비교 불가' : (x > 0 ? '+' : '') + x + '%');
  const movers = B.items
    .filter((x) => x.prevPrice)
    .map((x) => ({
      x,
      d: round(((x.price - x.prevPrice) / x.prevPrice) * 100),
    }))
    .sort((a, b) => Math.abs(b.d) - Math.abs(a.d))
    .slice(0, 3);
  const KC = LIVE.kosisCpi || null;
  const kcPeriod =
    KC && KC.period
      ? `${String(KC.period).slice(0, 4)}년 ${Number(String(KC.period).slice(4, 6))}월`
      : '기준월 확인';
  const kcPct = (x) => (x == null ? '' : ` 전년동월 대비 ${(x > 0 ? '+' : '') + x}%`);
  const kcFood = KC
    ? (KC.items || []).find((x) => x.region === '전국' && String(x.item || '').includes('식료품'))
    : null;
  const cpiTxt = KC
    ? ` 같은 화면에 병기하는 통계청 KOSIS 소비자물가지수(2025=100, ${kcPeriod})는 전국 ${KC.headline.national.value}${kcPct(KC.headline.national.yoyPct)}${KC.headline.seoul ? `, 서울 ${KC.headline.seoul.value}${kcPct(KC.headline.seoul.yoyPct)}` : ''}${kcFood ? `, 전국 ${kcFood.item} ${kcFood.value}` : ''}입니다. 장바구니 합계와 달리 공식 월간 지표입니다.`
    : ' KOSIS 소비자물가지수는 아직 연결하지 못했습니다.';
  H.setDisplay(
    '장바구니 ' + B.items.length + '품목',
    won(B.total),
    `서울 소매 · 조사일 ${formatDate(B.regday)}`,
    won(B.total),
    `${prevLabel} ${sg(dp)} · 1년 전 ${sg(yp)}`,
    '장바구니',
    won(B.total),
  );
  model.pinTone = dp != null && dp > 0 ? 'up' : '';
  H.setReport(
    [
      ['조사일 합계', won(B.total)],
      [prevLabel + ' 대비', `${sg(dp)} (${B.prevCompare.count}품목)`],
      ['1년 전 대비', `${sg(yp)} (${B.yearCompare.count}품목)`],
    ],
    '서울 소매 장바구니',
    movers.length
      ? '많이 움직인 품목: ' + movers.map((m) => `${m.x.name} ${(m.d > 0 ? '+' : '') + m.d}%`).join(' · ')
      : '이전 가격 비교 불가',
    `KAMIS(한국농수산식품유통공사) 서울 소매가격 조사에서 ${B.items.map((x) => x.name + ' ' + x.kind + ' ' + x.rank).join(', ')}의 단위 가격을 더한 값입니다. 조사일 ${formatDate(B.regday)} 기준이며, 이전 가격과 KAMIS 1년 전 가격 비교는 양쪽 값이 모두 있는 품목끼리만 합산했습니다.${cpiTxt}`,
    '실제 판매가는 매장·등급에 따라 다릅니다. 장바구니 합계는 소비자물가지수가 아니며 가구별 지출을 추정하지 않습니다.',
  );
}
export function housing(model, v, context, H) {
  const h = DATA.housing[context.housingDistrict],
    c = model.calcResult;
  if (h?.deposit == null) {
    const note = context.housingDistrict + ' 전세 대표값 확인 전';
    H.setDisplay('전세·청약', '자료 미확인', note, '자료 미확인', note, '전세·청약', '확인 전');
    H.setReport(
      [
        ['전세 중위', '확인 전'],
        ['전월 중위', '확인 전'],
      ],
      '전세 관심 지역 · ' + context.housingDistrict,
      note,
      '신고 기간이 끝나고 자료를 모두 받은 달 중 신규 전세 계약이 20건 이상일 때 중위 보증금을 표시해요.',
      '청약 일정은 경제 달력에서 확인할 수 있어요.',
    );
    return;
  }
  const subs = (LIVE.subscriptions && LIVE.subscriptions.items) || null;
  const ri = LIVE.roneIndex || null;
  const guIdx = ri && ri.districts ? ri.districts[context.housingDistrict] : null;
  const idxTxt = ri
    ? ` 같은 화면에 병기하는 한국부동산원 R-ONE 주간 아파트 가격지수(${ri.period || '기준 주차 확인'})는 서울 매매 ${ri.seoul.sale.value}·전세 ${ri.seoul.jeonse.value}${guIdx && (guIdx.sale || guIdx.jeonse) ? `, ${context.housingDistrict} 매매 ${guIdx.sale ? guIdx.sale.value : '확인 전'}·전세 ${guIdx.jeonse ? guIdx.jeonse.value : '확인 전'}` : ''}입니다. 지수는 금액이 아니라 기준 시점 대비 상대값입니다.`
    : '';
  const saleTxt =
    h.saleMedian != null
      ? ` 같은 구 아파트 매매 실거래의 ${monthLabel(h.saleMonth)} 중위는 ${money(h.saleMedian)}입니다(표본 ${h.saleCount || '?'}건, 건물용도 아파트만, 신고 기한이 지난 달만 사용${h.salePrevMedian == null ? '' : `, 전월 중위 ${money(h.salePrevMedian)}`}). 전세 중위를 교체하지 않고 병기하며 지역 평균 시세가 아닙니다.`
      : ' 아파트 매매 실거래는 아직 연결하지 못했습니다.';
  const subTxt =
    subs == null
      ? '청약 공고 조회 불가'
      : subs.length
        ? `서울 청약 접수 중·예정 ${subs.length}건(가장 가까운 마감 ${formatDate(subs[0].receiptEnd)} ${subs[0].houseName})`
        : '최근 30일 서울 아파트 청약 조회에서 접수 중·예정 공고 0건 · 청약홈 원문 확인';
  H.setDisplay(
    c.label,
    c.result,
    c.pending
      ? c.caption
      : `${c.caption} · ${money(context.rentPrincipal)}${context.rentPrincipal === USER_PROFILE.rentPrincipal ? ' 예시' : ''}`,
    c.summary,
    '전세 추가 대출 이자',
    '전세 월 이자',
    c.result,
  );
  H.setReport(
    [
      [`${monthLabel(h.depositMonth)} 전세 중위`, money(h.deposit)],
      ['전월 중위', h.previousDeposit == null ? '확인 전' : money(h.previousDeposit)],
      ['올해 신규 계약', h.jeonseNew == null ? '확인 전' : num(h.jeonseNew) + '건'],
    ],
    `전세 관심 지역 · ${context.housingDistrict}`,
    `${monthLabel(h.depositMonth)} 표본 ${h.depositCount || '?'}건 · ${subTxt}`,
    `${context.housingDistrict} 아파트 전세 신규 계약의 ${monthLabel(h.depositMonth)} 중위 보증금은 ${money(h.deposit)}입니다(표본 ${h.depositCount || '?'}건, 신고 기한이 지난 달만 사용${h.previousDeposit == null ? '' : `, 전월 중위 ${money(h.previousDeposit)}`}). 올해 전세 신고 건수는 신규 ${h.jeonseNew == null ? '확인 전' : num(h.jeonseNew) + '건'}·갱신 ${h.jeonseRenew == null ? '확인 전' : num(h.jeonseRenew) + '건'}입니다. 지역 평균 시세가 아니라 거래된 건의 중위입니다.${saleTxt}${idxTxt}`,
    subs == null
      ? '전세는 같은 면적·주택 유형의 실거래와 권리관계를 확인하세요. 청약 공고는 아직 연결하지 못했으니 한국부동산원 모집공고에서 직접 확인하세요.'
      : '전세는 같은 면적·주택 유형의 실거래와 권리관계를 확인하세요. 청약 자격·공급 조건은 청약홈 모집공고 원문에서 확인하세요.',
  );
}
