import { useState } from 'react';
import { anniversaries } from './data/paperCalendar';
import { newspaperPreviewUrl } from '../birthday/lib/birthdayNewspaper';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { readingPath, sceneImage } from './data/dialStories';
import { publicIssuePath } from './data/memoryRoutes';
import s from './relatedEditions.module.css';

export function RelatedEditions({ date, onPick }: { date: string; onPick?: (date: string) => void }) {
  const { title, stories } = readingPath(Number(date.slice(0,4)));
  const [same, setSame] = useState(false);
  const days = anniversaries(date);
  const compare = same && days.length === 3;
  return (
    <section className={s.related} aria-label="이어 읽을 신문">
      <header><span>이어 읽기</span><h2>{compare ? Number(date.slice(5,7)) + '월 ' + Number(date.slice(8)) + '일의 신문' : title}</h2>
        {days.length > 0 && <button type="button" onClick={() => setSame(!compare)}>{compare ? '주제로 보기' : '같은 날, 다른 해'} ↻</button>}
      </header>
      <div>
        {(compare ? days : stories).map(story => (
          <Link key={story.date} prefetch={false} href={publicIssuePath(story.date)}
            onClick={e => {
              if (!onPick || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              onPick(story.date);
            }}>
            <figure style={{backgroundImage: `url(${compare ? newspaperPreviewUrl(story.date, 480) : sceneImage(story.year)})`, backgroundPosition: compare ? "top" : undefined}}/>
            <div>
              <time dateTime={story.date}>{story.date.replaceAll('-', '.')}</time>
              <strong>{story.title}</strong>
              <span>신문 읽기 <ArrowUpRight size={15}/></span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
