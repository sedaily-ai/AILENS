'use client';

import { ScrollStory } from '../engine/ScrollStory';
import { STORIES } from '../stories';

export function StoryBySlug({ slug }: { slug: string }) {
  const c = STORIES[slug];
  if (!c) return null;
  return <ScrollStory c={c} />;
}
