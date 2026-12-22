import { Signal } from './Signal';
import { Campus } from './Campus';
import { Leverage } from './Leverage';
import { Wind } from './Wind';

export type LetterGraphics = {
  intro: React.ReactNode;
  beats?: { text: string; content: React.ReactNode }[];
  detail?: { anchor: string; figure: React.ReactNode };
};

const figures = {
  drone: { anchor: '드론의 비행을 막는 방식이 재밍', evidence: ['휴대전화', '교란 범위'], Figure: Signal },
  futures: { anchor: 'SK하이닉스 연계 상품은 최대 15배', evidence: ['삼성전자 연계 상품은 최대 10배', '하이퍼리퀴드'], Figure: Leverage },
  wind: { anchor: '변경된 시점은 2035년 4분기', evidence: ['해금 1·2단지','2·3단지의 준공 목표는 2036년 8월','2037년 8월'], Figure: Wind },
  campus: { anchor: '캠퍼스 안 아파트와 기숙사', evidence: ['기업 연구소','입주 기업 임직원'], Figure: Campus },
};

// 특집 편집 시 확인한 문장 옆에만 배치한다. 정정되거나 문단이 없어지면 그림도 뺀다.
export function bodyFigure(story: keyof typeof figures, body: string): LetterGraphics['detail'] {
  const {anchor, evidence, Figure} = figures[story];
  if (![anchor, ...evidence].every(text => body.includes(text))) return;
  return {anchor, figure: <Figure />};
}
