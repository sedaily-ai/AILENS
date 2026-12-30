import { snackStories } from '../data/snackStories';

/** 주제 페이지에서 글 한 편으로 바로 가는 이름. index는 episodes 안에서 같은 주제끼리 센 순서다. */
export function chapterId(topic: string, index: number) {
  return 'story-' + (index + 1 + (topic === 'cur-snack' ? snackStories.length : 0));
}
