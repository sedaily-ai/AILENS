import type { Metadata } from 'next';
import { TopicPage } from '@/widgets/TimemachinePage';

type Props = { params: Promise<{ id: string }> };

// 주제 데이터는 클라이언트 모듈(features/news-feed) 안에 있어 서버 파일에서 읽지 않는다.
// 목업 단계 — 날짜와 설명 검수 전이라 검색에 내지 않는다.
export const metadata: Metadata = {
  title: '주제로 읽는 시간 | 서울경제 타임머신',
  description: '하나의 주제로 엮은 서울경제 지면을 한 장씩 넘겨 봅니다.',
  robots: { index: false, follow: true },
};

export default async function Page({ params }: Props) {
  const { id } = await params;
  return <TopicPage id={id} />;
}
