import Link from 'next/link';
import { serviceMeta, ServiceSchema } from '@/shared/lib/seo/meta/servicePage';
import { LIVING_HOME } from '@/shared/constants/living';
import { SavedFish } from '@/features/living-economy/yellowtail/SavedFish';
import '@/widgets/LivingDashboard/styles/detail.css';
import {
  december,
  five,
  latest,
  months,
  pair,
  total,
  yellowtail,
} from '@/features/living-economy/yellowtail/series';
import { getYellowtail } from '@/features/living-economy/server/feeds';
import s from './page.module.css';

export const dynamic = 'force-dynamic';
const page = {
  path: '/mylens/yellowtail', title: '포항수협 방어 위판가 · 12월 가격 비교와 제철 흐름',
  description: '해양수산부 위탁판매 집계로 포항수협 활방어의 마리당 저가와 고가를 비교합니다. 2025년과 2026년 12월 모두 가격이 기록된 날짜와 최근 5년의 흐름을 확인하세요.',
  citations: ['https://www.data.go.kr/data/15059417/openapi.do'],
};
export const metadata = serviceMeta(page);
const won = (n: number | null) => (n === null ? '미관측' : n.toLocaleString('ko-KR') + '원');
const scale = (n: number, max: number) => (100 * n) / max + '%';
const dateLabel = (d: string) => d.slice(0, 4) + '.' + d.slice(4, 6) + '.' + d.slice(-2);

function Fish() {
  return (
    <svg className={s.fish} viewBox="0 0 270 105" aria-hidden="true">
      <path d="M12 53 Q78 1 178 35 L219 48 257 19 248 52 257 84 218 57 Q93 110 12 53" fill="#daefe8" />
      <path d="M12 53 Q78 1 178 35 L220 49 Q116 37 12 53" fill="#55abac" />
      <path d="M79 25 106 11 144 28M91 77 122 94 132 76" fill="#55abac" />
      <path d="M56 50 Q130 40 220 50 L257 19 245 52 257 84 219 55 Q130 47 56 50" fill="#edbe55" />
      <path d="M65 49 112 56 80 64Z" fill="#3e858c" />
      <circle cx="41" cy="48" r="6" fill="#153d48" />
      <circle cx="42" cy="46" r="2" fill="white" />
      <path d="M16 55 36 58M56 39Q68 51 55 65" stroke="#28636a" fill="none" strokeWidth="2" />
    </svg>
  );
}

export default async function Page() {
  const { recent, story } = await getYellowtail();
  const quote = recent.filter(([, v]) => Array.isArray(v)).at(-1);
  const through = recent.at(-1)?.[0];
  const [prev, now] = pair.values;
  const max = Math.max(1, ...five.values.map((x) => x.high ?? 0));
  const peak = Math.ceil(Math.max(1, ...months.map((x) => x.high ?? 0)) / 30000) * 30000;
  const down =
    now.low !== null &&
    prev.low !== null &&
    now.high !== null &&
    prev.high !== null &&
    now.low < prev.low &&
    now.high < prev.high;
  const observed = december.filter(([, v]) => Array.isArray(v)).length;
  return (
    <main className={s.root}>
      <ServiceSchema page={page} parents={[{ path: LIVING_HOME, title: 'MY LENS 생활경제' }]} />
      <SavedFish />
      <Link href="/" style={{ display: 'inline-block', paddingTop: 16 }}>
        ← AI LENS로 돌아가기
      </Link>
      <header>
        <Link href={LIVING_HOME} aria-label="MY LENS 홈으로 돌아가기" style={{ color: 'inherit' }}>
          <b>MY LENS</b>
        </Link>
        <span>생활경제　/　수산물</span>
        <small>비교 기준 · 2026.12.26</small>
      </header>
      <div className={`ml-hero ${s.hero}`}>
        <Fish />
        <div className={s.kicker}>공공 실측 · 포항수협 판매1과 · 활어 · 규격 ‘대’</div>
        <h1>올겨울 방어, 지난해보다 비싸졌을까?</h1>
        {quote && Array.isArray(quote[1]) && (
          <p>
            {dateLabel(quote[0])} 마지막 관측 · 마리당 저가 {won(quote[1][0])} / 고가 {won(quote[1][1])}
          </p>
        )}
        <p>전년 비교에는 두 해 모두 가격이 기록된 날짜만 씁니다.</p>
      </div>
      <div className={s.kicker}>
        <p>
          {down
            ? '2026년 12월 1~26일 공통 관측일의 저가·고가 중앙값은 각각 2025년 같은 기간보다 낮았습니다.'
            : '아래에서 관측일별 저가와 고가를 확인하세요.'}
        </p>
      </div>
      <div className="today-actions">
        <Link href={LIVING_HOME}>MY LENS 홈으로 돌아가기 ←</Link>
        <button hidden id="saveFish" type="button">
          방어 시세 저장
        </button>
        <span role="status" id="fishStatus" />
      </div>
      <nav className={s.nav} aria-label="방어 상세 바로가기">
        <a href="#prices">위판가</a>
        <a href="#season">제철 흐름</a>
        <a href="#stories">관련 기사</a>
        <a href="#taste">맛과 곁들임</a>
      </nav>
      <section id="prices">
        <b className={s.tag}>공공 실측 · 해양수산부 · 마리당</b>
        <h2>
          2026년과 2025년 비교 <small>12월 1~26일 중 공통 관측일 {pair.dates.length}일</small>
        </h2>
        <div className={s.cards}>
          {(['low', 'high'] as const).map((k) => {
            const a = prev[k],
              b = now[k];
            const diff = yellowtail[k];
            return (
              <div key={k}>
                <span>일별 {k === 'low' ? '저가' : '고가'}의 중앙값</span>
                <div>
                  <strong>{won(b)}</strong> {diff && <b>{diff.percent}</b>}
                </div>
                <small>2025년 같은 날 {won(a)}</small>
              </div>
            );
          })}
        </div>
        <details>
          <summary>비교 날짜와 계산 방법</summary>
          12월 {pair.dates.join('·')}일에 양쪽 모두 가격이 확인됐습니다. 매일의 최저가와 최고가를 각각 정렬해
          가운데 값을 구했습니다. 관측일이 짝수면 가운데 두 값의 평균을 씁니다. 변화율은 지난해 중앙값을
          기준으로 계산했습니다.
        </details>
      </section>
      <div className={s.grid}>
        <section>
          <h2>5년간 12월 가격 비교</h2>
          <p>
            다섯 해 모두 기록이 있는 {five.dates.length}일만 비교해 위의 전년 비교({pair.dates.length}일)와
            중앙값이 다릅니다.{' '}
            {five.values.every((x) => x.high !== null && x.high >= (five.values.at(-1)?.high ?? Infinity))
              ? ' 2026년 고가 중앙값이 가장 낮았습니다.'
              : ''}
          </p>
          <div className={s.key}>
            저가 중앙값 <i /> 고가 중앙값
          </div>
          {five.values.map(({ year, low, high }) => (
            <div key={year} className={s.bar}>
              <b>{year}</b>
              <span>{won(low)}</span>
              <div>
                {low && high && <i style={{ left: scale(low, max), width: scale(high - low, max) }} />}
              </div>
              <span>{won(high)}</span>
            </div>
          ))}
          <small>공통 관측일　12월 {five.dates.join('·')}일</small>
        </section>
        <section id="season">
          <h2>
            제철 흐름 <small>2021.12.27~2026.12.26</small>
          </h2>
          <p>
            막대 아래쪽은 저가, 위쪽은 고가의 중앙값입니다. 월을 선택해 5년간 해당 월의 가격을 확인하세요.
          </p>
          <div className={s.plot} role="radiogroup" aria-label="월별 위판가">
            <span className={s.axis} aria-hidden="true">
              {[3, 2, 1, 0].map((n) => (
                <span key={n}>{n ? (peak * n) / 30000 + '만' : '0'}원</span>
              ))}
            </span>
            {months.map(({ month, low, high, count }) => (
              <div key={month}>
                <input
                  type="radio"
                  name="month"
                  defaultChecked={month === 12}
                  aria-label={
                    month + '월, ' + count + '일 관측, 저가 중앙값 ' + won(low) + ', 고가 중앙값 ' + won(high)
                  }
                />
                {low && high && <i style={{ bottom: scale(low, peak), height: scale(high - low, peak) }} />}
                <span>{month}</span>
                <output style={{ left: 'calc(' + (1 - month) * 100 + '% - 40px)' }}>
                  {month}월 · 5년간 {count}일 관측
                  <br />
                  저가 {won(low)} · 고가 {won(high)}
                </output>
              </div>
            ))}
          </div>
          <details>
            <summary>월별 가격과 관측일 보기</summary>
            {months.map((m) => (
              <div key={m.month}>
                {m.month}월 ({m.count}일)　{won(m.low)} ~ {won(m.high)}
              </div>
            ))}
          </details>
        </section>
      </div>
      <section>
        <h2>
          최근 14일 위판 기록{' '}
          <small>{through ? dateLabel(through) + '까지 조회' : '최근 자료 조회 실패'}</small>
        </h2>
        {through && (
          <>
            {quote && Array.isArray(quote[1]) ? (
              <>
                <p>마지막 관측일 {dateLabel(quote[0])} · 마리당</p>
                <strong>
                  {won(quote[1][0])} ~ {won(quote[1][1])}
                </strong>
              </>
            ) : (
              <p>조회 기간에 조건을 충족한 가격이 없습니다.</p>
            )}
            <details>
              <summary>14일간 가격과 미관측 사유</summary>
              {recent.map(([d, v]) => (
                <div key={d}>
                  {dateLabel(d)}　{typeof v === 'string' ? v : won(v[0]) + ' ~ ' + won(v[1])}
                </div>
              ))}
            </details>
          </>
        )}
      </section>
      <section>
        <h2>
          12월 검증본의 마지막 관측 <small>{dateLabel(latest[0])} · 마리당</small>
        </h2>
        <strong>
          {won(latest[1][0])} ~ {won(latest[1][1])}
        </strong>
        <p>
          12월 1~26일 중 {observed}일 관측 · {26 - observed}일 미관측. 기록이 없는 날과 가격이 유효하지 않은
          날은 비워 뒀습니다.
        </p>
        <details>
          <summary>12월 일별 가격과 미관측 사유</summary>
          {december.map(([d, v]) => (
            <div key={d}>
              {dateLabel(d)}　{typeof v === 'string' ? v : won(v[0]) + ' ~ ' + won(v[1])}
            </div>
          ))}
        </details>
        <footer>
          <a href="https://www.data.go.kr/data/15059417/openapi.do">해양수산부 위탁판매 집계 ↗</a>　포항수협
          판매1과 351001 · 방어 615601
          <br />
          2021.12.27~2026.12.26 · 1,826일 중 {total.toLocaleString('ko-KR')}일 관측. 규격 ‘대’의 중량 기준은
          확인되지 않았습니다. 실제 구매 전에는 중량과 손질 조건을 따로 확인하세요.
        </footer>
      </section>
      <section id="stories" className={s.story}>
        <b className={s.tag}>관련 기사 · 서울경제</b>
        <h2>방어 소식</h2>
        {story ? (
          <a href={story.href} rel="noreferrer">
            {story.title} ↗
          </a>
        ) : (
          <p>{story === undefined ? '관련 기사 조회 실패' : '현재 발행본에 연결된 방어 기사가 없습니다.'}</p>
        )}
      </section>
      <aside id="taste">
        <b>에디토리얼 / 참고</b>
        <h2>방어회 한 접시, 어떻게 즐길까?</h2>
        <ol className={s.tasting}>
          <li>
            <h3>등살과 뱃살</h3>
            <p>양념 없이 한 점씩 맛보고 식감과 고소함이 어떻게 다른지 비교해 보세요.</p>
          </li>
          <li>
            <h3>무순과 김</h3>
            <p>한 점은 무순을 올리고, 다음 한 점은 김에 싸서 맛보세요.</p>
          </li>
          <li>
            <h3>곁들일 와인</h3>
            <p>산뜻한 맛을 좋아한다면 드라이 화이트 와인을 곁들여 보세요.</p>
          </li>
        </ol>
      </aside>
      <Link className={s.back} href={LIVING_HOME}>
        ← MY LENS 홈으로 돌아가기
      </Link>
    </main>
  );
}
