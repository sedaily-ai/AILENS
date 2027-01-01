import Link from 'next/link';
import '@/shared/ui/navigation/serviceNav.css';

const links = [
  ['', '내 브리핑'], ['#reports', '내 리포트'], ['#discover', '관심사 찾기'],
  ['#indicators', '경제 지표'], ['/trends', '경제 흐름'], ['#calendar', '경제 달력'],
  ['#delivery', '받아보기'], ['#notices', '생활경제 알림'],
] as const;

export function MyLensNav({ current }: { current: typeof links[number][0] }) {
  const items = links.map(([path, title]) => <Link key={path} href={'/mylens'+path} prefetch={false}
    aria-current={path === current ? 'page' : undefined}>{title}</Link>);
  return <nav className="lens-service-nav living-tabs" aria-label="생활경제">
    {items.slice(0,3)}
    <details className="ml-more-nav">
      <summary>더보기</summary>
      <div>{items.slice(3)}</div>
    </details>
  </nav>;
}
