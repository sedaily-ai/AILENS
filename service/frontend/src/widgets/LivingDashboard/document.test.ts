import { describe, expect, it } from 'vitest';
import { build } from 'esbuild';
import { dashboardDocument, dashboardTemplate } from './document';

describe('MY LENS 독립 문서', () => {
  it('외부 화면 없이 로컬 자산을 사용하며 데이터에서 스크립트가 실행되지 않는다', async () => {
    const data = { states: {}, src: {}, asOf: '2026-12-30', text: '</script><script>alert(1)</script>$&' };
    const html = dashboardDocument(await dashboardTemplate(), data, true);
    expect(html).not.toMatch(/<iframe|<script[^>]+src="https:\/\/my\.sedaily\.ai/i);
    expect(html).toContain('/mylens/dashboard.js');
    expect(html).toContain('AI LENS로 돌아가기');
    expect(html).not.toContain(data.text);
    const payload = html.match(/id="living-data" type="application\/json">([^<]*)<\/script>/)?.[1];
    expect(JSON.parse(payload!)).toEqual(data);
    expect(html.match(/gtag\('config'/g)).toHaveLength(1);
  });
  it('경제 지표와 달력은 상단 링크로 열고 본문에는 중복 탭을 두지 않는다', async () => {
    const template = await dashboardTemplate();
    const ids = Array.from(template.matchAll(/\sid="([^"]+)"/g), ([, id]) => id);
    expect(new Set(ids).size).toBe(ids.length);
    const nav = template.match(/<nav[^>]*id="livingNav"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    expect(nav?.match(/href="[^"]+"/g)).toEqual(['href="/mylens#indicators"', 'href="/mylens#calendar"']);
    expect(template).not.toContain('role="tablist"');
    expect(template).toContain('id="topicLinks"');
    for (const id of ['topicBrief', 'radarSection', 'todayShelf']) {
      expect(template).toMatch(new RegExp(`<section(?=[^>]* id="${id}")(?=[^>]* hidden)[^>]*>`));
    }
  });
  it('수집 실패를 사용자에게 표시하고 임의 수치를 주입하지 않는다', async () => {
    const html = dashboardDocument(await dashboardTemplate(), null, false);
    expect(html).toContain('다시 시도');
    expect(html).toContain('application/json">null</script>');
    expect(html).not.toContain('googletagmanager');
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
