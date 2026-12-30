import { wrong, cards } from './data.js';

/* 6. 스크립트 한 줄로 붙이기 — data-article-id 에 맞는 카드를 찾아 그 자리에 놓는다 */
const tidy = (id) => {
  // 기사 번호 · 서울경제 원문 주소 · AI LENS 주소(슬러그) 모두 받는다
  let s = String(id ?? '')
    .trim()
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '');
  s = s.slice(s.lastIndexOf('/') + 1);
  try {
    s = decodeURIComponent(s);
  } catch {
    /* 그대로 쓴다 */
  }
  return s.normalize('NFC');
};
const site = () =>
  /(^|\.)ailens\.sedaily\.ai$/.test(location.hostname)
    ? 'ailens'
    : /(^|\.)sedaily\.com$/.test(location.hostname)
      ? 'sedaily'
      : 'embed';

const mount = async ({ articleId, target = null, before = null, from = '' } = {}) => {
  const data = await cards(),
    key = tidy(articleId);
  if (!data || !key) return null;
  const article = data.articles[key] ? key : data.aliases?.[key],
    tag = data.articles[article],
    card = tag && data.cards[tag.card];
  if (!card || wrong(card)) return null; // 꼬리표가 없는 기사에는 아무것도 그리지 않는다
  const where = target || before?.parentNode;
  if (!where?.isConnected) return null;
  const old = [...where.querySelectorAll('lens-card')].find((x) => x.getAttribute('article') === article);
  if (old) return old; // 화면을 다시 그리는 사이트에서 두 장이 되지 않게
  const x = document.createElement('lens-card');
  x.card = card;
  x.setAttribute('article', article);
  x.setAttribute('from', /^[a-z0-9_-]{1,20}$/.test(from) ? from : site());
  if (target) target.append(x);
  else where.insertBefore(x, before);
  return x;
};

const attach = (script) => {
  const id = script?.dataset.articleId;
  if (!id) return; // 번호가 없으면 계산 부품만 올려 둔다(안쪽 JSON 방식 · MyLensCard.mount 용)
  const run = () => {
    const sel = script.dataset.mount,
      target = sel ? document.querySelector(sel) : null;
    const before = !sel && document.body?.contains(script) ? script : null; // 자리를 따로 주지 않으면 스크립트 줄 바로 앞
    mount({ articleId: id, target, before, from: script.dataset.from || '' }).then((x) => {
      script.dataset.state = x ? 'mounted' : 'none';
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true });
  else run();
};

// 복귀와 관련 레터 모두 공개된 기사 번호·카드·별칭을 대조한 뒤 같은 도메인만 허용한다.
export { site, mount, attach };
