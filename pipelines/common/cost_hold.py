"""2026-12-31 비용 중지. 환경변수·관리자 모델 선택으로 해제할 수 없다."""

MESSAGE = "웹툰 생성과 OpenAI 호출이 중지되었습니다. 재시도하거나 다른 모델로 전환하지 마세요."


class GenerationPaused(RuntimeError):
    """재시도 대상이 아닌 운영 중지."""


def require_generation_enabled():
    # 재개는 호출 예산과 폴백을 검토한 뒤 코드 리뷰로만 진행한다.
    raise GenerationPaused(MESSAGE)
