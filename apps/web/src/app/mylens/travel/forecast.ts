export const regions = {
  fuji: ['190000','190020','야마나시 동부·후지 5호','山梨県東部・富士五湖'],
  tokyo: ['130000','130010','도쿄 지방','東京地方'],
  osaka: ['270000','270000','오사카부','大阪府'],
  kyoto: ['260000','260010','교토부 남부','京都府南部'],
  fukuoka: ['400000','400010','후쿠오카 지방','福岡地方'],
  sapporo: ['016000','016010','이시카리 지방','石狩地方'],
} as const;
export type Forecast = { issued: string; slots: { at: string; pop: number }[] };

function timestamp(value: unknown) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:00:00\+09:00$/.test(value) ? Date.parse(value) : NaN;
}

export function forecast(raw: unknown, area: string, now = Date.now()): Forecast | null {
  const report = Array.isArray(raw) ? raw[0] : null;
  const issued = timestamp(report?.reportDatetime);
  const hours = (now - issued) / 3600000;
  if (!(hours >= 0 && hours < 15) || !Array.isArray(report?.timeSeries)) return null;
  for (const series of report.timeSeries) {
    if (!Array.isArray(series?.areas) || !Array.isArray(series.timeDefines)) continue;
    for (const row of series.areas) {
      if (row?.area?.code !== area || !Array.isArray(row.pops) || row.pops.length !== series.timeDefines.length) continue;
      const slots: Forecast['slots'] = [];
      for (const [i, at] of series.timeDefines.entries()) {
        const time = timestamp(at);
        const value = row.pops[i];
        if (!Number.isFinite(time) || time + 6 * 3600000 <= now || time >= now + 86400000 ||
            typeof value !== 'string' || !/^(100|[1-9]?\d)$/.test(value)) continue;
        slots.push({ at, pop: Number(value) });
      }
      if (slots.length) return { issued: report.reportDatetime, slots: slots.slice(0, 4) };
    }
  }
  return null;
}
