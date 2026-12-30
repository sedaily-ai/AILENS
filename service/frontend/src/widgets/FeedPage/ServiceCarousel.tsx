"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buildHeaderTabs, type HeaderTabKey } from "@/shared/lib/headerTabs";
import { trackEvent } from "@/shared/lib/tracking/trackEvent";
import { FILMS, FilmDialog, type Film } from "./FilmDialog";
import styles from "./ServiceCarousel.module.css";

const DWELL_MS = 5000; // 카드가 멈춰 있는 시간
const SLIDE_MS = 500; // 넘어가는 시간(CSS에 --slide-ms로 전달)
const SWIPE_PX = 40;
/** "오늘 그만 보기"를 체크한 날짜. */
const INTRO_HIDDEN_KEY = "lens-intro-film-hidden-on";

interface Slide {
  key: string;
  label: string;
  title: string;
  image: string;
  look: string;
  link: { href: string; action: string; external?: boolean };
}

// 이름·주소·순서는 headerTabs.ts의 서비스 탭을 따르고, 여기서는 카드 문구와 그림만 정한다.
const CARDS: Partial<
  Record<
    HeaderTabKey,
    {
      /** 없으면 헤더 탭 이름을 쓴다. */
      label?: string;
      title: string;
      action: string;
      image: string;
      look: string;
    }
  >
> = {
  letter: {
    title: "소식부터 맥락까지, 한 편에",
    action: "레터 읽기",
    image: "/mascot/read.webp",
    look: styles.letter,
  },
  timemachine: {
    label: "내가 태어난 날 세상에는 어떤 일이 일어났을까요?",
    title: "서울경제 타임머신",
    action: "시간 여행 떠나기",
    image: "/films/old-street.png",
    look: styles.timemachine,
  },
  "character-chat": {
    title: "오늘 뉴스, 에디터와 이야기해요",
    action: "대화 시작하기",
    image: "/characters/scenes/soyul-cherry-bookshop.webp",
    look: styles.chat,
  },
  mylens: {
    label: "나만을 위한 맞춤 경제 소식을 매일 새롭게 받아보세요",
    title: "나만을 위한 생활경제 AI '까치'",
    action: "MY LENS 열기",
    image: "/films/mylens-banner.png",
    look: styles.mylens,
  },
};

const SERVICES: Slide[] = buildHeaderTabs().flatMap((tab) => {
  const card = CARDS[tab.key];
  if (!card) return [];
  const { action, ...rest } = card;
  return [
    {
      ...rest,
      key: tab.key,
      label: card.label ?? tab.label,
      link: { href: tab.href, action, external: tab.external },
    },
  ];
});
const COUNT = SERVICES.length;

interface Position {
  active: number;
  previous: number | null;
  /** 마지막으로 넘긴 방향. 1이면 다음(왼쪽으로 밀림), -1이면 이전. */
  dir: 1 | -1;
}
// 카드가 놓인 자리(-1 왼쪽, 0 가운데, 1 오른쪽). 방금 나간 카드는 넘긴 방향의 반대편, 바로 앞 카드는 왼쪽, 나머지는 오른쪽에서 기다린다.
function placeOf(i: number, { active, previous, dir }: Position): -1 | 0 | 1 {
  if (i === active) return 0;
  if (i === previous) return dir === 1 ? -1 : 1;
  return (i - active + COUNT) % COUNT === COUNT - 1 ? -1 : 1;
}
// 고른 카드가 기다리던 쪽에서 들어오므로, 밑줄로 여러 장을 건너뛰어도 한 장 넘기듯 움직인다.
function goTo(p: Position, target: number): Position {
  const from = placeOf(target, p);
  return from === 0 ? p : { active: target, previous: p.active, dir: from };
}

// 이 페이지를 연 동안 소개 영상은 한 번만 띄운다(다른 화면에 갔다가 홈으로 돌아와도 다시 띄우지 않는다).
let introShown = false;
const today = () => new Date().toDateString();
function hideIntroToday(hide: boolean) {
  try {
    if (hide) localStorage.setItem(INTRO_HIDDEN_KEY, today());
    else localStorage.removeItem(INTRO_HIDDEN_KEY);
  } catch {
    /* 저장이 막힌 브라우저에서는 다음에 다시 뜬다 */
  }
}
function introHiddenToday(): boolean {
  try {
    return localStorage.getItem(INTRO_HIDDEN_KEY) === today();
  } catch {
    return false;
  }
}

/** 헤더 바로 아래에서 서비스를 한 장씩 넘겨 보여 주고, 홈에 들어오면 소개 영상을 창으로 띄운다. 마우스를 올리거나, 키보드로 들어오거나, 영상을 보는 동안 멈춘다. */
export function ServiceCarousel() {
  const slides = SERVICES;
  const [film, setFilm] = useState<Film | null>(null);
  const [position, setPosition] = useState<Position>({
    active: 0,
    previous: null,
    dir: 1,
  });
  const { active, previous } = position;
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const touchX = useRef<number | null>(null);
  const running = !hovered && !focused && !film;

  const move = (step: 1 | -1) =>
    setPosition((p) => goTo(p, (p.active + step + COUNT) % COUNT));

  const track = (slide: Slide) =>
    trackEvent("home_carousel_click", {
      card: slide.key,
      action: "open",
      position: slides.indexOf(slide) + 1,
    });

  useEffect(() => {
    // 다른 사이트의 미리보기 iframe(/embed/home)에서는 띄우지 않는다.
    if (introShown || window.self !== window.top || introHiddenToday()) return;
    let alive = true;
    void Promise.resolve().then(() => {
      if (!alive) return;
      introShown = true;
      setFilm(FILMS.guide);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (
      !running ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = setTimeout(
      () => move(1),
      DWELL_MS + (previous === null ? 0 : SLIDE_MS),
    );
    return () => clearTimeout(timer);
  }, [active, previous, running]);

  return (
    <>
      <section
        className={styles.carousel}
        style={{ "--slide-ms": `${SLIDE_MS}ms` } as CSSProperties}
        aria-roledescription="캐러셀"
        aria-label="LENS 서비스"
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") setHovered(true);
        }}
        onPointerLeave={() => setHovered(false)}
        onFocus={(e) => setFocused(e.target.matches(":focus-visible"))}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
        }}
        onTouchStart={(e) => {
          touchX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const moved = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(moved) >= SWIPE_PX) move(moved < 0 ? 1 : -1);
        }}
        onTouchCancel={() => {
          touchX.current = null;
        }}
      >
        <div aria-live={running ? "off" : "polite"}>
          {slides.map((slide, i) => {
            const { link } = slide;
            return (
              <div
                key={slide.key}
                role="group"
                aria-roledescription="슬라이드"
                aria-label={`${COUNT}개 중 ${i + 1}번째`}
                aria-hidden={i !== active}
                inert={i !== active}
                className={styles.slide}
                data-shown={i === active || i === previous}
                data-moving={previous !== null}
                style={{
                  transform: `translateX(${placeOf(i, position) * 100}%)`,
                }}
              >
                <div className={`${styles.card} ${slide.look}`}>
                  <span className={styles.art}>
                    <Image
                      src={slide.image}
                      alt=""
                      fill
                      // 시간 여행과 MY LENS 그림은 카드 전체를 채우므로 화면 너비만큼 받는다.
                      sizes={slide.key === "timemachine" || slide.key === "mylens" ? "100vw" : "(max-width: 640px) 60vw, 760px"}
                      loading="eager"
                      draggable={false}
                    />
                  </span>
                  <span className={styles.name}>{slide.label}</span>
                  <strong>{slide.title}</strong>
                  <div className={styles.actions}>
                    {link.external ? (
                      <a
                        className={`${styles.action} ${styles.main}`}
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${link.action} (새 탭)`}
                        draggable={false}
                        onClick={() => track(slide)}
                      >
                        {link.action}
                      </a>
                    ) : (
                      <Link
                        className={`${styles.action} ${styles.main}`}
                        href={link.href}
                        prefetch={false}
                        draggable={false}
                        onClick={() => track(slide)}
                      >
                        {link.action}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          data-fx="own"
          className={`${styles.arrow} ${styles.prev}`}
          onClick={() => move(-1)}
          aria-label="이전 카드"
        >
          <ChevronLeft size={22} aria-hidden />
        </button>
        <button
          type="button"
          data-fx="own"
          className={`${styles.arrow} ${styles.next}`}
          onClick={() => move(1)}
          aria-label="다음 카드"
        >
          <ChevronRight size={22} aria-hidden />
        </button>
        <div className={styles.controls}>
          {slides.map((slide, i) => (
            <button
              key={slide.key}
              type="button"
              data-fx="own"
              className={styles.line}
              onClick={() => setPosition((p) => goTo(p, i))}
              aria-label={`${COUNT}개 중 ${i + 1}번째, ${slide.label}`}
              aria-current={i === active || undefined}
            />
          ))}
        </div>
      </section>
      {/* 누르지 않고 뜨는 창이라 소리를 끄고 재생한다(브라우저가 소리 있는 자동 재생을 막는다). */}
      <FilmDialog
        film={film}
        onClose={() => setFilm(null)}
        muted
        footer={
          <label className={styles.hideToday}>
            <input type="checkbox" onChange={(e) => hideIntroToday(e.target.checked)} />
            오늘 그만 보기
          </label>
        }
      />
    </>
  );
}
