import type { ReactNode } from 'react';
import type { GuideId } from '../data/yearEndTax';

export interface Src { date: string; title: string; url: string }
export interface Line { label: string; value: string }

/** 되감기 무대에 쌓이는 실물 카드. */
export type Card =
  | { kind: 'receipt'; head: string; title: string; lines: Line[]; foot?: string }
  | { kind: 'chat'; head: string; msgs: { from: 'me' | 'ai' | 'news'; text: string }[] }
  | { kind: 'ticket'; head: string; big: string; bigLabel: string; lines?: Line[] };

export interface Stop {
  /** 큰 배경 글자(연도·날짜) */
  label: string;
  question: string;
  talk: string;
  card: Card;
  src: Src;
}

export interface PanelRemark { who: GuideId; role: string; line: string; fact?: string }

export interface StoryConfig {
  slug: string;
  kicker: string;
  cover?: string;
  title: string;
  sub: string;
  accent: string;
  /** 오프닝 배경(어두운 단색) */
  dark: string;
  intro: string[];
  rewindNote?: string;
  stops: Stop[];
  after: string;
  aside?: string;
  sections: { title: string; node: ReactNode }[];
  panel: { question: string; remarks: PanelRemark[] };
  sources: Src[];
}
