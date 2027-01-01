/**
 * 한글 조사 고르기 — 앞 낱말의 마지막 글자에 받침이 있는지로 와/과, 로/으로 등을 고른다.
 * 이름이 데이터에서 오는 곳(캐릭터 별명, 형식 이름)에서 "펭귄와", "영상로" 같은 오류를 막는다.
 * 한글이 아닌 끝 글자(영문·숫자)는 받침 없음으로 본다.
 */
const lastHangul = (word: string): number | null => {
  const c = word.trim().slice(-1).charCodeAt(0);
  return c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : null;
};

export const hasBatchim = (word: string): boolean => (lastHangul(word) ?? 0) !== 0;

type Pair = '와/과' | '이/가' | '은/는' | '을/를' | '로/으로' | '야/이야';

/** josa('펭귄', '와/과') → '펭귄과'. 로/으로는 ㄹ 받침이면 '로'(예: 레터로, 영상으로, 서울로). */
export function josa(word: string, pair: Pair): string {
  const jong = lastHangul(word);
  const [plain, withB] = pair === '와/과' ? ['와', '과'] : pair === '이/가' ? ['가', '이'] : pair === '은/는' ? ['는', '은'] : pair === '을/를' ? ['를', '을'] : pair === '야/이야' ? ['야', '이야'] : ['로', '으로'];
  const b = jong !== null && jong !== 0 && !(pair === '로/으로' && jong === 8);
  return word + (b ? withB : plain);
}
