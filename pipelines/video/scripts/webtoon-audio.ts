// 웹툰 영상 각본의 컷별 나레이션을 TTS로 합성해 audioFile·duration 을 채운다(운영 영상과 같은 synthesizeSpeech·DEFAULT_VOICE).
// 사용법: tsx scripts/webtoon-audio.ts --input <script.json> --out <resolved.json>
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseFile } from 'music-metadata';
import { parseArgs } from '../src/lib/cliArgs';
import { DEFAULT_VOICE, synthesizeSpeech } from '../src/lib/tts';
import type { WebtoonScript } from '../src/lib/webtoon';

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.input || !args.out) throw new Error('사용법: tsx scripts/webtoon-audio.ts --input <script.json> --out <resolved.json>');
  const script: WebtoonScript = JSON.parse(await readFile(path.resolve(args.input), 'utf-8'));
  const dir = path.join(process.cwd(), 'public', 'audio');
  await mkdir(dir, { recursive: true });
  for (const [i, cut] of script.cuts.entries()) {
    const text = cut.narration.trim();
    const name = `${createHash('sha256').update(JSON.stringify({ text, voice: DEFAULT_VOICE })).digest('hex').slice(0, 24)}.mp3`;
    const file = path.join(dir, name);
    if (!existsSync(file)) await writeFile(file, await synthesizeSpeech(text, DEFAULT_VOICE));
    const meta = await parseFile(file);
    cut.audioFile = `audio/${name}`;
    cut.duration = meta.format.duration ?? 0;
    console.log(`  [${i + 1}/${script.cuts.length}] ${cut.duration.toFixed(2)}s`);
  }
  await writeFile(path.resolve(args.out), JSON.stringify(script, null, 2), 'utf-8');
  console.log(`완료: ${args.out}`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
