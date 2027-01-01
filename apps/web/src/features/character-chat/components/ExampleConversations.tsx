import type { CSSProperties } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { EditorPortrait } from '@/entities/editor';
import { josa } from '@/shared/lib/content/josa';
import { castOf } from '../lib/cast';
import { portraitOf } from '../lib/editorScript';
import { designs, editorFullName, editorName } from '../lib/editorTheme';
import type { ChatStory, EditorTopics } from '../types';

const EXAMPLES = [
  {
    editor: 'mincheol',
    title: '10%에서 12%가 되면 얼마나 오른 걸까?',
    turns: [
      ['기사에 비율이 10%에서 12%로 올랐대요. 2% 오른 거죠?', '차이는 2%포인트예요. 처음의 10%를 기준으로 증가율을 계산하면 20%고요. 같은 변화라도 어떤 기준으로 말하느냐에 따라 숫자가 달라져요.'],
      ['기사에서 뭘 먼저 확인하면 돼요?', '비교하는 숫자가 같은 대상을 같은 기간으로 집계했는지부터 보세요. 10%는 작년 전체, 12%는 올해 한 달이라면 그 차이만 보고 추세를 판단하기 어려워요.'],
    ],
  },
  {
    editor: 'haeun',
    title: '같은 정책을 두고 왜 말이 다를까?',
    turns: [
      ['버스 노선을 바꿨는데 누구는 좋아하고 누구는 불편하대요. 왜 그런 거예요?', '같은 노선도 사람마다 쓰는 구간이 달라요. 역까지 바로 가게 된 사람에게는 편해졌지만, 병원 앞 정류장이 사라진 사람에게는 걸어야 할 거리가 늘었을 수 있어요.'],
      ['그럼 기사에서 누구 이야기를 더 찾아볼까요?', '버스를 이용하는 시간과 목적이 다른 사람들을 찾아보세요. 출근하는 직장인과 낮에 장을 보러 가는 주민의 이야기를 같이 읽으면 어느 구간에서 무엇이 달라졌는지 보일 거예요.'],
    ],
  },
  {
    editor: 'junseo',
    title: '지원 정책 기사에서 내 조건 확인하기',
    turns: [
      ['새 지원 정책이 나왔대요. 저도 신청할 수 있나요?', '기사에서 대상, 신청 기간, 접수처부터 찾아보세요. 대상에 거주지나 소득 기준이 적혀 있다면 어느 날짜를 기준으로 판단하는지도 확인해야 해요.'],
      ['발표일과 신청일 중 어떤 게 중요해요?', '신청할 때는 접수 시작일과 마감일이 중요해요. 발표는 오늘 나도 접수는 다음 달에 시작할 수 있거든요. 기사에 날짜가 없다면 담당 기관의 공고에서 확인하세요.'],
    ],
  },
  {
    editor: 'soyul',
    title: '물가 상승률이 낮아졌는데 왜 장보기는 비쌀까?',
    turns: [
      ['물가 상승률이 낮아졌다는데 마트에 가면 여전히 비싸요. 왜죠?', '가격이 오르는 속도가 느려졌다는 얘기예요. 예를 들어 1만 원짜리 장바구니가 10% 올라 1만 1000원이 되고, 그다음 해에 2%만 올라도 1만 1220원이 돼요. 상승률은 낮아져도 가격은 더 비싸죠.'],
      ['저한테 특히 더 비싸게 느껴지는 건요?', '자주 사는 품목의 가격이 많이 올랐을 수 있어요. 뉴스의 평균과 비교해 보려면 우유나 달걀처럼 자주 사는 품목의 영수증을 지난달 것과 나란히 놓고 보면 쉬워요.'],
    ],
  },
] as const;

interface Props {
  stories: ChatStory[];
  topics: EditorTopics;
  onStart: (editor: string, storyId: string) => void;
}

export function ExampleConversations({ stories, topics, onStart }: Props) {
  return (
    <details className="cc-example-more">
      <summary>예시 대화 더 보기 <ChevronDown size={16} aria-hidden /></summary>
      <div className="cc-example-list">
        {EXAMPLES.map(({ editor, title, turns }) => {
          const member = castOf(editor);
          if (!member) return null;
          const name = editorName(member);
          const article = stories.find(story => story.id === topics[editor]?.storyId);
          return (
            <details key={editor} name="cc-example-conversations" className="cc-example"
              style={{ '--example-accent': designs[editor]?.accent } as CSSProperties}>
              <summary>
                <EditorPortrait className="cc-face" editorId={editor} active={false}
                  src={portraitOf(editor) ?? member.image} size={38} />
                <span>
                  <small>{editorFullName(member)}</small>
                  <strong>{title}</strong>
                </span>
                <ChevronDown size={17} aria-hidden />
              </summary>
              <div className="cc-example-transcript">
                <dl>
                  {turns.map(([question, answer]) => (
                    <div key={question}>
                      <dt><span className="cc-example-speaker">독자</span>{question}</dt>
                      <dd><span className="cc-example-speaker cc-example-editor">{name}</span>{answer}</dd>
                    </div>
                  ))}
                </dl>
                {article && (
                  <button onClick={() => onStart(editor, article.id)}>
                    {josa(name, '와/과')} 오늘의 기사로 대화하기 <ArrowUpRight size={16} aria-hidden />
                  </button>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </details>
  );
}
