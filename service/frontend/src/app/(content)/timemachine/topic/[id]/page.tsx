import { notFound } from 'next/navigation';
import { TopicPage } from '@/widgets/TimemachinePage';
import { curations } from '@/features/news-feed/components/memory/data/curations';
import { serviceMeta } from '@/shared/lib/seo/meta/servicePage';

type Props = { params: Promise<{ id: string }> };

async function topic({ params }: Props) {
  const { id } = await params;
  const entry = curations.find(c => c.id === id);
  if (!entry) notFound();
  return entry;
}

export async function generateMetadata(props: Props) {
  const entry = await topic(props);
  return serviceMeta({ path: '/timemachine/topic/' + entry.id, title: entry.title + ' · 서울경제 타임머신',
    description: entry.blurb + ' 서울경제 지면을 모은 예시 컬렉션입니다.' });
}

export default async function Page(props: Props) {
  return <>
    <p className="px-4 py-2 text-center text-sm">예시 컬렉션입니다. 사건 날짜와 설명은 당시 지면에서 확인하세요.</p>
    <TopicPage id={(await topic(props)).id} />
  </>;
}
