import { createHash } from 'node:crypto';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import editions from './dec25.json';
import dec28 from './dec28.json';

type Edition = (typeof editions)[keyof typeof editions] & {
  source?: string;
  quiz?: (typeof dec28)[keyof typeof dec28]['quiz'];
  summary?: string;
  headline?: string;
};
const issues = new Map<string, [string, Edition][]>([
  ['2026-12-25', Object.entries(editions)],
  ['2026-12-28', Object.entries(dec28)],
]);

// 기사별 웹 특집. 교열한 판본과 다르면 정정된 CMS 본문을 그대로 사용한다.
export function decemberLetter(post: CmsLens | null): CmsLens | null {
  if (!post) return post;
  const entry = issues.get(post.date)?.find(([id, issue]) =>
    post.source_url === (issue.source ?? `https://www.sedaily.com/article/${id}`)
  )?.[1];
  if (!entry) return post;
  const letter = post.lenses.find(item => item.label === '레터');
  const original = letter?.paragraphs;
  if (!original?.at(-2)?.startsWith('◾ 투표')) return post;
  const digest = createHash('sha256').update(JSON.stringify([post.id, post.headline, original])).digest('hex');
  if (digest !== entry.digest) return post;

  // 투표는 기존 응답에 연결되므로 발행 당시의 문항과 선택지를 함께 보존한다.
  const paragraphs = [...entry.paragraphs, ...original.slice(-2)];
  const illustrations = entry.illustrations.map(({index, file, height}) => ({
    text: paragraphs[index], file, height, edition: post.date.replaceAll('-', ''),
    includesComic: post.date === '2026-12-25',
  }));
  const quiz = entry.quiz;
  const video = post.lenses.find(item => item.label === '영상');
  const useQuiz = quiz && video && quiz.original === createHash('sha256')
    .update(JSON.stringify([video.video_url, video.question, video.transcript])).digest('hex');
  const media = useQuiz ? `/letters/20261228/${quiz.name}` : null;
  return {
    ...post,
    lenses: post.lenses.map(item => item === letter ? {
      ...item, ...(entry.summary && entry.headline ? { question: entry.headline, bullets: [entry.summary] } : {}),
      paragraphs, illustrations, panels: [], visuals: [], inline_focus: undefined,
    } : item === video && media && quiz ? {
      ...item, question: quiz.question, transcript: quiz.transcript,
      video_url: `${media}.mp4`, thumbnail_url: `${media}.jpg`,
    } : item),
  };
}
