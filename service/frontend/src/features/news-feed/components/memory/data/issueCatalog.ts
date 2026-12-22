import type { Episode } from './episodes';

export type IssueStory = {
  topic: string;
  name: string;
  caption: string;
  crop?: Episode['box'];
  followUp?: string;
  preview?: string;
};

export type Issue = {
  date: string;
  title: string;
  intro: string;
  color: string;
  cut: Episode['box'];
  photo?: Episode['box'];
  detail?: Episode['box'];
  stories: IssueStory[];
};

// 같은 호에서도 분야별로 다른 글을 참조한다. 발행일과 주제의 조합은 테스트에서 유일성을 검증한다.
export const issues: Issue[] = [
  {
    date: '2010-02-03', title: '신라면 한 봉지\n730원',
    intro: '2010년 겨울, 주머니에 7천 원이 있습니다. 라면 다섯 봉지와 초코파이 한 상자를 사면 얼마가 남을까요?',
    color: '#402476', cut: [0.595, 0.854, 0.394, 0.341],
    stories: [
      { topic: 'cur-ramen', name: '라면', preview: '7천 원으로 장보기', caption: '라면과 과자 가격표', followUp: '2011-11-26' },
      { topic: 'cur-car', name: '자동차 광고', preview: '글자로 그린 자동차 들여다보기', caption: 'GM대우 신년 광고', crop: [0.594, 0.73, 0.396, 0.634] },
      { topic: 'cur-snack', name: '과자', preview: '200원 할인과 9g 증량 비교하기', caption: '롯데 초코파이 가격이 실린 표', crop: [0.014, 0.978, 0.416, 0.36] },
    ],
  },
  {
    date: '2013-11-02', title: '삼성, 사상 첫 통합 3연패',
    intro: '대구구장, 한국시리즈 7차전. 삼성이 두산을 꺾었습니다. 정규리그와 한국시리즈에서 3년 내리 우승한 팀은 삼성이 처음이었습니다.',
    detail: [0.68, 0.182, 0.3, 0.28],
    color: '#184867', cut: [0.18, 0.43, 0.46, 0.303],
    stories: [
      { topic: 'team-samsung', name: '삼성', caption: '한국시리즈 7차전' },
      { topic: 'team-doosan', name: '두산', caption: '한국시리즈 7차전 · 원정 취재는 10월 26일자', followUp: '2013-10-26' },
      { topic: 'cur-snack', name: '과자', caption: '토요 기획 ‘껌의 눈물’', crop: [0.68, 0.182, 0.3, 0.47] },
    ],
  },
  {
    date: '2009-03-25', title: '연장 10회 초, 이치로의 안타',
    intro: '2009년 월드베이스볼클래식 결승전. 한국은 일본에 3대 5로 졌습니다. 이튿날 서울경제는 대표팀 사진에 이렇게 제목을 달았습니다. “아쉽지만 잘 싸웠다”',
    photo: [0.011364, 0.454545, 0.579545, 0.252273],
    color: '#255b50', cut: [0.335, 0.75, 0.362, 0.345],
    stories: [
      { topic: 'cur-baseball', name: '야구', caption: '월드베이스볼클래식 준우승' },
      { topic: 'cur-car', name: '자동차', caption: '폭스바겐 광고' },
    ],
  },
];

export function issueHash(issue: Issue, story?: IssueStory) {
  return '#issue/' + issue.date + (story ? '/' + story.topic : '');
}
