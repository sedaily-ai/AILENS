import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { cardImage, seriesForTopic } from './memoryCardData';

describe('타임머신 생활문화 카드', () => {
  it('주제 안에서 보도일 순으로 읽는다', () => {
    const groups = seriesForTopic();
    expect(groups.map(group => group.cards.map(card => card.dateISO.slice(0, 4)))).toEqual([
      ['2005', '2007', '2021'], ['1992', '1996'], ['1995', '1999'],
      ['2010', '2025'], ['1998', '2001'], ['1998', '2004', '2012'], ['1994', '2009'], ['2002', '2006'],
    ]);
  });
  it('기사별로 서로 다른 이미지 파일을 연결한다', () => {
    const cards = seriesForTopic().flatMap(group => group.cards);
    expect(new Set(cards.map(card => card.id)).size).toBe(cards.length);
    expect(new Set(cards.map(cardImage)).size).toBe(cards.length);
    for (const card of cards) expect(existsSync('public' + cardImage(card))).toBe(true);
  });
  it('영화 주제에서는 영화표와 비디오만 열고 미편성 주제는 숨긴다', () => {
    expect(seriesForTopic('cur-movies').flatMap(group => group.cards.map(card => card.id)))
      .toEqual(['19921229160255001', '19960302192116102']);
    expect(seriesForTopic('cur-books')).toEqual([]);
  });
  it.each([['cur-ramen', 3], ['cur-baseball', 2], ['cur-snack', 2]] as const)('%s 전용 카드를 연결한다', (topic, count) => {
    expect(seriesForTopic(topic)).toHaveLength(1);
    expect(seriesForTopic(topic)[0].cards).toHaveLength(count);
  });
});
