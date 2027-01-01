/** 원문 기사의 기자 이름 → "홍길동 기자", 여럿이면 "홍길동·김철수 기자". 이메일은 떼고, 직함이 이미 있거나 외부 기고자면 적힌 그대로 둔다. 모르면 null(줄에서 뺀다). */
export function reporterLabel(name: string | null | undefined): string | null {
  const text = (name ?? '').replace(/[<(]?\S+@\S+[>)]?/g, '').replace(/\s+/g, ' ').replace(/[\s,·/]+$/, '').trim();
  if (!text) return null;
  const names = text.split(/\s*[,·/]\s*/).filter(Boolean);
  // 이름만 적혀 있을 때만 '기자'를 붙인다. "조용구 ○○증권 선임연구원" 같은 기고자에게 직함을 지어 주지 않는다.
  return names.every((n) => /^[가-힣]{2,4}$/.test(n) && !/[부팀]$|서울경제/.test(n)) ? `${names.join('·')} 기자` : text;
}
