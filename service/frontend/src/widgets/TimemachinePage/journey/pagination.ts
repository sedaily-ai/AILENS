import { SITE_URL } from '@/shared/constants/site';

export function swipe(dx:number,dy:number) {
  return Math.abs(dx)>=55 && Math.abs(dx)>Math.abs(dy)*1.6 ? (dx<0?1:-1) : 0;
}

export function thumbnail(src:string) {
  if (src.startsWith('/api/memory-preview?ref=')) return src+'&thumb=1';
  if (src.startsWith('/timemachine-newspaper/cards/')) src=SITE_URL+src;
  return '/_next/image?url='+encodeURIComponent(src)+'&w=480&q=75';
}
