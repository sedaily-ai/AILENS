import { LIVE } from '../observations.js';
import { round, rate, money, absWon, num, signed, changeWord, won } from '../format.js';
import { USER_PROFILE } from '../catalog.js';
import { monthLabel, dayLabel, pct } from '../observationsView.js';

export function interest(model, v, context, H) {
  const L = LIVE.interest,
    c = model.calcResult,
    rules = H.rules;
  model.reading = { key:'mortgage', label:'신규 주택담보대출 평균 금리', amount:L.ecosLatest, unit:'%', date:L.ecosMonth, source:'한국은행 ECOS' };
  const avgDelta = L.ecosPrev == null ? null : round(L.ecosLatest - L.ecosPrev);
  model.eligible = context.loanType === 'variable';
  const type =
    context.loanType === 'variable' ? '변동금리' : context.loanType === 'fixed' ? '고정금리' : '대출 미사용';
  if (c.pending) {
    const avg = rate(L.ecosLatest) + '%';
    const basis = `${L.ecosMonth} 한국은행 ECOS · 예금은행 신규 취급 기준`;
    H.setDisplay('주담대 평균금리', avg, basis, avg, basis, '주담대 평균', avg);
    model.heroNote = '월 이자 차이는 현재 적용금리와 제안받은 금리를 입력하면 계산합니다.';
  } else {
    const basis = `입력·저장 금리 연 ${rate(context.currentRate)}% → ${rate(context.compareRate)}%`;
    H.setDisplay(
      c.label,
      c.result,
      `원금 ${money(context.principal)}${context.principal === USER_PROFILE.principal ? ' 예시' : ''} · ${basis}`,
      c.summary,
      basis,
      '월 이자 차이',
      absWon(c.difference),
    );
    model.valueTone = c.color;
    model.pinTone = c.color;
  }
  const bank = L.bankLow == null ? '확인 전' : rate(L.bankLow) + '%';
  const below_ = L.bankLow != null && L.bankLow <= context.targetRate;
  H.setReport(
    [
      [monthLabel(L.ecosPrevMonth) + ' 평균', L.ecosPrev == null ? '확인 전' : rate(L.ecosPrev) + '%'],
      [monthLabel(L.ecosMonth) + ' 평균', rate(L.ecosLatest) + '%'],
      ['신규 COFIX', L.cofix == null ? '확인 전' : rate(L.cofix) + '%'],
    ],
    `${type} · 원금 ${money(context.principal)}`,
    L.bankLow == null
      ? '은행별 공시 금리는 확인 전입니다.'
      : `${monthLabel(L.bankMonth)} 은행 최저 ${bank}는 관심 금리 ${rate(context.targetRate)}%보다 ${num(Math.abs(round(L.bankLow - context.targetRate)))}%p ${L.bankLow > context.targetRate ? '높아요.' : '낮아요.'}`,
    `한국은행 ECOS 기준 ${L.ecosMonth} 예금은행 주택담보대출 신규 평균 금리는 연 ${rate(L.ecosLatest)}%${avgDelta == null ? '' : `로 전월보다 ${signed(avgDelta)}%p`}입니다. 금융감독원 공시의 은행권 아파트 분할상환 최저 금리는 ${L.bankMonth || '확인 전'} 기준 ${bank}${L.bankLowName ? `(${L.bankLowName})` : ''}입니다.${L.cofix == null ? '' : ` 신규 COFIX는 ${L.cofixObs} 기준 ${rate(L.cofix)}%입니다.`} 공시 지표는 참고용입니다. 월 이자 차이는 입력·저장한 두 금리로만 계산합니다.`,
    '현재 적용금리와 실제로 제안받은 비교금리를 입력하세요. 고정금리는 금리 변경 가능일과 중도상환 비용도 확인하세요.',
  );
  if (below_ && model.eligible) {
    H.setChange(
      rules.interestWeight + 10,
      true,
      `은행 최저 ${bank} · 관심 금리 이하`,
      `${monthLabel(L.bankMonth)} 금융감독원 공시 · 목표 ${rate(context.targetRate)}%`,
      'calc',
      '이자 비교',
    );
    model.headline = {
      label: '주담대 공시 최저금리',
      number: bank,
      basis: `${monthLabel(L.bankMonth)} · 금융감독원`,
      reason: `관심 금리 ${rate(context.targetRate)}% 이하입니다. 실제 적용 금리는 대출 조건에 따라 달라요.`,
    };
  } else if (avgDelta && model.eligible) {
    const annualGap = Math.round(100_000_000 * Math.abs(avgDelta) / 100);
    H.setChange(
      rules.interestWeight + Math.min(20, Math.abs(avgDelta) * 100),
      false,
      `주담대 시장 평균 ${num(Math.abs(avgDelta))}%p ${changeWord(avgDelta)}`,
      `${monthLabel(L.ecosPrevMonth)} ${rate(L.ecosPrev)}% → ${monthLabel(L.ecosMonth)} ${rate(L.ecosLatest)}% · 한국은행 발표 · 원금 1억원 유지 시 연 이자 차이 ${won(annualGap)}`,
      'calc',
      '이자 비교',
    );
    model.headline = {
      label: '주담대 평균금리',
      number: `연 ${rate(L.ecosLatest)}%`,
      basis: `${L.ecosMonth} · 신규 취급 · 한국은행 ECOS`,
      reason: `신규 대출 기준 전월 대비 ${num(Math.abs(avgDelta))}%p ${changeWord(avgDelta)} · 내 변동금리와 비교해 보세요.`,
    };
  }
}
export function market(model, v, context, H) {
  const K = LIVE.market,
    c = model.calcResult,
    rules = H.rules;
  const exDelta = round(K.fx - K.fxPrev);
  model.reading = { key:'usd', label:'1달러 매매기준율', amount:K.fx, unit:'원', date:K.fxDate, source:'한국은행 ECOS' };
  model.headline = {
    label: '원·달러 환율',
    number: won(K.fx),
    basis: dayLabel(K.fxDate) + ' · 한국은행 ECOS',
    reason: exDelta
      ? dayLabel(K.fxPrevDate) + '보다 ' + absWon(exDelta) + ' ' + changeWord(exDelta) + ' · 매매기준율'
      : dayLabel(K.fxPrevDate) + ' 대비 매매기준율 변동이 없어요.',
  };
  const kospiCh =
    K.kospi != null && K.kospiPrev ? round(((K.kospi - K.kospiPrev) / K.kospiPrev) * 100, 1) : null;
  const example = context.dollars === USER_PROFILE.dollars;
  model.pinBasis = c.caption;
  H.setDisplay(
    c.label,
    c.result,
    c.caption + (example ? ' · 기본 금액 예시' : ''),
    c.result,
    `${num(context.dollars)}달러 매수 비용${example ? ' 예시' : ''}`,
    example ? '환전 예시' : '환전 비용',
    c.result,
  );
  H.setReport(
    [
      ['원·달러', won(K.fx)],
      ['코스피', K.kospi == null ? '확인 전' : num(K.kospi) + 'P'],
      ['코스피 변화', pct(kospiCh)],
    ],
    '한국은행 매매기준율 · 코스피 종가',
    `환율 ${won(K.fxPrev)}(${dayLabel(K.fxPrevDate)}) → ${won(K.fx)}(${dayLabel(K.fxDate)})`,
    `한국은행 ECOS 기준 ${K.fxDate} 원·달러 매매기준율은 ${won(K.fx)}입니다. ${K.fxPrevDate} 대비 ${signed(exDelta)}원입니다.${K.kospi == null ? '' : ` ${K.kospiDate} 코스피 종가는 ${num(K.kospi)}P입니다.${kospiCh == null || !K.kospiPrevDate ? '' : ` ${K.kospiPrevDate} 대비 ${pct(kospiCh)}입니다.`}`} 위 계산기에서 입력한 환율과는 구분됩니다.`,
    '매매기준율과 실제 적용 환율이 다를 수 있습니다. 은행이 제시한 최종 적용 환율로 다시 계산하세요.',
  );
  if (exDelta) {
    H.setChange(
      rules.marketWeight + Math.min(15, Math.abs(exDelta)),
      false,
      `원·달러 환율 ${absWon(exDelta)} ${changeWord(exDelta)}`,
      `${dayLabel(K.fxPrevDate)} ${won(K.fxPrev)} → ${dayLabel(K.fxDate)} ${won(K.fx)} · 한국은행 매매기준율`,
      'calc',
      '환전 계산',
    );
  }
}
