import type { AssetPoint, AssetYearFile } from '../../birthday/data/birthdayAssets';
import { ASSET_SERIES_FROM } from '../../birthday/data/birthdayAssets';
import { WAGES } from '../../birthday/data/birthdayCatalog';
import { number, wageAt } from '../../birthday/lib/birthdayModel';
import { onOrBefore } from '../../birthday/lib/birthdayAssets';
import { assetYearUrl, parseAssetYear } from '../../birthday/lib/useBirthdayAssets';

// 추억 영수증에 싣는 그날의 실제 경제 지표 — 가짜 가격 대신(스펙 4.2). 최저시급·원/달러 환율·당시 물가 3종.
// 코스피는 한국거래소 시세의 상업 게시 범위를 확인하기 전까지 싣지 않는다(스펙 8-1, birthday-assets/출처_이용조건.md).
// 값이 없는 지표는 줄을 만들지 않는다. 추정·보간으로 채우지 않는다. 모든 줄에 기준과 출처를 붙인다.

export interface IndicatorRow {
  key: 'wage' | 'usd' | 'cpi';
  label: string;
  value: string;
  /** 기준 — '그날 종가', '직전 영업일(2009-11-27) 종가', '1988년 1월 1일 고시' 등. */
  basis: string;
  source: string;
}

/** 환율을 '직전 영업일 값'으로 대신해도 되는 최대 일수(연휴·주말). 이보다 오래된 값은 그날의 값으로 보지 않는다. */
const MAX_STALE_DAYS = 10;
const dayNumber = (iso: string) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
/** 환율은 시안처럼 소수 두 자리를 고정한다(1,175.00원). */
const fixed2 = (value: number) => value.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const koDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };

export function indicatorRows(date: string, file: AssetYearFile | null): IndicatorRow[] {
  const rows: IndicatorRow[] = [];

  const wage = wageAt(date);
  if (wage) {
    const since = WAGES.findLast(([start]) => start <= date)?.[0] ?? date;
    rows.push({ key: 'wage', label: '최저시급', value: `${number(wage, 1)}원`, basis: `${koDate(since)} 고시`, source: '최저임금위원회' });
  }

  if (file?.usdkrw) {
    if (date >= ASSET_SERIES_FROM.usdDaily) {
      const point = onOrBefore<AssetPoint>(file.usdkrw.daily, date, ([at]) => at);
      if (point && dayNumber(date) - dayNumber(point[0]) <= MAX_STALE_DAYS) {
        rows.push({ key: 'usd', label: '원/달러 환율', value: `${fixed2(point[1])}원`, basis: point[0] === date ? '그날 종가' : `직전 영업일(${point[0]}) 종가`, source: '한국은행 ECOS' });
      }
    } else {
      const month = file.usdkrw.monthly.find(([at]) => at === date.slice(0, 7));
      if (month) rows.push({ key: 'usd', label: '원/달러 환율', value: `${fixed2(month[1])}원`, basis: '그달 월평균', source: '한국은행 ECOS' });
    }
  }

  const cpi = file?.cpi?.find(([at]) => at === date.slice(0, 7));
  if (cpi) rows.push({ key: 'cpi', label: '당시 물가', value: `${number(cpi[1], 1)}`, basis: `${koDate(`${cpi[0]}-01`).replace(/ 1일$/, '')} 소비자물가지수(2020=100)`, source: '국가데이터처' });

  return rows;
}

// 연도 파일은 같은 해 안에서 한 번만 받는다(주소에 드러나는 것은 연도뿐이다).
const files = new Map<number, Promise<AssetYearFile | null>>();
export function loadYearFile(year: number): Promise<AssetYearFile | null> {
  let request = files.get(year);
  if (!request) {
    request = fetch(assetYearUrl(year))
      .then(response => (response.ok ? response.json() as Promise<unknown> : null))
      .then(raw => (raw ? parseAssetYear(raw, year) : null))
      .catch(() => null);
    files.set(year, request);
    // 실패는 기억하지 않는다 — 다음에 다시 시도한다.
    void request.then(file => { if (!file && files.get(year) === request) files.delete(year); });
  }
  return request;
}
