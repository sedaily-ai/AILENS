"""8컷·OpenAI는 계속 중지한다. 예산 관리 대상인 한 장 카드 경로만 허용한다."""
import os

MESSAGE = "웹툰 생성과 OpenAI 호출이 중지되었습니다. 재시도하거나 다른 모델로 전환하지 마세요."


class GenerationPaused(RuntimeError):
    """재시도 대상이 아닌 운영 중지."""


def require_generation_enabled():
    # 재개는 호출 예산과 폴백을 검토한 뒤 코드 리뷰로만 진행한다.
    raise GenerationPaused(MESSAGE)


def require_publication_ready():
    """배치와 직접 발행 모두 동일한 설정을 요구한다. 모델별 사전 차감은 generation_budget에서 수행한다."""
    if (os.getenv("VIDEO_MODE") != "quiz" or os.getenv("PODCAST_GOOGLE_TTS_ENABLED") != "1"
            or not os.getenv("LENS_BUDGET_BUCKET", "").strip()):
        raise GenerationPaused("한 장 경제 발행에 필요한 퀴즈·팟캐스트·공유 예산 설정을 확인하세요.")
