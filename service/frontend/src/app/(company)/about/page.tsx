import { awardEvent, founderText, publisher } from '@/shared/constants/publisher';
import { AWARDS } from '@/shared/constants/awards';
import type { Metadata } from 'next';
import { StaticPageShell } from '@/widgets/StaticPageShell';

import { SITE_URL } from '@/shared/constants/site';

export const metadata: Metadata = {
  title: '회사소개',
  description: '1960년 창간한 서울경제신문이 만드는 AI 경제 뉴스 서비스 AI LENS를 소개합니다. 기자가 취재한 기사를 AI가 레터·웹툰·팟캐스트·영상으로 자동 재구성해 발행하고 편집팀이 발행 후 점검하는 제작 방식과 운영 원칙을 안내합니다.',
  alternates: { canonical: `${SITE_URL}/about` },
  robots: { index: true, follow: true },
};

// AboutPage — Organization을 새로 정의하지 않고 루트 layout.tsx의 NewsMediaOrganization(#organization)을 mainEntity로 참조한다.
// 같은 실체를 페이지마다 중복 정의하지 않는다(lens/letters의 publisher 참조와 동일).
const JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'AboutPage',
  '@id': `${SITE_URL}/about#page`,
  url: `${SITE_URL}/about`,
  name: '회사소개',
  description: '1960년 창간한 서울경제신문이 만드는 AI 경제 뉴스 서비스 AI LENS를 소개합니다. 기자가 취재한 기사를 AI가 레터·웹툰·팟캐스트·영상으로 자동 재구성해 발행하고 편집팀이 발행 후 점검하는 제작 방식과 운영 원칙을 안내합니다.',
  inLanguage: 'ko-KR',
  isPartOf: { '@id': `${SITE_URL}/#website` },
  mainEntity: { '@id': `${SITE_URL}/#organization` },
};

const h2: React.CSSProperties = {
  fontSize: 16,
  fontWeight: 700,
  color: '#111827',
  marginTop: 32,
  marginBottom: 10,
};

const h3: React.CSSProperties = {
  fontSize: 13.5,
  fontWeight: 700,
  color: '#374151',
  marginTop: 16,
  marginBottom: 3,
};

const awardTable: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  fontSize: 13.5,
};

const categoryGrid: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
  gap: 12,
  fontSize: 13,
};

export default function AboutPage() {
  return (
    <>
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
    />
    <StaticPageShell title="회사소개">
      <p>
        AI LENS는 1960년 창간한 대한민국 최초의 경제 전문지 <strong>서울경제신문</strong>이
        만드는 AI 경제 뉴스 서비스입니다. 그날의 핵심 경제 이슈를 AI가 정리해 &ldquo;오늘의 한
        통&rdquo;으로 전하고, 트렌드·칼럼·웹툰·용어 해설 등 경제를 가볍게 접할 수 있는 콘텐츠를
        함께 제공합니다.
      </p>

      <h2 style={h2}>서울경제신문 수상 내역</h2>
      <p>
        <a href="https://wan-ifra.org/events/digital-media-asia-2026/?pagetype=participants">{awardEvent}</a>
      </p>
      <div style={awardTable}>
        {AWARDS.map((a) => (
          <div key={a.event + a.category}>
            <strong>{a.result} — {a.category}</strong>
            <br />
            {a.event} · {a.service}
          </div>
        ))}
      </div>
      <p style={{ marginTop: 10 }}>
        AI PRISM, AI LINK, AI NOVA는 서울경제신문이 만드는 다른 디지털 서비스입니다. AI LENS가 받은 상이 아니라,
        같은 회사가 만든 서비스의 수상 기록입니다.
      </p>

      <h2 id="editorial" style={h2}>운영 방식 — AI가 만들고, 사람이 점검합니다</h2>
      <p>
        서울경제신문 기자들이 취재한 원본 기사를 바탕으로 AI가 레터·웹툰·팟캐스트·영상을
        자동으로 만들어 발행합니다. 발행한 콘텐츠는 편집팀이 점검하고, 오류가 확인되면 바로
        고치거나 내립니다. 매일 쏟아지는 경제 이슈를 놓치지 않고 &ldquo;오늘의 한
        통&rdquo;으로 정리해 전하는 것이 목표이며, 원하시면 텍스트 대신 팟캐스트(오디오)로도
        들을 수 있습니다.
      </p>

      <h2 style={h2}>출처와 기준일은 어떻게 확인하나요?</h2>
      <p>
        원문 취재자는 서울경제 기사에 표시된 이름과 직함을 따릅니다. 에디터 톡의 AI 에디터는
        가상 인물입니다. 생활경제 수치는 지표마다 관측 시점이 달라 자료 옆의 기준일과 발표 기관을 함께 확인해 주세요.
        타임머신 카드의 AI 삽화는 당시 보도를 재구성한 그림이며 원본 지면은 발행일 링크에서 확인할 수 있습니다.
      </p>
      <h2 style={h2}>오류를 발견하면 어떻게 하나요?</h2>
      <p>
        기사 하단의 정정 요청 링크 또는 <a href="mailto:webmaster@sedaily.com">webmaster@sedaily.com</a>으로
        해당 페이지 주소, 수정할 문장이나 수치, 비교할 원자료와 기준일을 보내 주세요.
        보도 시점 이후 바뀐 내용은 원문과 후속 기사에서 확인해 주세요.
      </p>

      <h2 style={h2}>연혁</h2>
      <p>
        1960년 창간한 서울경제신문은 대한민국 최초의 경제 전문지입니다. 60년이 넘는 시간 동안
        한국이 개발도상국에서 세계적 경제 강국으로 성장하는 과정을 현장에서 기록해 왔으며, 경제·
        금융시장·기업·국제 경제 뉴스를 폭넓게 다루는 경제 저널리즘의 선두주자로 자리잡았습니다.
      </p>

      <h2 style={h2}>비전</h2>
      <p>
        <strong>신뢰의 저널리즘</strong> — 정확한 보도로 경제 저널리즘의 기준을 세우고, 한국
        경제의 성장을 함께 이끕니다.
        <br />
        <strong>혁신의 저널리즘</strong> — AI 등 새로운 기술을 통해 미디어의 형식과 경험을
        끊임없이 재구성합니다.
        <br />
        <strong>다음을 여는 저널리즘</strong> — 한국 경제의 다음 장을 준비하는 시선으로 기사를
        씁니다.
      </p>

      <h2 style={h2}>다루는 주제</h2>
      <p>서울경제신문 취재망을 바탕으로 AI LENS가 정리하는 이슈 영역입니다.</p>
      <div style={categoryGrid}>
        <div><strong>경제</strong><br />거시경제·금리·물가</div>
        <div><strong>IT·과학</strong><br />반도체·AI·스타트업</div>
        <div><strong>정치</strong><br />정책·입법·행정</div>
        <div><strong>사회</strong><br />노동·교육·인구</div>
        <div><strong>문화</strong><br />라이프스타일·트렌드</div>
        <div><strong>스포츠</strong><br />국내외 스포츠 이슈</div>
        <div><strong>국제</strong><br />세계 경제·외교·무역</div>
      </div>

      <h2 style={h2}>회사 정보</h2>
      <h3 style={h3}>상호</h3>
      <p>서울경제신문 (Seoul Economic Daily Co., Ltd.)</p>
      <h3 style={h3}>창간</h3>
      <p>1960년</p>
      <h3 style={h3}>창업자 (Founder)</h3>
      <p>{founderText}</p>
      <h3 style={h3}>대표이사·발행인 ({publisher.jobTitle})</h3>
      <p>{publisher.name}</p>
      <h3 style={h3}>주소</h3>
      <p>서울특별시 종로구 율곡로 6 트윈트리타워 B동 14~16층</p>
      <h3 style={h3}>전화</h3>
      <p>02-724-8600</p>
      <h3 style={h3}>등록</h3>
      <p>
        신문 등록번호 서울 가 00224 (1988.05.13)<br />
        인터넷신문 등록번호 서울 아04065 (2016.04.26)
      </p>
      <h3 style={h3}>관련 사이트</h3>
      <p>
        <a href="https://www.sedaily.com" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>
          sedaily.com
        </a>
        {' (한글)'} ·{' '}
        <a href="https://en.sedaily.com" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>
          en.sedaily.com
        </a>
        {' (English)'}
      </p>
    </StaticPageShell>
    </>
  );
}
