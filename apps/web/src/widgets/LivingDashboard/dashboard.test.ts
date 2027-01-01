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
    expect(html).toMatch(/id="newsSection"[\s\S]*?<slot name="public-summary"><\/slot>[\s\S]*?class="living-info"/);
    expect(html).toMatch(/id="homePins"[\s\S]*?id="accountButton"/);
    for (const action of ['notices', 'account', 'info', 'top']) {
      expect(html.split(`data-do="${action}"`)).toHaveLength(2);
    }
  });
  it('홈은 지표와 오늘의 브리핑을 주제 탐색보다 먼저 제공한다', async () => {
    const html = await dashboardTemplate();
    expect(html).toMatch(/id="homePins"[\s\S]*?id="topicFocus"[\s\S]*?id="agentRows"[\s\S]*?id="personalHome"/);
  });
  it('개인 리포트와 데이터 탐색 경로를 상단 메뉴에서 제공한다', async () => {
    const template = await dashboardTemplate();
    const ids = Array.from(template.matchAll(/\sid="([^"]+)"/g), ([, id]) => id);
    expect(new Set(ids).size).toBe(ids.length);
    const nav = template.match(/<nav[^>]*id="livingNav"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    expect(nav?.match(/href="[^"]+"/g)).toEqual(['href="/mylens"', 'href="/mylens#reports"', 'href="/mylens#discover"', 'href="/mylens#indicators"', 'href="/mylens/trends"', 'href="/mylens#calendar"', 'href="/mylens#delivery"']);
    const [primary, more] = (nav ?? '').split('<details class="ml-more-nav">');
    expect(primary.match(/data-id="[^"]+"/g)).toEqual(['data-id="home"', 'data-id="reports"', 'data-id="discover"']);
    expect(more).toContain('<summary>더보기</summary>');
    expect(more).toContain('data-do="notices"');
    expect(nav).toContain('data-trends>경제 흐름</a>');
    expect(template).toContain('id="topicTrend" data-trends hidden');
    expect(template).not.toContain('role="tablist"');
    expect(template).not.toContain('id="topicLinks"');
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
