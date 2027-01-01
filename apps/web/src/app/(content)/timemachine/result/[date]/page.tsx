import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MemoryResultPage } from '@/widgets/TimemachinePage';
import { parseDate } from '@/features/news-feed/components/birthday/lib/birthdayModel';
import { archivedPaper } from '@/features/news-feed/components/memory/data/paperCalendar';
import { newspaperImageUrl } from '@/features/news-feed/components/birthday/lib/newspaperUrls';
import { publicIssuePath } from '@/features/news-feed/components/memory/data/memoryRoutes';
import { issues } from '@/features/news-feed/components/memory/data/dialIssues';
import { SITE_URL } from '@/shared/constants/site';

type Props = { params: Promise<{ date: string }> };

async function issueDate({ params }: Props) {
  const { date } = await params;
  if (date < '1960-08-01' || !parseDate(date)) notFound();
  return date;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const requested = await issueDate(props);
  const archived = archivedPaper(requested);
  const day = archived ?? requested;
  const [year, month, date] = day.split('-');
  const title = `${year}년 ${Number(month)}월 ${Number(date)}일 서울경제 1면`;
  const description = issues.find(([d]) => d === day)?.[3] ?? `${title}과 그 시절의 생활경제를 살펴보세요. 보관된 신문 원본과 함께 당시의 기록을 확인할 수 있습니다.`;
  const url = SITE_URL + publicIssuePath(day);
  if (!archived) return { title: requested + ' 서울경제 지면 찾기', description: '해당 날짜의 지면 보관 여부를 확인합니다.', alternates: { canonical: url } };
  const image = SITE_URL + newspaperImageUrl(day);
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: '서울경제 타임머신', images: [{ url: image, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function Page(props: Props) {
  return <MemoryResultPage sharedDate={await issueDate(props)} />;
}
