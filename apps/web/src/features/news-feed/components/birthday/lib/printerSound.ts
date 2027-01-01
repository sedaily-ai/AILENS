// 타임머신 영수증 발급기 소리 — 파일 없이 Web Audio로 합성한다(모터 소리, 종이가 한 칸씩 밀려 나오는 소리, 종이 뜯는 소리, 벨, 도장).
// 소리는 영수증을 뽑는 클릭(사용자 동작) 안에서만 시작한다. 브라우저가 그 전에는 오디오를 막는다.

type Ctx = AudioContext;

interface Engine { ctx: Ctx; master: GainNode; noise: AudioBuffer }

let engine: Engine | null = null;
let motor: { stop: () => void } | null = null;

/** 소리는 낮게 — 귀에 거슬리지 않는 크기. */
const MASTER_VOLUME = 0.32;

function create(): Engine | null {
  if (typeof window === 'undefined') return null;
  const Audio = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Audio) return null;
  const ctx = new Audio();
  const master = ctx.createGain();
  master.gain.value = MASTER_VOLUME;
  master.connect(ctx.destination);
  // 1초짜리 흰 잡음 — 모든 '치직' 소리가 이것을 필터로 깎아 만든다.
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return { ctx, master, noise };
}

/** 클릭 안에서 불러 오디오를 깨운다. 지원하지 않는 환경이면 null(소리만 빠지고 나머지는 그대로). */
function ready() {
  engine ??= create();
  if (engine && engine.ctx.state === 'suspended') void engine.ctx.resume();
  return engine;
}

/** 잡음 한 번 — 대역 필터를 거친 짧은 소리. */
function burst(e: Engine, at: number, length: number, { type, freq, q = 1, gain }: { type: BiquadFilterType; freq: number; q?: number; gain: number }) {
  const source = e.ctx.createBufferSource();
  source.buffer = e.noise;
  const filter = e.ctx.createBiquadFilter();
  filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
  const envelope = e.ctx.createGain();
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.exponentialRampToValueAtTime(gain, at + 0.004);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter).connect(envelope).connect(e.master);
  source.start(at, Math.random() * 0.5, length + 0.02);
}

/** 음 하나 — 사인파에 지수로 줄어드는 소리. */
function tone(e: Engine, at: number, { freq, endFreq, length, gain, type = 'sine' }: { freq: number; endFreq?: number; length: number; gain: number; type?: OscillatorType }) {
  const osc = e.ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, at + length);
  const envelope = e.ctx.createGain();
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.exponentialRampToValueAtTime(gain, at + 0.006);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(envelope).connect(e.master);
  osc.start(at);
  osc.stop(at + length + 0.05);
}

export const printerSound = {
  /** 클릭 안에서 먼저 부른다. */
  unlock() { ready(); },

  /** 모터가 돌기 시작하는 낮은 웅웅 소리. 그날 기사를 찾는 동안(최대 몇 초) 이어지고 motorOff로 끝낸다. */
  motorOn() {
    const e = ready();
    if (!e || motor) return;
    const now = e.ctx.currentTime;
    const osc = e.ctx.createOscillator();
    osc.type = 'sawtooth'; osc.frequency.value = 62;
    // 떨림 — 모터가 고르게 돌지 않는 느낌.
    const wobble = e.ctx.createOscillator();
    const wobbleGain = e.ctx.createGain();
    wobble.frequency.value = 9; wobbleGain.gain.value = 4;
    wobble.connect(wobbleGain).connect(osc.frequency);
    const filter = e.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 240;
    const envelope = e.ctx.createGain();
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(0.16, now + 0.12);
    osc.connect(filter).connect(envelope).connect(e.master);
    osc.start(now); wobble.start(now);
    // 처음 '철컥'
    tone(e, now, { freq: 150, endFreq: 55, length: 0.09, gain: 0.5, type: 'square' });
    motor = {
      stop: () => {
        const end = e.ctx.currentTime;
        envelope.gain.cancelScheduledValues(end);
        envelope.gain.setValueAtTime(Math.max(envelope.gain.value, 0.0001), end);
        envelope.gain.exponentialRampToValueAtTime(0.0001, end + 0.18);
        osc.stop(end + 0.2); wobble.stop(end + 0.2);
      },
    };
  },
  motorOff() { motor?.stop(); motor = null; },

  /** 종이가 steps칸에 걸쳐 durationMs 동안 한 칸씩 밀려 나오는 '촤르르' 소리 — 영수증 모션(steps 타이밍)과 박자를 맞춘다. */
  feed(durationMs: number, steps: number) {
    const e = ready();
    if (!e) return;
    const start = e.ctx.currentTime + 0.02;
    for (let i = 0; i < steps; i++) {
      const at = start + (durationMs / 1000) * (i / steps);
      burst(e, at, 0.03, { type: 'bandpass', freq: 2400 + (i % 3) * 260, q: 1.4, gain: 0.5 });
      tone(e, at, { freq: 110, endFreq: 70, length: 0.035, gain: 0.18, type: 'square' });
    }
  },

  /** 종이를 뜯는 소리 — 짧게 쉬익. */
  tear() {
    const e = ready();
    if (!e) return;
    const at = e.ctx.currentTime + 0.01;
    burst(e, at, 0.11, { type: 'highpass', freq: 3200, q: 0.7, gain: 0.45 });
    burst(e, at + 0.03, 0.08, { type: 'bandpass', freq: 5200, q: 2, gain: 0.3 });
  },

  /** 발급이 끝났다는 벨 — 두 음. */
  ding() {
    const e = ready();
    if (!e) return;
    const at = e.ctx.currentTime + 0.02;
    for (const [offset, freq] of [[0, 1318.5], [0.11, 1760]] as const) {
      tone(e, at + offset, { freq, length: 0.7, gain: 0.34 });
      tone(e, at + offset, { freq: freq * 2.76, length: 0.25, gain: 0.07 });
    }
  },

  /** 연대 도장이 완성될 때 — 큰 쿵 하나, 위로 오르는 네 음, 반짝이는 잡음. */
  fanfare() {
    const e = ready();
    if (!e) return;
    const at = e.ctx.currentTime + 0.02;
    tone(e, at, { freq: 130, endFreq: 36, length: 0.4, gain: 0.9 });
    burst(e, at, 0.14, { type: 'lowpass', freq: 500, gain: 0.7 });
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, index) => {
      const start = at + 0.32 + index * 0.11;
      tone(e, start, { freq, length: index === 3 ? 0.9 : 0.3, gain: 0.3, type: 'triangle' });
      tone(e, start, { freq: freq * 2, length: 0.2, gain: 0.06 });
    });
    for (let i = 0; i < 9; i++) burst(e, at + 0.7 + i * 0.05, 0.05, { type: 'highpass', freq: 6000 + i * 300, gain: 0.12 });
  },

  /** 도장 찍는 소리 — 둔한 쿵, 종이에 닿는 잡음. */
  stamp() {
    const e = ready();
    if (!e) return;
    const at = e.ctx.currentTime + 0.01;
    tone(e, at, { freq: 170, endFreq: 48, length: 0.16, gain: 0.7 });
    burst(e, at, 0.07, { type: 'lowpass', freq: 700, gain: 0.5 });
  },
};

const SOUND_KEY = 'lens-printer-sound';

/** 소리 설정 — 기본은 켜짐. 끄면 이 브라우저에 기억한다. */
export function readSoundOn() {
  try { return window.localStorage.getItem(SOUND_KEY) !== '0'; } catch { return true; }
}
export function writeSoundOn(on: boolean) {
  try { window.localStorage.setItem(SOUND_KEY, on ? '1' : '0'); } catch { /* 저장소를 쓸 수 없으면 이번 방문 동안만 */ }
  if (!on) printerSound.motorOff();
}
