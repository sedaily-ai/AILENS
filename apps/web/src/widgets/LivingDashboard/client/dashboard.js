import { DATA } from './catalog.js';
import { LIVE, LIVE_ON } from './observations.js';
import { tileState, splitCaption, badge } from './availability.js';
import {
  stampLabel,
  $,
  esc,
  pad,
  dateKey,
  timeKey,
  menuById,
  formatDate,
  safeUrl,
  searchUrl,
} from './format.js';
import { icon, pic } from './icons.js';
import { state } from './state.js';
import { groupTiles, resolveTile } from './context.js';
import { setupHome, renderToday, renderInterests } from './home.js';
import { renderNoticeBadge } from './notices.js';
import { animateIn } from './appearance.js';

function setupStaticUI() {
  setupHome();
  $('editConditions').innerHTML = icon('settings') + '<span>내 조건 수정</span>';
  $('prevBrief').innerHTML = icon('left');
  $('nextBrief').innerHTML = icon('right');
  $('prevMonth').innerHTML = icon('left');
  $('nextMonth').innerHTML = icon('right');
  $('dialogClose').innerHTML = icon('close');
  $('pinFilter').innerHTML = icon('star') + '내 관심만 보기';
  $('addCalendar').innerHTML = icon('plus') + '내 캘린더에 추가';
  $('recommendTitle').innerHTML = '주요 일정 ' + badge(false);
  $('topButton').innerHTML = '맨 위로' + icon('up');
  const mascot = $('heroMascot');
  if (mascot.complete && mascot.naturalWidth > 0) mascot.classList.add('ready');
}
const trendLinks = {
  wallet: ['prices', '소비자·생활물가 추이'],
  house: ['housing', '매매·전세가격 추이'],
  stocks: ['earnings', '기업별 연간 실적'],
};
function updateNavigation() {
  const menu = menuById.get(state.activeMenu);
  const home = menu.id === 'home';
  const indicators = menu.id === 'indicators';
  const calendar = menu.id === 'calendar';
  const topic = !home && !indicators && !calendar;
  $('dashboard').hidden = calendar;
  $('calendarPage').hidden = !calendar;
  $('homeOverview').hidden = !home;
  $('topicBrief').hidden = !topic;
  $('bottomActions').hidden = !topic;
  $('radarSection').hidden = home || calendar;
  $('radarSection').setAttribute('aria-labelledby', indicators ? 'indicatorTitle' : 'radarTitle');
  $('indicatorTitle').hidden = !indicators;
  $('pinFilter').hidden = !indicators;
  $('radarTitle').hidden = !topic;
  const trend = trendLinks[menu.id];
  const link = $('topicTrend');
  link.hidden = !trend;
  if (trend) {
    link.href = '/mylens/trends#' + trend[0];
    link.textContent = trend[1] + ' →';
  }
  for (const link of $('livingNav').querySelectorAll('a[data-id]')) {
    if (link.dataset.id === (home ? (state.homePage === 'destinations' ? 'discover' : state.homePage || 'home') : menu.id)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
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
  $('editConditions').dataset.id = model.id;
  $('briefBasis').textContent = menuById.get(state.activeMenu).label;
  const number = model.heroNumber;
  const numericLength = String(number).length;
  const size = numericLength >= 13 ? 'extra-long' : numericLength >= 9 ? 'long' : '';
  $('heroTitle').innerHTML =
    `<span>${esc(model.heroLabel)}</span> <b class="${size}">${esc(number)}</b>`;
  const [caption, detail] = LIVE_ON ? splitCaption(model.caption) : [model.caption, ''];
  $('heroCaption').textContent = caption;
  $('heroTitle').classList.toggle('pending', tileState(model.id) !== 'live');
  const desc = $('hero').querySelector('.hero-description');
  if (!desc.dataset.base) desc.dataset.base = desc.textContent;
  const reason = state.selected === 'stock' && tileState('stock') === 'live'
      ? '최근 분기 영업이익을 전년 동기와 비교했어요.'
      : '';
  desc.textContent = [reason, detail, model.heroNote].filter(Boolean).join(' · ') || desc.dataset.base;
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
  if (state.activeMenu === 'home') renderToday(actionHTML);
  renderNoticeBadge();
}
function renderSummary() {
  if (state.activeMenu === 'home') renderInterests();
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
  const pinned = state.activeMenu === 'indicators' && state.onlyPins;
  const list = pinned ? state.pins.map(resolveTile) : groupTiles();
  $('indicatorCount').textContent = list.length;
  $('pinFilter').setAttribute('aria-pressed', String(pinned));
  $('radarTitle').textContent = menuById.get(state.activeMenu).label + ' 지표';
  if (!list.length) {
    $('radarGrid').innerHTML = '<button class="interest-add" data-do="editPins">관심 지표를 선택해 주세요 ' + icon('plus') + '</button>';
    return;
  }
  $('radarGrid').innerHTML = list
    .map((tile) => {
      const model = resolveTile(tile.id);
      const id = model.id;
      const isPinned = state.pins.includes(id);
      const { waiting, value, note, state: statusLabel } = tileContent(model);
      const style = waiting ? 'waiting' : model.valueTone;
      const pinLabel = `${model.name} ${isPinned ? '관심 지표에서 삭제' : '관심 지표에 추가'}`;
      const tileLabel = [model.name, value, note, statusLabel, model.calc ? '계산기 열기' : '보고서 열기']
        .filter(Boolean)
        .join(', ');
      const status = waiting || model.status !== 'safe' ? statusLabel : '';
      return `<div class="tile" data-tile="${id}" data-status="${model.status}">
      <button class="tile-action" data-do="detail" data-id="${id}" aria-label="${esc(tileLabel)}">
        ${pic(id)}
        <span class="tile-name">${esc(model.name)}${status ? `<small class="tile-state">${esc(status)}</small>` : ''}</span>
        <strong class="tile-value ${style}">${tileValueHTML(value)}</strong>
        <span class="tile-delta">${esc(note)}</span>
      </button>
      <button class="pin-button${isPinned ? ' pinned' : ''}" data-do="pin" data-id="${id}" aria-pressed="${isPinned}" aria-label="${esc(pinLabel)}" title="${esc(pinLabel)}">${icon('star')}</button>
    </div>`;
    })
    .join('');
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
  updateNavigation,
  externalLink,
  actionHTML,
  renderHero,
  fitHero,
  renderAgent,
  renderSummary,
  renderTiles,
  TILE_TOPICS,
};
