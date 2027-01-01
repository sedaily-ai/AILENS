export const FORMATS = [
  { label: '레터', key: 'letter' as const, name: '읽기', icon: 'book-outline' as const },
  { label: '웹툰', key: 'webtoon' as const, name: '웹툰', icon: 'images-outline' as const },
  { label: '팟캐스트', key: 'podcast' as const, name: '팟캐스트', icon: 'headset-outline' as const },
  { label: '영상', key: 'video' as const, name: '영상', icon: 'videocam-outline' as const },
];

// 딥링크 번호는 누락된 형식이 있어도 고정한다.
export function articleFormats(items: readonly { label: string; images?: readonly unknown[] | null }[]) {
  return FORMATS.flatMap((format, index) => {
    const item = items.find(entry => entry.label === format.label);
    if (!item) return [];
    let name = format.name;
    if (format.key === 'webtoon') {
      if (!item.images?.length) name = '카드·웹툰';
      else if (item.images.length === 1) name = '카드뉴스';
    }
    return [{ ...format, index, name }];
  });
}
