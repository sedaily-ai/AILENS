/**
 * 기사 사진의 출처. CMS에는 출처 칸이 없어, 통신사에서 받은 사진의 파일 이름(rcv.YNA.20261230.PYH… 등)으로만 판단한다.
 * 파일 이름으로 알 수 없으면 null이다. 자사 사진으로 단정하지 않는다(제공 사진·외부 사진이 섞여 있다).
 */
const YONHAP_PARTNERS: Record<string, string> = { PRU: '로이터', PAP: 'AP', PAF: 'AFP', PEP: 'EPA' };

export function photoCredit(url: string | null | undefined): string | null {
  const name = (url ?? '').split(/[?#]/)[0].split('/').pop() ?? '';
  const agency = /^rcv\.(YNA|NEWSIS|NEWS1)\./.exec(name)?.[1];
  if (agency === 'NEWSIS') return '뉴시스';
  if (agency === 'NEWS1') return '뉴스1';
  if (agency === 'YNA') return (YONHAP_PARTNERS[/\.(P[A-Z]{2})\d/.exec(name)?.[1] ?? ''] ?? '') + '연합뉴스';
  return null;
}
