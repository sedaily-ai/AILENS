type Day = [string, [number, number] | string];

export function recentWindow(data: unknown): Day[] {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
  const rows = Object.entries(data);
  if (rows.length !== 14) return [];
  let last = 0;
  for (const [d, value] of rows) {
    if (!/^\d{8}$/.test(d)) return [];
    const iso = d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6);
    const t = Date.parse(iso);
    if (
      !Number.isFinite(t) ||
      new Date(t).toISOString().slice(0, 10) !== iso ||
      (last && t - last !== 86400000)
    )
      return [];
    last = t;
    if (Array.isArray(value)) {
      if (value.length !== 2 || !value.every(Number.isSafeInteger) || value[0] <= 0 || value[1] < value[0])
        return [];
    } else if (!['방어 기록 없음', '가격 제외', '해당 조건 없음'].includes(value)) return [];
  }
  return rows as Day[];
}

// 수집 서비스에서 선별한 기사 중 서울경제 공개 기사만 링크한다.
export function fishStory(story: unknown) {
  if (
    !story ||
    typeof story !== 'object' ||
    !('title' in story) ||
    !('href' in story) ||
    typeof story.title !== 'string' ||
    typeof story.href !== 'string'
  )
    return null;
  try {
    const url = new URL(story.href);
    if (
      url.protocol !== 'https:' ||
      !['sedaily.com', 'www.sedaily.com', 'm.sedaily.com'].includes(url.hostname) ||
      url.username ||
      url.password ||
      url.port ||
      url.pathname === '/'
    )
      return null;
    return { title: story.title, href: url.href };
  } catch {
    return null;
  }
}
