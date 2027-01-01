import { expect, it } from 'vitest';
import { buildHeaderTabs } from './headerTabs';

it.each(['mylens', 'timemachine'] as const)('%s는 같은 창에서 열고 해당 서비스만 선택 표시한다', key => {
  const selected = buildHeaderTabs(key).filter(tab => tab.active);
  expect(selected).toHaveLength(1);
  expect(selected[0].href).toBe('/' + key);
  expect(selected[0].external).toBeFalsy();
});
