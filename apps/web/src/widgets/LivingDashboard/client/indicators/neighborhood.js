import { townCache } from '../observations.js';
import { loadTown } from '../town.js';
import { pendingDetail, townTime, pendingCase, kstBasis, hmLabel } from '../observationsView.js';
import { num, signed, stampLabel } from '../format.js';
import { DATA } from '../catalog.js';

export function parking(model, v, context, H) {
  const rules = H.rules,
    t = townCache[context.district];
  if (!t || t.pending) {
    loadTown(context.district, false);
    pendingDetail(
      model,
      H,
      `${context.district} 공영주차`,
      `${context.district} 공영주차 빈자리를 불러오는 중이에요.`,
    );
    return;
  }
  const p = t.parking;
  if (t.error || !p) {
    H.setDisplay(
      `${context.district} 공영주차`,
      '확인 전',
      '서울시 실시간 주차정보',
      `빈자리 확인 전`,
      '주차 정보를 불러오지 못했어요',
      context.district,
      '확인 전',
    );
    H.setReport(
      [
        ['집계 주차장', '확인 전'],
        ['총 주차면', '확인 전'],
        ['빈자리', '확인 전'],
      ],
      `${context.district} · 최소 빈자리 ${context.parkingTarget}면`,
      '주차 정보를 불러오지 못했어요',
      `${context.district}에서 빈자리를 실시간으로 주는 공영주차장을 받지 못했습니다. 0이 아니라 '확인 전'입니다.`,
      '실제 출발 전 공식 서비스에서 확인하세요.',
    );
    return;
  }
  const top = p.lots[0];
  model.time = townTime(p.basis) || '갱신 시각 확인 전';
  const best = top && top.available != null ? top.available : 0;
  H.setDisplay(
    `${context.district} 공영주차 최다 빈자리`,
    best + '자리',
    `${model.time} · ${p.count}곳 중`,
    `빈자리 최대 ${best}면`,
    top ? top.name : '',
    context.district + ' 주차',
    best + '면',
  );
  model.valueTone = best <= context.parkingTarget ? 'up' : 'good';
  model.pinTone = model.valueTone;
  H.setReport(
    [
      ['집계 주차장', p.count + '곳'],
      [`표시된 ${p.lots.length}곳 빈자리 합`, num(p.vacant) + '면'],
      ['가장 여유', top ? `${top.name} ${top.available}면` : '확인 전'],
    ],
    `${context.district} · 최소 빈자리 ${context.parkingTarget}면`,
    `최대 ${best}면 · 내 기준 대비 ${signed(best - context.parkingTarget)}면`,
    `서울시 실시간 주차정보 기준 ${context.district}에서 빈자리를 알려 주는 공영주차장은 ${p.count}곳이고, 빈자리가 많은 순으로 ${p.lots
      .slice(0, 3)
      .map((l) => `${l.name} ${l.available}면`)
      .join(', ')}입니다.`,
    '주차 가능 대수는 빠르게 바뀔 수 있습니다. 실제 출발 전 공식 서비스에서 운영시간, 요금, 잔여 주차면을 확인하세요.',
  );
  if (!p.stale && best <= context.parkingTarget) {
    H.setChange(
      rules.parkingWeight + 10,
      true,
      `${context.district} 빈자리 ${best}면`,
      `내 기준 ${context.parkingTarget}면 이하 · ${model.time}`,
      'parking',
      '위치 확인',
    );
  }
}
export function commute(model, v, context, H) {
  const d = DATA.districts[context.district] || {},
    place = d.place,
    rules = H.rules;
  if (!place) {
    pendingCase(
      model,
      H,
      `${context.district} 혼잡도`,
      '이 구에는 실시간 핫스팟이 없어요',
      '서울시 실시간 도시데이터(핫스팟 없음)',
    );
    return;
  }
  const t = townCache[context.district];
  if (!t || t.pending) {
    loadTown(context.district, false);
    pendingDetail(model, H, `${place} 혼잡도`, `${place} 혼잡도를 불러오는 중이에요.`);
    return;
  }
  if (t.error || !t.crowd) {
    H.setDisplay(
      `${place} 혼잡도`,
      '확인 전',
      '서울시 실시간 도시데이터',
      `${place} 확인 전`,
      '실시간 혼잡도를 불러오지 못했어요',
      place,
      '확인 전',
    );
    H.setReport(
      [
        ['혼잡도', '확인 전'],
        ['인구', '확인 전'],
        ['기준', '확인 전'],
      ],
      `${context.district} · ${place}`,
      '실시간 혼잡도를 불러오지 못했어요',
      `${place}의 실시간 혼잡도를 받지 못했습니다. 0이 아니라 '확인 전'입니다.`,
      '운행·현장 안내를 먼저 확인하세요.',
    );
    return;
  }
  const c = t.crowd,
    crowded = /붐빔/.test(c.level || '');
  const range = c.min != null && c.max != null ? `${num(c.min)}~${num(c.max)}명` : '인구 범위 확인 전';
  model.time = townTime(c.measuredAt) || '측정 시각 확인 전';
  H.setDisplay(
    `${place} 혼잡도`,
    c.level || '확인 전',
    `${model.time} · 서울시 도시데이터`,
    `${place} ${c.level || '확인 전'}`,
    range,
    place,
    c.level || '확인 전',
  );
  model.pinTone = crowded ? 'up' : 'good';
  model.valueTone = crowded ? 'up' : 'good';
  H.setReport(
    [
      ['혼잡도', c.level || '확인 전'],
      ['추정 인구', range],
      ['측정', model.time || '확인 전'],
    ],
    `${context.district} · ${place}`,
    c.message || '서울시 안내 문구 없음',
    `서울시 실시간 도시데이터 기준 ${place} 일대의 혼잡도는 '${c.level || '확인 전'}'입니다.${c.message ? ' ' + c.message : ''} 구 전체가 아니라 이 핫스팟의 값이며 통신사 집계·보정으로 약 15분 늦게 나옵니다.`,
    '운행 간격과 시간대에 따라 혼잡 상황이 달라질 수 있습니다. 현장 안내와 공식 운행 정보를 먼저 확인하세요.',
  );
  if (!c.stale && c.level === '붐빔') {
    H.setChange(
      rules.commuteWeight + 6,
      false,
      `${place} 지금 붐빔`,
      `${model.time} · ${range}`,
      'metro',
      '운행 확인',
    );
  }
}
export function fuel(model, v, context, H) {
  const t = townCache[context.district];
  const label = `${context.district} 휘발유 평균`;
  if (!t || t.pending) {
    loadTown(context.district, false);
    H.setDisplay(
      label,
      '확인 중',
      '오피넷 가격을 불러오는 중이에요',
      '확인 중',
      '불러오는 중',
      label,
      '확인 중',
    );
    H.setReport(
      [
        ['상태', '불러오는 중'],
        ['출처', '한국석유공사 오피넷'],
        ['기준', '조회 시각'],
      ],
      '실시간 자료',
      `${context.district} 휘발유 평균을 불러오는 중이에요.`,
      `${context.district} 휘발유 평균을 불러오는 중이에요.`,
      '잠시 뒤 다시 열어 보세요.',
    );
    return;
  }
  const f = t.fuel;
  if (t.error || !f) {
    const why = '휘발유 가격을 불러오지 못했어요';
    H.setDisplay(label, '확인 전', '한국석유공사 오피넷', '평균가 확인 전', why, label, '확인 전');
    H.setReport(
      [
        [`${context.district} 평균/L`, '확인 전'],
        [`${context.district} 전일 대비`, '확인 전'],
        ['서울 전체 최저가/L', '확인 전'],
      ],
      `보통휘발유 · ${context.district} 평균과 서울 전체 최저가`,
      why,
      `${context.district} 보통휘발유 평균가를 받지 못했습니다. 0이나 추정값이 아니라 '확인 전'입니다.`,
      '실제 주유소 가격은 오피넷에서 직접 확인하세요.',
    );
    return;
  }
  const fmt = (x) =>
    x == null
      ? '확인 전'
      : x.toLocaleString('ko-KR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
  const dtxt =
    f.diff == null
      ? '확인 전'
      : (f.diff > 0 ? '+' : f.diff < 0 ? '−' : '') +
        Math.abs(f.diff).toLocaleString('ko-KR', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }) +
        '원';
  const low = f.seoulLowest || [];
  const lowTxt = low.length ? `${low[0].name} ${num(low[0].price)}원` : '확인 전';
  model.reading = { key:'fuel-'+context.district, label, amount:f.price, unit:'원/L', date:kstBasis(f.basis), source:'오피넷 · 보통휘발유' };
  const basis = kstBasis(f.basis);
  model.time = hmLabel(basis);
  const when = model.time
    ? (basis.length >= 16 ? stampLabel(basis) : model.time) + ' KST 조회'
    : '조회 시각 확인 전';
  H.setDisplay(
    label,
    fmt(f.price) + '원/L',
    `${when} · 보통휘발유 기준`,
    `${fmt(f.price)}원/L`,
    `${context.district} · 전일 대비 ${dtxt}`,
    '기름값',
    num(Math.round(f.price)) + '원',
  );
  model.pinTone = f.diff == null ? '' : f.diff > 0 ? 'up' : 'good';
  H.setReport(
    [
      [`${context.district} 평균/L`, fmt(f.price) + '원'],
      [`${context.district} 전일 대비`, dtxt],
      ['서울 전체 최저가/L', lowTxt],
    ],
    `보통휘발유 · ${context.district} 평균과 서울 전체 최저가`,
    `${when} · 전일 대비 ${dtxt}`,
    `${context.district} 보통휘발유 평균가는 ${fmt(f.price)}원/L입니다(오피넷 구별 평균${f.previous != null ? `, 전일 평균 ${fmt(f.previous)}원` : ''}). ${low.length ? `서울 전체 최저가 순 주유소는 ${low.map((x) => `${x.name} ${num(x.price)}원`).join(', ')}이며, ${context.district}만의 최저가는 아닙니다.` : '서울 전체 최저가 목록을 확인할 수 없습니다.'}`,
    '최저가 주유소를 찾을 때는 이동 거리와 영업시간, 셀프 여부, 유종까지 함께 확인하세요. 실제 판매가는 현장에서 확인하세요.',
  );
  if (!f.stale && f.diff != null && f.diff !== 0) {
    H.setChange(
      H.rules.fuelWeight + Math.min(20, Math.abs(f.diff) * 0.65),
      false,
      `${context.district} 휘발유 전일 대비 ${dtxt}`,
      `평균 ${fmt(f.price)}원/L · ${when}`,
      'opinet',
      '주유소 확인',
    );
  }
}
