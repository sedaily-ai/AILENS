import { expect, it } from 'vitest';
import { plainHeadline } from './plainHeadline';

it('제목의 한자 약어를 한글로 푼다', () => {
  expect(plainHeadline('李정부 초대 검찰총장에 이정현 現 직무대행 지명')).toBe('이재명 정부 초대 검찰총장에 이정현 직무대행 지명');
  expect(plainHeadline('美빅테크 투자 확대, 한투證 1위')).toBe('미국 빅테크 투자 확대, 한투증권 1위');
  expect(plainHeadline('韓美 정상 30日 통화')).toBe('한미 정상 30일 통화');
  expect(plainHeadline('협상 진행 中')).toBe('협상 진행 중');
  expect(plainHeadline('前 대통령 소환')).toBe('전 대통령 소환');
});
it('한글 제목과 모르는 한자는 그대로 둔다', () => {
  expect(plainHeadline('현 직원 1명 채용')).toBe('현 직원 1명 채용');
  expect(plainHeadline('鷄肋 같은 사업')).toBe('鷄肋 같은 사업');
});
