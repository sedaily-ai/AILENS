import Image from 'next/image';
import { BookOpen, Headphones, Play, PanelsTopLeft } from 'lucide-react';
import type { CmsLensItem } from '@/shared/lib/api/cmsPostsApi';

const wave = [3,6,11,7,16,11,21,13,6,10,19,25,16,22,13,6,11,7,3];

export function FormatCover({ item, format, photo }: { item: CmsLensItem; format: string; photo?: string | null }) {
  const src = format === 'webtoon' ? item.images?.[0]?.url : format === 'video' ? item.thumbnail_url || photo : null;
  return (
    <span className="cover" data-format={format} aria-hidden>
      {format === 'webtoon' && <PanelsTopLeft size={32} className="toon-symbol"/>}
      {src && <Image src={src} alt="" loading="eager" fill sizes="(max-width: 640px) 24vw, 180px" />}
      {format === 'letter' && (
        <svg viewBox="0 0 168 96" width="100%" height="100%" className="letter-cover">
          <g transform="translate(84 52) rotate(-13)">
            <rect x="-43" y="-31" width="84" height="88" rx="6" fill="#9cbeff" transform="rotate(23)"/>
            <rect x="-39" y="-36" width="78" height="91" rx="5" fill="#fff"/>
            <text x="-30" y="-13" fontFamily="Georgia,serif" fontWeight="bold" fill="#142b57" fontSize="19">LENS</text>
            <path stroke="#182c51" strokeWidth="1.5" d="M-30 -7H30"/>
            <path stroke="#8295bb" strokeWidth="3" d="M-30 1H-6M-30 8H-6M-30 15H-6M-30 22H-6M-30 29H30M-30 36H30"/>
            <path fill="#b7dbff" d="M0 0H30V23H0Z"/>
            <path fill="#2455de" d="M0 22L10 10L16 16L22 8L30 19V23H0Z"/>
            <circle fill="#ff9559" cx="8" cy="6" r="3"/>
          </g>
        </svg>
      )}
      {format === 'podcast' && <>
        <span className="sound-wave">{wave.map((n,i)=><i key={i} style={{height:n*2+'%',animationDelay:-i*.09+'s'}}/>)}</span>
        <Headphones className="cover-phones" size={36} strokeWidth={2.1} />
      </>}
      {format === 'video' && <span className="play-disc"><Play size={17} fill="currentColor"/></span>}
      {!['letter','webtoon','podcast','video'].includes(format) && <BookOpen size={32}/>}
    </span>
  );
}
