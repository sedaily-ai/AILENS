import { expect, it } from 'vitest';
import { issueFeatures } from './issueFeatures';
import { episodes } from './episodes';
import { snackStories } from './snackStories';
import { issueHash, issues } from './issueCatalog';
import { resolveIssue, seriesFollowUp } from './issueCollections';

it('각 호는 같은 날의 서로 다른 주제 두 편 이상을 유일하게 참조한다', () => {
  expect(new Set(issues.map(issue => issue.date)).size).toBe(issues.length);
  for (const issue of issues) {
    const { stories, position } = resolveIssue(issueHash(issue));
    expect(position).toBe(-1);
    expect(stories.length).toBeGreaterThanOrEqual(2);
    expect(stories.length).toBe(issue.stories.length);
    expect(new Set(stories.map(s => s.topic)).size).toBe(stories.length);
    stories.forEach((story, index) => {
      const entries = story.topic === 'cur-snack' ? snackStories : episodes.filter(e => e.topic === story.topic);
      expect(entries.filter(s => s.date === issue.date)).toHaveLength(1);
      expect(resolveIssue(issueHash(issue, story)).position).toBe(index);
      expect(story.paragraphs.length).toBeGreaterThan(0);
      expect(story.title.trim()).not.toBe('');
    });
    for (const [x, y, w, h] of [issue.cut, ...stories.map(s => s.box)]) {
      expect(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1 && y + h <= 1.45).toBe(true);
    }
  }
});

it('기존 시리즈 링크와 과자 체험을 유지한다', () => {
  const first = resolveIssue('#issue/2010-02-03/cur-car');
  expect(first.stories.map(s => s.href)).toEqual([
    '/timemachine/topic/cur-ramen#story-1',
    '/timemachine/topic/cur-car#story-2',
    '/timemachine/topic/cur-snack#price',
  ]);
  expect(first.stories[2].comparison).toBe(true);
  expect(resolveIssue('#issue/2013-11-02/cur-snack').stories[2].href).toBe('/timemachine/topic/cur-snack#gum');
});

it('알 수 없는 호와 잘못된 글 주소에서는 목차로 돌아간다', () => {
  expect(resolveIssue('#issue/invalid/cur-car').position).toBe(-1);
  expect(resolveIssue('#issue/2013-11-02/missing').position).toBe(-1);
  expect(resolveIssue('#topics').position).toBe(-1);
});

it('연결한 시리즈에서 다른 회차를 바로 연다', () => {
  const links = issues.flatMap(i => i.stories.filter(s => s.followUp).map(story => {
    expect(story.followUp).not.toBe(i.date);
    const link = seriesFollowUp(story);
    expect(link?.title).toBe(episodes.find(e => e.topic === story.topic && e.date === story.followUp)?.title);
    return link?.href;
  }));
  expect(links).toEqual(['/timemachine/topic/cur-ramen#story-2', '/timemachine/topic/team-doosan#story-1']);
});

it('기획 기사 목차와 본문, 1면 출처가 같은 호를 가리킨다', () => {
  for (const entry of issueFeatures) {
    const { stories, position } = resolveIssue('#issue/' + entry.date + '/' + entry.topic);
    const story = stories[position];
    expect(story.title).toBe(entry.title);
    expect(entry.chapterArt).toHaveLength(entry.body.filter(line => line.startsWith('## ')).length);
    expect(entry.chapterArt.filter(Boolean)).toContain(entry.topic === 'cur-ramen' ? 'basket' : entry.topic === 'team-doosan' ? 'ticket' : 'freight');
    expect([story.intro, ...story.paragraphs]).toEqual(entry.body);
    expect(entry.refs.map(([date]) => date)).toContain(entry.date);
    for (const [date, , id] of entry.refs) expect(id).toContain(date.replaceAll('-', ''));
    for (const [, url] of entry.links) expect(new URL(url).protocol).toBe('https:');
  }
});
