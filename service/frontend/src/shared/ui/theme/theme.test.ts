import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { themeBootstrap, toggleTheme } from './theme';

function openPage(entries: Record<string, string> = {}, blocked = false) {
  const dataset: { theme?: string } = {};
  const document = { documentElement: { dataset } };
  const localStorage = {
    getItem(key: string) {
      if (blocked) throw new Error('blocked');
      return entries[key] ?? null;
    },
    setItem(key: string, value: string) {
      if (blocked) throw new Error('blocked');
      entries[key] = value;
    },
  };
  let storage!: (event: { key: string | null }) => void;
  const window = { addEventListener: (_: string, listener: typeof storage) => { storage = listener; } };
  vi.stubGlobal('document', document);
  vi.stubGlobal('localStorage', localStorage);
  runInNewContext(themeBootstrap, { document, localStorage, window });
  return { dataset, storage };
}

describe('LENS 공통 테마', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('기본값은 라이트이며 직접 고른 테마를 다음 방문에 복원한다', () => {
    const entries = {};
    const { dataset } = openPage(entries);
    expect(dataset.theme).toBe('light');
    toggleTheme();
    expect(openPage(entries).dataset.theme).toBe('dark');
  });

  it('기존 MY LENS 선택을 이어받고 이후에는 공통 설정이 우선한다', () => {
    const entries = { 'mylens-v4-theme': '"dark"' };
    expect(openPage(entries).dataset.theme).toBe('dark');
    toggleTheme();
    expect(openPage(entries).dataset.theme).toBe('light');
  });

  it('다른 탭에서 바꾸거나 지운 설정을 반영한다', () => {
    const entries: Record<string, string> = {};
    const { dataset, storage } = openPage(entries);
    entries['lens-theme'] = 'dark';
    storage({ key: 'lens-theme' });
    expect(dataset.theme).toBe('dark');
    delete entries['lens-theme'];
    storage({ key: null });
    expect(dataset.theme).toBe('light');
  });

  it('저장소 접근이 막혀도 현재 화면에서 테마를 바꿀 수 있다', () => {
    const { dataset } = openPage({}, true);
    toggleTheme();
    expect(dataset.theme).toBe('dark');
    toggleTheme();
    expect(dataset.theme).toBe('light');
  });
});
