import { AWARDS } from './awards';

// 서울경제신문의 회사 정보. AI LENS 자체 수상으로 표시하지 않는다.
export const founder = {
  '@type': 'Person', name: '장기영', alternateName: '백상 장기영', birthDate: '1916', deathDate: '1977',
} as const;
export const founderText = `${founder.alternateName} (${founder.birthDate}~${founder.deathDate})`;
export const publisher = {
  '@type': 'Person', name: '손동영', jobTitle: 'CEO & Publisher',
} as const;
export const awardEvent = AWARDS[0].event;
export const awards = AWARDS.filter(a => a.event === awardEvent)
  .map(a => `${a.result} — ${a.category} (${a.service})`);
export const organizationFacts = { founder, employee: publisher };
