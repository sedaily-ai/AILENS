import { Fragment } from 'react';
import { markSegments } from '@ailens/domain';

/** 강조 표시(==…== · **…**)를 굵은 글씨로 보여 준다. 대본·캡션·대화처럼 용어 풀이나 숫자 강조가 없는 글에 쓴다. */
export function Marked({ text }: { text: string }) {
  return markSegments(text).map((seg, i) => (seg.bold ? <strong key={i} style={{ fontWeight: 800 }}>{seg.text}</strong> : <Fragment key={i}>{seg.text}</Fragment>));
}
