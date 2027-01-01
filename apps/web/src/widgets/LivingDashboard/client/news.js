import { DATA } from './catalog.js';
import { LIVE, LIVE_ON } from './observations.js';
import { $, esc, tileById, safeUrl, searchUrl } from './format.js';
import { ICONS, icon } from './icons.js';
import { state } from './state.js';
import { resolveTile } from './context.js';
import { animateIn } from './appearance.js';
import { TILE_TOPICS } from './dashboard.js';

const LIVE_ARTICLE_TILES = new Set([
  'interest',
  'housing',
  'stock',
  'profitability',
  'disclosure',
  ...(LIVE_ON &&
  LIVE.articles &&
  LIVE.articles.labels &&
  LIVE.articles.labels.topic &&
  Object.keys(LIVE.articles.labels.topic).length
    ? Object.keys(TILE_TOPICS)
    : []),
]);
function liveArticlesOn() {
  return Boolean(LIVE_ON && LIVE.articles && Array.isArray(LIVE.articles.items));
}
function liveArticlesFor(model, limit = 3) {
  const A = LIVE.articles,
    items = A.items,
    lab = A.labels || {},
    picked = [],
    seen = new Set();
  const add = (test, reasonOf) => {
    const hits = items
      .filter((it) => !seen.has(it.id) && test(it.dims || {}, it))
      .sort(
        (a, b) =>
          b.specific - a.specific ||
          b.priority - a.priority ||
          String(b.eventAt).localeCompare(String(a.eventAt)),
      );
    for (const it of hits) {
      if (picked.length >= limit) return;
      seen.add(it.id);
      picked.push({
        it,
        reason: reasonOf(it),
      });
    }
  };
  const whyOf = (it, dim, val) => {
    const w = ((it.why || {})[dim] || {})[val];
    return w ? ` · 기사 속 근거 "${w}"` : '';
  };
  const has = (d, dim, val) => (d[dim] || []).includes(val);
  const id = model.id;
  if (id === 'interest') {
    for (const k of ['mortgage', 'jeonse', 'credit'])
      add(
        (d) => has(d, 'loan', k),
        (it) => `${lab.loan?.[k] || k} 관련${whyOf(it, 'loan', k)}`,
      );
  } else if (id === 'housing') {
    const codes = [state.profile.housingDistrict, state.profile.district]
      .filter(Boolean)
      .map((n) => [n, (LIVE.guCodes || {})[n]])
      .filter((x) => x[1]);
    for (const [n, c] of codes)
      add(
        (d) => has(d, 'region', c),
        (it) => `${n} 관련${whyOf(it, 'region', c)}`,
      );
    add(
      (d) => has(d, 'region', 'seoul'),
      () => '서울 전체 관련',
    );
    for (const k of ['jeonse', 'mortgage'])
      add(
        (d) => has(d, 'loan', k),
        (it) => `${lab.loan?.[k] || k} 관련${whyOf(it, 'loan', k)}`,
      );
    add(
      (d) => has(d, 'topic', 'supply'),
      (it) => `${lab.topic?.supply || '청약·분양'} 관련${whyOf(it, 'topic', 'supply')}`,
    );
  } else if (TILE_TOPICS[id] && LIVE_ARTICLE_TILES.has(id)) {
    for (const k of TILE_TOPICS[id])
      add(
        (d, it) => {
          if (!has(d, 'topic', k)) return false;
          if (k !== 'transport') return true;
          const word = it.why?.topic?.transport;
          return !!word && (id === 'parking' ? word.startsWith('주차') : !word.startsWith('주차'));
        },
        (it) => `${lab.topic?.[k] || k} 관련${whyOf(it, 'topic', k)}`,
      );
  } else if (id === 'stock' || id === 'profitability' || id === 'disclosure') {
    const code = state.profile.stockCode,
      name = (A.companyNames || {})[code] || (DATA.stocks[code] && DATA.stocks[code].company) || code;
    add(
      (d) => has(d, 'company', code),
      (it) => `${name} 관련${whyOf(it, 'company', code)}`,
    );
    const ind = (A.stockIndustry || {})[code];
    if (ind)
      add(
        (d) => has(d, 'industry', ind),
        () => `${lab.industry?.[ind] || ind} 업종 관련(${name} 기사가 없어 같은 업종으로 넓힘)`,
      );
  }
  return picked.map(({ it, reason }) => ({
    title: it.fact,
    publisher: it.origin || '서울경제',
    basis: it.basis,
    reason,
    link: it.link,
    other: false,
    live: true,
  }));
}
function liveArticlesEmptyHTML(model, compact = false) {
  const ready = LIVE_ARTICLE_TILES.has(model.id);
  const hours = (liveArticlesOn() && LIVE.articles.windowHours) || 24;
  const topic = esc(model.name);
  const msg = !liveArticlesOn()
    ? `${topic} 관련 기사를 불러오지 못했어요.`
    : ready
      ? `최근 ${hours}시간 동안 발행된 ${topic} 관련 기사가 없어요.`
      : `${topic} 관련 기사를 준비하고 있어요.`;
  const link = `<a href="${esc(searchUrl(model.newsQuery, 'sedaily'))}" target="_blank" rel="noopener noreferrer" aria-label="${topic} 관련 기사 서울경제에서 검색, 새 창">서울경제에서 검색 ${icon('external')}</a>`;
  if (compact) return `<p class="news-empty">${msg} ${link}</p>`;
  return `<div class="news-empty news-placeholder"><div class="news-art">${newsArt(model.id, 2)}</div><span>${msg}</span>${link}</div>`;
}
function liveNewsNote() {
  const A = LIVE.articles,
    at = A.generatedAt ? new Date(A.generatedAt) : null;
  const when =
    at && !isNaN(at)
      ? `${at.getMonth() + 1}/${at.getDate()} ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
      : '시각 미확인';
  const stale = at && !isNaN(at) && Date.now() - at.getTime() > 36 * 3600 * 1000;
  return (
    `${when} 발행 · 최근 ${A.windowHours || 24}시간 서울경제·AI LENS 기사 기준` +
    (stale ? ' 발행이 지연되어 최신 기사가 아닐 수 있습니다.' : '')
  );
}
function articlesFor(model) {
  return liveArticlesOn() ? liveArticlesFor(model) : [];
}
function newsArt(id, index) {
  const tile = tileById.get(id);
  const colors = {
    blue: ['#e3f1f5', '#8bbdc8', '#24546d'],
    green: ['#dff5ee', '#74c9b7', '#106b6b'],
    orange: ['#f3f3df', '#b4d4b7', '#3b7067'],
    purple: ['#e6eff5', '#a2becf', '#365777'],
    red: ['#e2f2f2', '#8bbfc4', '#275c6c'],
  };
  const [a, b, c] = colors[tile.color] || colors.blue;
  const gid = `article_art_${tile.slot}_${index}`;
  let shape = '';
  if (index === 0) {
    shape = `<circle cx="85" cy="22" r="17" fill="#fff" opacity=".48"/>
      <path d="M0 100V46L28 30v70M112 100V36L88 23v77" fill="${c}" opacity=".28"/>
      <path d="M19 100V24L60 8v92Z" fill="${c}"/>
      <path d="M60 8 92 23v77H60Z" fill="${b}"/>
      <path d="M26 30 55 20v9L26 39Zm0 17 29-10v9l-29 10Zm0 17 29-10v9L26 73Zm0 17 29-10v9L26 90Z" fill="${a}" opacity=".8"/>
      <path d="M66 21 85 30v8l-19-8Zm0 17 19 9v8l-19-8Zm0 17 19 9v8l-19-8Zm0 17 19 9v8l-19-8Z" fill="#fff" opacity=".5"/>
      <circle cx="78" cy="64" r="21" fill="#fff" opacity=".96"/>
      <g transform="translate(65 51) scale(1.08)" stroke="${c}" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[tile.icon]}</g>`;
  } else if (index === 1) {
    shape = `<rect x="10" y="12" width="92" height="76" rx="10" fill="#fff" opacity=".9"/>
      <path d="M18 28H95M18 43H95M18 58H95M18 73H95" stroke="${b}" opacity=".45"/>
      <rect x="21" y="59" width="10" height="17" rx="3" fill="${b}"/>
      <rect x="38" y="46" width="10" height="30" rx="3" fill="${b}"/>
      <rect x="55" y="38" width="10" height="38" rx="3" fill="${c}"/>
      <rect x="72" y="50" width="10" height="26" rx="3" fill="${c}"/>
      <path d="M20 40 38 29 56 36 75 25 93 43" stroke="#159c8c" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
      <circle cx="75" cy="25" r="4" fill="#159c8c"/>`;
  } else {
    shape = `<g transform="rotate(-10 56 50)">
      <rect x="25" y="15" width="63" height="76" rx="7" fill="${c}" opacity=".4"/>
      <rect x="21" y="10" width="63" height="76" rx="7" fill="#fff"/>
      <rect x="29" y="19" width="45" height="7" rx="2" fill="${c}"/>
      <rect x="29" y="33" width="18" height="22" rx="3" fill="${b}"/>
      <path d="M53 35h21M53 42h21M53 49h16M29 62h45M29 69h45M29 76h28" stroke="${b}" stroke-width="3" stroke-linecap="round"/>
      </g><circle cx="79" cy="66" r="18" fill="${c}"/>
      <path d="m71 66 5 5 11-11" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  }
  return `<svg viewBox="0 0 112 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <rect width="112" height="100" fill="url(#${gid})"/>${shape}
  </svg>`;
}
// 홈에는 서로 다른 생활경제 주제에서 한 건씩만 보여 준다.
function homeIssues(tiles = state.homeTiles) {
  if (!liveArticlesOn()) return [];
  const stories = [];
  const seen = new Set();
  for (const tile of tiles) {
    const hit = liveArticlesFor(resolveTile(tile.id)).find(({ link, title }) =>
      title && safeUrl(link) && !seen.has(link) && !seen.has(title));
    if (!hit) continue;
    stories.push({ ...hit, tile: tile.id });
    seen.add(hit.link);
    seen.add(hit.title);
    if (stories.length === 3) break;
  }
  return stories;
}
function renderNews(animate = false, related = false) {
  const model = resolveTile(state.selected);
  const home = state.activeMenu === 'home' && !related;
  const matches = home && state.newsIds?.length ? homeIssues(state.newsIds.map(id=>tileById.get(id)).filter(Boolean)) : [];
  const issues = matches.length ? matches : home ? homeIssues() : [];
  const articles = issues.length ? issues : articlesFor(model);
  $('newsHeading').textContent = matches.length ? '이 주제의 뉴스' : issues.length ? '주요 경제 뉴스' : '함께 볼 뉴스';
  const other = articles.some((article) => article.other);
  const provider = other ? 'bigkinds' : 'sedaily';
  $('newsTopic').textContent = issues.length ? '' : model.name;
  $('newsMore').href = searchUrl(model.newsQuery, provider);
  $('newsMore').innerHTML = (other ? '빅카인즈 검색' : '관련 기사 검색') + icon('external');
  $('newsMore').setAttribute('aria-label', `${model.name} 관련 기사 검색, 새 창`);
  $('newsMore').hidden = !!issues.length || !articles.length;
  $('newsGrid').innerHTML = articles.length
    ? articles
        .map(
          (article, index) => `
    <a class="news-card" href="${esc(article.link)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(article.title + ', ' + article.publisher + ', 기사 시각 ' + article.basis + ', ' + article.reason + '. 기사 원문, 새 창')}">
      <div class="news-art">${newsArt(article.tile || state.selected, index)}</div>
      <div class="news-copy">
        <div class="news-source">
          <strong>${esc(article.publisher)}</strong>
          <span>기사 시각 ${esc(article.basis)}</span>
          ${icon('external')}
        </div>
        <h3>${esc(article.title)}</h3>
        <p class="news-reason" title="${esc(article.reason)}">${esc(article.reason.split(' · 기사 속 근거')[0])}</p>
      </div>
    </a>`,
        )
        .join('')
    : liveArticlesEmptyHTML(model);
  $('newsNote').hidden = !liveArticlesOn();
  $('newsNote').textContent = liveArticlesOn() ? liveNewsNote() : '';
  if (animate) animateIn($('newsGrid'));
}
export { liveArticlesOn, liveArticlesFor, liveArticlesEmptyHTML, renderNews };
