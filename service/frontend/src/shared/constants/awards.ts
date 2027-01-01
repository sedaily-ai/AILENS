/**
 * 서울경제신문 디지털 서비스의 수상 기록 정본(2026년, 한국기자협회보·InPublishing 보도 기준). 회사소개·구조화 데이터·llms.txt가 모두 이 값을 읽는다.
 * 모두 AI LENS가 아닌 다른 서비스가 받은 상이라 서비스 이름을 꼭 함께 적는다.
 */
export const AWARDS = [
  { event: 'WAN-IFRA Digital Media Awards APAC 2026', category: 'Best Newsletter', service: 'AI PRISM', result: 'Gold' },
  { event: 'WAN-IFRA Digital Media Awards APAC 2026', category: 'Best AI-driven News Product, Format or Strategy', service: 'AI LINK', result: 'Gold' },
  { event: 'WAN-IFRA Digital Media Awards APAC 2026', category: 'Most Innovative Digital Product', service: 'AI NOVA', result: 'Silver' },
  { event: 'WAN-IFRA Digital Media Awards Worldwide 2026', category: 'Best AI-driven News Product, Format or Strategy', service: 'AI LINK', result: 'Winner' },
  { event: 'WAN-IFRA Digital Media Awards Worldwide 2026', category: 'Best Newsletter', service: 'AI PRISM', result: 'Finalist' },
] as const;

/** 한 줄 표기. 본선 진출(Finalist)은 수상이 아니라서 결과를 그대로 드러낸다. */
export const awardLine = (a: (typeof AWARDS)[number]) => `${a.event} — ${a.category} (${a.result}, ${a.service})`;
