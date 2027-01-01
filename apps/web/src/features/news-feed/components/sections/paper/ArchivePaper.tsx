import { useEffect, useRef, type ReactNode } from 'react';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { lensPath } from '@ailens/domain';
import Image from 'next/image';
import Link from 'next/link';
import { ArticlePending } from '@/shared/ui/effects/ArticlePending';
import { kstDateTimeLabel } from '@/shared/lib/date/date';
import { pickLensPhoto } from '@/shared/constants/lensPerspectives';
import { PaperGraphic } from '../PaperGraphic';
import { PaperTimeMachine } from '../PaperTimeMachine';
import { PhotoFormats } from '../ArticleLenses';
import type { PaperColors } from './paperTheme';
import { FIT, bodySentences, deckLines, fitParas, paperHeadline } from './paperText';

// 칸 높이를 채우는 본문(2026-12-21) — 칸이 정한 높이를 줄 높이의 배수로 내려 맞춰(--fill-h) 항상 온전한 줄에서 끊고,
// 넘치는 글이 있을 때만 마지막 줄을 흐리게 하고 "기사 계속 ▸"를 보인다(종이 신문의 "○면에 계속"). 칸 크기가 바뀌면 다시 잰다.
// 표시만 바꾸는 DOM 조작이라 상태를 두지 않는다(리렌더 없음). "기사 계속"은 visibility로만 숨겨 자리를 지켜 레이아웃이 흔들리지 않게 한다.
function FillBody({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const contRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    const cont = contRef.current;
    if (!el || !cont) return;
    const measure = () => {
      const lh = parseFloat(getComputedStyle(el).lineHeight) || 20;
      const box = el.clientHeight;
      const lines = Math.max(1, Math.floor((box + 1) / lh));
      const more = el.scrollHeight > box + 1;
      el.style.setProperty('--fill-h', `${lines * lh}px`);
      el.dataset.more = more ? '1' : '0';
      cont.style.visibility = more ? 'visible' : 'hidden';
      // 줄 배수로 내려 맞추고 남은 틈(1줄 미만)만큼 "기사 계속"을 끌어올려 흐린 줄 바로 아래 붙인다.
      cont.style.transform = `translateY(${-Math.max(0, box - lines * lh)}px)`;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <>
      <span ref={ref} className="sp-body sp-fill">{children}</span>
      <span ref={contRef} className="sp-cont" aria-hidden style={{ visibility: 'hidden' }}>기사 계속 ▸</span>
    </>
  );
}
const lensFormats = (l: CmsLens) => (l.lenses ?? []).map((f) => f.label);

// 지난 지면과 대체 조판은 한 면에 톱 1건, 아래 2건, 오른쪽 1건까지 배치한다.
export function ArchivePaper({ posts, colors, eager, sectionLabel }: { sectionLabel: string; posts: CmsLens[]; colors: PaperColors; eager: boolean }) {
  const h = posts[0];
  if (!h) return null;
  const hHref = lensPath(h);
  // 사진은 반드시 그 기사 자신의 사진만 쓴다. 다른 기사 사진을 톱기사 옆에 두면 그 기사 사진으로 오해된다(2026-12-16, 산업면에서 확인).
  // 한 면 안에서 같은 사진은 한 번만 — 읽는 순서(톱 → 둘째·셋째 → 오른쪽 톱)로 먼저 나온 기사에만 붙이고, 뒤 기사는 사진 없이 제목형으로 둔다(2026-12-21).
  const seen = new Set<string>();
  const once = (u: string | null) => { if (!u || seen.has(u)) return null; seen.add(u); return u; };
  const photo = once(pickLensPhoto(h));
  const seconds = posts.slice(1, 3);
  const secondPhotos = seconds.map((x) => once(pickLensPhoto(x)));
  const sideTop = posts[3] ?? null;
  const sidePhoto = sideTop ? once(pickLensPhoto(sideTop)) : null;
  const leadFit = fitParas(bodySentences(h), FIT.lead);
  // ②③ 둘째·셋째 기사 — 2단으로 나란히(제목 → 사진 → 부제). 왼쪽 단 안에서 오른쪽 단과 높이를 맞춘다.
  const secondStories = seconds.length > 0 && (
    <div className="sp-seconds">
      {seconds.map((second, si) => {
        const sp = secondPhotos[si];
        return (
          <Link key={second.id} href={lensPath(second)} prefetch className="sp-second">
            <span className="sp-second-h">{paperHeadline(second.headline)}</span>
            {sp && (
              <span className="sp-second-img sp-ht">
                <Image src={sp} alt={paperHeadline(second.headline)} fill sizes="(max-width: 900px) 100vw, 380px"
                  style={{ objectFit: 'cover' }} />
                <PhotoFormats quiet href={lensPath(second)} formats={lensFormats(second)} />
              </span>
            )}
            <PaperGraphic post={second} />
            {deckLines(second.context).slice(0, 1).map((line, k) => (
              <span key={k} className="sp-deck-line sp-second-line">{line}</span>
            ))}
            <FillBody>{fitParas(bodySentences(second), FIT.second).take.map((t, k) => <span key={k} className="sp-p">{t}</span>)}</FillBody>
            <span className="sp-byline">{kstDateTimeLabel(second.published_at) ?? second.date.replaceAll('-', '.')}</span>
            <ArticlePending />
          </Link>
        );
      })}
    </div>
  );
  return (
    <div className="sp-page">
      <div className="sp-main">
        <Link href={hHref} prefetch data-lead-article className="sp-lead-h lz-h">
          {paperHeadline(h.headline)}
          <ArticlePending />
        </Link>
        {/* ② 부제 단 + 사진 뉴스 */}
        <div className={`sp-lead-row${photo ? '' : ' no-photo'}`}>
          <Link href={hHref} prefetch className="sp-deck-col">
            <span className="sp-deck-box">{sectionLabel}</span>
            <span className="sp-deck-lines">
              {deckLines(h.context).map((line, k) => (
                <span key={k} className="sp-deck-line">{line}</span>
              ))}
            </span>
            {!photo && <PaperGraphic post={h} />}
            <FillBody>{leadFit.take.map((t, k) => <span key={k} className="sp-p">{t}</span>)}</FillBody>
            <span className="sp-byline">{kstDateTimeLabel(h.published_at) ?? h.date.replaceAll('-', '.')}</span>
            <span className="sp-more">기사 전문 <span aria-hidden>→</span></span>
            <ArticlePending />
          </Link>
          {photo && (
            <Link href={hHref} prefetch className="sp-photo">
              <span data-hero-img className="sp-photo-img sp-ht">
                <Image src={photo} alt={paperHeadline(h.headline)} fill loading={eager ? 'eager' : undefined} sizes="(max-width: 900px) 100vw, 560px"
                  style={{ objectFit: 'cover', objectPosition: 'center' }} />
                <PhotoFormats href={hHref} formats={lensFormats(h)} />
              </span>
              <PaperGraphic post={h} />
              <ArticlePending />
            </Link>
          )}
        </div>
        {secondStories}
      </div>
      <div className="sp-side">
        {/* ④ 오른쪽 톱 — 명조 제목 */}
        {sideTop && (
          <Link href={lensPath(sideTop)} prefetch className="sp-side-top">
            <span className="sp-side-h">{paperHeadline(sideTop.headline)}</span>
            {sidePhoto && (
              <span className="sp-side-img sp-ht">
                <Image src={sidePhoto} alt={paperHeadline(sideTop.headline)} fill sizes="(max-width: 900px) 100vw, 360px"
                  style={{ objectFit: 'cover' }} />
                <PhotoFormats quiet href={lensPath(sideTop)} formats={lensFormats(sideTop)} />
              </span>
            )}
            <PaperGraphic post={sideTop} />
            {sideTop.context && <span className="sp-side-deck">{sideTop.context.replace(/■/g, ' ').trim()}</span>}
            <span className="sp-body">
              {fitParas(bodySentences(sideTop), sidePhoto ? FIT.sidePhoto : FIT.sideNoPhoto).take.map((t, k) => <span key={k} className="sp-p">{t}</span>)}
            </span>
            <span className="sp-byline">{kstDateTimeLabel(sideTop.published_at) ?? sideTop.date.replaceAll('-', '.')}</span>
            <ArticlePending />
          </Link>
        )}
        {/* ⑤ 타임머신 — 오른쪽 단 아래 빈 곳에 같은 날짜의 10·20·30년 전 서울경제 1면. */}
        <PaperTimeMachine date={h.date} colors={colors} />
      </div>
    </div>
  );
}
