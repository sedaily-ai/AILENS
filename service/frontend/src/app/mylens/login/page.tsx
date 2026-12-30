import Image from 'next/image';
import { LIVING_HOME } from '@/shared/constants/living';
import { getAccountStatus } from '@/features/living-economy/server/feeds';
import LoginForm from '@/features/living-economy/account/LoginForm';
import styles from '@/features/living-economy/account/login.module.css';

export const metadata = { robots: { index: false, follow: false }, title: '로그인 | MY LENS · 서울경제' };
export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const [{ mode }, status] = await Promise.all([searchParams, getAccountStatus()]);
  return (
    <main className={styles.page}>
      <div className={styles.art}>
        <a href={LIVING_HOME} className={styles.logo} aria-label="MY LENS 홈">
          <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true">
            <rect width="48" height="48" rx="14" fill="#0D2B40" />
            <path d="M23 28L42 36L30 35L38 42L19 32Z" fill="#23B8AF" />
            <path d="M14 17C18 14 24 16 27 21L34 30C29 35 20 36 14 31C9 27 9 21 14 17Z" fill="#F5FFFC" />
            <path d="M11 23C10 17 15 13 20 14C24 14 27 18 27 22L22 26L16 23Z" fill="#267E91" />
            <path d="M19 24C23 14 30 9 41 7C39 17 34 24 25 28L20 28Z" fill="#47E0C3" />
            <path d="M22 26C30 23 35 17 41 7C40 20 35 28 27 30Z" fill="#13A59E" />
            <path d="M12 20L5 23L13 25Z" fill="#FFC66B" />
            <circle cx="16" cy="19.5" r="1.8" fill="#fff" />
          </svg>
          MY LENS
        </a>
        <p className={styles.tagline}>
          내게 꼭 맞는
          <br />
          <strong>오늘의 경제 브리핑</strong>
        </p>
        <div className={styles.city} aria-hidden="true" />
        <Image
          unoptimized
          className={styles.bird}
          src="/mylens/images/kkachi-hero.webp"
          alt=""
          width="960"
          height="640"
          fetchPriority="high"
        />
      </div>
      <section className={styles.panel} aria-labelledby="login-title">
        <a className={styles.home} href={LIVING_HOME}>
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 12H4m7-7-7 7 7 7" />
          </svg>
          홈으로
        </a>
        <LoginForm
          initialMode={mode === 'signup' ? 'signup' : 'login'}
          access={status?.available && status.custom ? 'live' : 'unavailable'}
        />
        <footer>© 서울경제신문</footer>
      </section>
    </main>
  );
}
