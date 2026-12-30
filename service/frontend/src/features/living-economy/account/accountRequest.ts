// 계정 쿠키는 기존 발급 호스트에만 보낸다. 로컬 미리보기에서는 운영 계정에 접근하지 않는다.
export function accountRequest(path: string, options: RequestInit = {}) {
  if (location.origin !== 'https://ailens.sedaily.ai') {
    return Promise.resolve(Response.json({ available: false }, { status: 503 }));
  }
  if (
    !/^\/api\/(?:auth\/(?:status|logout|cognito)|me(?:\/(?:notify|migrate|conditions(?:\/[A-Za-z]+)?))?)$/.test(
      path,
    )
  ) {
    return Promise.reject(new Error('지원하지 않는 계정 경로'));
  }
  return fetch('https://my.sedaily.ai' + path, {
    ...options,
    cache: 'no-store',
    credentials: 'include',
    redirect: 'error',
    referrerPolicy: 'strict-origin',
  });
}
