import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { GA_ID } from '@/shared/constants/analytics';

export function dashboardDocument(template: string, data: unknown, analytics: boolean) {
  const valid =
    data &&
    typeof data === 'object' &&
    'states' in data &&
    data.states &&
    typeof data.states === 'object' &&
    'src' in data &&
    data.src &&
    typeof data.src === 'object' &&
    'asOf' in data &&
    typeof data.asOf === 'string';
  const json = JSON.stringify(valid ? data : null).replaceAll('<', '\\u003c');
  const tags = analytics
    ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}
gtag('js',new Date());gtag('config','${GA_ID}',{page_location:location.origin+location.pathname});</script>`
    : '';
  return template
    .replace('<!-- analytics -->', () => tags)
    .replace(
      '<!-- unavailable -->',
      valid
        ? ''
        : '<p class="feed-error" role="status">생활경제 자료를 불러오지 못했습니다. <a href="/mylens">다시 시도</a></p>',
    )
    .replace('<!-- payload -->', () => json);
}

export function dashboardTemplate() {
  return readFile(path.join(process.cwd(), 'src/widgets/LivingDashboard/dashboard.html'), 'utf8');
}
