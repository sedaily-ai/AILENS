import Image from 'next/image';
import Link from 'next/link';
import { Mascot } from '@/features/onboarding';
import s from './HomeBanner.module.css';

/** 홈 영상 옆 배너 — 타임머신의 '서울은 어떻게 변했나'(지도에서 이야기를 고르는 화면)로 간다. */
export function SeoulBanner() {
  return (
    <Link href="/timemachine/topic/cur-seoul" prefetch={false} className={`${s.banner} ${s.joseon}`}>
      <Image src="/mascot/scene-joseon.svg" alt="" fill unoptimized className={s.scene} />
      <span className={s.penguin} aria-hidden><Mascot name="hanbok" height={92} breathe={false} /></span>
      <span className={s.text}>서울은 어떻게 변했나?</span>
    </Link>
  );
}
