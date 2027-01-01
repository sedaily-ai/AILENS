// 서울경제신문의 회사 정보. AI LENS 자체 수상으로 표시하지 않는다.
export const founder = {
  '@type': 'Person', name: '장기영', alternateName: '백상 장기영', birthDate: '1916', deathDate: '1977',
} as const;
export const founderText = `${founder.alternateName} (${founder.birthDate}~${founder.deathDate})`;
export const publisher = {
  '@type': 'Person', name: '손동영', jobTitle: 'CEO & Publisher',
} as const;
export const awardEvent = 'WAN-IFRA Digital Media Awards APAC 2026';
export const awards = [
  'Gold — Best AI-driven News Product, Format or Strategy (AI LINK)',
  'Gold — Best Newsletter (AI PRISM)',
  'Silver — Most Innovative Digital Product (AI NOVA)',
] as const;
export const organizationFacts = {
  founder,
  employee: publisher,
  award: awards.map(award => `${awardEvent} — ${award}`),
};
