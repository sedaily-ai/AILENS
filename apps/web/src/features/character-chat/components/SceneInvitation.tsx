import { useState } from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { EditorPortrait } from '@/entities/editor';
import type { CastMember } from '../lib/cast';
import { portraitOf } from '../lib/editorScript';
import { editorName } from '../lib/editorTheme';

interface Preview {
  situation: string;
  reply: string;
  question: string;
}

const invitations: Record<string, { opening: string; previews: Preview[] }> = {
  mincheol: {
    opening: '기사 속 숫자가 헷갈려요? 같이 계산해 볼까요.',
    previews: [
      {
        situation: '10%에서 12%면 2% 오른 거예요?',
        reply: '차이는 2%포인트예요. 처음의 10%를 기준으로 보면 20% 오른 셈이고요.',
        question: '뉴스에서 퍼센트와 퍼센트포인트를 어떻게 구분해 읽어요?',
      },
      {
        situation: '매출은 늘었는데 왜 적자예요?',
        reply: '판 돈이 늘어도 쓰는 돈이 더 많으면 적자가 날 수 있어요. 기사에서 매출 증가율과 비용이 늘어난 항목을 함께 보세요.',
        question: '기업 실적 기사에서 매출과 영업이익을 어떻게 같이 읽어요?',
      },
    ],
  },
  haeun: {
    opening: '같은 뉴스도 누구의 하루인지에 따라 다르게 보이죠.',
    previews: [
      {
        situation: '엄마가 타는 버스 노선이 바뀐대요',
        reply: '어머니가 평소 어디에서 내려 얼마나 걸으시는지부터 보면 좋아요. 같은 노선 변경도 누군가에게는 귀갓길보다 병원 가는 길을 크게 바꿔 놓으니까요.',
        question: '동네 버스 노선이 바뀌면 부모님을 위해 어떤 정보를 확인해야 해요?',
      },
      {
        situation: '같은 정책인데 동네 반응이 달라요',
        reply: '누가 그 정책을 쓰고 누가 비용이나 불편을 감수하는지부터 나눠 봐요. 기사에 한쪽 목소리만 있다면 다른 당사자의 말을 담은 보도도 찾아볼 만해요.',
        question: '정책 기사에 당사자들의 의견이 골고루 담겼는지 어떻게 알아봐요?',
      },
    ],
  },
  junseo: {
    opening: '언제부터 뭘 해야 하는지 막막하면, 순서부터 잡아드릴게요.',
    previews: [
      {
        situation: '이사비 지원, 제가 신청할 수 있을까요?',
        reply: '지원 사업마다 대상과 마감이 달라요. 사는 지역의 공고에서 거주지 기준, 소득 조건, 접수 마감 순으로 확인해 보세요.',
        question: '청년 이사비 지원 공고에서 신청 전에 확인할 항목이 뭐예요?',
      },
      {
        situation: '발표했다는데 언제부터 바뀌는 거예요?',
        reply: '발표일과 적용일은 다를 수 있어요. 기사에 시행일과 적용 대상이 나오는지 보고, 접수하는 제도라면 시작일과 마감일도 따로 확인하세요.',
        question: '새 정책 기사에서 발표일, 시행일, 접수일을 어떻게 구분해요?',
      },
    ],
  },
  soyul: {
    opening: '뉴스가 장바구니나 출근길 이야기라면, 어렵게 볼 필요 없어요.',
    previews: [
      {
        situation: '물가 뉴스는 좋아졌다는데 장보기는 비싸요',
        reply: '가격이 오르는 속도가 느려져도 이미 오른 가격은 그대로일 수 있어요. 자주 사는 두세 가지 품목을 골라 지난달 영수증과 비교해 보세요.',
        question: '물가 상승률이 낮아질 때 내 장바구니에서 뭘 비교하면 좋아요?',
      },
      {
        situation: '교통비가 오르면 한 달에 얼마나 달라져요?',
        reply: '한 번에 늘어나는 금액에 한 달에 타는 횟수를 곱해 보세요. 환승이나 정기권을 쓰면 내 결제 내역을 기준으로 비교하는 게 더 쉬워요.',
        question: '교통비가 바뀔 때 한 달 지출은 어떻게 비교해요?',
      },
    ],
  },
};

export function SceneInvitation({ editor, onPrepare }: {
  editor: CastMember;
  onPrepare: (editor: string, question: string) => void;
}) {
  const invitation = invitations[editor.id];
  const [choice, setChoice] = useState<number | null>(null);
  if (!invitation) return null;
  const preview = choice === null ? undefined : invitation.previews[choice];

  return (
    <section className="cc-scene-invite" aria-label={`${editorName(editor)}의 짧은 대화`}>
      <h2 id="talk-choices" tabIndex={-1}>무슨 얘기부터 해볼까요?</h2>
      <p className="cc-scene-opening">{invitation.opening}</p>
      <div className="cc-scene-choices" role="group" aria-label="대화 주제">
        {invitation.previews.map(({ situation }, index) => (
          <button key={situation} type="button" aria-pressed={choice === index} onClick={() => setChoice(index)}>
            <span>{situation}</span><ChevronRight size={17} aria-hidden />
          </button>
        ))}
      </div>
      <div className="cc-scene-preview" aria-live="polite">
        {preview && <>
          <EditorPortrait editorId={editor.id} src={portraitOf(editor.id) ?? editor.image} size={36} className="cc-face" active={false} />
          <p>{preview.reply}</p>
        </>}
      </div>
      {preview && <button className="cc-scene-continue" type="button" onClick={() => onPrepare(editor.id, preview.question)}>
        이어서 물어보기 <ArrowRight size={16} aria-hidden />
      </button>}
    </section>
  );
}
