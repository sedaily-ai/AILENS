/* 2. 글로 옮기기 */
const n = (x, d = 0) => Math.abs(x).toLocaleString('ko-KR', { maximumFractionDigits: d });
const won = (x) => {
  // 1100000 → 110만 원
  const v = Math.abs(x),
    t = Math.round(v / 1e4),
    e = Math.floor(t / 1e4),
    m = t % 1e4;
  return v < 1e4 ? n(v) + '원' : [e && e + '억', m && n(m) + '만'].filter(Boolean).join(' ') + ' 원';
};
const say = (t, r) =>
  t.replace(/\{(\w+)(~?)\}/g, (_, k, about) =>
    // {year~}처럼 물결표를 붙이면 만 원 단위로 어림한다
    typeof r[k] !== 'number' ? (r[k] ?? '') : about ? won(r[k]) : n(r[k], 2),
  );
const el = (tag, cls, text) => {
  const x = document.createElement(tag);
  if (cls) x.className = cls;
  if (text) x.textContent = text;
  return x;
};

export { won, say, el };
