'use client';

import { useEffect, useReducer, useRef, useState, type SetStateAction } from 'react';
import { displayHeadline } from '@ailens/domain';
import { createPortal } from 'react-dom';
import { fetchHomePlayerPlaylist, type HomePlayerPost } from '@/shared/lib/api/homePlayerApi';
import { kstDateTimeLabel } from '@/shared/lib/date/date';
import { onPlayHomePlayerItemRequest } from '@/shared/lib/media/audioPlayerBus';
import { extractYoutubeVideoId, loadYouTubeIframeApi, type YTPlayer } from './youtube';
import { playerReducer } from './playerState';

// 기사 저장은 플레이어가 아니라 기사 화면의 '저장'(계정의 '저장한 기사')이 맡는다. 플레이어 북마크는 2026-10-19 기능 다이어트로 제거했다.

// 사이트 하단에 상시 도킹하는 고정 오디오 플레이어.
// admin이 직접 만드는 "제목+유튜브 링크" 재생목록(홈 플레이어 관리 화면)을 재생한다.
// 유튜브 IFrame Player API를 화면에 보이지 않는 1x1 컨테이너로 띄워 재생/일시정지/진행률을 제어한다.
// mp3 등 직접 파일 URL(lens 팟캐스트 서브포맷이 S3에 올리는 파일)은 <audio> 엘리먼트로 재생하며,
// URL 패턴으로 유튜브와 직접 파일을 구분한다(VideoLightbox의 "직접 파일" 분기와 같은 원리).
const PAPER = '#f8f8f6'; // 신문 지면 배경
const RULE = '#e4e4df';
const INK = '#1f2937';
const SERIF = "'Noto Serif KR', Georgia, serif";
const DIRECT_AUDIO_RE = /\.(mp3|wav|m4a|aac|ogg)(\?|$)/i;

export function TodayNewsPlayer() {
  const [items, setItems] = useState<HomePlayerPost[] | null>(null);
  const [{ index, playing, progress }, dispatchPlayback] = useReducer(playerReducer, { index: 0, playing: false, progress: 0 });
  const setIndex = (next: SetStateAction<number>) => dispatchPlayback({ type: 'index', next });
  const setPlaying = (value: boolean) => dispatchPlayback({ type: 'playing', value });
  const setProgress = (value: number) => dispatchPlayback({ type: 'progress', value });
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayer | null>(null);
  const ytLoadedVideoIdRef = useRef<string | null>(null);
  const ytProgressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchHomePlayerPlaylist().then((data) => {
      if (!cancelled) setItems(data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const current = items && items.length > 0 ? items[Math.min(index, items.length - 1)] : null;

  function stopYtProgressPolling() {
    if (ytProgressTimerRef.current) {
      clearInterval(ytProgressTimerRef.current);
      ytProgressTimerRef.current = null;
    }
  }

  async function playYoutube(videoId: string) {
    await loadYouTubeIframeApi();
    if (!window.YT || !ytContainerRef.current) {
      setError(true);
      return;
    }
    if (!ytPlayerRef.current) {
      await new Promise<void>((resolve) => {
        ytPlayerRef.current = new window.YT!.Player(ytContainerRef.current!, {
          videoId,
          playerVars: { autoplay: 0, controls: 0 },
          events: {
            onReady: () => resolve(),
            onStateChange: (e) => {
              if (e.data === window.YT!.PlayerState.ENDED) {
                stopYtProgressPolling();
                setPlaying(false);
                setProgress(0);
                setIndex((i) => (items && i + 1 < items.length ? i + 1 : 0));
              }
            },
          },
        });
      });
      ytLoadedVideoIdRef.current = videoId;
    } else if (ytLoadedVideoIdRef.current !== videoId) {
      ytPlayerRef.current.loadVideoById(videoId);
      ytLoadedVideoIdRef.current = videoId;
    }
    ytPlayerRef.current?.playVideo();
    setPlaying(true);
    setProgress(0);
    stopYtProgressPolling();
    ytProgressTimerRef.current = setInterval(() => {
      const p = ytPlayerRef.current;
      const duration = p?.getDuration();
      if (p && duration) setProgress(p.getCurrentTime() / duration);
    }, 250);
  }

  async function playDirectAudio(url: string) {
    const audio = audioRef.current;
    try {
      if (audio && audio.src !== url) audio.src = url;
      await audio?.play();
      if (!audio) throw new Error('Audio element is unavailable');
      setPlaying(true);
    } catch {
      setError(true);
    }
  }

  function play() {
    if (!current) return;
    setError(false);
    if (DIRECT_AUDIO_RE.test(current.mediaEmbedUrl)) {
      void playDirectAudio(current.mediaEmbedUrl);
      return;
    }
    const videoId = extractYoutubeVideoId(current.mediaEmbedUrl);
    if (!videoId) {
      setError(true);
      return;
    }
    void playYoutube(videoId);
  }

  function pause() {
    ytPlayerRef.current?.pauseVideo();
    audioRef.current?.pause();
    stopYtProgressPolling();
    setPlaying(false);
  }

  // 외부(AudioPreviewSection의 카드 재생 버튼)에서 특정 항목을 바로 재생 요청할 때 쓴다.
  // setIndex()는 비동기 배치라 바로 play()를 부르면 갱신 전 `current`(이전 index)를 읽는 경쟁 상태가 생긴다.
  // 따라서 autoPlayOnIndexRef에 "이 index로 바뀌면 자동 재생" 표시만 남기고, 아래 트랙 전환 effect가 실제 재생을 맡는다.
  const autoPlayOnIndexRef = useRef(false);
  // TodayNewsPlayer와 AudioPreviewSection은 같은 home_player API를 각자 fetch한다. 카드 재생 버튼을 누른 시점에
  // 이쪽 fetch가 끝나지 않아 items가 null이면 요청이 무시되는 경쟁 상태가 생기므로,
  // items가 null인 동안 들어온 요청은 여기 담아 두었다가 아래 effect가 items 로드 완료 시점에 이어서 처리한다.
  const pendingPlayIdRef = useRef<string | null>(null);

  function playItemById(id: string) {
    if (!items) {
      pendingPlayIdRef.current = id;
      return;
    }
    const i = items.findIndex((it) => it.id === id);
    if (i < 0) return;
    setClosed(false);
    setError(false);
    if (i === index) {
      // 이미 선택돼 있던 트랙이면 index effect가 돌지 않으므로 바로 재생한다.
      play();
      return;
    }
    autoPlayOnIndexRef.current = true;
    setIndex(i);
  }

  // playItemById는 매 렌더 재생성되지만 클로저가 담는 items/index는 이미 deps에 있어 값이 바뀔 때마다 재구독된다.
  // 따라서 함수 자체를 deps에 넣을 필요가 없다(넣으면 매 렌더 재구독만 늘어난다).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => onPlayHomePlayerItemRequest(playItemById), [items, index]);

  // items가 막 로드됐을 때 대기 중인 재생 요청이 있으면 이어서 처리한다. 위와 같은 이유로 playItemById는 deps에 넣지 않는다.
  useEffect(() => {
    if (items && pendingPlayIdRef.current) {
      const id = pendingPlayIdRef.current;
      pendingPlayIdRef.current = null;
      playItemById(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  // <audio> 진행률·종료는 폴링 대신 네이티브 이벤트로 처리한다.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTimeUpdate = () => {
      if (audio.duration) setProgress(audio.currentTime / audio.duration);
    };
    const onEnded = () => {
      setPlaying(false);
      setProgress(0);
      setIndex((i) => (items && i + 1 < items.length ? i + 1 : 0));
    };
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
    };
  }, [items]);

  // 언마운트 시 유튜브 플레이어·폴링 정리.
  useEffect(() => {
    return () => {
      stopYtProgressPolling();
      ytPlayerRef.current?.destroy();
    };
  }, []);

  // 트랙이 바뀌면 재생 중이던 영상은 멈추고 다음 트랙은 버튼을 다시 눌러야 재생한다(자동 넘어감은 ended 이벤트에서만).
  // 다만 autoPlayOnIndexRef가 서 있으면(playItemById 경유) 멈춘 직후 새 트랙을 바로 재생한다(홈 오디오 카드 재생 버튼용).
  useEffect(() => {
    ytPlayerRef.current?.pauseVideo();
    audioRef.current?.pause();
    stopYtProgressPolling();
    if (autoPlayOnIndexRef.current) {
      autoPlayOnIndexRef.current = false;
      const target = items && items.length > 0 ? items[Math.min(index, items.length - 1)] : null;
      if (target) {
        if (DIRECT_AUDIO_RE.test(target.mediaEmbedUrl)) {
          void playDirectAudio(target.mediaEmbedUrl);
        } else {
          const videoId = extractYoutubeVideoId(target.mediaEmbedUrl);
          if (videoId) void playYoutube(videoId);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- index 변경 시에만
  }, [index]);

  if (!items || items.length === 0 || closed || !current) return null;

  const total = items.length;

  return (
    <>
      {/* 유튜브 플레이어 컨테이너. 별도 포털로 body에 직접 붙인다.
          유튜브 IFrame API는 `new YT.Player(el, ...)` 호출 시 대상 엘리먼트를 <iframe>으로 교체한다.
          이 div가 재생목록 패널(`{expanded && (...)}`)의 형제 노드로 있으면 `expanded`를 토글할 때
          React가 이미 사라진 노드를 참조해 "insertBefore ... not a child of this node"로 크래시한다.
          VideoLightbox.tsx와 같이 createPortal(document.body)로 분리해 형제 관계 자체를 없앤다. */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div ref={ytContainerRef} style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }} />,
          document.body,
        )}

      <div
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 70,
          background: PAPER,
          borderTop: `1px solid ${INK}`,
          boxShadow: '0 -4px 16px -8px rgba(0,0,0,0.12)',
        }}
      >
        {/* 재생목록 패널 */}
        {expanded && (
          <div
            style={{
              maxHeight: 280,
              overflowY: 'auto',
              borderBottom: `1px solid ${RULE}`,
            }}
          >
            <div className="mx-auto" style={{ maxWidth: 1080, padding: '8px clamp(12px, 3vw, 24px)' }}>
              <p style={{ fontFamily: SERIF, fontSize: 11, fontWeight: 700, color: '#9ca3af', letterSpacing: '0.08em', padding: '6px 0 4px' }}>
                재생목록 · {total}개
              </p>
              {items.map((it, i) => {
                const isCurrent = i === index;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => { setIndex(i); setExpanded(false); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      width: '100%',
                      padding: '8px 4px',
                      borderBottom: `1px solid ${RULE}`,
                      background: 'none',
                      border: 'none',
                      borderBottomWidth: 1,
                      borderBottomStyle: 'solid',
                      borderBottomColor: RULE,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{
                      flexShrink: 0,
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: SERIF,
                      fontSize: 11,
                      fontWeight: 700,
                      color: isCurrent ? '#fff' : '#9ca3af',
                      background: isCurrent ? INK : 'transparent',
                    }}>
                      {isCurrent && playing
                        ? <svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z" /></svg>
                        : i + 1}
                    </span>
                    <span style={{
                      flex: 1,
                      minWidth: 0,
                      fontFamily: SERIF,
                      fontSize: 13.5,
                      fontWeight: isCurrent ? 700 : 400,
                      color: isCurrent ? INK : '#6b7280',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}>
                      {displayHeadline(it.title)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* mp3 등 직접 파일용 */}
        <audio ref={audioRef} style={{ display: 'none' }} />

        {/* 진행바 — 상단 2px */}
        <div style={{ height: 2, background: RULE }}>
          <div style={{
            height: '100%',
            width: `${Math.min(100, progress * 100)}%`,
            background: INK,
            transition: playing ? 'width 0.2s linear' : 'none',
          }} />
        </div>

        {/* 미니바 */}
        <div
          className="mx-auto flex items-center"
          style={{ maxWidth: 1080, height: 52, padding: '0 clamp(12px, 3vw, 24px)', gap: 10 }}
        >
          {/* 트랙 정보 */}
          <div className="min-w-0 flex-1">
            {total > 1 && (
              <p style={{ fontSize: 10, fontWeight: 600, color: '#9ca3af', letterSpacing: '0.06em', marginBottom: 1 }}>
                {index + 1} / {total}
                {/* 지면·요약과 기준일이 다를 수 있어(재생 목록은 발행 순으로 쌓임) 이 기사의 발행 시각을 함께 보여 준다. */}
                {current && (kstDateTimeLabel(current.publishedAt) ?? current.date) ? ` · ${(kstDateTimeLabel(current.publishedAt) ?? current.date).slice(5).replace('-', '.')} 기사` : ''}
              </p>
            )}
            <p style={{
              fontFamily: SERIF,
              fontSize: 13.5,
              fontWeight: 600,
              letterSpacing: '-0.01em',
              color: error ? '#ef4444' : INK,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}>
              {error ? '재생할 수 없어요 — 다시 시도해주세요' : displayHeadline(current.title)}
            </p>
          </div>

          {/* 컨트롤 */}
          <div className="flex items-center flex-shrink-0" style={{ gap: 2 }}>
            {total > 1 && (
              <button type="button" aria-label="이전 뉴스"
                onClick={() => setIndex((i) => (i - 1 + total) % total)}
                className="hidden sm:flex items-center justify-center"
                style={{ width: 32, height: 32, border: 'none', background: 'transparent', color: '#6b7280', cursor: 'pointer' }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" /></svg>
              </button>
            )}

            <button type="button" aria-label={playing ? '일시정지' : '재생'}
              onClick={() => (playing ? pause() : play())}
              className="flex items-center justify-center"
              style={{ width: 34, height: 34, borderRadius: '50%', border: `1px solid ${INK}`, background: INK, color: '#fff', cursor: 'pointer' }}
            >
              {playing
                ? <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z" /></svg>
                : <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: 2 }}><path d="M8 5v14l11-7z" /></svg>}
            </button>

            {total > 1 && (
              <button type="button" aria-label="다음 뉴스"
                onClick={() => setIndex((i) => (i + 1) % total)}
                className="hidden sm:flex items-center justify-center"
                style={{ width: 32, height: 32, border: 'none', background: 'transparent', color: '#6b7280', cursor: 'pointer' }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M16 6h2v12h-2zM6 6l8.5 6L6 18z" /></svg>
              </button>
            )}

            {total > 1 && (
              <button type="button"
                aria-label={expanded ? '재생목록 닫기' : '재생목록 열기'}
                aria-pressed={expanded}
                onClick={() => setExpanded((e) => !e)}
                className="flex items-center justify-center"
                style={{ width: 32, height: 32, border: 'none', background: 'transparent', color: expanded ? INK : '#9ca3af', cursor: 'pointer' }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                  <path d="M4 6h12M4 12h12M4 18h7" />
                  <path d="M18 15v6M15 18h6" />
                </svg>
              </button>
            )}

            <div style={{ width: 1, height: 16, background: RULE, margin: '0 4px' }} />

            <button type="button" aria-label="닫기"
              onClick={() => { pause(); setClosed(true); }}
              className="flex items-center justify-center"
              style={{ width: 28, height: 28, border: 'none', background: 'transparent', color: '#9ca3af', cursor: 'pointer' }}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
