import { redirect } from 'next/navigation';

// 영수증 수첩(/birthday-market/collection)은 2026-12-21 '그때 그 시절'의 내 보관함(/timemachine/my)으로 옮겼다(생일 타임머신 통합).
export default function BirthdayCollectionMoved(): never {
  redirect('/timemachine/my');
}
