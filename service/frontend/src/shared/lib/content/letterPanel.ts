import type { LetterPanel } from '@/shared/lib/api/cmsPostTypes';

const counts = { amounts: [2, 3, 4], budget: [2], outlook: [4], wafer: [0], rent: [0],
  conditions: [2, 3, 4], status: [2], signal: [0], campus: [0], schedule: [2], limits: [2] };

export function amountOf(text: string) {
  const parts = /^((?:[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d*|0)(?:\.\d+)?)(억 원|조 원|만 원|억 달러|%|명|건|개|배)$/.exec(text);
  if (!parts) return;
  const amount = Number(parts[1].replaceAll(',', ''));
  if (!Number.isFinite(amount) || amount < 0 || (parts[2] === '%' && amount > 100)) return;
  return { amount, unit: parts[2] };
}

export function validPanel(p: LetterPanel, paragraphs: string[]) {
  if (!p || !Object.hasOwn(counts, p.kind) || !Array.isArray(p.rows) || !counts[p.kind].includes(p.rows.length)) return false;
  if (typeof p.title !== 'string' || !p.title || typeof p.anchor !== 'string' || !p.anchor ||
      !['intro', 'body'].includes(p.slot) || paragraphs.filter(t => t === p.anchor).length !== 1 ||
      (p.slot === 'intro') !== (paragraphs[0] === p.anchor)) return false;
  if (!p.rows.every(row => Array.isArray(row) && row.length === 2 &&
    row.every(s => typeof s === 'string' && s.length > 0 && s.length <= 50))) return false;
  if (p.kind === 'conditions') return p.rows.every(([,v]) => p.anchor.includes(v));
  if (!p.rows.length) return true;
  if (p.kind === 'schedule') return p.rows.every(([,v]) => /^(?:19|20)\d{2}년 (?:1[0-2]|[1-9])월$/.test(v));
  const values = p.rows.map(([, value]) => amountOf(value));
  if (!values.every(v => v && v.unit === values[0]?.unit)) return false;
  if (p.kind === 'outlook') return values[0]?.unit === '%';
  if (p.kind === 'limits') return values[0]?.unit === '배' && values.every(v => v && v.amount > 0);
  if (p.kind === 'status') return values[0]?.unit === '개';
  return values.some(v => v && v.amount > 0);
}
