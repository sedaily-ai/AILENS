import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { DistributionCard } from './DistributionCard';
import { MOMENTS, GLANCES } from '../lib/moments';
import { toShares } from '../lib/distribution';

it('두 카드에 같은 집계의 응답 수를 표시한다', () => {
  for (const total of [97, 1024]) {
    const shares = toShares({ ready: true, total, min_sample: 50, counts: { lunch: { text: total } } })!;
    for (const part of ['time', 'glance'] as const) {
      const html = renderToStaticMarkup(createElement(DistributionCard, { shares, part, moment: MOMENTS[0], glance: GLANCES[0] }));
      expect(html).toContain('응답 ' + total.toLocaleString('ko-KR') + '건 중');
    }
  }
});
