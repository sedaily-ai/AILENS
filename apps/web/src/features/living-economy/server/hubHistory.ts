// 데이터허브 월별 시계열은 과거 비교용이다. live 및 계산기 입력을 대체하지 않는다.
const series = {
  'usd-krw': { id: 'ecos-usd', stat: '731Y004', item: '0000001', second: '0000200', unit: '원' },
  'base-rate': { id: 'ecos-base-rate', stat: '722Y001', item: '0101000', second: undefined, unit: '연 %' },
  mortgage: { id: 'ecos-auto-121y006-becbla0302', stat: '121Y006', item: 'BECBLA0302', second: undefined, unit: '연리%' },
};
type Key = keyof typeof series;
function supported(slug: string): slug is Key {
  return Object.hasOwn(series, slug);
}

export function parseHistory(slug: Key, raw: unknown, now = Date.now()) {
  const spec = series[slug];
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const p = data.provenance as Record<string, unknown> | undefined;
  if (data.id !== spec.id || data.availability !== 'available' || data.unit !== spec.unit ||
      p?.provider !== 'ECOS' || p.cycle !== 'M' || p.statCode !== spec.stat ||
      p.itemCode1 !== spec.item || p.itemCode2 !== spec.second) return null;
  const labels = data.labels;
  const values = Array.isArray(data.series) && data.series.length === 1 ? data.series[0] : null;
  if (!Array.isArray(labels) || !Array.isArray(values) || labels.length < 12 ||
      values.length !== labels.length || labels.at(-1) !== data.latestPeriod ||
      values.at(-1) !== data.latestValue) return null;

  const points = monthlyPoints(labels, values, now, slug === 'usd-krw');
  return points && { points, unit: slug === 'usd-krw' ? '원' : '%', stat: spec.stat };
}

export function monthlyPoints(labels: unknown[], values: unknown[], now: number, positive: boolean) {
  if (labels.length < 12 || labels.length !== values.length) return null;
  const current = new Date(now + 9 * 3600000).toISOString().slice(0, 7);
  const points: { month: string; value: number }[] = [];
  let previous: number | undefined;
  for (let i = labels.length - 12; i < labels.length; i++) {
    const label = labels[i], value = values[i];
    if (typeof label !== 'string' || !/^20\d{2}\.(0[1-9]|1[0-2])$/.test(label) ||
        typeof value !== 'number' || !Number.isFinite(value) || (positive && value <= 0)) return null;
    const month = label.replace('.', '-');
    const serial = Number(label.slice(0, 4)) * 12 + Number(label.slice(5));
    if (month > current || (previous !== undefined && serial !== previous + 1)) return null;
    points.push({ month, value });
    previous = serial;
  }
  return points;
}

export async function fetchHistory(slug: string) {
  if (!supported(slug)) return null;
  return parseHistory(slug, await readIndicators([series[slug].id]));
}

export async function readIndicators(ids: string[]): Promise<unknown> {
  const path = ids.length === 1 ? encodeURIComponent(ids[0]) : 'batch?' + new URLSearchParams({ ids: ids.join(',') });
  try {
    const res = await fetch('https://open.sedaily.ai/api/indicators/' + path, {
      credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(1000),
      next: { revalidate: 3600 },
    });
    if (res.ok && res.headers.get('content-type')?.includes('application/json'))
      return await res.json();
  } catch { /* 보조 자료 오류가 기존 상세 화면에 영향을 주지 않도록 한다. */ }
  return null;
}
