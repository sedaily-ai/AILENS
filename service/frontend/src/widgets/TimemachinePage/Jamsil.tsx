'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { STREET_DATE, type StreetSceneSpot } from '@/features/news-feed/components/memory/street/streetModel';
import { stampSpot, useStreetStamps } from '@/features/news-feed/components/memory/street/streetStore';
import { useDrawer } from '@/features/news-feed/components/memory/lib/memoryStore';
import { STORY_MAX } from '@/features/news-feed/components/memory/lib/memoryModel';
import { MEMORY_PATHS } from '@/features/news-feed/components/memory/data/memoryRoutes';
import { queueStories } from '@/features/news-feed/components/memory/street/queueStories';
import s from './Jamsil.module.css';

const Hall = dynamic(
  () => import('@/features/news-feed/components/memory/street/StreetScene').then((m) => m.StreetScene),
  { ssr: false, loading: () => <p role="status">체육관 문이 열립니다…</p> },
);
const spots: readonly StreetSceneSpot[] = [
  { id: 'line', label: '05  개통 접수대', position: [0, 1.65, -4.1], radius: 2.1 },
];
const stampKey = STREET_DATE + '-잠실';
type Step = 'queue' | 'hall' | 'phone' | 'archive';
const chapters: Record<Step, string> = { queue: '대기 줄', hall: '개통 행사', phone: '첫 화면', archive: '나의 기록' };

function useSound() {
  const ctx = useRef<AudioContext | null>(null);
  const [enabled, setEnabled] = useState(false);
  useEffect(
    () => () => {
      void ctx.current?.close();
      ctx.current = null;
    },
    [],
  );
  function play(notes: number[]) {
    const audio = ctx.current;
    if (!audio) return;
    notes.forEach((hz, i) => {
      const osc = audio.createOscillator(),
        gain = audio.createGain(),
        start = audio.currentTime + i * 0.13;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.065, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);
      osc.stop(start + 0.42);
    });
  }
  function toggle() {
    if (ctx.current) {
      void ctx.current.close();
      ctx.current = null;
      setEnabled(false);
      return;
    }
    if (!window.AudioContext) return;
    const audio = (ctx.current = new AudioContext());
    // 서로 다른 주기의 대역 잡음으로 멀리서 들리는 웅성거림을 합성한다.
    for (const side of [-1, 1]) {
      const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = audio.createBufferSource(),
        filter = audio.createBiquadFilter(),
        pan = audio.createStereoPanner(),
        volume = audio.createGain();
      noise.buffer = buffer;
      noise.loop = true;
      filter.type = 'bandpass';
      filter.frequency.value = 410 + side * 110;
      filter.Q.value = 2.2;
      pan.pan.value = side * 0.75;
      volume.gain.value = 0.095;
      const lfo = audio.createOscillator(),
        amp = audio.createGain();
      lfo.frequency.value = 0.48 + side * 0.19;
      amp.gain.value = 110;
      lfo.connect(amp).connect(filter.frequency);
      lfo.start();
      noise.connect(filter).connect(volume).connect(pan).connect(audio.destination);
      noise.start();
    }
    setEnabled(true);
    play([523, 784]);
  }
  return { enabled, toggle, play };
}

function Phone({ open }: { open: () => void }) {
  const [value, setValue] = useState(0);
  return (
    <section className={s.activation} aria-label="가상 개통 체험">
      <div className={s.phone}>
        <div className={s.screen}>
          <div className={s.status}>
            <span>▂▄▆　SHOW　3G</span>
            <span>▰</span>
          </div>
          <div className={s.clock}>
            2:00<small>11월 28일 토요일</small>
          </div>
          <div className={s.message}>
            <b>개통 안내</b>
            <p>새 휴대폰이 준비됐습니다.</p>
          </div>
          <div className={s.unlock}>
            <span>밀어서 열기</span>
            <input
              aria-label="오른쪽으로 밀어서 열기"
              type="range"
              min="0"
              max="100"
              value={value}
              onChange={(e) => {
                const n = Number(e.target.value);
                setValue(n);
                if (n === 100) open();
              }}
              onPointerUp={() => setValue(0)}
            />
          </div>
        </div>
        <i />
      </div>
      <div className={s.phoneInfo}>
        <small>가상 개통 체험　/　iPhone 3GS</small>
        <h2>
          처음으로 화면을
          <br />
          밀어 보던 순간
        </h2>
        <p>화면 아래 손잡이를 오른쪽 끝까지 밀어 보세요.</p>
        <button onClick={open} className={s.primary}>
          버튼으로 열기 →
        </button>
      </div>
    </section>
  );
}

function Journal({ onNext, onBack }: { onNext: () => void; onBack: () => void }) {
  const [story, setStory] = useState('');
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const drawer = useDrawer();
  function record() {
    if (!story.trim() || saved) return;
    const added = drawer.save({
      date: STREET_DATE,
      headline: '내가 쓰던 첫 휴대폰',
      story: story.trim(),
      photo: null,
      createdAt: new Date().toISOString(),
      visibility: 'private',
    });
    if (added) setSaved(added.serial);
    else setError('내 서랍의 빈자리를 확인한 뒤 다시 저장해 주세요.');
  }
  return (
    <section className={s.journal}>
      <div className={s.paper}>
        <div className={s.mast}>
          <b>서울경제</b>
          <span>타임머신 특별판　 2009.11.28</span>
        </div>
        <div className={s.columns}>
          <article>
            <small>잠실실내체육관　·　오후 2시</small>
            <h2>
              전화기를 사려고
              <br />
              밤을 새운 사람들
            </h2>
            <p>
              KT가 국내 아이폰 개통 행사를 연 이날, 전날부터 기다린 예약자들이 있었습니다. 온라인 예약자 중 1,000명이
              현장 개통 대상으로 뽑혔습니다.
            </p>
            <a href="https://www.yna.co.kr/amp/view/AKR20091128056200017" target="_blank" rel="noreferrer">
              연합뉴스 당시 보도 ↗
            </a>
            <a href="https://www.koreatimes.co.kr/www/tech/2024/12/129_380047.html" target="_blank" rel="noreferrer">
              행사장 사진 ↗
            </a>
            <h3>출시 전, 서울경제는</h3>
            <p>
              2009년 8월 10일 서울경제는 한 스마트폰 정보 사이트 방문자 2,054명 중 50.7%가 아이폰을 살 의향이 있다고
              답한 설문을 보도했습니다.
            </p>
            <a href="https://v.daum.net/v/20090810170111192" target="_blank" rel="noreferrer">
              서울경제 기사 읽기 ↗
            </a>
          </article>
          <div className={s.write}>
            <strong>잠실 현장 스탬프 ✓</strong>
            <h3>
              <label htmlFor="phone-memory">
                첫 휴대폰을 손에 쥔 날,
                <br />
                누구에게 먼저 전화했나요?
              </label>
            </h3>
            <textarea
              id="phone-memory"
              maxLength={STORY_MAX}
              value={story}
              onChange={(e) => setStory(e.target.value)}
              readOnly={!!saved}
              placeholder="그때 쓰던 휴대폰과 떠오르는 사람을 적어보세요."
            />
            <p>이 브라우저의 내 서랍에 비공개로 저장합니다.</p>
            {saved ? (
              <div role="status">
                추억 번호 {saved} <Link href={MEMORY_PATHS.drawer}>내 서랍 열기 →</Link>
              </div>
            ) : (
              <button className={s.primary} disabled={!story.trim()} onClick={record}>
                내 서랍에 저장
              </button>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </div>
        <div className={s.footer}>
          <button onClick={onBack}>← 체육관 다시 보기</button>
          <button onClick={onNext}>같은 날 여의도로 →</button>
        </div>
      </div>
    </section>
  );
}

export function Jamsil({ close, outside, next }: { close: () => void; outside: () => void; next: () => void }) {
  const [step, setStep] = useState<Step>('queue');
  const [voice, setVoice] = useState('');
  const [answered, setAnswered] = useState(false);
  const [heard, setHeard] = useState<string[]>([]);
  const person = queueStories.find((item) => item.name === voice);
  function talk(name: string) {
    setVoice(name);
    setAnswered(false);
  }
  function nextStory() {
    const nextPerson =
      queueStories.find((item) => item.name !== voice && !heard.includes(item.name)) ??
      queueStories[(queueStories.findIndex((item) => item.name === voice) + 1) % queueStories.length];
    talk(nextPerson.name);
  }
  const [walk, setWalk] = useState(0);
  const [counter, setCounter] = useState(false);
  const stamps = useStreetStamps(stampKey);
  const sound = useSound();
  function reach() {
    setVoice('');
    setCounter(true);
  }
  function unlock() {
    stampSpot(stampKey, 'line');
    sound.play([523, 659, 784, 1046]);
    setStep('archive');
  }
  return (
    <div className={s.experience} data-phase={step}>
      <nav className={s.nav} aria-label="잠실 체험">
        <button onClick={close}>← 지도</button>
        <span aria-live="polite">
          잠실　/　0{Object.keys(chapters).indexOf(step) + 1}　{chapters[step]}
        </span>
        <button aria-pressed={sound.enabled} onClick={sound.toggle}>
          소리 {sound.enabled ? '켜짐' : '꺼짐'}
        </button>
      </nav>
      {step === 'queue' && (
        <div className={s.intro}>
          <div className={s.credit}>
            AI 재현 이미지　·　
            <a href="https://www.etnews.com/201209110631" target="_blank" rel="noreferrer">
              실제 보도 사진 ↗
            </a>
          </div>
          <div className={s.lead}>
            <small>서울경제　 /　 2009. 11. 28　토요일</small>
            <h2>
              밤을 새워
              <br />
              기다린 전화기
            </h2>
            <p>
              잠실실내체육관 앞입니다. 전날부터 줄을 선 사람들 사이로 흰 풍선이 보입니다. 오후 두 시, 아이폰 개통 행사가
              시작됩니다.
            </p>
            <button
              className={s.primary}
              onClick={() => {
                sound.play([659, 523]);
                setStep('hall');
              }}
            >
              05번 창구 대기표 받고 입장 →
            </button>
            <button className={s.link} onClick={outside}>
              체육관 밖 거리 둘러보기
            </button>
          </div>
        </div>
      )}
      {step === 'hall' && (
        <>
          <Hall
            indoor
            walkRequest={walk}
            spots={spots}
            collected={stamps}
            activeId={counter ? 'line' : null}
            onMemory={talk}
            onSelectSpot={reach}
            onLeaveSpot={() => setCounter(false)}
          />
          <button className={s.exit} onClick={outside}>
            거리로 나가기 →
          </button>
          <div className={s.ticket} aria-live="polite">
            <div className={s.stub}>
              <span>가상 대기표</span>
              <b>05</b>
              <i />
            </div>
            <div className={s.task}>
              {person ? (
                <>
                  <small>창작 대화　·　{person.name}</small>
                  <p>“{answered ? person.reply : person.greeting}”</p>
                  {!answered && (
                    <button
                      className={s.ask}
                      onClick={() => {
                        setAnswered(true);
                        setHeard((prev) => (prev.includes(voice) ? prev : [...prev, voice]));
                      }}
                    >
                      {person.question}
                    </button>
                  )}
                  <div className={s.choices}>
                    <button onClick={nextStory}>
                      다른 사람과 대화　{heard.length}/{queueStories.length}
                    </button>
                    <button onClick={() => setVoice('')}>닫기</button>
                  </div>
                </>
              ) : counter ? (
                <>
                  <small>접수대　·　가상 체험</small>
                  <h3>기다리던 차례가 왔습니다.</h3>
                  <button
                    className={s.primary}
                    onClick={() => {
                      sound.play([440, 660]);
                      setStep('phone');
                    }}
                  >
                    아이폰 3GS 개통하기 →
                  </button>
                </>
              ) : (
                <>
                  <small>14:00　잠실실내체육관 · 3D 재현</small>
                  <h3>빨간 통로 끝, 05번 창구로 가세요.</h3>
                  <p>WASD로 걷고 드래그로 둘러보세요. 휴대폰은 왼쪽 이동, 오른쪽 회전입니다.</p>
                  <div className={s.choices}>
                    <button onClick={nextStory}>옆 사람에게 말 걸기</button>
                    <button onClick={() => setWalk((n) => n + 1)}>접수대까지 자동으로 걷기 →</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}
      {step === 'phone' && <Phone open={unlock} />}
      {step === 'archive' && (
        <Journal
          onBack={() => {
            setCounter(false);
            setVoice('');
            setWalk(0);
            setStep('hall');
          }}
          onNext={next}
        />
      )}
    </div>
  );
}
