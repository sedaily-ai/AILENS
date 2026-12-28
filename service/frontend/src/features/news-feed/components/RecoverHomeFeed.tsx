'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { fetchLensPosts, type CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { pickLensPostsForHome } from '@/shared/lib/content/homeFeedTrim';
import { LensPreviewSection } from './sections/LensPreviewSection';

// 서버에서 지면과 대체 기사 둘 다 못 받았을 때만 실행한다.
// 정상 홈에는 추가 요청이 없고, 발행 취소된 글을 브라우저 저장소에 남기지 않는다.
export function RecoverHomeFeed({ intro, paperDates, afterLead }: { intro?: ReactNode; afterLead?: ReactNode; paperDates?: string[] }) {
  const [posts, setPosts] = useState<CmsLens[] | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const result = pickLensPostsForHome(await fetchLensPosts(100));
        if (active) setPosts(result);
      } catch {
        if (active) setPosts([]);
      }
    }, attempt === 0 ? 1200 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [attempt]);

  if (posts?.length) {
    return <LensPreviewSection initialItems={posts} paperDates={paperDates} intro={intro} afterLead={afterLead} />;
  }

  return (
    <>
      {intro}
      <div className="py-10 text-center" role="status">
        <p>{posts ? '지금 표시할 지면이 없습니다.' : '오늘의 지면을 불러오고 있습니다.'}</p>
        {posts && (
          <button className="mt-3 rounded-full border px-5 py-2" type="button"
            onClick={() => { setPosts(null); setAttempt((value) => value + 1); }}>
            다시 불러오기
          </button>
        )}
      </div>
      {afterLead}
    </>
  );
}
