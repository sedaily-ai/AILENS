/** 저장할 파일 이름. 윈도우에서 쓸 수 없는 글자는 뺀다. */
export function cardFileName({ title, dateISO }: { title: string; dateISO: string }): string {
  const name = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  return ['서울경제', dateISO, name].filter(Boolean).join('_') + '.jpg';
}

/** 카드 그림을 JPG로 저장한다. 원본 WebP는 열지 못하는 프로그램이 있다. */
export async function saveCard(src: string, fileName: string): Promise<void> {
  const response = await fetch(src);
  if (!response.ok) throw new Error('Image unavailable');
  const bitmap = await createImageBitmap(await response.blob());
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .93));
  if (!blob) throw new Error('Image unavailable');
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
