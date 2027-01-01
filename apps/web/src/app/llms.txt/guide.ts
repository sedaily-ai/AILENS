import { indicators, indicatorPath } from '@/shared/constants/publicIndicators';
import { awardEvent, awards, founderText, publisher } from '@/shared/constants/publisher';
import { AWARDS, awardLine } from '@/shared/constants/awards';

export function guide(count: string, volume: string) {
  return `# AI LENS — 서울경제신문의 AI 경제 뉴스

> 서울경제신문(1960년 창간, 한국 최초의 경제 전문지)이 직접 운영하는 AI 경제 뉴스 서비스. 기자가 취재한 기사를 AI가 레터·웹툰·팟캐스트·영상 4가지 형식으로 자동 재구성해 발행하고 편집팀이 발행 후 점검한다. 그날의 핵심 경제 이슈를 "오늘의 한 통"으로 전한다. 인용할 때는 각 기사 주소(URL)와 "서울경제신문 AI LENS"를 출처로 밝혀 주세요.

- 도메인: https://ailens.sedaily.ai · 언어: 한국어 · 주제: 시그널(증시)·부동산·경제·금융·산업·정치·사회·국제·문화 뉴스 해설
- 기사 구조: 각 글은 "오늘의 시선" 단위로, 같은 이슈를 읽기(레터)·보기(웹툰)·듣기(팟캐스트)·영상 네 형식의 질문-답변(Q&A)으로 담는다. 원문 취재 기사 링크가 있는 경우 해당 출처를 함께 확인한다.
- 콘텐츠 갱신: 신문이 나오는 날 아침 지면(지면 1면·증권 1면·산업 1면·시그널 1면)을 발행한다. 휴간일에는 새 지면이 없다. 날짜별 발행 목록은 /lens에서 확인할 수 있다.${volume}
- AI 고지: AI가 생성·요약한 콘텐츠이며 투자·법률 판단의 근거로 쓰기 전에 원문 기사를 확인해야 한다.
- 크롤링: 검색엔진·AI 검색/답변 봇·AI 학습 봇을 모두 허용한다(robots.txt, Content-Signal: search=yes, ai-input=yes, ai-train=yes).

## 핵심 콘텐츠

- [에디터 톡](https://ailens.sedaily.ai/character-chat) — 서울경제 보도를 바탕으로 대화하는 가상 AI 에디터. 사실 인용 시 연결된 원문을 확인하세요.
${indicators.map(i => '- [' + i.title + '](https://ailens.sedaily.ai' + indicatorPath(i.slug) + ') — ' + i.source + ' 자료. 인용 시 표의 기준일과 단위를 함께 표시하세요.').join('\n')}
- [MY LENS](https://ailens.sedaily.ai/mylens): 기준일과 출처를 제공하는 맞춤 생활경제
- [서울경제 1면 이미지 사이트맵](https://ailens.sedaily.ai/timemachine/result/sitemap.xml) — 보관된 실제 발행일별 지면과 원본 이미지
- [서울경제 카드뉴스](https://ailens.sedaily.ai/timemachine/cards): 보도 연도별 카드와 출처. 삽화는 AI로 재구성했으며 기록 사진이 아닙니다.
- [타임머신 · 그때 그 시절](https://ailens.sedaily.ai/timemachine/memories): 연도별 생활상과 신문 기록

- [오늘의 시선 목록](https://ailens.sedaily.ai/lens): 그날의 경제 이슈를 4가지 형식으로 담은 글 모음(2페이지부터 /lens/page/{n})
- [오늘의 시선 상세](https://ailens.sedaily.ai/lens): 기사 한 건. 주소는 /{카테고리}/{YYYY}/{MM}/{DD}/{발행일-제목} 형태로 정리되어 있으며 각 글에 4가지 질문-답변, 요약, 원문 링크가 있다
- [레터](https://ailens.sedaily.ai/letter): 하나의 이슈를 서울경제 보도 여러 건으로 엮어 소식·실체·다른 시각 3축으로 읽는 글. 수시로 올라오며 좋아하는 에디터의 새 레터를 이메일로 받을 수 있다. 상세는 /letter/{slug}, 각 글에 쓰인 서울경제 기사 출처와 투표가 있다
- [날짜별 지면](https://ailens.sedaily.ai/paper/{YYYY-MM-DD}): 그날 편집된 지면 4개(지면 1면·증권 1면·산업 1면·시그널 1면)의 기사 모음, 날짜별 최대 16건. 신문이 없는 날에는 지면 주소가 열리지 않는다(404). /paper 는 가장 최근 지면 날짜로 이동
- 웹툰·영상·오디오: 별도 목록 없이 각 기사 페이지의 형식 탭으로 제공한다. 영상은 기사 하단에서 /watch/{기사ID} 시청 페이지로 연결된다. 옛 주소(/webtoon/{slug}, /video/{slug}, /listen/{slug})는 해당 기사 페이지로 영구 이동(308)한다. 목록은 /lens 에서 찾는다
- [브리핑·인사이트](https://ailens.sedaily.ai/lens): 원본 기사를 AI가 정리한 경제 브리핑과 관점 있는 칼럼(기사 페이지의 레터 탭). 목록은 아래 카테고리로 모아 본다

## 카테고리

- [시그널](https://ailens.sedaily.ai/markets): 코스피·코스닥부터 개별 종목, 딜과 투자 소식까지 시장을 움직이는 신호 · [RSS](https://ailens.sedaily.ai/markets/rss.xml)
- [부동산](https://ailens.sedaily.ai/property): 집값, 전세, 공급대책 등 내 자산과 직결되는 부동산 이슈 · [RSS](https://ailens.sedaily.ai/property/rss.xml)
- [경제](https://ailens.sedaily.ai/economy): 성장률·물가·세금·통상·에너지 등 나라 살림과 경제 흐름 · [RSS](https://ailens.sedaily.ai/economy/rss.xml)
- [금융](https://ailens.sedaily.ai/finance): 은행·보험·카드·가상자산, 금리와 금융 정책 · [RSS](https://ailens.sedaily.ai/finance/rss.xml)
- [산업](https://ailens.sedaily.ai/industry): 반도체·자동차·플랫폼 등 기업들이 만드는 산업의 흐름 · [RSS](https://ailens.sedaily.ai/industry/rss.xml)
- [정치](https://ailens.sedaily.ai/politics): 대통령실·국회·외교안보 등 경제에 닿는 정치 이슈 · [RSS](https://ailens.sedaily.ai/politics/rss.xml)
- [사회](https://ailens.sedaily.ai/national): 노동·교육·법조·지방자치 등 일상과 경제를 잇는 사회 이슈 · [RSS](https://ailens.sedaily.ai/national/rss.xml)
- [국제](https://ailens.sedaily.ai/international): 미국·중국·일본 등 해외에서 시작해 우리 경제로 번지는 이슈 · [RSS](https://ailens.sedaily.ai/international/rss.xml)
- [문화](https://ailens.sedaily.ai/culture): 여행·트렌드·라이프스타일 등 경제 밖 일상 이슈 · [RSS](https://ailens.sedaily.ai/culture/rss.xml)

## 발행처·신뢰 정보 (E-E-A-T)

- [서울경제신문 본지](https://www.sedaily.com): 1960년 창간, 창업자(Founder) ${founderText}, ${publisher.jobTitle} ${publisher.name}, 사업자등록번호 208-81-10310. AI LENS의 모든 기사는 본지 취재 기사를 바탕으로 한다
- [Seoul Economic Daily 영문판](https://en.sedaily.com): 본지 영문 사이트
- [Wikipedia(한국어) 서울경제](https://ko.wikipedia.org/wiki/서울경제): 독립 출처 — 서울경제신문 개요
- [Wikipedia(English) Seoul Economic Daily](https://en.wikipedia.org/wiki/Seoul_Economic_Daily): 독립 출처
- [Wikidata Q12601146](https://www.wikidata.org/wiki/Q12601146): 서울경제신문의 구조화 식별자
- [회사소개·제작 원칙](https://ailens.sedaily.ai/about): 기자 취재 → AI 초안 → 자동 발행 → 편집팀 발행 후 점검, AI 생성 콘텐츠 고지 원칙
- [문의](https://ailens.sedaily.ai/contact): webmaster@sedaily.com · 02-724-8600 · 서울특별시 종로구 율곡로 6 트윈트리타워 B동 14~16층
- 서울경제신문 수상 기록 · ${awardEvent}
${awards.map(award => '  - ' + award).join('\n')}
- 세계 대회 수상·본선 기록 (서울경제신문의 다른 서비스) ${AWARDS.filter(a => a.event.includes("Worldwide")).map(awardLine).join(" · ")}
- 지원: 한국언론진흥재단 지원을 받아 개발한 인지양식 유형별 뉴스 서비스
- 공식 채널: [Instagram @seoul_economic](https://www.instagram.com/seoul_economic/) · [Instagram @lens.sedaily](https://www.instagram.com/lens.sedaily/) · [YouTube](https://www.youtube.com/@서울경제신문) · [Facebook](https://www.facebook.com/seouleconomydaily/) · [X](https://x.com/sedaily_com) · [네이버TV](https://tv.naver.com/sed.thumb)

## 크롤러·AI용 자료

- [llms-full.txt](https://ailens.sedaily.ai/llms-full.txt): 최근 기사 60건의 제목·주소·분류·원문 출처·요약·질문과 답을 한 파일로(30분마다 갱신)
- [사이트맵 색인](https://ailens.sedaily.ai/sitemap.xml): 달별 기사 사이트맵(/sitemap/YYYY-MM.xml)과 분류·지면·타임라인(/sitemap/core.xml)으로 나뉘며, 기사 사진, 영상 시청 페이지와 타임머신 카드뉴스 이미지 경로를 제공한다
- [뉴스 사이트맵](https://ailens.sedaily.ai/news-sitemap.xml): 최근 2일 발행 기사
- [RSS](https://ailens.sedaily.ai/rss.xml): 새 글 피드(레터 포함)
- [robots.txt](https://ailens.sedaily.ai/robots.txt): 크롤링 정책

## Optional

- [용어 해설](https://ailens.sedaily.ai/words): 기사에 나온 경제·시사 용어${count}를 쉬운 말로 풀이한 사전. 100개씩 나뉘어 있으며 2페이지부터는 /words/page/{n}. 각 용어에 그 용어가 나온 기사 링크가 붙어 있다
- [타임라인](https://ailens.sedaily.ai/timeline): 1990년부터 오늘까지 날짜를 골라 그날의 경제 이슈를 보는 서비스. 연대별(/timeline/decade/1990s 등)·시대별(/timeline/era/imf-1997 등) 연표와 사건 79개의 연대기(/timeline/chronicle)가 있다
- [게임](https://ailens.sedaily.ai/games): 가볍게 즐기는 H5 미니게임
- [서비스 소개](https://ailens.sedaily.ai/onboarding): 읽는 방식에 맞는 형식을 고르는 안내
- [이용약관](https://ailens.sedaily.ai/terms) · [개인정보처리방침](https://ailens.sedaily.ai/privacy)
`;
}
