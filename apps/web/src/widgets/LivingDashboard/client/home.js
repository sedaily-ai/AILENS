import { $, dateKey, esc, formatDate, maxPins } from './format.js';
import { icon } from './icons.js';
import { exTag } from './availability.js';
import { resolveTile } from './context.js';
import { state } from './state.js';
import { LIVE_ON } from './observations.js';
import { usesMyConditions } from './ranking.js';

// 같은 그림을 주제 바로가기와 관심 지표 양쪽에서 쓴다. 숫자와 상태는 텍스트로 제공한다.
const art = {
  calculator: '<rect x="5" y="2" width="30" height="36" rx="6" fill="#9477e5"/><rect x="10" y="7" width="20" height="8" rx="2" fill="#f2f0ff"/><path stroke="#fff" stroke-width="3" stroke-linecap="round" d="M12 21h.5m7 0h.5M12 27h.5m7 0h.5M12 33h.5m7 0h.5"/><rect x="25" y="19" width="5" height="15" rx="2.5" fill="#ffdc8f"/>',
  exchange: '<circle cx="15" cy="16" r="13" fill="#88d7c2"/><circle cx="24" cy="23" r="14" fill="#ffc447" stroke="#fff5d4" stroke-width="2"/><path d="M28 18c-3-3-9-2-9 1 0 5 10 2 10 7 0 4-7 5-10 1m5-13v17" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none"/>',
  wallet: '<rect x="5" y="9" width="30" height="21" rx="4" fill="#78dec5" transform="rotate(-12 5 9)"/><rect x="4" y="12" width="32" height="23" rx="5" fill="#12aa92"/><path fill="#048976" d="M4 16h32v4H4z"/><rect x="22" y="20" width="16" height="10" rx="4" fill="#99eed7"/><circle cx="27" cy="25" r="2" fill="#087967"/>',
  stocks: '<rect x="4" y="22" width="8" height="13" rx="3" fill="#adceff"/><rect x="16" y="14" width="8" height="21" rx="3" fill="#73a5fc"/><rect x="28" y="5" width="8" height="30" rx="3" fill="#4378e9"/><path d="m5 15 7-7 4 2 6-6" fill="none" stroke="#356de0" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  town: '<path fill="#96d6bf" d="m5 19 11-4 11 4 9-4 2 17-11 4-13-4-12 4Z"/><path fill="#c4efde" d="m16 15 11 4v17l-13-4Z"/><path d="M20 28S9 18.6 9 12a11 11 0 1 1 22 0c0 6.6-11 16-11 16" fill="#ff7864"/><circle cx="20" cy="12.5" r="4.6" fill="white"/>',
  house: '<path fill="#ffb96c" d="M6 17 20 5l14 12v15q0 3-3 3H9q-3 0-3-3Z"/><path fill="#ffe0a8" d="m20 6 14 12v14q0 3-3 3H20Z"/><path d="M4 19 20 5l16 14" stroke="#ed8045" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/><rect x="15" y="22" width="10" height="13" rx="2" fill="#fffaf0"/>',
  calendar: '<rect x="4" y="7" width="32" height="29" rx="6" fill="#e0d8fc"/><path d="M4 13q0-6 6-6h20q6 0 6 6v3H4Z" fill="#9982e6"/><path d="M12 5v6M28 5v6" stroke="#7057b9" stroke-width="4" stroke-linecap="round"/><path d="m14 25 4 4 8-9" fill="none" stroke="#8565d9" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
  yen: '<circle cx="15" cy="15" r="13" fill="#ffd579"/><circle cx="15" cy="15" r="9" fill="#f7af32"/><circle cx="24" cy="23" r="14" fill="#ffc349" stroke="#fff4cb" stroke-width="2"/><path d="m18 16 6 7 6-7m-6 7v8m-5-8h10m-10 4h10" stroke="#fff" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  fish: '<path d="M29 18 39 11l-2 9 2 9-10-7" fill="#5fcfc3"/><path d="M2 20Q15 1 33 20 15 39 2 20" fill="#62b5ef"/><path d="M2 20h31Q15 39 2 20" fill="#aadafc"/><path d="M14 12q8-8 11 1M15 28l7 5 1-6" fill="#4a92de"/><circle cx="11" cy="19" r="2.2" fill="#143c67"/>',
  tax: '<rect x="10" y="5" width="25" height="31" rx="4" fill="#a0dce2" transform="rotate(10 22 22)"/><rect x="5" y="4" width="24" height="32" rx="4" fill="#39b4be"/><path d="M11 12h12m-12 6h7" stroke="#e3fcff" stroke-width="3" stroke-linecap="round"/><circle cx="29" cy="28" r="9" fill="#ffd275"/><path d="m25 28 3 3 5-6" fill="none" stroke="#bb7518" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
};
const artwork = (name) => `<svg viewBox="0 0 40 40" aria-hidden="true" class="topic-art">${art[name]}</svg>`;
const topics = [
  ['wallet', '내 지갑'], ['stocks', '내 종목'], ['town', '내 동네'], ['house', '내 집'],
  ['calculator', '이자 계산'], ['tax', '세금·혜택'], ['yen', '엔화 환전'], ['fish', '수산물'],
];
const paths = { yen: '/mylens?topic=fx&amp;card=fx-jpy', fish: '/mylens/yellowtail' };

export function setupHome() {
  $('topicLinks').innerHTML = topics.map(([key, title]) => {
    const label = `<span>${artwork(key)}</span>${title}`;
    if (paths[key]) return `<a href="${paths[key]}">${label}</a>`;
    if (key === 'calculator') return `<button data-do="calc" data-id="interest">${label}</button>`;
    if (key === 'tax') return `<button data-do="detail" data-id="benefits">${label}</button>`;
    return `<a href="/mylens#${key}" data-do="nav" data-id="${key}">${label}</a>`;
  }).join('');
  $('homeDate').textContent = LIVE_ON ? formatDate(dateKey, 'weekday') : '';
  if (LIVE_ON) $('homeDate').dateTime = dateKey;
}

function artFor(model) {
  return ({ benefits: 'tax', weekly: 'calendar', market: 'exchange' })[model.id] || model.menu;
}

export function renderToday(actionHTML) {
  const personal = usesMyConditions();
  $('profileHint').textContent = personal ? '내 조건' : '조건 설정';
  const loan = { variable: '변동금리', fixed: '고정금리' }[state.profile.loanType] || '대출 없음';
  $('profileSummary').textContent = [personal ? '' : '기본값', loan, state.profile.district].filter(Boolean).join(' · ');
  $('agentRows').innerHTML = state.todayItems.map((item, index) => {
    const model = resolveTile(item.id);
    const event = item.eventId ? ` data-event="${esc(item.eventId)}"` : '';
    const detail = item.kind === 'schedule' ? 'event' : 'detail';
    const quick = actionHTML(item.action, model, { quick: true, label: item.label, eventId: item.eventId });
    const today = item.kind === 'deadline' && model.event?.days === 0;
    const reason = exTag(item.id) + (today ? '대상과 세부 일정 확인하기' : item.reason);
    const title = today ? model.event.title : item.text;
    const label = today ? '오늘 마감' : item.kind === 'change' ? model.name : item.tag;
    if (index === 0) {
      return `<div class="daily-lead">
        <button class="lead-copy" data-do="${detail}" data-id="${item.id}"${event}>
          <span class="lead-label">${esc(label)}</span>
          <strong>${esc(title)} ${icon('right')}</strong><span>${esc(reason)}</span>
        </button>${quick}
        <img alt="" width="180" height="150" src="/mylens/images/${item.eventId ? 'due' : 'trend'}.svg">
      </div>`;
    }
    return `<div class="daily-row">
      <button data-do="${detail}" data-id="${item.id}"${event}>
        ${artwork(artFor(model))}<span><strong>${esc(item.text)}</strong><small>${esc(reason)}</small></span>
      </button>${quick}
    </div>`;
  }).join('') || `<div class="daily-empty">${LIVE_ON ? '새로 확인된 변화가 없어요.' : '자료가 연결되면 오늘의 변화를 보여 드려요.'}</div>`;
}

export function renderInterests() {
  const models = state.pins.map(resolveTile);
  $('summaryItems').innerHTML = models.map((model) => {
    const pending = ['확인 중', '확인 전', '자료 미확인'].includes(model.pinValue);
    const action = model.calc ? '계산기 열기' : '보고서 열기';
    return `<button class="interest-item" data-do="detail" data-id="${model.id}"
      aria-label="${esc(model.pinLabel + ' ' + model.pinValue + ', ' + action)}">
      ${artwork(artFor(model))}<span>${esc(model.pinLabel)}</span>
      <strong class="${pending ? 'muted' : model.pinTone}">${esc(model.pinValue)}</strong>
      ${icon('right')}</button>`;
  }).join('') + (models.length < maxPins
    ? `<button class="interest-add" data-do="editPins">${icon('plus')} 관심 지표 추가</button>` : '');
}
