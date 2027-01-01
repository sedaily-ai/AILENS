import { expect, it } from 'vitest';
import { buildHeaderTabs } from './headerTabs';

it.each(['mylens', 'timemachine'] as const)('%s는 같은 창에서 열고 해당 서비스만 선택 표시한다', key => {
  const selected = buildHeaderTabs(key).filter(tab => tab.active);
  expect(selected).toHaveLength(1);
  expect(selected[0].href).toBe('/' + key);
  expect(selected[0].external).toBeFalsy();
});

it('공통 메뉴에서 타임라인과 게임을 제외하고 그때 그 시절은 유지한다', () => {
  const paths = buildHeaderTabs().map(tab => tab.href);
  expect(paths).not.toContain('/timeline');
  expect(paths).not.toContain('/games');
  expect(paths).toContain('/timemachine');
});
