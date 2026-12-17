import type { CollectedReceipt } from '../lib/receiptCollection';

/**
 * 예시 수첩 — 아직 영수증을 뽑지 않은 사람에게 '모으면 이렇게 쌓인다'를 보여 주는 목업. 저장하지 않고, 첫 영수증을 뽑으면 사라진다.
 * 제목은 서울경제 기사 제목이 아니라 그날 일어난 일의 이름이다(카드를 눌러 뽑으면 그날 서울경제 제목을 새로 받는다).
 * 1990s·2000s는 3장씩 넣어 도장이 '완성'된 모습을, 나머지는 한두 장만 넣어 '아직 비어 있는' 모습을 함께 보여 준다.
 */
export const SAMPLE_RECEIPTS: readonly CollectedReceipt[] = [
  { date: '1988-09-17', headline: '서울올림픽 개막' },
  { date: '1993-08-12', headline: '금융실명제 실시' },
  { date: '1997-12-03', headline: 'IMF 구제금융 합의' },
  { date: '1999-12-31', headline: '밀레니엄을 앞둔 마지막 밤' },
  { date: '2002-06-04', headline: '월드컵 한국, 첫 승' },
  { date: '2002-12-19', headline: '제16대 대통령 선거' },
  { date: '2008-09-15', headline: '리먼브라더스 파산' },
  { date: '2018-02-09', headline: '평창 동계올림픽 개막' },
  { date: '2020-03-11', headline: 'WHO 팬데믹 선언' },
].map((receipt, index) => ({ ...receipt, issuedAt: '', no: index + 1 }));

/** 발급기에 영수증이 나오기 전 미리 보여 주는 한 장. */
export const SAMPLE_PREVIEW = SAMPLE_RECEIPTS[4];
