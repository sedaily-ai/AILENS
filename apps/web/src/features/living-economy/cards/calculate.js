// 환전액과 이자 차액은 같은 반올림 규칙을 사용한다.
const cents = (r) => Math.round(r * 100);
const half = (a, b) => Math.floor((2 * a + b) / (2 * b)); // 정수 나눗셈 뒤 0.5는 올림
const CALC = {
  'CALC-01': (p, v) => {
    // 이자만. 월과 연은 따로 반올림한다
    const before = Math.round((p * v.before) / 1200),
      after = Math.round((p * v.after) / 1200);
    return { before, after, diff: after - before, year: Math.round((p * (v.after - v.before)) / 100) };
  },
  'CALC-02': (p, v) => {
    // 원리금균등 월 상환액
    const n = v.years * 12,
      pay = (y) => {
        const r = y / 1200;
        return Math.round(r ? (p * r * (1 + r) ** n) / ((1 + r) ** n - 1) : p / n);
      };
    const before = pay(v.before),
      after = pay(v.after);
    return { before, after, diff: after - before, year: (after - before) * 12 };
  },
  'CALC-03': (p, v) => ({ diff: Math.max(0, p - v.limit) }), // 자기자금 = 분양가 − 대출 한도, 0보다 작아지지 않는다
  'CALC-04': (p, v) => ({
    // 환전·주유. fx-pilot-v1과 같은 식
    get: half(p * v.unit * 100 * 10 ** v.digits, cents(v.now)) / 10 ** v.digits,
    diff: half(p * cents(v.ref), cents(v.now)) - p,
  }),
  'CALC-05': (ids, v) => {
    // 장바구니 합
    const on = v.items.filter((i) => ids.includes(i.id)),
      sum = (k) => on.reduce((s, i) => s + i[k], 0);
    return {
      now: sum('now'),
      ref: sum('ref'),
      diff: sum('now') - sum('ref'),
      names: on.map((i) => i.name).join('·'),
    };
  },
};

export { cents, CALC };
