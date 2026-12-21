import { redirect } from 'next/navigation';

// 그날 신문 카드 QR이 열던 도착 페이지(/birthday-market/날짜). 2026-12-21 생일 타임머신을 '그때 그 시절'로 합치면서
// 같은 날의 결과(/timemachine/result#date=날짜)로 보낸다. 날짜 모양이 아니면 타임머신 첫 화면으로. 유입 집계용 utm_* 는 그대로 넘긴다.
export default async function BirthdayArrivalMoved({ params, searchParams }: {
  params: Promise<{ date: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<never> {
  const [{ date }, sp] = await Promise.all([params, searchParams]);
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (k.startsWith('utm_') && typeof v === 'string') q.set(k, v);
  const qs = q.toString() ? `?${q}` : '';
  redirect(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `/timemachine/result${qs}#date=${date}` : `/timemachine${qs}`);
}
