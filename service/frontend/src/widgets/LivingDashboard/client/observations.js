import { DATA, USER_PROFILE } from './catalog.js';

const LIVE = window.__MYLENS_LIVE__;
const LIVE_ON = Boolean(LIVE);
const townCache = {};
function applyLive() {
  const L = LIVE,
    M = DATA.meta,
    st = L.states;
  M.asOf = L.asOf;
  M.mode = 'live';
  M.badge = '실데이터 연동';
  M.newsNotice = '기사 제목은 예시이며, 카드를 누르면 해당 매체의 관련 기사 검색으로 연결됩니다.';
  M.externalNewsNotice =
    '생활 정보는 타사 참고 기사 검색으로 보완합니다. 기사 제목과 매체 조합은 예시이며 빅카인즈 관련 기사 검색으로 연결됩니다.';
  M.calendarNotice =
    '공식 자료로 확인된 발표·납기 일정만 표시합니다. 실제 발표 시각과 신청·납부 조건은 공식 공고를 확인하세요. .ics 파일은 종일 일정으로 생성됩니다.';
  const tile = (id) => DATA.tiles.find((t) => t.id === id);
  const src = (id) => (L.src[id] ? `${L.src[id].name} · 기준 ${L.src[id].basis}.` : '');

  if (L.interest) {
    const I = L.interest,
      t = tile('interest');
    t.values = {
      cofix: I.cofix,
      mortgageLower: I.bankLow,
    };
    t.sourceNote =
      src('interest') + ' 평균 금리·은행 최저·COFIX는 서로 다른 지표이며 개인별 최종 적용금리가 아닙니다.';
    USER_PROFILE.targetRate = Number(
      (Math.floor(((I.bankLow ?? I.ecosLatest) - 0.05) / 0.05) * 0.05).toFixed(2),
    );
    if (I.jeonseRate != null) USER_PROFILE.rentRate = Number(I.jeonseRate.toFixed(2));
  } else {
    tile('interest').values = {
      cofix: null,
      mortgageLower: null,
    };
    tile('interest').sourceNote = '금리 지표를 아직 받지 못했습니다. ';
  }
  if (L.market) {
    const K = L.market,
      t = tile('market');
    t.values = {
      exchangeRate: K.fx,
      previousExchangeRate: K.fxPrev,
      kospi: K.kospi,
      previousKospi: K.kospiPrev,
      exampleDollar: 1000,
    };
    t.sourceNote = src('market') + ' 매매기준율이며 실시간 거래 호가나 은행 적용 환율이 아닙니다.';
    USER_PROFILE.exchangeRate = K.fx;
    USER_PROFILE.referenceExchangeRate = K.fxPrev;
  } else {
    tile('market').values = {
      exchangeRate: null,
      previousExchangeRate: null,
      kospi: null,
      previousKospi: null,
    };
    tile('market').sourceNote = '환율 지표를 아직 받지 못했습니다. ';
  }
  if (L.benefits && L.benefits.focus) {
    const B = L.benefits,
      f = B.focus,
      t = tile('benefits');
    DATA.events = DATA.events.filter((e) => e.id !== 'benefitDeadline' && e.id !== 'carTax');
    DATA.meta.featuredEvents = ['bankRates', 'taxNext', 'bokJanuary'];
    const seen = new Set();
    [f, ...B.current, ...B.upcoming, B.last].filter(Boolean).forEach((x) => {
      if (seen.has(x.id)) return;
      seen.add(x.id);
      DATA.events.push({
        id: x.id === f.id ? 'taxNext' : 'tax_' + x.id,
        date: x.due,
        title: x.name + ' 납기',
        short: '세금 납기',
        topic: 'benefits',
        kind: 'deadline',
        provider: 'wetax',
        description:
          x.law +
          ' · ' +
          x.appliesTo +
          '. 납부 기간 ' +
          x.from +
          '~' +
          x.to +
          (x.to !== x.due ? ' (주말이라 ' + x.due + '까지)' : '') +
          '. D-day는 마감일 기준.',
        district: '',
        real: true,
      });
    });
    t.eventId = 'taxNext';
    t.providers = ['hometax', 'wetax'];
    t.actions = ['chooseEvent', 'wetax', 'profile'];
    t.sourceNote =
      src('benefits') +
      ' 금액(과세표준)은 연결하지 않았고 개인별 세액을 추정하지 않습니다.' +
      (L.govBenefits
        ? ' 생활지원 혜택은 행정안전부 공공서비스 혜택 정보에서 확인된 마감일을 먼저 표시하며, 개인 조건 선별은 아직 하지 않습니다.'
        : ' 생활지원 혜택은 아직 연결하지 못했습니다.');
  }
  if (L.stocks && Object.keys(L.stocks).length) {
    const ICON = {
      '035420': ['naver', 'N'],
      '005930': ['samsung', 'S'],
      '035720': ['kakao', 'K'],
      '000660': ['sk', 'SK'],
    };
    const ns = {};
    Object.values(L.stocks).forEach((s) => {
      const ic = ICON[s.code] || ['gen', s.company.slice(0, 1)];
      ns[s.code] = {
        company: s.company,
        ticker: s.company,
        code: s.code,
        price: null,
        previousPrice: null,
        defaultTarget: null,
        revenueChange: s.revenueChange,
        operatingCostChange: s.operatingCostChange,
        operatingProfitChange: s.operatingProfitChange,
        quarter: s.quarter,
        rev: s.rev,
        op: s.op,
        derived: s.derived,
        filings: s.filings,
        icon: ic[0],
        mark: ic[1],
      };
    });
    DATA.stocks = ns;
    USER_PROFILE.stockCode = ns['035420'] ? '035420' : Object.keys(ns)[0];
    USER_PROFILE.stockTargets = {};
    tile('stock').sourceNote =
      src('stock') +
      ' 4분기 값은 사업보고서 연간에서 3분기 누적을 뺀 계산값입니다. 주가는 아직 연결하지 못했습니다.';
    tile('profitability').sourceNote =
      src('profitability') + ' 기업 가치나 회계 적정성에 대한 판단이 아닙니다.';
    tile('disclosure').sourceNote =
      src('disclosure') + ' 중요 공시 종류만 추렸으며 전체 공시 목록이 아닙니다.';
  }
  const hs = {};
  Object.entries(L.housing || {}).forEach(([name, h]) => {
    hs[name] = Object.assign({}, h, {
      eventId: null,
    });
  });
  if (!Object.keys(hs).length) {
    Object.values(DATA.housing).forEach((h) => {
      h.deposit = null;
      h.previousDeposit = null;
      h.applicationCount = null;
      h.eventId = null;
    });
    tile('housing').sourceNote = '전세 실거래를 아직 받지 못했습니다. ';
  }
  if (Object.keys(hs).length) {
    DATA.housing = hs;
    USER_PROFILE.housingDistrict =
      hs['마포구']?.deposit != null
        ? '마포구'
        : Object.keys(hs).find((name) => hs[name].deposit != null) || Object.keys(hs)[0];
    const t = tile('housing');
    t.actions = ['calc', 'applyhome', 'profile'];
    t.providers = ['realty', 'applyhome', ...(L.roneIndex ? ['rone'] : [])];
    t.sourceNote =
      src('housing') +
      ' 신고 기한이 지나고 신규 계약 표본이 20건 이상인 달의 중위 보증금이며 지역 평균 시세가 아닙니다.' +
      (L.subscriptions
        ? ' 청약 공고는 청약홈(한국부동산원) 서울 아파트 모집공고 중 접수가 끝나지 않은 것입니다.'
        : ' 청약 공고는 아직 연결하지 못했습니다.') +
      (L.roneIndex
        ? ' 주간 매매·전세 가격지수는 한국부동산원 R-ONE 지수로, 금액이 아니라 기준 시점 대비 상대값이라 실거래 중위와 병기합니다.'
        : ' R-ONE 주간 가격지수는 아직 연결하지 못했습니다.') +
      (L.aptSale
        ? ' 아파트 매매 중위는 건물용도가 아파트인 거래만으로 계산한 확정 달 중위이며 전세 중위와 병기합니다.'
        : ' 아파트 매매 실거래는 아직 연결하지 못했습니다.');
  }
  if (L.subscriptions) {
    const codeName = Object.fromEntries(Object.entries(L.guCodes || {}).map(([n, c]) => [c, n]));
    const evId = (x) => 'sub_' + x.id.replace(':', '');
    L.subscriptions.items.forEach((x) => {
      const gu = x.gu ? codeName[x.gu] || '' : '';
      DATA.events.push({
        id: evId(x),
        date: x.receiptEnd,
        title: `${x.houseName} 청약 접수 마감`,
        short: '청약',
        topic: 'housing',
        kind: 'deadline',
        provider: 'applyhome',
        description: `청약홈 모집공고 · ${x.address || '서울'}${x.supplyHouseholds != null ? ` · 공급 ${x.supplyHouseholds}세대` : ''} · 접수 ${x.receiptBegin || '?'}~${x.receiptEnd}${x.winnerDate ? ` · 당첨자 발표 ${x.winnerDate}` : ''}`,
        district: gu,
        real: true,
        url: x.url,
      });
    });
    const loose = L.subscriptions.items.find((x) => !x.gu);
    Object.keys(DATA.housing || {}).forEach((name) => {
      const code = (L.guCodes || {})[name],
        hit = L.subscriptions.items.find((x) => x.gu && x.gu === code) || loose;
      DATA.housing[name].eventId = hit ? evId(hit) : null;
      DATA.housing[name].applicationCount = L.subscriptions.items.filter((x) => x.gu === code).length;
    });
  }
  if (L.govBenefits) {
    L.govBenefits.items
      .filter((x) => x.deadline)
      .forEach((x) => {
        DATA.events.push({
          id: 'gov_' + x.id.replace(':', ''),
          date: x.deadline,
          title: `${x.serviceName} 신청 마감`,
          short: '혜택',
          topic: 'benefits',
          kind: 'deadline',
          provider: 'welfare',
          description: `행정안전부 공공서비스 혜택 정보 · ${x.agency || '소관기관 확인'}${x.supportType ? ` · ${x.supportType}` : ''}${x.applyMethod ? ` · ${x.applyMethod}` : ''} · 신청기한 ${x.deadlineText || x.deadline}`,
          district: '',
          real: true,
          url: x.url,
        });
      });
  }
  const ds = {};
  Object.entries(L.districts || {}).forEach(([name, d]) => {
    ds[name] = {
      station: d.place || name,
      place: d.place,
      code: d.code,
      line: '',
      commuteTime: '',
      parkingName: name + ' 공영주차장',
    };
  });
  if (Object.keys(ds).length) {
    DATA.districts = ds;
    USER_PROFILE.district = ds['강남구'] ? '강남구' : Object.keys(ds)[0];
  }
  if (st.commute === 'live')
    tile('commute').sourceNote =
      src('commute') + ' 구 안의 대표 핫스팟 한 곳의 값이며 통신사 집계로 약 15분 늦게 나옵니다.';
  if (st.parking === 'live')
    tile('parking').sourceNote =
      src('parking') +
      ' 관광버스 전용으로 표시된 주차장을 제외하고 빈자리가 많은 최대 5곳을 보여 주며 실제 주차 가능 여부를 보장하지 않습니다.';
  if (L.basket) {
    const t = tile('basket');
    t.eventId = null;
    t.actions = ['kamis'];
    t.providers = ['kamis', ...(L.kosisCpi ? ['kosis'] : [])];
    t.sourceNote =
      src('basket') +
      ` 서울 소매가 고정 ${L.basket.items.length}품목의 단위 가격 합계이며 가구 지출액이 아닙니다. 전일·1년 전 비교는 양쪽 값이 있는 품목끼리만 합산했습니다.` +
      (L.kosisCpi
        ? ' 같은 화면에 병기하는 월간 소비자물가지수는 통계청 KOSIS 총지수(2025=100)입니다.'
        : ' KOSIS 소비자물가지수는 아직 연결하지 못했습니다.');
  } else tile('basket').sourceNote = 'KAMIS 가격을 아직 받지 못했습니다. ';
  if (st.fuel === 'live')
    tile('fuel').sourceNote =
      src('fuel') +
      ' 구 평균은 보통휘발유 기준이고, 최저가 주유소는 서울 전체에서 가격이 낮은 곳입니다. 실제 판매가는 현장에서 확인하세요.';
  else tile('fuel').sourceNote = '오피넷 가격 연동 전입니다. ';
  if (L.weekly) {
    const W = L.weekly,
      t = tile('weekly');
    const kst = (x) => {
      if (!x.kstAround) return '';
      const d = new Date(x.kstAround + '+09:00');
      return isNaN(d)
        ? ''
        : ` 한국 시각 ${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}시 무렵(추정)`;
    };
    [
      ...W.bok.map((x) => ({
        x,
        kind: 'bok',
      })),
      ...W.fomc.map((x) => ({
        x,
        kind: 'fed',
      })),
    ].forEach(({ x, kind }) => {
      DATA.events.push({
        id: 'macro_' + x.id,
        date: x.date,
        title: kind === 'bok' ? '한은 기준금리 결정' : '미국 FOMC 금리 결정',
        short: kind === 'bok' ? '금통위' : 'FOMC',
        topic: 'weekly',
        kind: 'release',
        provider: kind,
        description:
          kind === 'bok'
            ? '한국은행 통화정책방향 결정회의 · 2026-10-29 금통위 의결 일정(보도 확인)'
            : '미국 현지 날짜(연준 공식, 직전 회의에서 확정되는 잠정 일정).' +
              kst(x) +
              (x.sep ? ' · 경제전망(SEP) 발표 회의' : ''),
        district: '',
        real: true,
      });
    });
    const all = [...W.bok, ...W.fomc].sort((a, b) => a.date.localeCompare(b.date));
    t.eventId = all.length ? 'macro_' + all[0].id : null;
    t.actions = ['chooseEvent', 'bok', 'calendar'];
    t.sourceNote =
      src('weekly') +
      ' 한은 일정은 금통위 의결 보도로 확인했고, FOMC 날짜는 미국 현지 기준입니다. 금리 결정 내용은 회의 당일 공식 발표를 확인하세요.';
    DATA.meta.featuredEvents = [
      ...(DATA.meta.featuredEvents || []),
      ...[W.bok[0], W.fomc[0]].filter(Boolean).map((x) => 'macro_' + x.id),
    ];
  } else tile('weekly').sourceNote = '금리 결정 일정을 아직 확인하지 못했습니다. ';
  if (L.events?.bankRates?.date) {
    const { date, description } = L.events.bankRates;
    DATA.events.push({
      id: 'bankRates',
      date,
      title: '은행 대출금리',
      short: '대출금리',
      topic: 'interest',
      kind: 'release',
      provider: 'cofix',
      description,
      district: '',
      real: true,
    });
  }

  const realIds = new Set(DATA.events.map((e) => e.id));
  DATA.meta.featuredEvents = (DATA.meta.featuredEvents || []).filter((id) => realIds.has(id));
  DATA.tiles.forEach((t) => {
    if (t.eventId && !realIds.has(t.eventId)) t.eventId = null;
  });
  M.badge = '실데이터 연동';
}
if (LIVE_ON) {
  applyLive();
} else {
  DATA.tiles.forEach((t) => {
    t.sourceNote = '실데이터를 불러오지 못해 숫자를 비워 두었습니다. 잠시 뒤 다시 열어 보세요.';
    t.eventId = null;
  });
  DATA.events = [];
  DATA.meta.featuredEvents = [];
  DATA.meta.badge = '실데이터 미연결';
  DATA.tiles.find((x) => x.id === 'interest').values = {
    cofix: null,
    mortgageLower: null,
  };
  DATA.tiles.find((x) => x.id === 'market').values = {
    exchangeRate: null,
    previousExchangeRate: null,
    kospi: null,
    previousKospi: null,
  };
  Object.values(DATA.housing).forEach((h) => {
    h.deposit = null;
    h.previousDeposit = null;
    h.applicationCount = null;
    h.eventId = null;
  });
  DATA.meta.calendarNotice = '실데이터를 불러오지 못해 일정을 비워 두었습니다.';
}
if (!LIVE?.stocks || !Object.keys(LIVE.stocks).length) {
  Object.values(DATA.stocks).forEach((stock) =>
    Object.assign(stock, {
      operatingProfitChange: null,
      revenueChange: null,
      operatingCostChange: null,
      price: null,
      previousPrice: null,
    }),
  );
}
export { LIVE, LIVE_ON, townCache };
