import { issueFeatures } from './issueFeatures';
import { episodes } from './episodes';
import { snackStories } from './snackStories';
import { issues, type IssueStory } from './issueCatalog';

export function resolveStory(date: string, story: IssueStory) {
  const { topic, crop } = story;
  if (topic === 'cur-snack') {
    const snack = snackStories.find(s => s.date === date);
    if (!snack || !crop) return;
    const href = '/timemachine/topic/cur-snack#' + snack.id;
    const [intro, ...paragraphs] = snack.paragraphs;
    return { ...story, title: snack.title, href, box: crop, intro, paragraphs, comparison: snack.id === 'price' };
  }
  const series = episodes.filter(e => e.topic === topic);
  const episode = series.find(e => e.date === date);
  if (!episode) return;
  return { ...story, title: episode.title, href: '/timemachine/topic/' + topic + '#story-' + (series.indexOf(episode) + 1),
    box: crop ?? episode.box, intro: episode.intro, paragraphs: episode.ending.split('\n\n'), comparison: false };
}

export function seriesFollowUp(story: IssueStory) {
  if (!story.followUp) return;
  const series = episodes.filter(e => e.topic === story.topic);
  const index = series.findIndex(e => e.date === story.followUp);
  if (index < 0) return;
  return { title: series[index].title, href: '/timemachine/topic/' + story.topic + '#story-' + (index + 1) };
}

export function resolveIssue(hash: string) {
  const [prefix, date, topic] = hash.split('/');
  const issue = issues.find(i => prefix === '#issue' && i.date === date) ?? issues[0];
  const stories = issue.stories.flatMap(s => {
    const story = resolveStory(issue.date, s);
    if (!story) return [];
    const feature = issueFeatures.find(item => item.date === issue.date && item.topic === s.topic);
    if (!feature) return story;
    const [intro, ...paragraphs] = feature.body;
    return { ...story, title: feature.title, intro, paragraphs };
  });
  const position = date === issue.date && prefix === '#issue' ? stories.findIndex(s => s.topic === topic) : -1;
  return { issue, stories, position };
}
