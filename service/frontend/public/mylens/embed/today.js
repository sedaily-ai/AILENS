// MY LENS 내부에서만 실행. 금액은 기존 메모에서 읽고 방문 기록에는 넣지 않는다.
(() => {
  'use strict';
  const shelf = document.getElementById('todayShelf');
  const fish = document.getElementById('saveFish');
  if (!shelf && !fish) return;
  const recentKey = 'mylens-recent-v1',
    fishKey = 'mylens-fish-v1';
  const read = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  };
  const write = (key, value) => {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  };
  const valid = (time, days) =>
    Number.isSafeInteger(time) && time <= Date.now() && Date.now() - time < days * 86400000;
  const recent = () => {
    const raw = read(recentKey);
    if (!Array.isArray(raw)) return [];
    const rows = raw
      .filter((row) => valid(row?.at, 30) && ['fish', 'yen', 'letter'].includes(row.id))
      .slice(0, 3);
    if (rows.length !== raw.length) write(recentKey, rows.length ? rows : null);
    return rows;
  };
  function remember(id, article) {
    const rows = recent().filter((item) => item.id !== id);
    rows.unshift({ id, at: Date.now(), article });
    write(recentKey, rows.slice(0, 3));
  }
  function savedFish() {
    const time = read(fishKey);
    if (valid(time, 365)) return true;
    if (time !== null) write(fishKey, null);
    return false;
  }
  if (fish) {
    remember('fish');
    const paint = () => {
      fish.hidden = false;
      fish.textContent = savedFish() ? '방어 시세 저장 해제' : '방어 시세 저장';
    };
    fish.onclick = () => {
      const removing = savedFish();
      const ok = write(fishKey, removing ? null : Date.now());
      document.getElementById('fishStatus').textContent = ok
        ? removing
          ? '저장을 해제했습니다.'
          : '이 브라우저에 1년간 저장합니다.'
        : '브라우저 저장 설정을 확인하세요.';
      paint();
    };
    paint();
    window.addEventListener('pageshow', paint);
    window.addEventListener('storage', paint);
    return;
  }

  const yenUrl = '/mylens?topic=fx&card=fx-jpy';
  const fishUrl = '/mylens/yellowtail';
  function add(parent, tag, text, cls) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    parent.append(node);
    return node;
  }
  let version = 0;
  async function render() {
    const job = ++version;
    const rows = recent();
    const article = rows.find((row) => row.id === 'letter')?.article;
    const yen = (await window.MyLensCard?.yenHome?.(/^\d{8}$/.test(article) ? article : '')) || {};
    if (job !== version) return;
    const fishPinned = savedFish();
    const saved = yen.budget || fishPinned;
    const body = document.createDocumentFragment();
    const head = add(body, 'div', '', 'today-head');
    add(head, 'h2', saved ? '오늘의 나 · 관심사' : '오늘의 나');
    add(head, 'small', '이 브라우저에만 저장');
    const grid = add(body, 'div', '', 'today-grid');
    function card(href, label, title, note, type) {
      const a = add(grid, 'a', '', 'today-card ' + type);
      a.href = href;
      add(a, 'small', label);
      add(a, 'strong', title);
      add(a, 'span', note);
    }
    if (yen.budget) {
      const memo = add(grid, 'a', '', 'today-card yen memo');
      memo.href = yenUrl;
      const { days, stage, base } = yen.trip;
      const label = ['일본 여행', yen.budget, days && days + '일', stage].filter(Boolean);
      add(memo, 'small', label.join(' · '));
      if (yen.asOf) {
        const amount = (value) => value.toLocaleString('ko-KR') + '엔';
        const ref = yen.previous
          ? '저장 때'
          : base && base !== '전 영업일'
            ? base + ' 환율 적용 때'
            : '전 영업일';
        const delta = yen.previous?.delta ?? yen.delta;
        const change =
          delta == null
            ? ref + ' 비교 자료 없음'
            : delta === 0
              ? ref + ' 대비 변동 없음'
              : ref + '보다 ' + amount(Math.abs(delta)) + (delta > 0 ? ' 더' : ' 덜');
        add(memo, 'strong', '약 ' + amount(yen.current));
        add(memo, 'span', change, 'memo-change');
        if (yen.previous) {
          add(
            memo,
            'span',
            '저장 기준 ' + yen.previous.date + ' · 약 ' + amount(yen.current - delta),
            'memo-note',
          );
        }
        if (days) add(memo, 'span', '[예시] 하루 약 ' + amount(Math.round(yen.current / days)), 'memo-note');
        add(memo, 'span', '한국은행 ECOS · ' + yen.asOf + ' · 수수료 제외', 'memo-note');
      } else {
        add(memo, 'strong', '환율 조회 실패');
        add(memo, 'span', yen.date + ' 저장');
      }
      add(memo, 'span', '여행 예산 다시 계산하기 →', 'memo-link');
    } else {
      card(
        yenUrl,
        '일본 여행 · 환전',
        '내 여행 경비, 엔화로 얼마일까?',
        '환율을 계산하고 금액을 메모하세요.',
        'yen',
      );
    }
    const quote = window.__MYLENS_LIVE__?.yellowtail;
    const fishCard = add(grid, 'a', '', 'today-card fish');
    fishCard.href = fishUrl;
    add(fishCard, 'small', fishPinned ? '저장한 시세 · 포항수협' : '제철 수산물 · 포항수협');
    add(fishCard, 'strong', '방어 위판가, 지난해와 비교하면?');
    if (quote?.count > 0 && quote.low && quote.high) {
      add(fishCard, 'span', '판매1과 · 활어 · 규격 ‘대’ · 마리당');
      const prices = add(fishCard, 'div', '', 'fish-prices');
      for (const [label, price] of [
        ['저가', quote.low],
        ['고가', quote.high],
      ]) {
        const col = add(prices, 'div', '');
        add(col, 'span', label + ' 중앙값');
        add(col, 'b', price.current.toLocaleString('ko-KR') + '원');
        add(col, 'span', '전년 대비 ' + price.percent);
      }
      add(
        fishCard,
        'span',
        quote.year + '년과 ' + quote.previousYear + '년 12월 1~26일 · 공통 관측일 ' + quote.count + '일',
        'fish-period',
      );
      add(fishCard, 'span', '해양수산부 · 관측일과 5년 흐름 보기 →', 'fish-source');
    } else {
      add(fishCard, 'span', '전년 비교 자료 없음');
    }
    if (fishPinned && !yen.budget) grid.prepend(grid.lastElementChild);
    if (saved && !(fishPinned && yen.budget)) grid.lastElementChild.classList.add('suggestion');
    const links = rows.filter((row) =>
      row.id === 'letter' ? yen.back : row.id === 'fish' ? !fishPinned : !yen.budget,
    );
    if (rows.length) {
      const line = add(body, 'div', '', 'today-recent');
      add(line, 'strong', '최근 본 항목 · 30일');
      for (const row of links) {
        const letter = row.id === 'letter';
        const a = add(
          line,
          'a',
          letter
            ? 'AI LENS · ' +
                decodeURI(new URL(yen.back).pathname.split('/').pop()).slice(11).replaceAll('-', ' ')
            : row.id === 'fish'
              ? '방어 위판가'
              : '일본 여행 환전',
        );
        a.href = letter ? yen.back : row.id === 'fish' ? fishUrl : yenUrl;
        a.rel = 'noreferrer';
      }
      if (!links.length) add(line, 'span', '위 카드에 저장됨');
      const clear = add(line, 'button', '방문 기록 지우기');
      clear.type = 'button';
      clear.onclick = () => {
        if (write(recentKey, null)) render();
        else clear.textContent = '삭제 실패 · 브라우저 설정 확인';
      };
    }
    shelf.replaceChildren(body);
    shelf.hidden = !document.querySelector('#mainNav [data-id="home"][aria-current="page"]');
  }
  window.addEventListener('mylens-trip', (event) => {
    if (/^\d{8}$/.test(event.detail)) remember('letter', event.detail);
    remember('yen');
    render();
  });
  window.addEventListener('mylens-memo', render);
  window.addEventListener('pageshow', render);
  window.addEventListener('storage', (e) => {
    if (!e.key || [recentKey, fishKey, 'lens-card.v1'].includes(e.key)) render();
  });
  render();
})();
