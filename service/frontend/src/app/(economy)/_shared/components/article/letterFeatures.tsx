import { storyBeats } from './figures/StoryBeats';
import { bodyFigure } from './figures/bodyFigure';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';

// 12월 22일 1면 특집. 같은 원문이 다시 발행되거나 근거가 빠진 경우 CMS 기본 지면으로 돌아간다.
const features = [
  {
    "story": "drone",
    "topics": ['드론', '재밍', '전파 교란', '전파교란', '무인기'],
    "source": "https://www.sedaily.com/article/20129368",
    "terms": [
      "공유",
      "부인",
      "국무조정실"
    ],
    "summary": "서울경제는 원전·공항이 드론을 막다가 주변 통신에 피해를 줘도 **보상 책임을 면제**하는 특별법 초안을 보도했습니다. 국무조정실은 **초안을 작성하거나 공유한 적이 없다**고 밝혔습니다."
  },
  {
    "story": "futures",
    "topics": ['무기한 선물', '레버리지'],
    "source": "https://www.sedaily.com/article/20129371",
    "terms": [
      "25%",
      "5%",
      "10배",
      "3000만",
      "10억",
      "타이거리서치"
    ],
    "summary": "서울경제가 타이거리서치에 의뢰해 하이퍼리퀴드 무기한 선물 계정 5388개를 분석했습니다. 투자금 3000만 원 미만 계정에서 10배 초과 레버리지를 쓴 비율은 10억 원 이상 계정의 5배였습니다."
  },
  {
    "story": "wind",
    "topics": ['해상풍력', '풍력'],
    "source": "https://www.sedaily.com/article/20129377",
    "terms": [
      "2029년 7월",
      "2031년 8월",
      "2037년 8월"
    ],
    "summary": "울산 해울이 해상풍력 1단지의 준공 목표가 3년 사이 8년 밀렸습니다. 상반기 계획과 비교해도 6년 더 늦어졌습니다."
  },
  {
    "story": "campus",
    "topics": ['대학도시', '대학 부지', '국립대', '사립대', '대학 캠퍼스', '지방대', '특별법'],
    "source": "https://www.sedaily.com/article/20129372",
    "terms": [
      "기부채납",
      "교육용 재산",
      "고도 제한"
    ],
    "summary": "대학 유휴 부지에 주택과 기업 연구소를 함께 짓는 구상입니다. 특별법을 만들지, 기존 법률을 고칠지는 아직 논의 중입니다."
  }
] as const;

function featureSource(lens: CmsLens) {
  if (lens.date !== '2026-12-22') return;
  const entry = features.find(item => item.source === lens.source_url);
  if (!entry) return;
  const paragraphs = lens.lenses?.find(item => item.label === '레터')?.paragraphs ?? [];
  const body = paragraphs.join(' ');
  if (!entry.terms.every(term => body.includes(term))) return;
  return {entry, body, paragraphs};
}

export function letterTopics(lens: CmsLens) {
  return featureSource(lens)?.entry.topics;
}

export function letterFeature(lens: CmsLens) {
  const source = featureSource(lens);
  if (!source) return;
  const {entry, body, paragraphs} = source;
  return {
    topics: entry.topics,
    summary: entry.summary,
    // 대드론 편은 최초 보도를 단정하는 첫 장면 대신 재밍 원리를 설명하는 3~5컷을 발췌한다.
    sampleStart: entry.story === 'drone' ? 2 : 0,
    mediaNote: entry.story === 'drone'
      ? '이 콘텐츠는 서울경제의 최초 보도를 바탕으로 제작했습니다. 국무조정실은 12월 21일 초안 작성과 공유를 모두 부인했습니다.'
      : undefined,
    graphic: {
      beats: storyBeats(entry.story, paragraphs),
      intro: <Graphic story={entry.story} source={entry.source} />,
      detail: bodyFigure(entry.story, body),
    },
  };
}

function Graphic({ story, source }: { story: typeof features[number]["story"]; source: string }) {
  switch (story) {
    case 'drone':
      return <div className="positions">
        <a href={source} target="_blank" rel="noreferrer">
          <span>서울경제 단독 보도 ↗</span><time>12.21</time>
          <strong>추진단이 초안을 작성해 <br />학계와 업계에 공유</strong>
        </a>
        <a href="https://m.korea.kr/briefing/actuallyView.do?newsId=148978439&pWise=mSub&pWiseSub=C1" target="_blank" rel="noreferrer">
          <span>국무조정실 설명 ↗</span><time>12.21 저녁</time>
          <strong>초안을 작성하거나 <br />공유한 사실 없어</strong>
        </a>
      </div>;
    case 'futures':
      return <div className="bars">
        <strong>10배 초과 레버리지를 쓴 비율</strong>
        {['3천만 원 미만','10억 원 이상'].map((label,i) =>
          <div key={label}>{label}<i style={{width: i ? '20%' : '100%'}}/><b>{i ? 5 : 25}%</b></div>)}
        <small>계정 투자금 기준 · 타이거리서치</small>
      </div>;
    case 'wind':
      return <div className="schedule">
        <strong>해울이 1단지 준공 목표</strong>
        <ol>{['2029.07','2031.08','2037.08'].map((date,i) =>
          <li key={date}><b>{date}</b>{['2023년 계획','2026 상반기','변경 일정'][i]}</li>)}</ol>
        <small>전력거래소 · 12월 21일 기준</small>
      </div>;
    case 'campus':
      return <div className="campus"><strong>대학 부지 활용 방안</strong>
        <dl><dt>국립대</dt><dd>기업 장기 임대 허용·기부채납 조건 완화</dd>
          <dt>사립대</dt><dd>교육용 재산의 활용 범위 확대</dd>
          <dt>공통</dt><dd>용적률·고도 제한 완화 검토</dd></dl>
      </div>;
  }
}
