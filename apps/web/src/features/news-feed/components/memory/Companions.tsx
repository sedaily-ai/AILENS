import styles from './companions.module.css';

const COLORS = ['#c97b63', '#6f8f72', '#7a8fb5', '#b58a4a', '#8c6f9a', '#5f8f93', '#a8605f', '#7d8450'];
const colorOf = (name: string) => COLORS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLORS.length];

/** 함께한 사람의 프로필 — 이름 첫 글자 원이 겹쳐 쌓인다(최대 4개, 넘으면 +N). */
export function Companions({ names, size = 28, label = true }: { names: readonly string[]; size?: number; label?: boolean }) {
  if (names.length === 0) return null;
  const shown = names.slice(0, 4);
  const more = names.length - shown.length;
  const text = `${names.slice(0, 2).join(', ')}${names.length > 2 ? ` 외 ${names.length - 2}명` : ''}와 함께`;
  return <span className={styles.root} title={`${names.join(', ')}와 함께`}>
    <span className={styles.stack} style={{ ['--s' as string]: `${size}px` }} aria-hidden="true">
      {shown.map(name => <i key={name} style={{ background: colorOf(name) }}>{[...name][0]}</i>)}
      {more > 0 && <i className={styles.more}>+{more}</i>}
    </span>
    {label ? <small>{text}</small> : <span className={styles.srOnly}>{text}</span>}
  </span>;
}
