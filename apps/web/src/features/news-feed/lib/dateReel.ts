/**
 * 슬롯 연출에서 멈출 자리(stop)로부터 offset칸 떨어진 숫자.
 * 도는 동안(offset > 0)은 범위 안을 되풀이하고, 멈춘 뒤 보이는 자리는 다이얼과 같게 범위 밖이면 비운다.
 */
export function reelValue(stop: number, offset: number, min: number, max: number): number | null {
  const v = stop + offset;
  if (offset <= 0) return v < min || v > max ? null : v;
  const size = max - min + 1;
  return min + ((((v - min) % size) + size) % size);
}
