'use client';

import { ArchiveMap } from './ArchiveMap';
import { MemoryPrinter } from '@/features/news-feed';
import { MemoryShell } from './MemoryShell';
import { TIMEMACHINE_CONTENTS } from './contents';

const RECENT_DAYS = 7;

// 사건 발생일 기준 경과일(KST 날짜 단위). 오늘이면 0.
function daysSince(date: string): number {
  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
  const d = new Date(`${date}T00:00:00`);
  today.setHours(0, 0, 0, 0);
  return Math.round((today.getTime() - d.getTime()) / 86400000);
}

// 타임머신 탭: 추억 지도, 영수증, 발행된 인터랙티브 콘텐츠 순서로 보여 준다.
// 콘텐츠의 버튼을 누르면 해당 HTML(public/timemachine/<slug>/index.html)이 열린다.
export function TimemachinePage() {
  return (
    <MemoryShell current="map">
      <ArchiveMap />
      <div id="printer" style={{ scrollMarginTop: 100 }} />
      <MemoryPrinter />

      <section aria-labelledby="timemachine-contents" style={{ marginTop: 72, paddingTop: 28, borderTop: '4px double #1a1a1a' }}>
        <h2 id="timemachine-contents" style={{ fontFamily: '"Noto Serif KR", serif', fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em' }}>사건 콘텐츠</h2>
        <p style={{ marginTop: 6, fontSize: 14, color: '#6b665a' }}>과거의 사건을 인터랙티브로 다시 읽는 콘텐츠 모음.</p>

        <ul style={{ marginTop: 24, display: 'grid', gap: 16, listStyle: 'none', padding: 0 }}>
          {TIMEMACHINE_CONTENTS.map((c) => {
            const elapsed = daysSince(c.eventDate);
            const recent = elapsed >= 0 && elapsed <= RECENT_DAYS;
            return (
              <li key={c.slug} style={{ border: '1px solid #1a1a1a', background: '#fbf9f3' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.thumbnail} alt="" style={{ width: '100%', aspectRatio: '1200 / 630', objectFit: 'cover', display: 'block', borderBottom: '1px solid #1a1a1a' }} />
                <div style={{ padding: '20px 22px 22px' }}>
                  <p style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, fontSize: 12, color: '#6b665a' }}>
                    {recent && (
                      <span style={{ padding: '2px 8px', background: '#b91c1c', color: '#fff', fontWeight: 700 }}>
                        {elapsed === 0 ? '오늘 발생' : `발생 D+${elapsed}`}
                      </span>
                    )}
                    <span style={{ fontWeight: 700, color: '#1a1a1a' }}>{c.event}</span>
                    <span>{c.period}</span>
                  </p>
                  <p style={{ marginTop: 6, fontSize: 12, color: '#6b665a' }}>{c.date} 발행 · {c.kind}</p>
                  <h3 style={{ marginTop: 6, fontFamily: '"Noto Serif KR", serif', fontSize: 20, fontWeight: 800, color: '#1a1a1a' }}>{c.title}</h3>
                  <p style={{ marginTop: 6, fontSize: 14.5, lineHeight: 1.7, color: '#3a3830' }}>{c.description}</p>
                  {/* 정적 HTML 파일이라 next/link 대신 일반 a 로 문서 전체를 이동한다. */}
                  <a
                    href={c.href}
                    style={{ display: 'inline-block', marginTop: 16, padding: '10px 18px', border: '1px solid #1a1a1a', background: '#1a1a1a', color: '#f4f1ea', fontSize: 14, fontWeight: 700 }}
                  >
                    콘텐츠 보기
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </MemoryShell>
  );
}
