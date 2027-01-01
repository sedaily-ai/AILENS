import Link from 'next/link';
import { notFound } from 'next/navigation';
import { lensPath } from '@ailens/domain';
import { SITE_URL } from '@/shared/constants/site';
import { loadArticle } from '@/shared/lib/api/cmsPostsApi';
import { watchInfo } from '@/shared/lib/seo/lens/watch';
import { pageShareMeta } from '@/shared/lib/seo/meta/pageShare';
import s from './watch.module.css';

type Props = { params: Promise<{ id: string }> };
export const revalidate = 300;
export function generateStaticParams() { return []; }

async function loadWatch({ params }: Props) {
  // Next가 메타데이터와 본문에 각각 디코딩된 값과 인코딩된 값을 넘길 수 있다.
  const { id: raw } = await params;
  let id = raw;
  if (/%[0-9a-f]{2}/i.test(raw)) {
    try {
      id = decodeURIComponent(raw);
    } catch {
      notFound();
    }
  }
  const lens = await loadArticle(id);
  if (!lens || lens.id !== id) notFound();
  const video = watchInfo(lens);
  if (!video) notFound();
  return { lens, video, url: SITE_URL + video.path };
}

export async function generateMetadata(props: Props) {
  const { video, url } = await loadWatch(props);
  const title = video.name + ' · 영상 뉴스';
  const description = video.description;
  return {
    title, description, alternates: { canonical: url },
    ...pageShareMeta({ title, description, url, image: { url: video.poster } }),
  };
}

export default async function Page(props: Props) {
  const { lens, video, url } = await loadWatch(props);
  const { name, description, transcript, poster, contentUrl, embedUrl } = video;
  const schema = {
    '@context': 'https://schema.org', '@type': 'VideoObject', '@id': url + '#video',
    name, description, transcript, thumbnailUrl: poster, uploadDate: video.date,
    contentUrl, embedUrl, mainEntityOfPage: url, inLanguage: 'ko-KR',
    publisher: { '@id': SITE_URL + '/#organization' }, isBasedOn: SITE_URL + lensPath(lens),
  };
  return <article className={s.watch}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
    <p>서울경제 AI LENS · 영상 뉴스 · <time dateTime={video.date}>{lens.date}</time></p>
    <h1>{name}</h1>
    {embedUrl
      ? <iframe title={name} src={embedUrl} allowFullScreen />
      : <video controls playsInline preload="metadata" aria-label={name} poster={poster} src={contentUrl} />}
    <p>{description}</p>
    <Link href={lensPath(lens)}>기사와 출처 확인하기 →</Link>
    {transcript && <section><h2>영상 대본</h2><p>{transcript}</p></section>}
    <p>서울경제 보도를 바탕으로 AI를 활용해 만든 영상입니다. <Link href="/contact">오류 신고</Link></p>
  </article>;
}
