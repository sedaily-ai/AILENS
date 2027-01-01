import { describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';

describe('MY LENS 생활경제', () => {
  const dashboardTemplate = () => readFile('src/widgets/LivingDashboard/dashboard.html', 'utf8');
  it('공통 레이아웃과 스크립트를 중복 삽입하지 않는다', async () => {
    expect(await dashboardTemplate()).not.toMatch(/<iframe|<script|<html|<body|<head>/i);
  });
  it('중복 제호와 푸터 없이 생활경제 알림과 조건 저장을 구분한다', async () => {
    const html = await dashboardTemplate();
    expect(html).not.toMatch(/<header|<footer|themeButton/);
    expect(html).toMatch(/data-do="notices"[^>]*>\s*생활경제 알림/);
    expect(html).toMatch(/id="homePins"[\s\S]*?id="accountButton"/);
    for (const action of ['notices', 'account', 'info', 'top']) {
      expect(html.split(`data-do="${action}"`)).toHaveLength(2);
    }
  });
  it('경제 지표와 달력은 상단 링크로 열고 본문에는 중복 탭을 두지 않는다', async () => {
    const template = await dashboardTemplate();
    const ids = Array.from(template.matchAll(/\sid="([^"]+)"/g), ([, id]) => id);
    expect(new Set(ids).size).toBe(ids.length);
    const nav = template.match(/<nav[^>]*id="livingNav"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    expect(nav?.match(/href="[^"]+"/g)).toEqual(['href="/mylens"', 'href="/mylens#indicators"', 'href="/mylens#calendar"']);
    expect(template).not.toContain('role="tablist"');
    expect(template).toContain('id="topicLinks"');
    for (const id of ['topicBrief', 'radarSection', 'todayShelf']) {
      expect(template).toMatch(new RegExp(`<section(?=[^>]* id="${id}")(?=[^>]* hidden)[^>]*>`));
    }
  });
  it('대시보드 진입점에서 순환 의존성과 누락된 모듈을 검사한다', async () => {
    const { metafile } = await build({
      entryPoints: [
        'src/widgets/LivingDashboard/client/main.js',
        'src/features/living-economy/cards/index.js',
      ],
      outdir: 'dist',
      format: 'esm',
      bundle: true,
      write: false,
      metafile: true,
    });
    const done = new Set<string>();
    function visit(key: string, path: string[]) {
      if (path.includes(key)) throw Error([...path, key].join(' → '));
      if (done.has(key)) return;
      for (const dep of metafile.inputs[key].imports) if (!dep.external) visit(dep.path, [...path, key]);
      done.add(key);
    }
    for (const key of Object.keys(metafile.inputs)) visit(key, []);
  });
});
