import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StoryBySlug } from '@/features/story';
import { STORY_BUNDLES } from '@/shared/constants/storyBundles';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return STORY_BUNDLES.filter((b) => b.href.startsWith('/story/') && !b.static).map((b) => ({ slug: b.href.replace('/story/', '') }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const b = STORY_BUNDLES.find((x) => x.href === `/story/${slug}`);
  return { title: b ? `${b.title} — AI LENS 인터랙티브` : 'AI LENS', robots: { index: false } };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  if (!STORY_BUNDLES.some((x) => x.href === `/story/${slug}` && !x.static)) notFound();
  return <StoryBySlug slug={slug} />;
}
