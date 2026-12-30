import { selectTopic } from './navigation.js';
/* 생활경제 상세 진입 — 기사 카드의 「MY LENS에서 이어 보기」로 들어오면 그 주제를 먼저 보여 준다.
   주소 예: https://ailens.sedaily.ai/mylens?topic=loan&from=ailens&card=loan-interest&article=20122290&as_of=2026-12-03
   선택 조건은 주소에서 지우고 계산 카드에만 넘긴다. */
(() => {
  'use strict';
  /* 카드의 주제 → 첫 화면 타일 이름(운영 화면의 tiles 기준) */
  const TILE = {
    loan: 'interest',
    fx: 'market',
    jeonse: 'housing',
    house: 'housing',
    basket: 'basket',
    fuel: 'fuel',
  };
  const url = new URL(location.href),
    q = new URLSearchParams(url.search);
  const topic = q.get('topic');
  if (topic && (q.has('amount') || q.has('items'))) {
    url.searchParams.delete('amount');
    url.searchParams.delete('items');
    history.replaceState(history.state, '', url);
  }
  if (!Object.hasOwn(TILE, topic) || ['topic', 'article', 'card'].some((k) => q.getAll(k).length > 1)) return;
  // 수동 자료의 기준일은 원문 대조일이다. 정책 시행일과 구분한다.
  const manual = [
    [
      '출국 전',
      [
        [
          '제도 안내',
          'Visit Japan Web',
          '입국심사와 세관신고 정보를 미리 등록하고 휴대폰에서 QR 코드를 확인하세요.',
          '일본 디지털청',
          'https://services.digital.go.jp/ko/visit-japan-web/guide',
        ],
        [
          '에디토리얼',
          '결제 비용 비교',
          '현금은 환전 수수료, 트래블카드는 잔액과 인출 비용, 신용카드는 해외 결제 수수료를 비교하세요.',
          'MY LENS 편집 · 상품 약관 확인',
        ],
        [
          '카드 조건',
          '하나 트래블로그 체크',
          '외화 하나머니의 엔화 잔액과 현지 ATM 기기 수수료를 확인하세요.',
          '하나카드',
          'https://m.hanacard.co.kr/MKCDCM1010M.web?CD_PD_SEQ=18340&isHanaMoney=Y',
        ],
        [
          '카드 조건',
          '신한 SOL트래블 체크',
          '공항 라운지는 전월 국내 이용액 30만 원 이상일 때 본인 반기 1회, 연 2회입니다.',
          '신한카드',
          'https://www.shinhancard.com/pconts/html/card/apply/check/1225714_2206.html',
          '더라운지 앱에 카드를 등록하고 이용권을 발급받으세요. 신규 회원은 사용 등록일부터 다음 달 말까지 국내 누적 30만 원 이상 이용 후 가능합니다. 실적 제외 항목은 상품 안내를 확인하세요.',
        ],
      ],
    ],
    [
      '현지',
      [
        [
          '제도 안내',
          '일본 면세 사후 환급',
          '2026-11-01 시행 · 대상 물품은 소비세를 포함해 결제하고 반출 확인 후 판매점에서 환급받습니다.',
          '일본 국세청',
          'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shohi/6559.htm',
        ],
        ['이해용 예시', '한국·일본 쇼핑 비교', '유니클로 · 오니츠카타이거 · 포터', '가격 미제공'],
      ],
    ],
    [
      '공항',
      [
        [
          '제도 안내',
          '출국할 때 반출 확인',
          '구매일부터 90일 이내 출국 시 세관에 여권을 제시하세요. 물품 검사를 요청할 수 있습니다.',
          '일본 국세청',
          'https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/pdf/caution_en.pdf',
          '위탁 수하물에 넣을 물품은 짐을 부치기 전에 세관에서 확인받으세요. 환급 방식은 판매점에 문의하세요.',
        ],
      ],
    ],
  ];
  // 날짜 간격을 유지하고 실제 관측점만 선택한다. 데이터가 어긋나면 추이를 그리지 않는다.
  function yenPlot(parent, rate, range, add) {
    const points = rate.series;
    if (!Array.isArray(points) || points.length !== range.count || points.length < 2) return false;
    const start = Date.parse(range.start),
      end = Date.parse(rate.date);
    if (!(end > start) || points.at(-1)?.date !== rate.date || points.at(-1)?.value !== rate.now)
      return false;
    let previous = start - 1;
    for (const point of points) {
      const time = Date.parse(point?.date);
      if (
        !Number.isFinite(time) ||
        time <= previous ||
        time - previous > 864000000 ||
        !Number.isFinite(point.value) ||
        point.value < range.min ||
        point.value > range.max
      )
        return false;
      previous = time;
    }
    const chart = add(parent, 'div', '');
    chart.className = 'yen-plot';
    const readout = add(chart, 'output', '');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 360 130');
    svg.setAttribute('aria-hidden', 'true');
    chart.append(svg);
    const axis = add(chart, 'div', '');
    axis.className = 'plot-dates';
    add(axis, 'span', points[0].date.slice(0, 7));
    add(axis, 'span', '날짜별 환율 보기 ↔');
    add(axis, 'span', rate.date.slice(0, 7));
    function shape(tag, attrs) {
      const node = document.createElementNS(svg.namespaceURI, tag);
      for (const [attr, value] of Object.entries(attrs)) node.setAttribute(attr, value);
      svg.append(node);
      return node;
    }
    const xs = points.map((p) => 8 + (344 * (Date.parse(p.date) - start)) / (end - start));
    const ys = points.map((p) => 9 + (109 * (range.max - p.value)) / (range.max - range.min));
    for (const y of [9, 63, 118])
      shape('path', { d: 'M8 ' + y + 'h344', stroke: 'currentColor', opacity: 0.15 });
    const line = xs.map((x, i) => (i ? 'L' : 'M') + x.toFixed(2) + ' ' + ys[i].toFixed(2)).join(' ');
    shape('path', { d: line + ' L352 122 H8 Z', fill: 'currentColor', opacity: 0.07 });
    shape('path', {
      d: line,
      stroke: 'currentColor',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
      fill: 'none',
    });
    const marker = shape('path', { stroke: 'currentColor', 'stroke-dasharray': '3 3' });
    const dot = shape('circle', { r: 5, fill: 'currentColor', stroke: 'white', 'stroke-width': 2 });
    let index = points.length - 1;
    const show = (i) => {
      index = i;
      marker.setAttribute('d', 'M' + xs[i] + ' 4V122');
      dot.setAttribute('cx', xs[i]);
      dot.setAttribute('cy', ys[i]);
      readout.textContent = points[i].date + ' · 100엔 ' + points[i].value.toFixed(2) + '원';
      chart.setAttribute('aria-valuenow', i + 1);
      chart.setAttribute('aria-valuetext', readout.textContent);
    };
    chart.tabIndex = 0;
    chart.setAttribute('role', 'slider');
    chart.setAttribute('aria-label', '관측일별 100엔당 원화 환율');
    chart.setAttribute('aria-valuemin', 1);
    chart.setAttribute('aria-valuemax', points.length);
    chart.onkeydown = (e) => {
      const key = {
        ArrowLeft: index - 1,
        ArrowDown: index - 1,
        ArrowUp: index + 1,
        ArrowRight: index + 1,
        Home: 0,
        End: points.length - 1,
      };
      if (!Object.hasOwn(key, e.key)) return;
      e.preventDefault();
      show(Math.max(0, Math.min(points.length - 1, key[e.key])));
    };
    const select = (e) => {
      const rect = svg.getBoundingClientRect(),
        x = ((e.clientX - rect.left) * 360) / rect.width;
      show(xs.reduce((best, v, i) => (Math.abs(v - x) < Math.abs(xs[best] - x) ? i : best), 0));
    };
    svg.onpointerdown = select;
    svg.onpointermove = (e) => {
      if (e.buttons) select(e);
    };
    show(index);
    return true;
  }
  function travelPanel(card) {
    const panel = document.createElement('section');
    panel.className = 'travel-panel';
    panel.setAttribute('aria-label', '일본 여행 환전 자료');
    const add = (parent, tag, text) => {
      const node = document.createElement(tag);
      node.textContent = text;
      parent.append(node);
      return node;
    };
    const source = (parent, title, href) => {
      const a = add(parent, 'a', title);
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    };
    card.parentElement.classList.add('ml-trip');
    const poster = add(card, 'div', '');
    poster.className = 'trip-art';
    poster.slot = 'poster';
    const compare = add(panel, 'section', '');
    const checklist = add(panel, 'section', '');
    const related = add(panel, 'div', '');
    related.className = 'trip-related';
    add(compare, 'b', '01　원·엔 환율');
    add(compare, 'h2', '지난 1년, 지금은 어디쯤?');
    const trip = card.landing.trip;
    const live = window.__MYLENS_LIVE__?.travel;
    const rate = live?.yen;
    const aligned = rate && rate.date === card.card.as_of && rate.now === card.card.vars.now;
    const format = (n) => n.toLocaleString('ko-KR', { minimumFractionDigits: 2 });
    const row = (label, value) => {
      const p = add(compare, 'p', '');
      p.dataset.travelAuto = '';
      add(p, 'strong', label + ' ');
      p.append(value);
      return p;
    };
    const range = card.tripRange;
    const current = row('100엔당', format(card.card.vars.now) + '원 · ' + card.card.as_of + ' 기준');
    current.className = 'current-yen';
    const gauge = add(compare, 'div', '');
    gauge.dataset.travelAuto = '';
    if (range) {
      const gap = (rate.now - range.min).toFixed(2);
      current.append(rate.now === range.min ? ' · 1년 최저' : ' · 1년 최저보다 ' + gap + '원 높아요');
      const plotted = yenPlot(gauge, rate, range, add);
      if (!plotted) {
        const track = add(gauge, 'span', '');
        track.className = 'ml-track';
        track.style.setProperty('--position', range.position + '%');
        add(gauge, 'small', '일별 관측치 부족 · 범위만 표시');
      }
      const scale = add(gauge, 'span', '');
      scale.className = plotted ? 'plot-range' : 'ml-scale';
      add(scale, 'span', '최저 ' + format(range.min) + '원');
      add(scale, 'span', '최고 ' + format(range.max) + '원');
      const info = add(gauge, 'details', '');
      add(info, 'summary', '관측 기간과 출처');
      add(
        info,
        'p',
        range.start +
          ' ~ ' +
          rate.date +
          ' · ' +
          range.count +
          '개 관측일 · 최저~최고 범위 내 위치 ' +
          range.position +
          '%',
      );
      source(info, '한국은행 ECOS ↗', 'https://ecos.bok.or.kr/');
    } else gauge.append('동일 기준일 비교 자료 없음');
    const story = aligned && live.article;
    const news = row('서울경제', story ? '관련 보도 · ' : '같은 날짜의 원·엔 관련 기사 없음');
    news.className = 'trip-news';
    if (story) source(news, story.fact, story.link);
    const letters = card.landing?.letters || [];
    if (!letters.length) related.remove();
    if (letters.length) {
      add(related, 'h2', 'AI LENS · 엔화 관련 레터').id = 'yen-letters';
      for (const item of letters) {
        const line = add(related, 'p', item.date + ' · ');
        source(line, item.title, item.href);
      }
    }
    add(checklist, 'b', '02　여행 준비');
    add(checklist, 'h2', '어떤 정보가 필요하세요?');
    const stages = card.choices('stage');
    ['입국·카드', '면세·쇼핑', '출국·환급'].forEach((title, i) => {
      stages.children[i].textContent = title;
    });
    checklist.append(stages);
    const prompt = add(checklist, 'p', '궁금한 단계를 선택하면 필요한 절차와 공식 안내를 볼 수 있어요.');
    const groups = [];
    manual.forEach(([phase, blocks]) => {
      const section = add(checklist, 'section', '');
      groups.push(section);
      section.dataset.travelManual = '';
      section.setAttribute('aria-label', phase);
      const grid = add(section, 'div', '');
      grid.className = 'ml-grid';
      for (const [type, title, text, credit, url, extra] of blocks) {
        if (title === '한국·일본 쇼핑 비교') {
          continue;
        }
        const item = add(grid, type === '카드 조건' || type === '에디토리얼' ? 'details' : 'article', '');
        if (item.tagName === 'DETAILS') add(item, 'summary', title);
        item.className = 'ml-card';
        add(item, 'small', type + ' · 2026-12-27 검수');
        if (item.tagName !== 'DETAILS') add(item, 'h4', title);
        add(item, 'p', text);
        if (extra) {
          const more = add(item, 'details', '');
          add(more, 'summary', '세부 조건');
          add(more, 'p', extra);
        }
        if (url) source(item, credit + ' ↗', url);
        else add(item, 'strong', credit);
      }
    });
    card.showTrip = () => {
      prompt.hidden = !!trip.stage;
      groups.forEach((group, i) => {
        group.hidden = manual[i][0] !== trip.stage;
      });
    };
    card.append(panel);
    if (card.tripAmount) card.showTrip(card.tripAmount);
    window.dispatchEvent(
      new CustomEvent('mylens-trip', {
        detail: card.landing?.back ? card.getAttribute('article') : null,
      }),
    );
  }
  const tile = TILE[topic];
  const go = () => {
    if (typeof selectTopic !== 'function') return; // 화면 구조가 바뀌었으면 아무것도 하지 않는다
    try {
      selectTopic(tile);
    } catch {
      return;
    }
    const target = document.getElementById('mainContent');
    if (target && window.MyLensCard?.land) {
      window.MyLensCard.land(target, topic, q).then((card) => {
        if (card?.card.id === 'fx-jpy') travelPanel(card);
        else if (!card && topic === 'fx' && q.get('card') === 'fx-jpy') {
          const note = document.createElement('p');
          note.textContent = '엔화 환율을 확인할 수 없습니다. 아래 환율 타일은 미국 달러 기준입니다.';
          target.prepend(note);
        }
      });
    }
    document.documentElement.dataset.lensTopic = q.get('topic'); // 들어온 주제를 표시해 둔다(화면·검수용)
    window.dispatchEvent(new CustomEvent('mylens-topic', { detail: { topic, tile } }));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true });
  else go();
})();
