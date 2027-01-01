// 원문 기사 페이지에 적힌 기자 이름. 수집 DB에는 자동 발행 기사 원문이 대부분 없어(일부만 모은다) 원문 페이지의 구조화 데이터에서 읽는다.
// 서버 전용. 이름을 못 읽으면 null이며 화면은 그 자리를 비운다 — 짐작해서 채우지 않는다.

const SOURCE = /^https:\/\/(?:www|signal)\.sedaily\.com\//;
const CACHE_SECONDS = 86_400;
const TIMEOUT_MS = 2500;

export interface Person { name: string; title: string; url?: string; expertise?: string }

function people(html: string): Person[] {
  for (const [, json] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(json) as { '@type'?: string; author?: unknown };
      if (data['@type'] !== 'NewsArticle') continue;
      const list = [data.author].flat() as { '@type'?: string; name?: unknown; jobTitle?: unknown; url?: unknown; knowsAbout?: unknown }[];
      return list.flatMap((a) => (a?.['@type'] === 'Person' && typeof a.name === 'string' && a.name.trim()
        ? [{ name: a.name.trim(), title: typeof a.jobTitle === 'string' ? a.jobTitle.trim() : '',
          url: typeof a.url === 'string' && SOURCE.test(a.url) ? a.url : undefined,
          expertise: typeof a.knowsAbout === 'string' ? a.knowsAbout.trim() : undefined }] : []));
    } catch {
      // 깨진 구조화 데이터는 건너뛴다.
    }
  }
  // 시그널 지면은 구조화 데이터 없이 제목 아래 "○○○ 기자" 한 줄로 적는다.
  const signal = /class="view_top">\s*<ul>\s*<li>([가-힣]{2,4}) (기자|특파원|선임기자)<\/li>/.exec(html);
  return signal ? [{ name: signal[1], title: signal[2] }] : [];
}

/** "박민주·이완기 기자". 직함이 다르면 "홍길동 기자, 김철수 특파원". 직함이 없는 기고자는 적힌 그대로 둔다. */
export function parseReporters(html: string): string | null {
  return byline(people(html));
}

function byline(authors: Person[]) {
  const groups: { names: string[]; title: string }[] = [];
  for (const { name, title } of authors) {
    const last = groups.at(-1);
    if (title && last?.title === title) last.names.push(name);
    else groups.push({ names: [name], title });
  }
  return groups.map((g) => [g.names.join('·'), g.title].filter(Boolean).join(' ')).join(', ') || null;
}

export async function fetchSourceCredits(sourceUrl: string | null | undefined) {
  if (!sourceUrl || !SOURCE.test(sourceUrl)) return null;
  try {
    const res = await fetch(sourceUrl, {
      headers: { 'User-Agent': 'AILENS/1.0 (+https://ailens.sedaily.ai)' },
      signal: AbortSignal.timeout(TIMEOUT_MS), next: { revalidate: CACHE_SECONDS },
    });
    if (!res.ok) return null;
    const authors = people(await res.text());
    return authors.length ? { authors, label: byline(authors) } : null;
  } catch {
    return null;
  }
}

export async function fetchSourceReporters(sourceUrl: string | null | undefined) {
  return (await fetchSourceCredits(sourceUrl))?.label ?? null;
}
