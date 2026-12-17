import styles from './memory.module.css';

/** 타임머신 화면 바깥 틀(위젯)이 쓰는 종이 바탕 클래스·페이지 폭 클래스 — 디자인 토큰(--paper 등)은 이 클래스 안에서만 정의된다. */
export const memoryRootClass = `${styles.root}`;
export const memoryPageClass = styles.page;
