import type { ReactNode } from 'react';
import s from './previewShelf.module.css';

/** 타임머신 첫 화면의 미리보기 한 줄. children은 li 네 개. */
export function PreviewShelf({ children }: { children: ReactNode }) {
  return <ul className={s.shelf}>{children}</ul>;
}
