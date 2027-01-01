import { afterEach, expect, it, vi } from 'vitest';
import { onINP, type INPMetric } from 'web-vitals';
import { trackEvent } from './trackEvent';
import { reportWebVitals } from './webVitals';

vi.mock('web-vitals', () => ({
  onCLS: vi.fn(), onFCP: vi.fn(), onINP: vi.fn(), onLCP: vi.fn(), onTTFB: vi.fn(),
}));
vi.mock('./trackEvent', () => ({ trackEvent: vi.fn() }));

afterEach(() => vi.unstubAllGlobals());

it('늦게 보고된 INP도 최초 진입 문서에 귀속한다', () => {
  const location = { pathname: '/' };
  vi.stubGlobal('window', { location });
  reportWebVitals();
  location.pathname = '/mylens';
  const send = vi.mocked(onINP).mock.calls[0][0];
  send({ name: 'INP', value: 148.4, id: 'test', rating: 'good' } as INPMetric);
  expect(trackEvent).toHaveBeenCalledWith('web_vitals', expect.objectContaining({
    page_path: '/', metric_name: 'INP', metric_value: 148,
  }));
});
