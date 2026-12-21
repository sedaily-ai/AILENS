import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MemoryResultPage } from '@/widgets/TimemachinePage';
import { parseDate } from '@/features/news-feed/components/birthday/lib/birthdayModel';
import { newspaperPreviewUrl } from '@/features/news-feed/components/birthday/lib/newspaperUrls';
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
  const day = await issueDate(props);
  const [year, month, date] = day.split('-');
  const title = `${year}년 ${Number(month)}월 ${Number(date)}일 서울경제 1면`;
  const description = issues.find(([d]) => d === day)?.[3] ?? '그날의 세상은 어떤 모습이었을까요? 서울경제 신문을 펼쳐 보세요.';
  const url = SITE_URL + publicIssuePath(day);
  const image = SITE_URL + newspaperPreviewUrl(day, 768);
  return {
    title, description, robots: { index: false, follow: true },
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: '서울경제 타임머신', images: [{ url: image, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function Page(props: Props) {
  return <MemoryResultPage sharedDate={await issueDate(props)} />;
}
