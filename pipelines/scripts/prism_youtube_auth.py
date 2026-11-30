#!/usr/bin/env python3
"""PRISM 유튜브 채널 연결(1회) — 채널 관리자가 업로드 권한에 동의하고 refresh token을 받는다(2026-10-22).

준비(구글 클라우드 콘솔, 채널 관리자 계정):
  1. 프로젝트에서 YouTube Data API v3 사용 설정
  2. OAuth 동의 화면 구성 → 사용자 인증 정보 → OAuth 클라이언트 ID(유형: 데스크톱 앱) 생성
  3. 클라이언트 ID·보안 비밀번호를 아래 명령에 넣는다

사용(아무 PC에서, 브라우저가 열린다 — 채널 관리자 계정으로 로그인해 "허용"):
  python3 scripts/prism_youtube_auth.py --client-id <ID> --client-secret <SECRET> [--privacy public|unlisted|private]
  # 이미 연결된 채널의 권한만 다시 받을 때(시크릿의 클라이언트 ID를 쓰고 refresh_token만 바꿔 저장):
  AWS_PROFILE=yeonggwang python3 scripts/prism_youtube_auth.py --update-secret

끝나면 Secrets Manager ai-labs/prism-youtube 에 넣을 JSON을 출력한다(이 스크립트는 AWS에 쓰지 않는다).
권한 범위는 업로드(youtube.upload), 재생목록·댓글·자막 관리(youtube.force-ssl), 분석 읽기(yt-analytics.readonly). 표준 라이브러리만 쓴다.
시크릿에 "playlists"가 이미 있으면 새 JSON에도 그대로 옮겨 넣는다(빠지면 재생목록에 넣지 않는다).
"""
import argparse
import http.server
import json
import secrets
import urllib.parse
import urllib.request
import webbrowser

_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
_TOKEN_URL = "https://oauth2.googleapis.com/token"
# 2026-11-30: 유형별 재생목록에 넣으려고 youtube.force-ssl 추가(youtube.upload만으로는 playlistItems.insert가 403).
# 같은 날 노출·클릭률·유입 경로를 읽으려고 yt-analytics.readonly 추가(읽기 전용). 구글 클라우드에서 YouTube Analytics API도 사용 설정해야 한다.
_SCOPE = " ".join([
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.force-ssl",
    "https://www.googleapis.com/auth/yt-analytics.readonly",
])


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--client-id")
    parser.add_argument("--client-secret")
    parser.add_argument("--privacy", default="public", choices=["public", "unlisted", "private"])
    parser.add_argument("--port", type=int, default=0, help="동의 결과를 받을 포트(기본: 빈 포트 자동)")
    parser.add_argument("--update-secret", action="store_true",
                        help="시크릿 ai-labs/prism-youtube 의 클라이언트 ID로 동의받고 refresh_token만 바꿔 저장(playlists 등 다른 값 유지)")
    args = parser.parse_args()
    current: dict = {}
    if args.update_secret:
        import boto3  # 이 옵션일 때만 AWS를 쓴다
        sm = boto3.client("secretsmanager", region_name="us-east-1")
        current = json.loads(sm.get_secret_value(SecretId="ai-labs/prism-youtube")["SecretString"])
        args.client_id, args.client_secret = current["client_id"], current["client_secret"]
    if not (args.client_id and args.client_secret):
        raise SystemExit("--client-id/--client-secret 또는 --update-secret 이 필요합니다")

    state = secrets.token_urlsafe(16)
    received: dict = {}

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802 — http.server 규약
            query = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            received.update({k: v[0] for k, v in query.items()})
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write("연결 완료 — 이 창을 닫고 터미널을 확인하세요.".encode("utf-8"))

        def log_message(self, *_):  # 요청 로그 숨김
            pass

    # 받을 포트를 먼저 연 뒤 브라우저를 연다. 기본(0)은 빈 포트를 고른다 — 데스크톱 앱 클라이언트는 127.0.0.1의
    # 어느 포트든 받는다. 2026-11-30 8765를 다른 프로그램이 쓰고 있어 "Address already in use"로 멈췄다.
    with http.server.HTTPServer(("127.0.0.1", args.port), Handler) as server:
        redirect_uri = f"http://127.0.0.1:{server.server_address[1]}"
        url = _AUTH_URL + "?" + urllib.parse.urlencode({
            "client_id": args.client_id, "redirect_uri": redirect_uri, "response_type": "code",
            "scope": _SCOPE, "access_type": "offline", "prompt": "consent", "state": state,
        })
        print("브라우저에서 채널 관리자 계정으로 로그인해 허용해 주세요. 창이 안 열리면 아래 주소를 여세요:\n" + url)
        webbrowser.open(url)
        while "code" not in received and "error" not in received:
            server.handle_request()

    if received.get("error") or received.get("state") != state:
        raise SystemExit(f"동의 실패: {received.get('error') or 'state 불일치'}")
    data = urllib.parse.urlencode({
        "code": received["code"], "client_id": args.client_id, "client_secret": args.client_secret,
        "redirect_uri": redirect_uri, "grant_type": "authorization_code",
    }).encode()
    with urllib.request.urlopen(urllib.request.Request(_TOKEN_URL, data=data, method="POST"), timeout=30) as res:
        token = json.loads(res.read())
    if not token.get("refresh_token"):
        raise SystemExit("refresh_token을 받지 못했습니다 — 구글 계정 '타사 액세스'에서 이 앱 권한을 지운 뒤 다시 실행하세요.")
    if args.update_secret:
        sm.put_secret_value(SecretId="ai-labs/prism-youtube",
                            SecretString=json.dumps({**current, "refresh_token": token["refresh_token"]}, ensure_ascii=False))
        print("\n시크릿 ai-labs/prism-youtube 의 refresh_token을 바꿨습니다(다른 값은 그대로).")
        return
    print("\nSecrets Manager ai-labs/prism-youtube 에 아래 JSON을 저장하세요(채팅·문서에 붙여넣지 마세요):")
    print(json.dumps({
        "client_id": args.client_id, "client_secret": args.client_secret,
        "refresh_token": token["refresh_token"], "privacy_status": args.privacy,
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
