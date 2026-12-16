'use client';

// 지면 질감·사진 톤 조절 패널(2026-12-16) — 개발 서버(next dev)에서만 화면 오른쪽에 뜬다. 운영 빌드에는 렌더되지 않는다.
// 슬라이더 값은 지면(.lz-paper)의 CSS 변수(--pt-*)로 들어가고, 이 브라우저의 localStorage에 남는다.
// 마음에 드는 값을 찾으면 [값 복사]로 복사해 PAPER_TUNE_DEFAULTS에 옮기면 모든 사용자에게 적용된다.
import { useEffect, useState, type CSSProperties } from 'react';

export type PaperTune = {
  grain: number; // 종이 결 진하기
  fold: number; // 가운데 접힌 자국
  age: number; // 가장자리 바램
  ink: number; // 본문 잉크 번짐
  gray: number; // 사진 흑백 정도
  sepia: number; // 사진 갈색 정도
  contrast: number; // 사진 대비
  dot: number; // 사진 망점
};

// 기본값 = 실사형(2026-12-16 확정) — 사진은 원래 색, 종이 결·바램·잉크 번짐만 아주 옅게.
export const PAPER_TUNE_DEFAULTS: PaperTune = { grain: 0.25, fold: 0, age: 0.03, ink: 0.2, gray: 0, sepia: 0, contrast: 1.02, dot: 0 };
// 미색 시안(옛 기본값) — 사진 흑백 0.25·갈색 0.12, 망점 아주 옅게, 종이 결·바램 은은하게.
export const PAPER_TUNE_CREAM: PaperTune = { grain: 0.55, fold: 0.03, age: 0.1, ink: 0.3, gray: 0.25, sepia: 0.12, contrast: 1.04, dot: 0.1 };

export function paperTuneVars(t: PaperTune): CSSProperties {
  return {
    '--pt-grain': t.grain,
    '--pt-fold': t.fold,
    '--pt-age': t.age,
    '--pt-ink': t.ink,
    '--pt-gray': t.gray,
    '--pt-sepia': t.sepia,
    '--pt-contrast': t.contrast,
    '--pt-dot': t.dot,
  } as CSSProperties;
}

const FIELDS: { key: keyof PaperTune; label: string; min: number; max: number; step: number; group: '종이' | '사진' }[] = [
  { key: 'grain', label: '종이 결', min: 0, max: 1.5, step: 0.05, group: '종이' },
  { key: 'age', label: '가장자리 바램', min: 0, max: 0.4, step: 0.01, group: '종이' },
  { key: 'fold', label: '접힌 자국', min: 0, max: 0.2, step: 0.01, group: '종이' },
  { key: 'ink', label: '잉크 번짐', min: 0, max: 1, step: 0.05, group: '종이' },
  { key: 'gray', label: '흑백', min: 0, max: 1, step: 0.05, group: '사진' },
  { key: 'sepia', label: '갈색 톤', min: 0, max: 1, step: 0.02, group: '사진' },
  { key: 'contrast', label: '대비', min: 0.8, max: 1.4, step: 0.02, group: '사진' },
  { key: 'dot', label: '망점', min: 0, max: 0.6, step: 0.02, group: '사진' },
];

const PRESETS: { label: string; value: PaperTune }[] = [
  { label: '기본', value: PAPER_TUNE_DEFAULTS },
  { label: '깨끗하게', value: { grain: 0.25, fold: 0, age: 0.04, ink: 0, gray: 0, sepia: 0.05, contrast: 1.02, dot: 0 } },
  { label: '옛 신문', value: { grain: 1, fold: 0.06, age: 0.22, ink: 0.5, gray: 1, sepia: 0.38, contrast: 1.1, dot: 0.32 } },
];

const STORAGE_KEY = 'lens-paper-tune';

/** 저장된 값(개발 서버에서만)을 읽어 쓰는 훅. 운영에서는 항상 기본값. */
export function usePaperTune(): [PaperTune, (t: PaperTune) => void] {
  const [tune, setTune] = useState<PaperTune>(PAPER_TUNE_DEFAULTS);
  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<PaperTune> | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 개발 전용: 마운트 후 1회 저장값 복원(SSR 값과 어긋나지 않게)
      if (saved) setTune({ ...PAPER_TUNE_DEFAULTS, ...saved });
    } catch {
      /* noop */
    }
  }, []);
  const update = (t: PaperTune) => {
    setTune(t);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(t));
    } catch {
      /* noop */
    }
  };
  return [tune, update];
}

export function PaperTuner({ tune, onChange, looks, look, onLook }: { tune: PaperTune; onChange: (t: PaperTune) => void; /** 시안(룩) 선택 — 기본·경제지형·주간지형·실사형·옛 신문형 */ looks?: { key: string; label: string }[]; look?: string; onLook?: (key: string) => void }) {
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  if (process.env.NODE_ENV !== 'development') return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(tune));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* noop */
    }
  };
  return (
    <div className="ptn" role="region" aria-label="지면 질감 조절(개발용)">
      <style>{`
        .ptn { position: fixed; right: 16px; top: 72px; z-index: 300; width: 236px; background: #fbf9f4; border: 1px solid #2b2823; box-shadow: 0 6px 24px -12px rgba(0,0,0,.35); font-size: 12px; color: #1c1a17; }
        .ptn-h { display: flex; align-items: center; justify-content: space-between; padding: 7px 10px; border-bottom: 1px solid #2b2823; font-weight: 800; letter-spacing: .04em; }
        .ptn-h button { border: none; background: transparent; font: inherit; font-size: 11px; font-weight: 600; color: #8a8172; cursor: pointer; }
        .ptn-b { padding: 8px 10px 10px; display: flex; flex-direction: column; gap: 6px; max-height: calc(100vh - 160px); overflow-y: auto; }
        .ptn-g { margin-top: 4px; font-size: 10px; font-weight: 700; letter-spacing: .16em; color: #8a8172; }
        .ptn-row { display: grid; grid-template-columns: 74px 1fr 34px; align-items: center; gap: 6px; }
        .ptn-row input { width: 100%; accent-color: #1c1a17; }
        .ptn-row output { text-align: right; font-variant-numeric: tabular-nums; color: #4a443b; }
        .ptn-ps { display: flex; gap: 4px; flex-wrap: wrap; }
        .ptn-ps button, .ptn-copy { padding: 3px 8px; border: 1px solid #2b2823; background: transparent; font: inherit; font-size: 11px; font-weight: 600; cursor: pointer; }
        .ptn-ps button.is-on, .ptn-ps button:hover, .ptn-copy:hover { background: #1c1a17; color: #fbf9f4; }
        .ptn-copy { margin-top: 6px; width: 100%; }
      `}</style>
      <div className="ptn-h">
        <span>질감 조절 · 개발용</span>
        <button type="button" onClick={() => setOpen((v) => !v)}>{open ? '접기' : '열기'}</button>
      </div>
      {open && (
        <div className="ptn-b">
          {looks && onLook && (
            <>
              <span className="ptn-g">디자인 시안</span>
              <div className="ptn-ps">
                {looks.map((l) => (
                  <button key={l.key} type="button" aria-pressed={look === l.key} className={look === l.key ? 'is-on' : undefined} onClick={() => onLook(l.key)}>{l.label}</button>
                ))}
              </div>
              <span className="ptn-g">질감 프리셋</span>
            </>
          )}
          <div className="ptn-ps">
            {PRESETS.map((p) => (
              <button key={p.label} type="button" onClick={() => onChange(p.value)}>{p.label}</button>
            ))}
          </div>
          {(['종이', '사진'] as const).map((g) => (
            <div key={g} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="ptn-g">{g}</span>
              {FIELDS.filter((f) => f.group === g).map((f) => (
                <label key={f.key} className="ptn-row">
                  <span>{f.label}</span>
                  <input type="range" min={f.min} max={f.max} step={f.step} value={tune[f.key]}
                    onChange={(e) => onChange({ ...tune, [f.key]: Number(e.target.value) })} />
                  <output>{tune[f.key].toFixed(2)}</output>
                </label>
              ))}
            </div>
          ))}
          <button type="button" className="ptn-copy" onClick={copy}>{copied ? '복사됨' : '값 복사'}</button>
        </div>
      )}
    </div>
  );
}
