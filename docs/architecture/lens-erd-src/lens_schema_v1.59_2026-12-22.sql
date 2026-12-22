-- v1.59 공개 기사 분류별 페이지. 트랜잭션 블록 밖에서 실행한다.
-- 기존 JSON과 category_id는 수정하지 않는다. cms_category_repo.py의 표현식과 일치해야 한다.
-- 동시 생성 실패 시 pg_index.indisvalid 확인 후 잘못 생성된 새 인덱스만 정리하고 재시도한다.
SET lock_timeout = '3s';
SET statement_timeout = '90s';

CREATE INDEX CONCURRENTLY IF NOT EXISTS publications_topic_time_idx
    ON public.publications (
        (CASE admin_extra #>> '{body_inline,category}'
            WHEN '증시' THEN '시그널'
            WHEN '금융·정책' THEN '금융'
            ELSE left(admin_extra #>> '{body_inline,category}', 64) END),
        published_at DESC, id DESC
    )
    WHERE status = 'published' AND deleted_at IS NULL AND published_at IS NOT NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS publications_topic_sub_time_idx
    ON public.publications (
        (CASE admin_extra #>> '{body_inline,category}'
            WHEN '증시' THEN '시그널'
            WHEN '금융·정책' THEN '금융'
            ELSE left(admin_extra #>> '{body_inline,category}', 64) END),
        (left(admin_extra #>> '{body_inline,subcategory}', 64)),
        published_at DESC, id DESC
    )
    WHERE status = 'published' AND deleted_at IS NULL AND published_at IS NOT NULL;

ANALYZE public.publications;
RESET statement_timeout;
RESET lock_timeout;
