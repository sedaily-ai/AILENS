export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

export function yenLetters(cards: unknown) {
  const data = record(cards);
  const letters = record(data.yen_letters).letters;
  return Array.isArray(letters) ? letters.flatMap(item => {
    const { article, path, title } = record(item);
    if (typeof path !== 'string' || typeof title !== 'string' || typeof article !== 'string' ||
        !/^\/[a-z-]+\/\d{4}\/\d{2}\/\d{2}\/[가-힣A-Za-z0-9-]+$/.test(path)) return [];
    const info = record(record(data.articles)[article]);
    if (info.card !== 'fx-jpy' || info.article_path !== path || record(data.aliases)[path.split('/').pop()!] !== article) return [];
    return [{ path, title, date: path.split('/').slice(2,5).join('.') }];
  }).slice(0, 3) : [];
}
