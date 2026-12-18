'use client';

import { useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowLeft, Store, RotateCw, Scissors, Volume2, VolumeX } from 'lucide-react';
import { MEMORY_PATHS } from './data/memoryRoutes';
import s from './SnackShop.module.css';

const packets = [
  {
    id: 'shrimp',
    name: '50원의 행복',
    tag: '1971년 12월',
    ingredient: '새우깡 100g 한 봉지',
    price: '출시 가격 50원',
    story:
      '동전 100원이면 두 봉지. 한 봉지는 내 것, 한 봉지는 친구 것. 그 작은 봉지가 반세기 뒤에는 얼마나 팔렸을까요?',
    date: '2022.12.01',
    paper: '서울경제',
    title: '새우깡, 연 매출 1,000억 원을 눈앞에',
    body: '1971년 첫선을 보인 새우깡. 51년 뒤인 2022년 1월부터 11월까지 네 가지 새우깡의 매출은 총 933억 원이었습니다. 전년 같은 기간보다 20% 늘어난 수치입니다.',
    url: 'https://v.daum.net/v/GgOQAhzcFY',
    question: '어릴 적 100원이 생기면 무엇을 사 먹었나요?',
  },
  {
    id: 'biscuit',
    name: '추억의 건빵',
    tag: '별사탕 특별판',
    ingredient: '건빵과 별사탕',
    price: '훈련소에서 온 간식',
    story: '건빵 봉지를 흔들면 맨 아래로 모이던 별사탕. 먼저 골라 먹는 사람도, 친구를 위해 남겨 두는 사람도 있었죠.',
    date: '2015.12.12',
    paper: '세계일보',
    title: '행군 끝에 남겨 둔 별사탕 한 알',
    body: '군용 건빵도 세월을 따라 바뀌었습니다. 1980년대에 임관한 군 관계자는 반죽 기술이 발달하면서 봉지는 작아지고 맛은 좋아졌다고 회상했습니다. 기사에는 신병에게 별사탕을 나눠 주던 이야기도 담겼습니다.',
    url: 'https://v.daum.net/v/dOTuMgzUEC',
    question: '그때 간식을 나눠 먹던 사람은 누구였나요?',
  },
];
const key = 'lens-snack-album-v1';
function subscribe(fn: () => void) {
  window.addEventListener('storage', fn);
  window.addEventListener(key, fn);
  return () => {
    window.removeEventListener('storage', fn);
    window.removeEventListener(key, fn);
  };
}
function read() {
  try {
    return localStorage.getItem(key) || '{}';
  } catch {
    return '{}';
  }
}
function album(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw);
    return Object.fromEntries(
      packets.filter((p) => typeof parsed?.[p.id] === 'string').map((p) => [p.id, parsed[p.id]]),
    );
  } catch {
    return {};
  }
}
function rustle() {
  if (!window.AudioContext) return;
  const ctx = new AudioContext();
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.43), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = i / data.length;
    data[i] = (Math.random() - 0.5) * 0.32 * (1 - t) * Math.pow(Math.sin(39 * t * t), 4);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.onended = () => void ctx.close();
  source.start();
}
export function SnackShop({ drawer = false }: { drawer?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const saved = album(useSyncExternalStore(subscribe, read, () => '{}'));
  const count = Object.keys(saved).length;
  const [index, setIndex] = useState<number | null>(null);
  const [side, setSide] = useState<'front' | 'back' | 'open'>('front');
  const [note, setNote] = useState('');
  const [voice, setVoice] = useState(false);
  const [message, setMessage] = useState('');
  const [visible, setVisible] = useState(false);
  const item = index === null ? null : packets[index];
  function choose(i: number | null, opened = false) {
    setIndex(i);
    setSide(opened ? 'open' : 'front');
    setNote(i === null ? '' : (saved[packets[i].id] ?? ''));
    setMessage('');
    ref.current?.scrollTo(0, 0);
  }
  function show(i: number | null) {
    setVisible(true);
    choose(i, i !== null);
    ref.current?.showModal();
  }
  function collect() {
    if (!item) return;
    try {
      localStorage.setItem(key, JSON.stringify({ ...album(read()), [item.id]: note.trim() }));
      window.dispatchEvent(new Event(key));
      setMessage('이 브라우저의 내 아카이브에 저장했어요.');
    } catch {
      setMessage('저장 공간 또는 브라우저 설정을 확인해 주세요.');
    }
  }
  return (
    <>
      {drawer ? (
        <section className={s.album}>
          <h2>추억의 과자 컬렉션　{count} / 2</h2>
          {packets.map((p, i) => (
            <button key={p.id} onClick={() => show(saved[p.id] !== undefined ? i : null)}>
              <span className={s.pack} data-id={p.id} />
              <b>{p.name}</b>
              <small>{saved[p.id] !== undefined ? '다시 읽기' : '매점에서 찾기'}</small>
            </button>
          ))}
        </section>
      ) : (
        <button className={s.entry} onClick={() => show(null)}>
          <Store size={20} />
          <b>추억의 매점</b>
          <span>과자봉지 속 뉴스</span>
          <strong>{count} / 2　→</strong>
        </button>
      )}
      <dialog className={s.shop} ref={ref} aria-label="추억의 매점" onClose={() => setVisible(false)}>
        {visible && (
          <>
            <header>
              <button onClick={() => (item ? choose(null) : ref.current?.close())}>
                <ArrowLeft size={18} />
                {item ? '진열대로' : drawer ? '내 아카이브' : '내 1면으로'}
              </button>
              <b>추억의 매점</b>
              <button aria-pressed={voice} onClick={() => setVoice(!voice)}>
                {voice ? <Volume2 size={18} /> : <VolumeX size={18} />}소리 {voice ? '켬' : '끔'}
              </button>
              <button aria-label="매점 닫기" onClick={() => ref.current?.close()}>
                ✕
              </button>
            </header>
            {!item ? (
              <div className={s.shelf}>
                <section>
                  <small>서울경제　★　타임머신</small>
                  <h2>학교 앞 문방구</h2>
                  <p>봉지를 골라 그 안에 담긴 뉴스를 꺼내 보세요.</p>
                </section>
                <div>
                  {packets.map((p, i) => (
                    <button key={p.id} onClick={() => choose(i)}>
                      <span className={s.pack} data-id={p.id} />
                      <b>
                        {p.name} {saved[p.id] !== undefined ? '✓' : '→'}
                      </b>
                    </button>
                  ))}
                </div>
                <footer>AI 재현 삽화 · 디지털 소장용 시안 · 실제 제휴 상품이 아닙니다.</footer>
              </div>
            ) : (
              <div className={s.counter}>
                <section className={s.product}>
                  <div className={s.wrapper} data-open={side === 'open'}>
                    {side === 'back' ? (
                      <div className={s.back}>
                        <h3>★ 추억 성분표 ★</h3>
                        <strong>{item.tag}</strong>
                        <p>{item.ingredient}</p>
                        <b>{item.price}</b>
                        <p>{item.story}</p>
                        {item.id === 'shrimp' && (
                          <a href="https://blog.nongshim.com/m/809" target="_blank" rel="noreferrer">
                            출시 자료 · 농심 ↗
                          </a>
                        )}
                        <small>
                          관련 보도　{item.date}　{item.paper}
                        </small>
                      </div>
                    ) : (
                      <span className={s.pack} data-id={item.id} />
                    )}
                  </div>
                  {side !== 'open' && (
                    <div className={s.controls}>
                      <button onClick={() => setSide(side === 'front' ? 'back' : 'front')}>
                        <RotateCw size={17} />
                        {side === 'front' ? '뒷면 보기' : '앞면 보기'}
                      </button>
                      <button
                        onClick={() => {
                          setSide('open');
                          if (voice) rustle();
                        }}
                      >
                        <Scissors size={17} />
                        봉지 뜯기
                      </button>
                    </div>
                  )}
                </section>
                {side === 'open' && (
                  <article className={s.paper}>
                    <small>서울경제　 /　 추억의 매점　 ·　 {item.name}</small>
                    <h2>{item.title}</h2>
                    <b>
                      {item.date}　{item.paper} 보도 요약
                    </b>
                    <p>{item.body}</p>
                    <a href={item.url} target="_blank" rel="noreferrer">
                      {item.paper} 기사 읽기 ↗
                    </a>
                    {item.id === 'shrimp' && (
                      <p>
                        1971년 출시 당시 100g에 50원　
                        <a href="https://blog.nongshim.com/m/809" target="_blank" rel="noreferrer">
                          농심 자료 ↗
                        </a>
                      </p>
                    )}
                    <label>
                      {item.question}
                      <textarea
                        maxLength={180}
                        placeholder="나만의 기억을 덧붙여요 (선택)"
                        value={note}
                        onChange={(e) => {
                          setNote(e.target.value);
                          setMessage('');
                        }}
                      />
                    </label>
                    <div className={s.controls}>
                      <button onClick={collect}>{saved[item.id] === undefined ? '내 아카이브에 수집' : '기억 저장'}</button>
                      {drawer ? (
                        <button onClick={() => ref.current?.close()}>내 아카이브으로</button>
                      ) : (
                        <Link href={MEMORY_PATHS.drawer+'#snacks'}>내 아카이브 {count}/2 →</Link>
                      )}
                    </div>
                    <p role="status">{message}</p>
                  </article>
                )}
              </div>
            )}
          </>
        )}
      </dialog>
    </>
  );
}

export function useSnackCount() {
  return Object.keys(album(useSyncExternalStore(subscribe, read, () => '{}'))).length;
}
