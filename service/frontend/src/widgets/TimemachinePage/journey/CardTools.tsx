'use client';

import { useEffect, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { browserShareEnv, shareLink, SHARE_MESSAGE } from '@/shared/lib/share/shareLink';
import { cardFileName, saveCard } from './cardFile';
import { cardImage, cardKey, type MemoryCard } from './memoryCardData';
import s from './journey.module.css';

/** 카드 제목 바로 아래의 공유·다운로드 버튼. */
export function CardTools({ card }: { card: MemoryCard }) {
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 2600);
    return () => clearTimeout(timer);
  }, [notice]);
  const share = async () => {
    const url = `${location.origin}/timemachine/memories?card=${encodeURIComponent(cardKey(card))}`;
    const outcome = await shareLink({ title: card.title, url }, browserShareEnv());
    setNotice(outcome === 'failed' ? '링크를 복사하지 못했어요' : SHARE_MESSAGE[outcome]);
  };
  const save = async () => {
    setSaving(true);
    try {
      await saveCard(cardImage(card), cardFileName(card));
      setNotice('사진을 저장했어요');
    } catch {
      setNotice('사진을 저장하지 못했어요. 다시 눌러 주세요');
    } finally {
      setSaving(false);
    }
  };
  return <div className={s.tools}>
    <button type="button" onClick={() => void share()} ><Share2 size={16} />공유</button>
    <button type="button" onClick={() => void save()} disabled={saving}><Download size={16} />다운로드</button>
    <output className={s.notice}>{notice}</output>
  </div>;
}
