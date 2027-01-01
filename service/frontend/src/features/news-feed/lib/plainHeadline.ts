// 신문 제목의 한자 약어를 한글로 푼다(홈 표시용). 데이터와 기사 페이지 제목은 그대로 둔다.
// 목록에 없는 한자는 뜻을 짐작하지 않고 남긴다.
const PHRASES: [RegExp, string][] = [
  [/李\s?정부/g, '이재명 정부'],
  [/李\s?대통령/g, '이 대통령'],
  [/(\d)日/g, '$1일'],
  [/(?<=[가-힣])\s?中(?=\s|$|…|,)/g, ' 중'],
];
const PAIRS: Record<string, string> = { 韓美: '한미', 美韓: '한미', 韓日: '한일', 韓中: '한중', 美中: '미중', 中美: '미중', 北美: '북미', 南北: '남북', 與野: '여야', 對美: '대미', 對中: '대중', 對北: '대북' };
const NAMES: Record<string, string> = { 美: '미국', 中: '중국', 日: '일본', 北: '북한', 韓: '한국', 英: '영국', 獨: '독일', 佛: '프랑스', 與: '여당', 野: '야당', 檢: '검찰', 靑: '청와대' };
const SUFFIXES: Record<string, string> = { 證: '증권', 銀: '은행', 硏: '연구원', 重: '중공업', 差: '차', 株: '주', 黨: '당', 軍: '군', 社: '사', 車: '차' };
const PREFIXES: Record<string, string> = { 現: '현', 前: '전', 新: '신', 故: '고', 李: '이', 全: '전', 大: '대', 外: '외' };

export function plainHeadline(headline: string): string {
  let text = PHRASES.reduce((out, [from, to]) => out.replace(from, to), headline);
  text = text.replace(new RegExp(Object.keys(PAIRS).join('|'), 'g'), (pair) => PAIRS[pair]);
  text = text.replace(/([美中日北韓英獨佛與野檢靑])(?=([가-힣A-Z])?)/g, (_, name: string, next?: string) => NAMES[name] + (next ? ' ' : ''));
  return text.replace(/\p{Script=Han}/gu, (han) => SUFFIXES[han] ?? PREFIXES[han] ?? han)
    // 같은 사람의 이름 뒤에 붙던 '현'은 직함 앞에서 군말이 된다("이정현 現 직무대행").
    .replace(/현 (?=직무대행)/g, '').replace(/\s{2,}/g, ' ').trim();
}
