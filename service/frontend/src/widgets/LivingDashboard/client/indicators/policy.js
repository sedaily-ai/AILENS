import { LIVE } from '../observations.js';
import { pendingCase, benefitSummary } from '../observationsView.js';
import { formatDate, eventById } from '../format.js';
import { resolveEvent } from '../context.js';

export function weekly(model, v, context, H) {
  const W = LIVE.weekly,
    ev = model.event;
  if (!W || !ev) {
    pendingCase(model, H, '핵심 경제 D-day', '금리 결정 일정 확인 전', '한국은행·미국 연방준비제도');
    return;
  }
  const b = W.bok[0],
    f = W.fomc[0];
  const one = (x, name) =>
    x
      ? `${name} ${formatDate(x.date)} (${resolveEvent(eventById.get('macro_' + x.id), context)?.dday || ''})`
      : `${name} 확인된 일정 없음`;
  const bokFirst = ev.id === (b && 'macro_' + b.id);
  H.setDisplay(
    bokFirst ? '한은 기준금리 결정' : '미국 FOMC 금리 결정',
    ev.dday,
    formatDate(ev.date, 'full'),
    `${bokFirst ? '한은 금리' : 'FOMC'} ${ev.dday}`,
    formatDate(ev.date) + (bokFirst ? ' 결정 예정' : ' 미국 현지'),
    bokFirst ? '한은 금리' : 'FOMC',
    ev.dday,
  );
  H.setReport(
    [
      ['한은 결정회의', b ? formatDate(b.date) : '없음'],
      ['미국 FOMC', f ? formatDate(f.date) + ' (현지)' : '없음'],
      ['그다음 한은', W.bok[1] ? formatDate(W.bok[1].date) : '없음'],
    ],
    '다가오는 금리 결정 일정',
    `${one(b, '한은')} · ${one(f, 'FOMC')}`,
    `한국은행 금융통화위원회가 2026년 10월 29일 의결한 2027년 통화정책방향 결정회의 예정일(보도로 확인)과 미국 연방준비제도가 공표한 FOMC 일정입니다. FOMC 날짜는 미국 현지 기준이며 연준은 직전 회의에서 일정을 확정합니다.${f && f.kstAround ? ' 한국 시각으로는 다음 날 새벽에 발표되는 것이 통상입니다(추정).' : ''}`,
    '결정 내용과 발표 시각은 회의 당일 한국은행·연준 공식 발표를 확인하세요. 금리 방향을 이 화면에서 예측하지 않습니다.',
  );
}
export function benefits(model, v, context, H) {
  const B = LIVE.benefits,
    f = B.focus,
    ev = model.event;
  const carry = f.to !== f.due;
  const period = `${formatDate(f.from)}~${formatDate(f.to)}`;
  const dueTxt = carry
    ? `${formatDate(f.to)}이 주말이라 ${formatDate(f.due)}(월)까지`
    : `${formatDate(f.due)}까지`;
  const item = (x) => (x ? `${x.short} ~${formatDate(x.due)}` : '없음');
  model.headline = {
    label: f.name,
    number: ev.dday,
    basis: B.inPeriod ? '납부 기간 중' : '다음 납부 일정',
    reason: `납부 기한은 ${formatDate(f.due)}이에요. 고지서에서 대상 여부를 확인하세요.`,
  };
  H.setDisplay(
    B.inPeriod ? '지금 납부 기간' : '다음 세금 납기',
    ev.dday,
    `${f.name} · ${period}${carry ? ' · ' + dueTxt : ' · 마감 ' + formatDate(f.due)}`,
    `${f.short} ${ev.dday}`,
    B.inPeriod ? `납부 기간 중 · ${dueTxt}` : `${period} 납부 · ${dueTxt}`,
    '세금 납기',
    ev.dday,
  );
  model.pinTone = B.inPeriod ? 'up' : '';
  H.setReport(
    [
      ['지금 납부 기간', B.current.length ? B.current.map(item).join(' · ') : '없음'],
      ['다음 납기', item(B.upcoming[0])],
      ['그다음', item(B.upcoming[1])],
    ],
    B.inPeriod ? '지금 납부 기간인 세금이 있어요' : '지금 납부 기간인 세금은 없어요',
    `${period} 납부 · ${ev.dday} (${formatDate(f.due)} 마감 기준)`,
    `${f.law} 기준 법정 납기입니다. ${f.appliesTo}. ${f.note}. 납부 기간은 ${period}이고 ${dueTxt} 내면 됩니다. D-day는 시작일이 아니라 마감일(${formatDate(f.due)}) 기준으로 셉니다. 마지막 날이 토·일요일이면 다음 월요일로 보며 공휴일은 반영하지 않았습니다.`,
    '고지서의 실제 납부 기한과 대상 여부는 위택스·홈택스에서 확인하세요. 개인별 세액은 이 화면에서 추정하지 않습니다.' +
      benefitSummary(B.gov),
  );
}
