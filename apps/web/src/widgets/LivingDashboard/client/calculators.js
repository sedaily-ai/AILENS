import { num, rate, signed, round, won, absWon, money } from './format.js';

function calculateInterest(context) {
  const currentMonthly = Math.round((context.principal * context.currentRate) / 1200);
  const compareMonthly = Math.round((context.principal * context.compareRate) / 1200);
  const difference = compareMonthly - currentMonthly;
  const annual = Math.round((context.principal * (context.compareRate - context.currentRate)) / 100);
  const direction = difference < 0 ? '감소' : difference > 0 ? '증가' : '차이 없음';
  return {
    currentMonthly,
    compareMonthly,
    difference,
    annual,
    label: difference === 0 ? '월 이자 차이' : `월 이자 ${direction}액`,
    result: absWon(difference),
    caption: `연 ${rate(context.currentRate)}% → ${rate(context.compareRate)}% 가정`,
    summary: difference === 0 ? '월 이자 차이 없음' : `월 ${absWon(difference)} ${direction}`,
    description: `연간 단순 차이 ${signed(annual)}원 · 금리 차이 ${signed(round(context.compareRate - context.currentRate))}%p`,
    color: difference < 0 ? 'good' : difference > 0 ? 'up' : '',
    rows: [
      ['계산 원금', money(context.principal)],
      ['현재 월 이자', won(currentMonthly)],
      ['비교 월 이자', won(compareMonthly)],
      ['연간 이자 차이', signed(annual) + '원'],
    ],
    formula:
      '월 이자 = 원금 × 연 금리(%) ÷ 1,200. 현재·비교 월 이자를 각각 원 단위로 반올림한 뒤 차이를 계산합니다. 연간 차이는 연 금리 차이로 별도 계산하므로 반올림에 따른 소액 차이가 있을 수 있습니다.',
    caution:
      '원금이 유지되고 이자만 납부하는 단순 가정입니다. 원리금 상환, 실제 일수, 우대금리, 중도상환수수료는 반영하지 않습니다.',
  };
}
function calculateHousing(context) {
  const annual = Math.round((context.rentPrincipal * context.rentRate) / 100);
  const monthly = Math.round((context.rentPrincipal * context.rentRate) / 1200);
  return {
    monthly,
    annual,
    label: '추가 대출 월 이자',
    result: won(monthly),
    caption: `전세 추가 대출 · 연 ${rate(context.rentRate)}%`,
    summary: `월 ${won(monthly)}`,
    description: `추가 대출 ${money(context.rentPrincipal)} · 연 이자 ${won(annual)}`,
    color: '',
    rows: [
      ['추가 대출 원금', money(context.rentPrincipal)],
      ['적용 연 금리', rate(context.rentRate) + '%'],
      ['월 이자', won(monthly)],
      ['연 이자', won(annual)],
    ],
    formula:
      '추가 대출 월 이자 = 추가 대출 원금 × 연 금리(%) ÷ 1,200. 보증금 전체가 아니라 실제로 추가 대출받을 금액을 입력하세요.',
    caution:
      '보증보험료, 대출 실행 비용, 원금 상환액은 포함하지 않습니다. 대출 가능 한도나 승인 여부를 판단하는 계산이 아닙니다.',
  };
}
function calculateMarket(context) {
  const base = context.dollars * context.exchangeRate;
  const referenceBase = context.dollars * context.referenceExchangeRate;
  const fee = Math.round((base * context.exchangeFeeRate) / 100);
  const total = Math.round(base * (1 + context.exchangeFeeRate / 100));
  const compareTotal = Math.round(referenceBase * (1 + context.exchangeFeeRate / 100));
  const difference = total - compareTotal;
  return {
    base: Math.round(base),
    fee,
    total,
    compareTotal,
    difference,
    label: '달러 매수 예상 비용',
    result: won(total),
    caption: `${num(context.dollars)} USD · ${num(context.exchangeRate)}원/USD`,
    summary: `${won(total)}`,
    description:
      difference === 0
        ? '비교 환율과 원화 비용이 같아요.'
        : `비교 환율보다 ${absWon(difference)} ${difference < 0 ? '적어요.' : '많아요.'}`,
    color: '',
    rows: [
      ['환전할 달러', num(context.dollars) + ' USD'],
      ['환율 적용 원화', won(Math.round(base))],
      ['추가 수수료', won(fee)],
      ['비교 환율 적용 비용', won(compareTotal)],
      ['비용 차이', signed(difference) + '원'],
    ],
    formula:
      '달러 매수 비용 = 달러 금액 × 적용 환율 × (1 + 추가 수수료율 ÷ 100). 비교 환율에도 같은 수수료율을 적용하고 최종 비용을 원 단위로 반올림합니다.',
    caution:
      '환율에 은행 스프레드가 이미 포함되어 있다면 추가 수수료율을 0%로 두세요. 실제 환율·환전 우대·거래 가능 여부는 은행에서 확인해야 합니다.',
  };
}
function calculation(id, context) {
  const required = {
    interest: ['currentRate', 'compareRate'],
    housing: ['rentRate'],
    market: ['exchangeRate', 'referenceExchangeRate'],
  };
  if (required[id]?.some((key) => !Number.isFinite(context[key]))) {
    const label = id === 'market' ? '환율' : '금리';
    return {
      pending: true,
      label,
      result: '입력 필요',
      summary: label + ' 입력 필요',
      caption: label + ' 직접 입력 필요',
    };
  }
  if (id === 'interest') return calculateInterest(context);
  if (id === 'housing') return calculateHousing(context);
  if (id === 'market') return calculateMarket(context);
  return null;
}
export { calculation };
