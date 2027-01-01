import { townCache } from './observations.js';
import { stampLabel, num, signed, round, formatDate } from './format.js';

function monthLabel(m) {
  return m ? String(m).slice(5).replace(/^0/, '') + '월' : '';
}
function dayLabel(d) {
  return d ? String(d).slice(5).replace('-', '/').replace(/^0/, '') : '';
}
function kstBasis(value) {
  if (!value) return '';
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)) {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? new Date(ms + 9 * 3600000).toISOString().slice(0, 16) : '';
  }
  return String(value);
}
function hmLabel(value) {
  return kstBasis(value).match(/(?:^|[T ])((?:[01]\d|2[0-3]):[0-5]\d)/)?.[1] || '';
}
function townReading(id, district) {
  const key = {
    commute: 'crowd',
    parking: 'parking',
    fuel: 'fuel',
  }[id];
  return key ? townCache[district]?.[key] : null;
}
function townTime(raw) {
  const basis = kstBasis(raw);
  return /^\d{4}-\d{2}-\d{2}[ T]/.test(basis) && hmLabel(basis) ? stampLabel(basis) : '';
}
function applyTownStamp(model, reading) {
  const received = townTime(reading.fetchedAt);
  const when = received ? received + ' KST' : '시각 확인 전';
  const stamp = (reading.stale ? '마지막 정상 수집 ' : '수집 ') + when;
  const observed = townTime(model.id === 'commute' ? reading.measuredAt : reading.basis);
  const label =
    model.id === 'commute' ? '혼잡 측정' : model.id === 'parking' ? '구 내 최신 갱신' : '구 평균 조회';
  const basis = label + ' ' + (observed ? observed + ' KST' : '시각 확인 전');
  model.townStamp =
    model.id === 'fuel' && observed === received && !reading.stale ? basis : basis + ' · ' + stamp;
  model.sourceNote = model.townStamp + '. ' + model.sourceNote;
  if (!reading.stale) return;
  model.stale = true;
  model.caption = '갱신 중 · ' + stamp;
  model.delta = '마지막 정상값 · ' + when;
  model.pinLabel = '갱신 중 · ' + model.pinLabel;
  model.pinTone = model.valueTone = '';
  model.detail = '새 자료를 받지 못해 이전 값을 표시합니다. ' + model.detail;
}
function benefitSummary(gov) {
  if (!gov) return ' 생활지원 혜택은 자료 확인 중입니다.';
  if (!gov.items.length) return ' 이번 조회에서 표시할 생활지원 혜택이 없습니다.';
  const labels = gov.items.slice(0, 3).map((x) => {
    const raw = String(x.deadlineText || '').replace(/\s+/g, '');
    const when = x.deadline
      ? formatDate(x.deadline) + ' 마감'
      : /^(상시|연중)(신청|접수|수시)?$/.test(raw)
        ? '상시 신청'
        : /기관|문의|개별/.test(raw)
          ? '기관 문의'
          : '신청기한 확인 필요';
    return x.serviceName + '(' + when + ')';
  });
  return (
    ' 생활지원 혜택 목록은 ' + labels.join(', ') + ' 등입니다. 대상과 신청 조건은 상세조회에서 확인하세요.'
  );
}
function bigWon(n) {
  if (n == null) return '확인 전';
  const a = Math.abs(n),
    sign = n < 0 ? '-' : '';
  if (a >= 1e12) return sign + num(round(a / 1e12, 1)) + '조원';
  if (a >= 1e8) return sign + num(Math.round(a / 1e8)) + '억원';
  return sign + num(Math.round(a / 1e4)) + '만원';
}
function pct(v) {
  return v == null ? '확인 전' : signed(v) + '%';
}
function pendingCase(model, H, label, note, source) {
  H.setDisplay(label, '자료 미확인', note, '자료 미확인', note, label, '자료 미확인');
  H.setReport(
    [
      ['상태', '자료 미확인'],
      ['연결 예정', source],
      ['표시', '확인 전'],
    ],
    '아직 연결하지 못했어요',
    note,
    `${source} 연결 전입니다. 숫자를 지어내지 않고, 연결되면 같은 자리에 채웁니다.`,
    '공식 사이트에서 직접 확인할 수 있도록 아래 링크를 열어 두었어요.',
  );
}
function pendingDetail(model, H, label, detail) {
  H.setDisplay(
    label,
    '확인 중',
    '서울시 실시간 자료를 불러오는 중',
    label + ' 확인 중',
    '불러오는 중',
    label,
    '확인 중',
  );
  H.setReport(
    [
      ['상태', '불러오는 중'],
      ['출처', '서울 열린데이터광장'],
      ['기준', '요청 시각'],
    ],
    '실시간 자료',
    detail,
    detail,
    '잠시 뒤 다시 열어 보세요.',
  );
}
export {
  monthLabel,
  dayLabel,
  kstBasis,
  hmLabel,
  townReading,
  townTime,
  applyTownStamp,
  benefitSummary,
  bigWon,
  pct,
  pendingCase,
  pendingDetail,
};
