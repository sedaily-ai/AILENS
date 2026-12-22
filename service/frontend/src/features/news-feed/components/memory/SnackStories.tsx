import { GumFreight } from './FeatureGraphics';
import { snackStories } from './data/snackStories';
import { useMemo } from 'react';
import { EpisodeBody, FeatureSections, storiesFor } from './TopicStories';
import { EpisodeArt } from './EpisodeArt';
import type { Curation } from './data/curations';
import { SeriesReader } from './SeriesReader';
import { ArchiveSequence, PriceComparison } from './ArchiveSequence';
import { SnackMap } from './SnackMap';
import s from './seriesReader.module.css';

function Cover({ id }: { id: string }) {
  return <svg viewBox="0 0 220 180" aria-hidden="true" className={s.art}>
    <ellipse cx="115" cy="153" rx="78" ry="8" fill="#102b42" opacity=".1" />
    {id === 'gum' ? <g transform="rotate(-21 110 90)">
      <path d="M47 69h145v49H47z" fill="#ff8ca3" />
      <path d="M47 64h145v45H47z" fill="#ffb9ca" />
      <path d="M115 64h46l-8 10 6 14-9 12 5 9h-40z" fill="white" />
      <path d="M118 64h43l-22 16 20 8-29 8 25 13h-37z" fill="#b5cbd5" />
      <path d="M13 57h120v65H13z" fill="#075863" />
      <path d="M13 57h120v56H13z" fill="#008370" />
      <path d="M13 60h120M13 110h120" stroke="#96ffd1" strokeWidth="3" />
      <text x="73" y="99" fill="#fff" textAnchor="middle" fontFamily="Arial,sans-serif" fontSize="40" fontStyle="italic" fontWeight="1000">GUM</text>
    </g> : id === 'team' ? <g transform="rotate(24 110 90)">
      <circle cx="110" cy="88" r="65" fill="#e5dde3" />
      <circle cx="107" cy="83" r="61" fill="#fffefa" />
      <path d="M69 39Q118 88 69 137M151 39Q102 88 151 137" fill="none" stroke="#ec4e37" strokeWidth="9" strokeDasharray="3 5" />
    </g> : <g transform="rotate(-12 110 90)">
      <path d="M24 53h129l43 40-43 40H24z" fill="#db5227" />
      <path d="M24 46h129l43 40-43 40H24z" fill="#fe703d" />
      <circle cx="163" cy="86" r="8" fill="#fff2bf" />
      <text x="36" y="99" fill="white" fontSize="45" fontWeight="900">+9g</text>
    </g>}
    <path d="M44 17q1 20 20 21-19 1-20 21-1-20-20-21 19-1 20-21M184 110q1 15 15 16-14 1-15 16-1-15-15-16 14-1 15-16" fill="currentColor" />
  </svg>;
}

export function SnackStories({ item, children }: { item: Curation; children: React.ReactNode }) {
  const allStories = useMemo(() => [...snackStories, ...storiesFor(item)], [item]);
  return <SeriesReader item={item} title="과자 한 봉지의 경제사" anchor="snack-stories" stories={allStories}
    illustration={story => 'paragraphs' in story ? <Cover id={story.id} /> : <EpisodeArt episode={story} />}
    body={(story, _, expand) => 'paragraphs' in story ? <>
      <p>{story.paragraphs[0]}</p>
      {story.id === 'gum' ? <GumFreight /> : <ArchiveSequence story={story.id} />}
      <p>{story.paragraphs[1]}</p>
      {story.id === 'gum' && <ArchiveSequence story="gum" />}
      {story.id === 'price' && <PriceComparison />}
      <p>{story.paragraphs[2]}</p>
      <FeatureSections sections={story.sections} />
    </> : <EpisodeBody story={story} expand={expand} />}>
    <SnackMap />
    {children}
  </SeriesReader>;
}
