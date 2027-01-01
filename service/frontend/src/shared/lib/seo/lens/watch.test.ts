import { describe, expect, it } from 'vitest';
import { watchMedia, watchPath } from './watch';

describe('영상 시청 페이지와 사이트맵 공통 기준', () => {
  const poster = 'https://cdn.test/frame.jpg';
  it('파일과 외부 플레이어 주소를 구분한다', () => {
    const contentUrl = 'https://cdn.test/news.mp4?a=1&b=2';
    expect(watchMedia(contentUrl, poster)).toEqual({ contentUrl, poster });
    const embed = watchMedia('https://www.youtube.com/watch?v=abcdefghijk');
    expect(embed?.embedUrl).toContain('/embed/abcdefghijk');
    expect(embed?.contentUrl).toBeUndefined();
  });
  it('포스터가 없는 파일과 오디오, 재생 불가능한 링크를 제외한다', () => {
    expect(watchMedia('https://cdn.test/news.mp4')).toBeNull();
    expect(watchMedia('https://cdn.test/news.mp3', poster)).toBeNull();
    expect(watchMedia('https://cdn.test/news', poster)).toBeNull();
    expect(watchMedia('javascript:alert(1)', poster)).toBeNull();
  });
  it('기사 식별자를 한 경로로 인코딩한다', () => {
    expect(watchPath('서울&경제')).toBe('/watch/' + encodeURIComponent('서울&경제'));
  });
});
