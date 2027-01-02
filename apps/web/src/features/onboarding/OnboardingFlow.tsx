'use client';

/**
 * /start — 질문 2개 + 결과 온보딩.
 *   1) 상황("뉴스, 주로 언제 보게 되나요?") — 누르면 바로 다음
 *   2) 인지 유형("그때 무엇이 먼저 보이나요?" 숫자·글·그림·소리) — 누르면 바로 결과
 *   3) 내 유형 결과 + 그 자리에서 오늘 기사 바로 체험
 * 구독·관심분야는 온보딩에서 묻지 않는다.
 *
 * 주의: `/onboarding` 라우트(`app/(auth)/onboarding/OnboardingClient.tsx`)는 서비스 소개용 정적 스크롤 랜딩이며 이 흐름과 별개의 화면이다.
 */
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fetchLensPosts, fetchLensBySlug, type CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { saveFormat, saveChoice, markOnboardingCompleted } from '@/shared/lib/onboardingStorage';
import { MomentStep } from './components/MomentStep';
import { MomentResult } from './components/MomentResult';
import { GLANCES, MOMENTS, resolveFormat, type Glance, type Moment } from './lib/moments';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import { GlanceStep } from './components/GlanceStep';
import { pickTopArticle } from '@/shared/lib/content/topArticle';
import { getVoterId } from '@/shared/lib/device/voterId';
import { fetchOnboardingDistribution, recordOnboardingChoice } from '@/shared/lib/api/onboardingApi';
import { toShares, type Shares } from './lib/distribution';

export function OnboardingFlow() {
  const router = useRouter();
  const [moment, setMoment] = useState<Moment | null>(null);
  const [glance, setGlance] = useState<Glance | null>(null);
  const [formatIndex, setFormatIndex] = useState(0);
  const [lens, setLens] = useState<CmsLens | null>(null);
  const [shares, setShares] = useState<Shares | null>(null);

  // 결과 화면의 미리보기용 — 목록에서 오늘의 1면을 고른 뒤 단건 조회(목록 API는 축약판이라 headline만 필요해도 단건이 안전하다).
  useEffect(() => {
    let cancelled = false;
    fetchLensPosts(100).then((posts) => {
      const top = pickTopArticle(posts);
      if (!top) return;
      fetchLensBySlug(top.id).then((full) => {
        if (!cancelled) setLens(full);
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // 두 번째 질문에 답함 — 결과 계산·저장·집계. 홈 투표판에서 두 질문을 모두 고르고 들어온 경우(?m=&g=)에도 같은 처리를 한다.
  const chooseGlance = (m: Moment, g: Glance) => {
      const r = resolveFormat(m, g);
      setGlance(g);
      setFormatIndex(r.formatIndex);
      saveFormat(r.formatIndex);
      saveChoice({ moment: m.id, glance: g.id }); // 홈이 다음 방문부터 내 유형 카드·형식으로 열리게 한다.
      markOnboardingCompleted(); // 두 질문에 답했으면 온보딩은 끝난 것 — 결과 화면에서 바로 체험한다.
      trackEvent('onboarding_result', { moment: m.id, glance: g.id, format: r.formatIndex, adjusted: r.reason !== null });
      // 선택을 집계에 더하고 그 결과로 분포 카드를 채운다. 기기 식별자를 못 만들면 저장 없이 분포만 본다.
      setShares(null);
      const voterId = getVoterId();
      (voterId ? recordOnboardingChoice(voterId, m.id, g.id) : fetchOnboardingDistribution()).then((d) => setShares(toShares(d)));
  };

  // 홈 투표판(MomentPicker)에서 들어오면 ?m=장면 id로 첫 질문을 건너뛰고, ?g=까지 있으면 바로 결과를 보여 준다.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const picked = MOMENTS.find((x) => x.id === q.get('m'));
    const pickedG = GLANCES.find((x) => x.id === q.get('g'));
    if (!picked) return;
    void Promise.resolve().then(() => {
      setMoment(picked);
      if (pickedG) chooseGlance(picked, pickedG);
    });
  }, []);

  // "나중에 할게요" — 온보딩을 그만두고 홈으로. 다시 안 뜨게 완료로 기록하되, 홈 헤더 링크로 언제든 다시 올 수 있다.
  const exitToHome = () => {
    markOnboardingCompleted();
    router.push('/');
  };

  if (!moment) {
    return <MomentStep onSelect={setMoment} onSkip={exitToHome} />;
  }

  if (!glance) {
    return (
      <GlanceStep
        moment={moment}
        onSelect={(g) => chooseGlance(moment, g)}
        onBack={() => setMoment(null)}
        onSkip={exitToHome}
      />
    );
  }

  return (
    <MomentResult
      moment={moment}
      glance={glance}
      resolved={resolveFormat(moment, glance)}
      formatIndex={formatIndex}
      lens={lens}
      shares={shares}
      onChangeFormat={(i) => {
        setFormatIndex(i);
        saveFormat(i);
      }}
      onBack={() => setGlance(null)}
      onOpen={(href) => {
        markOnboardingCompleted();
        router.push(href);
      }}
      onHome={exitToHome}
    />
  );
}
