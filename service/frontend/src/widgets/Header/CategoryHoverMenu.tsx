'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ECON_CATEGORIES, econSubcategoriesFor } from '@ailens/domain';
import { loadSearchIndex, type SearchRecord } from '@/shared/lib/search/searchIndex';
import { SERVICE_MENU } from './serviceMenu';
import styles from './CategoryHoverMenu.module.css';

const OPEN_MS = 120; // 스쳐 지나갈 때는 열리지 않게
const CLOSE_MS = 220; // 비스듬히 움직여 잠깐 벗어나도 닫히지 않게

// 메뉴를 누르면 새 페이지의 헤더가 다시 마운트된다. 마우스가 헤더를 떠날 때까지는 새 헤더에서도 다시 열지 않는다.
let suppressed = false;

/** 마우스가 탭 위에서 움직이면 열고, 헤더와 패널을 모두 벗어나면 닫는다. 터치 기기는 모바일 헤더의 메뉴를 쓴다. */
export function useCategoryHover() {
  const [open, setOpen] = useState(false);
  const opening = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const closing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const clear = useCallback(() => {
    clearTimeout(opening.current);
    clearTimeout(closing.current);
    opening.current = closing.current = undefined;
  }, []);
  const dismiss = useCallback(() => {
    clear();
    suppressed = true;
    setOpen(false);
  }, [clear]);

  useEffect(() => clear, [clear]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') dismiss(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dismiss]);

  return {
    open,
    dismiss,
    // 진입(enter)이 아니라 실제 움직임(move)으로 판단해, 페이지가 바뀐 자리에 마우스가 멈춰 있을 때 저절로 열리지 않게 한다.
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(closing.current);
      closing.current = undefined;
      // 자기 패널을 펼치는 다른 요소(질문창) 위로 옮기면 겹치지 않게 바로 닫는다.
      if (e.target instanceof Element && e.target.closest('[data-hover-other]')) {
        clear();
        setOpen(false);
        return;
      }
      const onTrigger = e.target instanceof Element && e.target.closest('.hdr-nav .hdr-tab');
      if (!onTrigger) {
        clearTimeout(opening.current);
        opening.current = undefined;
      } else if (!open && !suppressed && opening.current === undefined) {
        opening.current = setTimeout(() => { opening.current = undefined; setOpen(true); }, OPEN_MS);
      }
    },
    onPointerLeave: () => {
      clear();
      suppressed = false;
      closing.current = setTimeout(() => setOpen(false), CLOSE_MS);
    },
  };
}

function MenuLink({ document, ...props }: { href: string; document?: boolean; className?: string; onClick: () => void; children: React.ReactNode }) {
  return document ? <a {...props} /> : <Link prefetch={false} {...props} />;
}

/** 헤더 바로 아래로 펼쳐지는 전체 메뉴(기사 분류와 서비스를 한 줄에 함께 둔다). 검색까지 있는 패널(SearchOverlay)과 달리 헤더를 가리지 않아 탭을 그대로 누를 수 있다. */
export function CategoryHoverMenu({ onSelect }: { onSelect: () => void }) {
  const [items, setItems] = useState<SearchRecord[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    // 목록을 못 받으면 정의된 분류 전체를 그대로 보여 준다.
    loadSearchIndex().then((rows) => { if (!cancelled) setItems(rows); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  // SearchOverlay와 같은 기준: 글이 실제로 있는 하위 분류만 남긴다.
  const menu = useMemo(() => {
    const used = items && new Set(items.map((r) => `${r.c}|${r.u}`));
    return ECON_CATEGORIES.map((c) => ({
      ...c,
      subs: econSubcategoriesFor(c.slug).filter((sub) => !used || used.has(`${c.label}|${sub}`)),
    }));
  }, [items]);

  return (
    <nav className={styles.panel} aria-label="전체 메뉴">
      <div className={styles.inner}>
        {menu.map(({ slug, label, subs }) => (
          <section key={slug} aria-label={label}>
            <Link className={styles.title} href={`/${slug}`} prefetch={false} onClick={onSelect}>{label}</Link>
            <ul>
              {subs.map((sub) => (
                <li key={sub}>
                  <Link href={`/${slug}?sub=${encodeURIComponent(sub)}`} prefetch={false} onClick={onSelect}>{sub}</Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {/* 기사 분류와 서비스를 나누는 선 */}
        <span className={styles.divider} aria-hidden />
        {SERVICE_MENU.map(({ key, label, href, document, subs }) => (
          <section key={key} aria-label={label}>
            <MenuLink className={styles.title} href={href} document={document} onClick={onSelect}>{label}</MenuLink>
            <ul>
              {subs.map((sub) => (
                <li key={sub.label}><MenuLink href={sub.href} document={sub.document} onClick={onSelect}>{sub.label}</MenuLink></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </nav>
  );
}
