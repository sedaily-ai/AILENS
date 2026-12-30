import { DATA } from './catalog.js';
import { LIVE, LIVE_ON } from './observations.js';
import { tileState, exTag, splitCaption, badge, statusLegend } from './availability.js';
import {
  stampLabel,
  $,
  esc,
  pad,
  dateKey,
  timeKey,
  maxPins,
  tiles,
  tileById,
  menuById,
  formatDate,
  safeUrl,
  searchUrl,
} from './format.js';
import { icon, pic } from './icons.js';
import { local, state } from './state.js';
import { groupTiles, resolveTile } from './context.js';
import { usesMyConditions } from './ranking.js';
import { renderNoticeBadge } from './notices.js';
import { animateIn, detailLinks } from './appearance.js';

function setupStaticUI() {
  $('mainNav').innerHTML =
    DATA.menus
      .map(
        (menu) => `<button class="nav-link" data-do="nav" data-id="${menu.id}">${esc(menu.label)}</button>`,
      )
      .join('') +
    `<details class="ml-nav"><summary>여행·수산물</summary><div>${Object.values(detailLinks).join('')}</div></details>`;
  $('notificationIcon').innerHTML = icon('bell');
  $('mobileCalendar').innerHTML = icon('calendar');
  $('mobileMenu').innerHTML = icon('menu');
  $('headerProfile').innerHTML = icon('settings') + '내 조건';
  $('profileButton').innerHTML = icon('settings') + '내 조건';
  $('editPins').innerHTML = icon('edit') + '편집';
  $('prevBrief').innerHTML = icon('left');
  $('nextBrief').innerHTML = icon('right');
  $('prevMonth').innerHTML = icon('left');
  $('nextMonth').innerHTML = icon('right');
  $('dialogClose').innerHTML = icon('close');
  $('statusLegend').innerHTML = statusLegend();
  const filters = {
    all: '전체',
    pinned: '고정',
    wallet: '지갑',
    stocks: '종목',
    town: '동네',
    house: '주거',
  };
  $('radarFilters').innerHTML = Object.entries(filters)
    .map(
      ([id, label]) =>
        `<button class="radar-filter" data-do="radarFilter" data-id="${id}" aria-controls="radarGrid">${id === 'pinned' ? icon('star') : ''}${label}</button>`,
    )
    .join('');
  $('showAllButton').innerHTML = '전체 12개 보기' + icon('right');
  $('addCalendar').innerHTML = icon('plus') + '일정·마감 추가';
  $('backHome').innerHTML = icon('left') + '레이더로 돌아가기';
  $('recommendTitle').innerHTML = icon('spark') + '까치가 미리 고른 주요 일정 ' + badge(false);
  $('topButton').innerHTML = '맨 위로' + icon('up');
  const mascot = $('heroMascot');
  if (mascot.complete && mascot.naturalWidth > 0) mascot.classList.add('ready');
}
function syncHomeSections() {
  const home = state.activeMenu === 'home';
  for (const [toggle, panel, expanded] of [
    ['homeBrief', 'hero', state.briefOpen],
    ['homeMore', 'homeTopics', state.topicsOpen],
  ]) {
    $(toggle).hidden = !home;
    $(panel).hidden = home && !expanded;
    $(toggle).setAttribute('aria-expanded', String(!$(panel).hidden));
  }
  const custom = local.get('pins', [])?.length > 0;
  $('homePins').hidden = home && !state.topicsOpen && !custom;
  $('homeMore').setAttribute('aria-controls', custom ? 'homeTopics' : 'homePins homeTopics');
}
function updateNavigation() {
  syncHomeSections();
  $('mainNav')
    .querySelectorAll('[data-id]')
    .forEach((button) => {
      const active = button.dataset.id === state.activeMenu;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  $('todayShelf').hidden = state.activeMenu !== 'home' || !$('todayShelf').childElementCount;
  $('dashboard').hidden = state.activeMenu === 'calendar';
  $('calendarPage').hidden = state.activeMenu !== 'calendar';
  const menu = menuById.get(state.activeMenu);
  document.title = `${menu.label} · 까치 | 생활경제 AI · MY LENS`;
}
function externalLink(providerId, label = '', className = 'btn', customUrl = '') {
  const provider = DATA.providers[providerId];
  if (!provider) return '';
  const url = safeUrl(customUrl || provider.url);
  if (!url) return '';
  const text = label || provider.label;
  return `<a class="${className}" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(text)} · 새 창" aria-label="${esc(text)}, 새 창">${icon('external')}<span>${esc(text)}</span></a>`;
}
function actionHTML(action, model, options = {}) {
  const { quick = false, primary = false, label = '', eventId = '' } = options;
  const definitions = {
    calc: {
      label:
        model.id === 'housing'
          ? '전세 이자 계산'
          : model.id === 'market'
            ? '환전 비용 계산'
            : '내 대출 이자 계산',
      icon: 'calc',
    },
    profile: {
      label: '내 조건 수정',
      icon: 'settings',
    },
    chooseEvent: {
      label: '일정 추가 (.ics)',
      icon: 'calendar',
    },
    refresh: {
      label: LIVE_ON ? '실시간 새로고침' : '다음 주차 예시',
      icon: 'refresh',
    },
    calendar: {
      label: '경제 달력 보기',
      icon: 'calendar',
    },
    news: {
      label: '관련 기사 검색',
      icon: 'external',
    },
    detail: {
      label: model.calc
        ? '입력값 계산'
        : tileState(model.id) === 'example'
          ? '예시 보고서 보기'
          : '보고서 보기',
      icon: model.calc ? 'calc' : 'file',
    },
  };
  const info = definitions[action];
  const className = quick
    ? 'quick' + (action === 'chooseEvent' ? ' emphasis' : '')
    : 'btn' + (primary ? ' primary' : '');
  if (action === 'news') {
    return externalLink('sedaily', label || info.label, className, searchUrl(model.newsQuery));
  }
  if (!info) {
    return externalLink(action, label, className);
  }
  const text = label || info.label;
  const evt = eventId || model.event?.id || '';
  return `<button class="${className}" data-do="${action}" data-id="${model.id}"${evt ? ` data-event="${evt}"` : ''} title="${esc(text)}" aria-label="${esc(model.name + ' · ' + text)}">${icon(info.icon)}<span>${esc(text)}</span></button>`;
}
function renderHero(animate = true) {
  const model = resolveTile(state.selected);
  if (!model) return;
  const list = groupTiles();
  const lead =
    state.activeMenu === 'home' && state.homeTiles !== tiles && state.selected === state.homeTiles[0].id;
  const item = lead && state.todayItems.find((row) => row.id === state.selected);
  $('briefBasis').textContent = lead
    ? usesMyConditions() || local.get('pins', [])?.length
      ? '내 조건 브리핑'
      : '기본 브리핑'
    : '오늘의 숫자';
  $('briefPreview').textContent = $('briefBasis').textContent + ' · ' + tileById.get(state.selected).name;
  const headline = lead && model.headline;
  const number = headline ? headline.number : model.heroNumber;
  const numericLength = String(number).length;
  const size = numericLength >= 13 ? 'extra-long' : numericLength >= 9 ? 'long' : '';
  $('heroTitle').innerHTML =
    `<span>${esc(headline ? headline.label : model.heroLabel)}</span> <b class="${size}">${esc(number)}</b>`;
  const [caption, detail] = LIVE_ON ? splitCaption(model.caption) : [model.caption, ''];
  $('heroCaption').textContent = headline ? (model.id === 'benefits' ? '' : headline.basis) : caption;
  $('heroTitle').classList.toggle('pending', tileState(model.id) !== 'live');
  const desc = document.querySelector('.hero-description');
  if (!desc.dataset.base) desc.dataset.base = desc.textContent;
  const reason = item
    ? item.text
    : state.selected === 'stock' && tileState('stock') === 'live'
      ? '최근 분기 영업이익을 전년 동기와 비교했어요.'
      : '';
  desc.textContent = headline
    ? headline.reason
    : [reason, detail, model.heroNote].filter(Boolean).join(' · ') || desc.dataset.base;
  $('heroTime').textContent = LIVE_ON ? formatDate(dateKey, 'weekday') : '자료 확인 중';
  $('heroTime').title = LIVE_ON
    ? `화면 생성 ${timeKey}${LIVE.pipelineAt ? ' · 정기판 ' + stampLabel(LIVE.pipelineAt) : ''}`
    : '';
  if (LIVE_ON) $('heroTime').dateTime = DATA.meta.asOf;
  else $('heroTime').removeAttribute('datetime');
  $('pagerCount').innerHTML =
    `<strong>${pad(list.findIndex((tile) => tile.id === state.selected) + 1)}</strong><i>/</i><span>${pad(list.length)}</span>`;
  $('heroPager').hidden = list.length <= 1;
  const button = $('briefButton');
  const report = !model.calc;
  const label = report ? '브리핑 자세히 보기' : '내 조건으로 바로 계산';
  $('briefLabel').textContent = label;
  button.dataset.do = report ? 'detail' : 'calc';
  button.dataset.id = model.id;
  button.setAttribute('aria-label', label + ' · ' + model.name);
  if (animate && state.heroRendered) animateIn($('heroBrief'));
  state.heroRendered = true;
  requestAnimationFrame(fitHero);
}
function fitHero() {
  if ($('dashboard').hidden) return;
  const title = $('heroTitle');
  const number = title.querySelector('b');
  const subject = title.querySelector('span');
  if (!number || !subject) return;
  number.style.fontSize = '';
  subject.style.fontSize = '';
  if (window.innerWidth <= 560) {
    const available = $('heroBrief').clientWidth;
    [number, subject].forEach((element, index) => {
      const width = element.scrollWidth;
      if (width > available && available > 0) {
        const size = parseFloat(getComputedStyle(element).fontSize);
        element.style.fontSize = Math.max(index ? 15 : 17, (size * available) / width - 0.5) + 'px';
      }
    });
  }
}
function renderAgent() {
  $('agentCount').hidden = !state.todayItems.length;
  $('agentCount').textContent = state.todayItems.length;
  $('agentHeading').textContent = state.todayItems.length
    ? '오늘의 주요 변화와 할 일'
    : '새로 확인된 변화가 없어요';
  $('agentHeading').closest('.agent-strip').classList.toggle('quiet', !state.todayItems.length);
  const loan =
    state.profile.loanType === 'variable'
      ? '변동금리'
      : state.profile.loanType === 'fixed'
        ? '고정금리'
        : '대출 제외';
  $('profileHint').hidden = !state.todayItems.length;
  $('profileHint').textContent =
    (usesMyConditions() ? '' : '기본 설정 · ') +
    `${loan} · ${DATA.stocks[state.profile.stockCode].company} · ${state.profile.district}`;
  $('agentRows').innerHTML = state.todayItems
    .map((item) => {
      const model = resolveTile(item.id);
      const deadline = item.kind === 'deadline';
      const detailAction = item.kind === 'schedule' ? 'event' : 'detail';
      return `<div class="agent-row">
      <button class="agent-main" data-do="${detailAction}" data-id="${item.id}"${item.eventId ? ` data-event="${item.eventId}"` : ''} aria-label="${esc(exTag(item.id) + item.text + ' · ' + item.reason + ' · 상세 보기')}">
        ${pic(item.id, 'mini')}
        <span class="agent-tag ${deadline ? 'deadline' : ''}">${esc(item.tag)}</span>
        <span class="agent-text">
          <strong>${esc(item.text)}</strong>
          <span class="agent-reason">${esc(exTag(item.id) + item.reason)}</span>
        </span>
        ${icon('right')}
      </button>
      ${actionHTML(item.action, model, {
        quick: true,
        label: item.label,
        eventId: item.eventId,
      })}
    </div>`;
    })
    .join('');
  renderNoticeBadge();
}
function renderSummary() {
  syncHomeSections();
  const models = state.pins.map((id) => resolveTile(id));
  const allWaiting = models.length > 0 && models.every((m) => m.pinValue === '자료 미확인');
  const count = `${state.pins.length}/${maxPins}`;
  $('pinCount').textContent = allWaiting ? count + ' · 자료 미확인' : count;
  let html = models
    .map((model) => {
      const long = model.pinValue.length >= 10 ? 'long' : '';
      const muted = ['확인 중', '확인 전', '자료 미확인'].includes(model.pinValue);
      const value = allWaiting
        ? ''
        : `<strong class="summary-value ${muted ? 'muted' : model.pinTone} ${long}">${esc(model.pinValue)}</strong>`;
      return `<button class="summary-item" data-do="detail" data-id="${model.id}" aria-label="${esc(model.pinLabel + ' ' + model.pinValue + (model.calc ? ', 계산기 열기' : ', 보고서 열기'))}">
      ${pic(model.id, 'tiny')}
      <span class="summary-text"><span class="summary-label">${esc(model.pinLabel)}</span>${value}</span>
    </button>`;
    })
    .join('');
  for (let index = state.pins.length; index < maxPins; index++) {
    html += `<button class="summary-item summary-empty" data-do="editPins" aria-label="고정 관심사 추가">${icon('plus')}관심사 추가</button>`;
  }
  $('summaryItems').innerHTML = html;
}
const tilePreview = {
  interest: '금리별 월 이자 차이',
  basket: '서울 주요 품목 가격',
  market: '달러 매수 예상 비용',
  benefits: '세금 납부와 신청 기한',
  stock: '분기 영업이익 변화',
  profitability: '매출과 이익 비교',
  disclosure: '관심 기업의 주요 공시',
  weekly: '한·미 금리 결정 일정',
  commute: '주요 지점 혼잡도',
  parking: '공영주차장 빈자리',
  fuel: '보통휘발유 평균가',
  housing: '전세 시세와 청약 일정',
};
function tileContent(model) {
  if (model.stale)
    return {
      waiting: true,
      value: model.value,
      note: model.delta,
      state: '갱신 중',
    };
  const pending = tileState(model.id) !== 'live';
  if (pending && model.value === '자료 미확인') {
    return {
      waiting: true,
      value: tilePreview[model.id] || model.name,
      note: model.delta.replace(/ 연결 전$/, ''),
      state: '자료 미확인',
    };
  }
  return {
    waiting: pending,
    value: model.value,
    note: model.delta,
    state: pending ? '' : DATA.statuses[model.status].label,
  };
}
function tileValueHTML(value) {
  const due = value.match(/^(.*) (D-\d+|D-day)$/i);
  return due ? esc(due[1]) + ' <span class="tile-due">' + esc(due[2]) + '</span>' : esc(value);
}
function renderTiles() {
  const list = groupTiles();
  $('radarTitle').textContent = menuById.get(state.activeMenu).title;
  $('radarCount').textContent = list.length;
  $('radarFilters').hidden = state.activeMenu !== 'home';
  for (const button of $('radarFilters').children) {
    button.setAttribute('aria-pressed', String(button.dataset.id === state.radarFilter));
    button.disabled = button.dataset.id === 'pinned' && !state.pins.length;
  }
  $('showAllButton').hidden = state.activeMenu === 'home';
  $('radarActions').classList.toggle('filtered', state.activeMenu !== 'home');
  const layout = {
    1: 'single',
    2: 'two',
    3: 'three',
  }[list.length];
  $('radarGrid').className = layout ? 'radar-grid ' + layout : 'radar-grid';
  $('radarGrid').innerHTML = list
    .map((tile) => {
      const model = resolveTile(tile.id);
      const id = model.id;
      const isPinned = state.pins.includes(id);
      const current = state.selected === id;
      const { waiting, value, note, state: statusLabel } = tileContent(model);
      const style = waiting ? 'waiting' : model.valueTone + (value.length >= 12 ? ' long' : '');
      const pinLabel = `${model.name} ${isPinned ? '고정 해제' : '상단에 고정'}`;
      const tileLabel = [model.name, value, note, statusLabel, model.calc ? '계산기 열기' : '보고서 열기']
        .filter(Boolean)
        .join(', ');
      return `<div class="tile${current ? ' selected' : ''}" data-tile="${id}" data-status="${model.status}">
      <button class="tile-action" data-do="detail" data-id="${id}" aria-pressed="${current}" aria-label="${esc(tileLabel)}">
        <span class="tile-top">
          ${pic(id)}
          <span class="tile-name">${esc(model.name)}</span>
        </span>
        <strong class="tile-value ${style}">${tileValueHTML(value)}</strong>
        <span class="tile-foot">
          <span class="tile-delta">${esc(note)}</span>
          ${!statusLabel ? '' : waiting ? `<span class="tile-wait">${icon('clock')}${esc(statusLabel)}</span>` : `<span class="tile-state"><span class="status-dot ${model.status}"></span>${esc(statusLabel)}</span>`}
        </span>
      </button>
      ${detailLinks[id] || ''}
      <button class="pin-button${isPinned ? ' pinned' : ''}" data-do="pin" data-id="${id}" aria-pressed="${isPinned}" aria-label="${esc(pinLabel)}" title="${esc(pinLabel)}">${icon('star')}</button>
    </div>`;
    })
    .join('');
}
function updateTileSelection() {
  document.querySelectorAll('[data-tile]').forEach((tile) => {
    const active = tile.dataset.tile === state.selected;
    tile.classList.toggle('selected', active);
    tile.querySelector('.tile-action').setAttribute('aria-pressed', String(active));
  });
}
const TILE_TOPICS = {
  market: ['fx'],
  basket: ['price'],
  fuel: ['fuel'],
  benefits: ['tax'],
  commute: ['transport'],
  parking: ['transport'],
  weekly: ['monetary'],
};
export {
  setupStaticUI,
  syncHomeSections,
  updateNavigation,
  externalLink,
  actionHTML,
  renderHero,
  fitHero,
  renderAgent,
  renderSummary,
  renderTiles,
  updateTileSelection,
  TILE_TOPICS,
};
