import { DATA } from './catalog.js';
import { $, esc, tiles, tileById, menuById } from './format.js';
import { pic } from './icons.js';
import { state } from './state.js';
import { groupTiles, resolveTile } from './context.js';
import { recalculate } from './ranking.js';
import { goTop } from './appearance.js';
import {
  updateNavigation,
  actionHTML,
  renderHero,
  renderAgent,
  renderSummary,
  renderTiles,
} from './dashboard.js';
import { renderNews } from './news.js';
import { renderCalendar } from './calendarView.js';

function renderBottomActions() {
  const model = resolveTile(state.selected);
  const actions = model.actions;
  $('bottomActions').innerHTML = `
    <div class="action-bar-copy">
      ${pic(model.id)}
      <div>
        <h3>${esc(model.name)} · 다음 행동</h3>
        <p>${esc(model.investmentNotice ? DATA.meta.investmentNotice : model.calc ? '입력값을 바꿔 나에게 맞는 결과를 확인하세요.' : '공식 안내에서 세부 내용을 확인하세요.')}</p>
      </div>
    </div>
    <div class="action-buttons ${actions.length === 3 ? 'three' : ''}">
      ${actions
        .map((action, index) =>
          actionHTML(action, model, {
            primary: index === 0,
          }),
        )
        .join('')}
    </div>`;
}
function renderDashboard(animate = false) {
  if (!$('topicBrief').hidden) renderHero(animate);
  renderAgent();
  renderSummary();
  if (!$('radarSection').hidden) renderTiles();
  renderNews(animate);
  if (!$('bottomActions').hidden) renderBottomActions();
}
function rerenderAll(animate = false) {
  recalculate();
  if (state.activeMenu === 'calendar') {
    renderCalendar();
    renderAgent();
  } else {
    renderDashboard(animate);
  }
}
// 주제 화면만 주소에 남긴다. 계산 입력값이나 개인 조건은 기록하지 않는다.
const personalPages = new Set(['reports', 'discover', 'delivery', 'destinations']);
function currentRoute() {
  const key = location.hash.slice(1);
  if (personalPages.has(key) || (!location.search && menuById.has(key))) return key;
  return 'home';
}
function routeUrl(key) {
  return location.pathname + (key === 'home' ? '' : '#' + key);
}
function navigate(route, options = {}) {
  const menu = personalPages.has(route) ? 'home' : route;
  if (!menuById.has(menu)) return;
  if ($('mainContent').classList.contains('ml-trip')) {
    $('mainContent').classList.remove('ml-trip');
    $('mainContent')
      .querySelectorAll('.travel-hero,.travel-panel')
      .forEach((el) => el.remove());
    history.replaceState(null, '', location.pathname);
  }
  if (!options.restore && route !== currentRoute()) {
    history.pushState(null, '', routeUrl(route));
  }
  state.activeMenu = menu;
  state.homePage = route;
  window.dispatchEvent(new Event('mylens-view'));
  state.manualTopic = !!options.topic;
  updateNavigation();
  if (menu === 'calendar') {
    renderCalendar();
  } else {
    const list = groupTiles();
    const ids = list.map((tile) => tile.id);
    if (options.topic && ids.includes(options.topic)) {
      state.selected = options.topic;
    } else {
      state.selected =
        menu === 'indicators' || (menu === 'home' && state.homeTiles !== tiles) ? ids[0] : menuById.get(menu).initial || ids[0];
    }
    renderDashboard(true);
  }
  if (options.scroll !== false) goTop();
}
function selectTopic(id) {
  if (!tileById.has(id)) return;
  state.manualTopic = true;
  if (state.activeMenu === 'calendar' || !groupTiles().some((tile) => tile.id === id)) {
    navigate('home', {
      topic: id,
      scroll: false,
    });
    return;
  }
  const changed = state.selected !== id;
  state.selected = id;
  if (!$('topicBrief').hidden) renderHero(changed);
  renderNews(changed);
  if (!$('bottomActions').hidden) renderBottomActions();
}
function shiftTopic(direction) {
  const ids = groupTiles().map((tile) => tile.id);
  if (ids.length < 2) return;
  const index = ids.indexOf(state.selected);
  selectTopic(ids[(index + direction + ids.length) % ids.length]);
}
export { currentRoute, renderDashboard, rerenderAll, navigate, selectTopic, shiftTopic };
