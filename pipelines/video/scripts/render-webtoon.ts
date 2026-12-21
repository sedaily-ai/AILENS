// 웹툰 8컷 영상 렌더(WebtoonVideo). 음성은 이미 채워진 각본(webtoon_video.py 가 만듦)을 받는다.
// 사용법: tsx scripts/render-webtoon.ts --input <script.json> --output <out.mp4>
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { parseArgs } from '../src/lib/cliArgs';
import type { WebtoonScript } from '../src/lib/webtoon';

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.input || !args.output) throw new Error('사용법: tsx scripts/render-webtoon.ts --input <script.json> --output <out.mp4>');
  const script: WebtoonScript = JSON.parse(await readFile(path.resolve(args.input), 'utf-8'));
  const serveUrl = await bundle({ entryPoint: path.resolve(process.cwd(), 'src/index.ts') });
  const composition = await selectComposition({ serveUrl, id: 'WebtoonVideo', inputProps: { script } });
  console.log(`렌더링 (WebtoonVideo, ${composition.durationInFrames}프레임)`);
  // render.ts 와 같이 코어를 다 쓴다(기본값은 절반이라 2 vCPU 컨테이너에서 싱글스레드가 됨).
  await renderMedia({ composition, serveUrl, codec: 'h264', outputLocation: path.resolve(args.output), inputProps: { script }, concurrency: '100%' });
  console.log(`완료: ${args.output}`);
}

main().catch((err) => {
  console.error(`\n오류: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
