'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { fetchLensPosts } from '@/shared/lib/api/cmsPostsApi';
import { homeEdition } from '@/shared/lib/content/homeEdition';
import { loadEditorPicks, type EditorPicks } from '../lib/editorPicks';
import { LensPreviewSection } from './sections/LensPreviewSection';

// 서버에서 지면과 대체 기사 둘 다 못 받았을 때만 실행한다.
// 정상 홈에는 추가 요청이 없고, 발행 취소된 글을 브라우저 저장소에 남기지 않는다.
export function RecoverHomeFeed({ intro, tail, side, below, fallback }: { intro?: ReactNode; side?: ReactNode; tail?: (date: string) => ReactNode; below?: (date: string) => ReactNode; /** 지면을 받지 못한 동안 안내 아래에 보이는 구역. */ fallback?: ReactNode }) {
  const [edition, setEdition] = useState<ReturnType<typeof homeEdition> | null>(null);
  const [editorPicks, setEditorPicks] = useState<EditorPicks>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const posts = await fetchLensPosts(100);
        const result = homeEdition(posts);
        if (active) setEdition(result);
        const picks = await loadEditorPicks(posts).catch(() => undefined);
        if (active) setEditorPicks(picks);
      } catch {
        if (active) setEdition({ posts: [], rest: null });
      }
    }, attempt === 0 ? 1200 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [attempt]);

  if (edition?.posts.length) {
    return <LensPreviewSection editorPicks={editorPicks} initialItems={edition.posts} restDay={edition.rest} intro={intro} tail={tail} side={side} below={below} />;
  }

  return (
    <>
      {intro}
      <div className="py-10 text-center" role="status">
        <p>{edition ? '지금 표시할 지면이 없습니다.' : '오늘의 지면을 불러오고 있습니다.'}</p>
        {edition && (
          <button className="mt-3 rounded-full border px-5 py-2" type="button"
            onClick={() => { setEdition(null); setAttempt((value) => value + 1); }}>
            다시 불러오기
          </button>
        )}
      </div>
      {fallback}
    </>
  );
}
