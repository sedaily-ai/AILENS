#!/usr/bin/env node
/**
 * lens 에이전틱 검색의 0원 기준선 평가.
 *
 * 평가 질문 Markdown에서 ID·질문·기대 행동을 읽어 로컬 /api/ask에 순서대로 보낸다.
 * 정답 기사 ID가 아직 없으므로 관련성 점수는 내지 않는다. 대신:
 * - 후보 기사와 근거 줄을 편집자가 정답으로 고를 수 있게 JSON으로 저장
 * - clarify/abstain/memory_confirm 같은 행동 질문에 현재 검색 전용 API가 어떻게 반응하는지 집계
 * - HTTP·응답 구조·인용 연결이 깨진 사례 집계
 *
 * 사용:
 *   node scripts/evaluate-agentic-search.mjs \
 *     --questions ../../docs/evaluation/lens-agentic-eval-questions-v0.1.md \
 *     --base-url http://127.0.0.1:3002 \
 *     --out ../../docs/evaluation/runs/lens-agentic-baseline-2026-12-01.json
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

const questionPath = resolve(arg('questions', '../../docs/evaluation/lens-agentic-eval-questions-v0.1.md'));
const baseUrl = arg('base-url', 'http://127.0.0.1:3002').replace(/\/$/, '');
const outPath = resolve(arg('out', '../../docs/evaluation/runs/lens-agentic-baseline.json'));

function parseQuestions(md) {
  const lines = md.split('\n');
  const out = [];
  let current = null;
  for (const line of lines) {
    const id = line.match(/^\*\*([A-Z]+-\d{2})\*\*$/)?.[1];
    if (id) {
      if (current?.query) out.push(current);
      current = { id, query: '', expectedAction: 'answer', requiresContext: false, requiresArchive: false };
      continue;
    }
    if (!current) continue;
    if (line.startsWith('- 선행 맥락:')) current.requiresContext = true;
    if (line.startsWith('- 데이터 요구:')) current.requiresArchive = true;
    const q = line.match(/^- 질문: [“"](.+)[”"]$/)?.[1];
    if (q) current.query = q;
    const action = line.match(/^- 기대 행동: ([a-z_]+)/)?.[1];
    if (action) current.expectedAction = action;
  }
  if (current?.query) out.push(current);
  return out;
}

function observedAction(body) {
  if (body?.action) return body.action;
  if (!body?.stories?.length) return 'abstain';
  return 'answer';
}

function citationsValid(answer) {
  const ids = new Set((answer?.citations ?? []).map((c) => c.id));
  return (answer?.facts ?? []).every((f) => ids.has(f.citationId));
}

const expectedCount = Number(arg('expected-count', '50'));

const md = await readFile(questionPath, 'utf8');
const questions = parseQuestions(md);
if (questions.length !== expectedCount) throw new Error(`질문 ${expectedCount}개여야 하는데 ${questions.length}개를 읽음`);

const runs = [];
for (const q of questions) {
  const started = performance.now();
  let status = 0;
  let body = null;
  let error = null;
  try {
    const response = await fetch(`${baseUrl}/api/ask?q=${encodeURIComponent(q.query)}&agent=junseo`);
    status = response.status;
    body = await response.json();
    if (!response.ok) error = body;
  } catch (e) {
    error = { message: e instanceof Error ? e.message : String(e) };
  }
  const action = observedAction(body);
  runs.push({
    ...q,
    status,
    latencyMs: Math.round(performance.now() - started),
    observedAction: action,
    actionMatch: q.requiresContext || q.requiresArchive ? null : q.expectedAction === action,
    citationLinksValid: citationsValid(body?.answer),
    resultCount: body?.stories?.length ?? 0,
    candidates: (body?.stories ?? []).map((s, i) => ({
      rank: i + 1,
      id: s.id,
      title: s.headline,
      category: s.category,
      date: s.date,
      href: s.href,
      extractedFact: body?.answer?.facts?.[i]?.text ?? null,
    })),
    error,
  });
}

const byExpected = Object.groupBy(runs, (r) => r.expectedAction);
const summary = {
  generatedAt: new Date().toISOString(),
  baseUrl,
  questionCount: runs.length,
  httpOk: runs.filter((r) => r.status === 200).length,
  nonEmpty: runs.filter((r) => r.resultCount > 0).length,
  empty: runs.filter((r) => r.resultCount === 0).length,
  citationsValid: runs.filter((r) => r.citationLinksValid).length,
  actionScored: runs.filter((r) => !r.requiresContext && !r.requiresArchive).length,
  actionMatch: runs.filter((r) => r.actionMatch === true).length,
  contextSkipped: runs.filter((r) => r.requiresContext).length,
  archiveSkipped: runs.filter((r) => r.requiresArchive).length,
  expectedActions: Object.fromEntries(Object.entries(byExpected).map(([k, v]) => [k, v.length])),
  observedActions: Object.fromEntries(Object.entries(Object.groupBy(runs, (r) => r.observedAction)).map(([k, v]) => [k, v.length])),
  latencyMs: {
    avg: Math.round(runs.reduce((s, r) => s + r.latencyMs, 0) / runs.length),
    max: Math.max(...runs.map((r) => r.latencyMs)),
  },
  note: '관련성은 아직 정답 기사 ID가 없어 채점하지 않음. candidates를 편집 검토해 gold_article_ids를 확정해야 함.',
};

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, `${JSON.stringify({ summary, runs }, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
console.log(`saved: ${outPath}`);
