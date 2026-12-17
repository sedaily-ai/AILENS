import type { Metadata } from 'next';
import { RECEIPT_COLLECTION_PATH } from '@/features/news-feed';
import { BirthdayMarketPage } from './BirthdayMarketPage';

// 영수증 수첩 — 이 브라우저에 모은 영수증이라 서버가 그릴 내용이 없다. 검색에 내지 않는다(noindex, 사이트맵에도 없음).
export const collectionMetadata: Metadata = {
  title: '내 영수증 수첩 — 내 생일 타임머신',
  description: '내 생일 타임머신에서 뽑은 영수증을 모아 보는 수첩이에요.',
  alternates: { canonical: RECEIPT_COLLECTION_PATH },
  robots: { index: false, follow: true },
};

export default function BirthdayCollectionRoute() { return <BirthdayMarketPage collection />; }
