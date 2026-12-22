import { channel } from 'node:diagnostics_channel';
import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';

const mib = (bytes: number) => Math.round(bytes / 1024 / 1024);

export function parseMemoryStat(stat: string) {
  const fields = new Map(stat.trim().split('\n').map(line => {
    const [key, value] = line.split(/\s+/);
    return [key, Number(value)];
  }));
  const anon = fields.get('anon') ?? fields.get('total_rss') ?? fields.get('rss');
  const file = fields.get('file') ?? fields.get('total_cache') ?? fields.get('cache');
  return {
    anonMiB: anon == null ? null : mib(anon),
    fileMiB: file == null ? null : mib(file),
  };
}

async function containerMemory() {
  // Fargate의 cgroup 버전과 접근 권한에 상관없이 프로세스 측정은 유지한다.
  const stat = await readFile('/sys/fs/cgroup/memory.stat', 'utf8')
    .catch(() => readFile('/sys/fs/cgroup/memory/memory.stat', 'utf8'))
    .catch(() => '');
  return parseMemoryStat(stat);
}

function emptyCounts() {
  return { responses: 0, images: 0, imageHits: 0, imageMisses: 0, imageStale: 0 };
}

let started = false;

export function startWebMemoryLog() {
  if (started) return;
  started = true;
  let counts = emptyCounts();
  // HTTP 참조나 URL은 보관하지 않는다. 캐시 미적중은 실제 변환 횟수와 다를 수 있다.
  channel('http.server.response.finish').subscribe(message => {
    const { request, response } = message as { request: IncomingMessage; response: ServerResponse };
    counts.responses++;
    if (!request.url?.startsWith('/_next/image?')) return;
    counts.images++;
    const cache = response.getHeader('x-nextjs-cache');
    if (cache === 'HIT') counts.imageHits++;
    if (cache === 'MISS') counts.imageMisses++;
    if (cache === 'STALE') counts.imageStale++;
  });

  async function sample() {
    const interval = counts;
    counts = emptyCounts();
    const { rss, heapUsed, heapTotal, external, arrayBuffers } = process.memoryUsage();
    // arrayBuffers는 external에 포함된다. 각 필드를 합산하지 않는다.
    console.info(JSON.stringify({
      event: 'web-memory', uptimeSec: Math.floor(process.uptime()),
      rssMiB: mib(rss), heapUsedMiB: mib(heapUsed), heapTotalMiB: mib(heapTotal),
      externalMiB: mib(external), arrayBuffersMiB: mib(arrayBuffers),
      ...await containerMemory(), ...interval,
    }));
  }

  void sample();
  // 브라우저의 숫자 타이머와 Node의 핸들이 함께 선언된 환경에서도 동작한다.
  function unrefTimer(timer: NodeJS.Timeout | number) {
    if (typeof timer !== 'number') timer.unref();
  }
  unrefTimer(setInterval(sample, 60_000));
}
