-- v1.58 (2026-12-21) 캐릭터 챗 에디터 반응 — 에디터별 좋아요와 "대화해 본 사람" 수.
-- 한 사람이 에디터마다 종류(like/chat)별로 한 번만 센다. 식별자는 Cognito sub 의 서버 솔트 해시라 원본 sub 는 저장하지 않는다.
-- 적용: 마스터 계정으로(lens_service_app 에는 DDL 권한 없음). 서버 배포는 이 적용 뒤에 한다.
BEGIN;
CREATE TABLE IF NOT EXISTS editor_reactions (
    editor_id  TEXT        NOT NULL,
    user_hash  TEXT        NOT NULL,
    kind       TEXT        NOT NULL CHECK (kind IN ('like', 'chat')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (editor_id, user_hash, kind)
);
CREATE INDEX IF NOT EXISTS editor_reactions_kind_idx ON editor_reactions (kind, editor_id);
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lens_service_app') THEN
        GRANT SELECT, INSERT, DELETE ON editor_reactions TO lens_service_app;
    ELSE
        RAISE WARNING 'lens_service_app 역할이 없어 editor_reactions 권한을 주지 않았어요. 서비스 역할을 만든 뒤 이 파일을 다시 적용하세요.';
    END IF;
END $$;
COMMIT;
