import { useState } from 'react';
import { FilterPanel } from '@/features/news-feed';
import { topicArt } from './topicArt';

interface CardFilterProps {
  topics: string[];
  picked: string[];
  searchYear: number | null;
  onApply: (picked: string[], searchYear: number | null) => void;
  onCancel: () => void;
}

/** 카드 뉴스 필터. 적용을 누르기 전까지는 고른 것을 여기에만 둔다. */
export function CardFilter({ topics, picked, searchYear, onApply, onCancel }: CardFilterProps) {
  const [names, setNames] = useState(picked);
  const [year, setYear] = useState(searchYear);
  return <FilterPanel options={topics.map(name => ({ id: name, name, art: topicArt(name) }))} selected={names}
    onToggle={name => setNames(names.includes(name) ? names.filter(item => item !== name) : [...names, name])}
    year={year} onYear={setYear} onReset={() => { setNames([]); setYear(null); }} onApply={() => onApply(names, year)} onCancel={onCancel} />;
}
