import { useEffect } from 'react';
import { CMS_API_URL } from '@/shared/config/apiClient';

const LOCAL = /^(localhost|127\.0\.0\.1)$/;

/** 이야기를 5초 넘게 펼쳐 두면 읽은 사람으로 센다(하루 한 번은 서버가 가린다). 홈의 '요즘 많이 읽는 이야기'가 이 수로 정해진다. */
export function useStoryRead(id: string | undefined) {
  useEffect(() => {
    // 내 컴퓨터에서 개발하며 연 것이 실제 서비스의 읽은 수에 섞이지 않게 한다.
    if (!id || (LOCAL.test(location.hostname) && !LOCAL.test(new URL(CMS_API_URL).hostname))) return;
    const timer = window.setTimeout(() => {
      fetch(`${CMS_API_URL}/api/v2/posts/stories/${id}/view`, { method: 'POST', keepalive: true }).catch(() => { /* 세지 못해도 읽는 데는 지장이 없다. */ });
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [id]);
}
