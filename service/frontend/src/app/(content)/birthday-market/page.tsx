import { redirect } from 'next/navigation';

// 생일 타임머신(/birthday-market)은 2026-12-21 '그때 그 시절'(/timemachine)로 합쳤다 — 그날 1면·추억 영수증·그날 기사가 같은 기능이다.
// 이미 인쇄된 영수증 QR(?utm_source=birthday_receipt)과 공유 링크가 이 주소를 가리켜서 주소는 남기고 이동만 시킨다. 유입 집계용 utm_* 는 그대로 넘긴다.
export default async function BirthdayMarketMoved({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<never> {
  redirect(`/timemachine${utmQuery(await searchParams)}`);
}

function utmQuery(sp: Record<string, string | string[] | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (k.startsWith('utm_') && typeof v === 'string') q.set(k, v);
  const s = q.toString();
  return s ? `?${s}` : '';
}
