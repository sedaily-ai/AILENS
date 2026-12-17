import { describe, expect, it } from 'vitest';
import { DEFAULT_HEADLINE, DRAWER_LIMIT, anonymousHandle, headlineOf, levelOf, levelUpAt, parseDraft, parseDrawer, saveToDrawer, serialOf, untilNextLevel, type MemoryDraft } from './memoryModel';

const draft = (over: Partial<MemoryDraft> = {}): MemoryDraft => ({ date: '2009-11-28', headline: '', story: '', visibility: 'private', photo: null, createdAt: '2026-12-17T05:32:18.000Z', ...over });

describe('serialOf', () => {
  it('추억의 날짜와 만든 시각(KST)으로 YYYYMMDD-HHMMSS', () => {
    expect(serialOf('2009-11-28', '2026-12-17T05:32:18.000Z')).toBe('20091128-143218');
    expect(serialOf('2009-11-28', '2026-12-17T16:00:00.000Z')).toBe('20091128-010000');
  });
});

describe('headlineOf', () => {
  it('비우면 기본 헤드라인, 길면 자른다', () => {
    expect(headlineOf('   ')).toBe(DEFAULT_HEADLINE);
    expect(headlineOf(' 첫 월급 ')).toBe('첫 월급');
    expect(headlineOf('가'.repeat(80))).toHaveLength(40);
  });
});

describe('anonymousHandle', () => {
  it('같은 추억 번호는 늘 같은 닉네임이고, 번호가 다르면 대개 다르다', () => {
    expect(anonymousHandle('20091128-143218')).toBe(anonymousHandle('20091128-143218'));
    const names = new Set(Array.from({ length: 40 }, (_, index) => anonymousHandle(`20091128-14${String(index).padStart(2, '0')}00`)));
    expect(names.size).toBeGreaterThan(10);
    expect([...names].every(name => /^[가-힣]+$/.test(name))).toBe(true);
  });
});

describe('수집가 레벨', () => {
  it('1장부터 Lv.1, 5장 Lv.2, 10장 Lv.3', () => {
    expect([0, 1, 4, 5, 9, 10, 30].map(levelOf)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
  it('한 장을 더 저장해 레벨이 오르는 순간만 알려 준다', () => {
    expect([0, 1, 3, 4, 8, 9, 10].map(levelUpAt)).toEqual([1, null, null, 2, null, 3, null]);
  });
  it('다음 레벨까지 남은 장수', () => {
    expect([0, 1, 4, 5, 9, 10].map(untilNextLevel)).toEqual([1, 4, 1, 5, 1, null]);
  });
});

describe('saveToDrawer', () => {
  it('새 기록은 맨 앞에 쌓이고 헤드라인이 비어 있으면 기본 헤드라인이 들어간다', () => {
    const { items, added } = saveToDrawer([], draft(), '2026-12-17T05:40:00.000Z');
    expect(items).toHaveLength(1);
    expect(added?.headline).toBe(DEFAULT_HEADLINE);
    expect(added?.serial).toBe('20091128-143218');
  });
  it('같은 추억 번호는 두 번 저장하지 않는다', () => {
    const first = saveToDrawer([], draft(), 'x').items;
    const again = saveToDrawer(first, draft(), 'y');
    expect(again.added).toBeNull();
    expect(again.items).toHaveLength(1);
  });
  it('원본 사진 대신 작은 사본만 둔다', () => {
    const photo = { news: 'N', receipt: 'R', thumb: 'T', ratio: 1.5 };
    expect(saveToDrawer([], draft({ photo }), 'x').added?.photo).toEqual({ thumb: 'T', receipt: 'R', ratio: 1.5 });
  });
  it('상한을 넘으면 저장하지 않는다', () => {
    const full = Array.from({ length: DRAWER_LIMIT }, (_, index) => ({ id: `a${index}`, serial: `a${index}`, date: '2009-11-28', headline: 'h', story: '', visibility: 'private' as const, photo: null, savedAt: 'x' }));
    expect(saveToDrawer(full, draft(), 'x').added).toBeNull();
  });
});

describe('저장소 검증', () => {
  it('깨진 값·잘못된 날짜·중복 id는 버린다', () => {
    expect(parseDrawer('{')).toEqual([]);
    const ok = { id: 'a', serial: 'a', date: '2009-11-28', headline: 'h', story: 's', visibility: 'public', photo: null, savedAt: 'x' };
    const raw = JSON.stringify([ok, ok, { ...ok, id: 'b', date: '1800-01-01' }, { ...ok, id: 'c', visibility: 'x' }, null]);
    expect(parseDrawer(raw).map(item => item.id)).toEqual(['a']);
  });
  it('초안은 날짜와 공개 범위가 맞을 때만 되살린다', () => {
    expect(parseDraft(JSON.stringify(draft()))?.date).toBe('2009-11-28');
    expect(parseDraft(JSON.stringify({ ...draft(), date: '2099-01-01' }))).toBeNull();
    expect(parseDraft(JSON.stringify({ ...draft(), visibility: 'friends' }))).toBeNull();
    expect(parseDraft(null)).toBeNull();
  });
});
