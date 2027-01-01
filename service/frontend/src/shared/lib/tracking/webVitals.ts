import { onCLS, onFCP, onINP, onLCP, onTTFB, type Metric } from 'web-vitals';
import { trackEvent } from './trackEvent';

/**
 * Core Web Vitals를 GA4로 실사용자 측정치(field data)로 보낸다. Search Console의 "핵심 웹 지표" 리포트도 같은 3개 지표(LCP/INP/CLS)를
 * CrUX 기반으로 보여 주지만 사이트 전체 단위라 페이지·포맷별로 쪼갤 수 없고, GA4로 같이 보내면 page_path별로 갈라 볼 수 있다.
 *
 * GA4 권장 파라미터 이름(metric_name/value/id/rating)을 따라 BigQuery의 GA4 표준 web vitals 쿼리 예제를 그대로 재사용할 수 있게 한다.
 * value는 CLS만 소수점(예: 0.05)이라 반올림하지 않고 그대로 보내고, 나머지(LCP/INP/TTFB/FCP, 밀리초)는 정수로 반올림한다.
 */
function report(metric: Metric, entryPath: string) {
  trackEvent('web_vitals', {
    metric_name: metric.name,
    metric_value: metric.name === 'CLS' ? metric.value : Math.round(metric.value),
    metric_id: metric.id,
    metric_rating: metric.rating,
    page_path: entryPath,
  });
}

export function reportWebVitals() {
  // INP와 CLS는 탭을 떠날 때 보고될 수 있다. 그 순간 열려 있는 메뉴에 문서 전체의 값을 잘못 배정하지 않는다.
  const entryPath = window.location.pathname;
  const send = (metric: Metric) => report(metric, entryPath);
  onLCP(send);
  onINP(send);
  onCLS(send);
  // TTFB/FCP는 Core Web Vitals 공식 3종은 아니지만 로딩 단계를 더 세분화해 볼 수 있어 같이 보낸다(같은 라이브러리 안에 있어 추가 비용이 없다).
  onTTFB(send);
  onFCP(send);
}
