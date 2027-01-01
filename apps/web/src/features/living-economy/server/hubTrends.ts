import { monthlyPoints, readIndicators } from './hubHistory';

const priceTable = 'https://kosis.kr/statHtml/statHtml.do?orgId=101&tblId=DT_1J22042';
const housingTable = 'https://kosis.kr/statHtml/statHtml.do?orgId=408&tblId=DT_30404_';
const housingUnit = '2026.6＝100.0';
export const monthly = [
  { id: 'kosis-101-DT_1J22042', title: '소비자물가', series: '전월비', unit: '%', url: priceTable },
  { id: 'kosis-101-DT_1J22042-n68230', title: '생활물가', series: '생활물가지수', unit: '%', url: priceTable },
  { id: 'kosis-408-DT_30404_C012', title: '주택 매매가격지수', series: '매매가격', unit: housingUnit, url: housingTable + 'C012' },
  { id: 'kosis-408-DT_30404_C013', title: '주택 전세가격지수', series: '전세가격', unit: housingUnit, url: housingTable + 'C013' },
];

const companies = [
  ['00126380', '삼성전자'], ['00164779', 'SK하이닉스'], ['01515323', 'LG에너지솔루션'],
  ['00164742', '현대자동차'], ['00266961', 'NAVER'], ['00258801', '카카오'],
  ['00413046', '셀트리온'], ['00688996', 'KB금융'],
].map(([corp, name]) => ({ id: 'dart2-firm-' + corp, name }));

type Row = Record<string, unknown>;
function record(input: unknown): input is Row {
  return !!input && typeof input === 'object' && !Array.isArray(input);
}

function series(row: Row, name: string) {
  if (!Array.isArray(row.seriesNames) || !Array.isArray(row.series) || !Array.isArray(row.labels)) return;
  const column = row.seriesNames.indexOf(name);
  const values = row.series[column];
  if (column < 0 || column !== row.seriesNames.lastIndexOf(name) || !Array.isArray(values) ||
      row.labels.length !== values.length || !record(row.derived) || row.derived.publicationIssue ||
      row.derived.lastPeriod !== row.labels.at(-1)) return;
  return { labels: row.labels, values };
}

export function parseTrends(raw: unknown, now = Date.now()) {
  const rows = record(raw) && Array.isArray(raw.items) ? raw.items.filter(record) : [];
  const byId = (id: string) => {
    const matches = rows.filter(row => row.id === id);
    return matches.length === 1 ? matches[0] : undefined;
  };
  const charts = monthly.flatMap(spec => {
    const row = byId(spec.id);
    if (!row || row.unit !== spec.unit || row.sourceUrl !== spec.url) return [];
    const data = series(row, spec.series);
    if (!data) return [];
    const labels = data.labels.map(label => typeof label === 'string' && /^\d{2}\.\d{2}$/.test(label) ? '20' + label : label);
    const points = monthlyPoints(labels, data.values, now, spec.unit === housingUnit);
    return points ? [{ ...spec, points }] : [];
  });

  // 연도별로 맞춘다. 기업별 자료의 끝 연도와 빈칸이 다를 수 있다.
  const earnings = companies.flatMap(({ id, name }) => {
    const row = byId(id);
    if (!row || row.unit !== '억 원' || row.title !== name + ' 손익 추이' ||
        row.sourceUrl !== 'https://opendart.fss.or.kr' || !record(row.derived) || row.derived.cycle !== '연간') return [];
    const data = series(row, '영업이익');
    if (!data || !data.labels.length || !data.labels.every((year, i) =>
      typeof year === 'string' && /^20\d\d$/.test(year) && Number(year) < new Date(now).getUTCFullYear() &&
      (!i || year > data.labels[i - 1]))) return [];
    const profits = new Map<string, number>();
    data.values.forEach((value, i) => {
      if (Number.isFinite(value)) profits.set(data.labels[i], value);
    });
    return profits.size ? [{ name, profits }] : [];
  });
  const years = [...new Set(earnings.flatMap(row => [...row.profits.keys()]))].sort().slice(-3);
  return { charts, earnings, years };
}

export async function fetchTrends() {
  return parseTrends(await readIndicators([...monthly, ...companies].map(item => item.id)));
}
