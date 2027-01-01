// Backend admin API response shapes (verified from backend/admin/routes/*.py).

export interface LoginResponse {
  token: string;
  expires_at: string;
}

export type RuleState = "ENABLED" | "DISABLED" | "UNKNOWN";

export type CronPreset =
  | "5m"
  | "30m"
  | "1h"
  | "3h"
  | "6h"
  | "12h"
  | "daily-22kst"
  | "daily-04kst"
  | "custom";

export interface DriverRule {
  name: string;
  state: RuleState;
  schedule: string;
  preset: CronPreset;
}

export interface DriversResponse {
  rules: DriverRule[];
  feature_flags: Record<string, boolean>;
  thresholds: Record<string, number>;
}

export interface PromptListItem {
  id: string;
  active_version: number;
  updated_at: string;
}

export interface PromptHistoryEntry {
  version: number;
  created_at: string;
  actor: string;
  /** 2026-09-26 추가, 사용자 요청 — "버전 저장... 사용자가 직접 버전
   *  네이밍을 입력하고 저장할 수 있도록": 프롬프트 실험 챗랩이 발행한
   *  버전만 있을 수 있다(sections JSONB 안에 저장 — 새 컬럼 없이). 그
   *  이전 버전·이름을 안 넣고 저장한 버전은 null. */
  label?: string | null;
}

export interface PromptDetail {
  id: string;
  active_content: string;
  active_version: number;
  history: PromptHistoryEntry[];
  /** 섹션 편집기(PromptDrawer)가 저장한 구조. 옛 버전·평문 저장에는 없다.
   *  신뢰할 수 없는 경계값이라 unknown 으로 두고 lib/prompt.ts 가 검증한다. */
  sections?: unknown;
}

/** 프롬프트 실험 챗랩 우측 패널 전용 — 설명/지침/파일 개별 저장(2026-09-15).
 *  PromptDetail(발행된 프로덕션 프롬프트 버전 스냅샷)과는 별개 저장소. */
export interface PromptLabFile {
  id: number;
  name: string;
  size: number;
  updated_at: string | null;
}

export interface PromptLabDoc {
  description: string;
  instructions: string;
  files: PromptLabFile[];
}

/** 프롬프트 실험 챗랩이 발행한 버전의 sections 구조(2026-09-26 추가) —
 *  PromptDetail.sections(PromptDrawer 전용, {content: PromptSection} 모양)와
 *  같은 DB 컬럼을 쓰지만 이 챗랩이 발행한 버전만 이 모양이다. "kind"로
 *  구분한다 — 둘 다 unknown 경계값이라 lib/prompt.ts::isPromptLabSections
 *  같은 검증기를 거쳐야 신뢰할 수 있다. 테스트 카드의 "생성 프롬프트 —
 *  사용된 버전" 토글이 프로덕션 패널(PromptSectionsPanel)과 동일한
 *  구조로 그 버전의 설명/지침/파일을 읽기 전용으로 보여줄 때 쓴다. */
export interface PromptLabSections {
  kind: "prompt_lab";
  /** 2026-09-26 추가 — 사용자가 "버전 저장" 시 붙인 별명(선택). 버전
   *  번호(v17 등) 자체는 그대로 자동 증가라 충돌 걱정 없이 라벨만
   *  자유롭게 붙인다. */
  label?: string;
  description: string;
  instructions: string;
  files: { name: string; content: string }[];
}

export interface PromptVersionDetail {
  version: number;
  content: string;
  created_at: string | null;
  /** 옛 버전(이 구조 도입 전 발행)에는 없다 — content로 폴백. */
  sections?: unknown;
}

/** 프롬프트 실험 챗랩 좌측 사이드바 — 대화 스레드/메시지(2026-09-15).
 *  PromptLabDoc과도 별개 저장소 — 순수 대화 기록만 담는다. */
export interface ChatThreadSummary {
  id: number;
  title: string;
  /** 2026-09-26 신설 — 대화당 이모지 태그 1개(없으면 null). */
  tag: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface ChatThreadMessage {
  id: number;
  role: "user" | "assistant";
  created_at: string | null;
  text?: string;
  step1?: unknown;
  storyboard?: { coreQuestion: string; cuts: unknown[] };
  /** testId(2026-09-26 추가) — 웹툰 "테스트 N" 카드 여러 개가 각자 독립된
   *  8컷 세트를 가지면서, 컷 번호(1~8)만으론 어느 테스트 것인지 구분이
   *  안 된다(WebtoonCutGenerator.tsx 모듈 docstring 참고). 구버전에 저장된
   *  메시지는 이 필드가 없다 — PromptChatLab.tsx가 복원 시 첫 번째
   *  테스트로 묶는다. */
  imagePreview?: { cut: number; imageUrl: string; model?: string; testId?: string; caption?: string; textCaption?: boolean };
  /** storyboard 메시지에만 딸려온다 — 화면 표시용 storyboard 필드는
   *  요약본이라, 컷 이미지 재요청까지 이어가려면 원본 전체 cuts가
   *  따로 필요하다(WebtoonStoryboardCut[]). */
  fullCuts?: WebtoonStoryboardCut[];
  /** 팟캐스트 "성우 미리듣기" 카드 결과물(2026-09-24) —
   *  useChatLabThread.ts::persistArtifact가 저장, VoicePreviewGenerator.tsx가
   *  복원. imagePreview와 같은 이유로 채팅 말풍선용이 아니라 사이드
   *  패널 전용 데이터(persistArtifact는 로컬 messages를 안 건드리므로
   *  이 필드가 실제로 채팅 화면에 렌더되는 일은 없다). */
  audioPreview?: {
    provider: "polly" | "elevenlabs" | "google";
    voiceId?: string;
    modelId?: string;
    voiceSettings?: { stability: number; similarity_boost: number; style: number; use_speaker_boost: boolean; speed: number };
    pollySettings?: { voice: string; engine: string; rate?: string; volume?: string };
    audioUrl: string;
    summary: string;
    text: string;
  };
  /** 영상 "성우+영상 생성" 카드 결과물(2026-09-24) — audioPreview와 같은
   *  이유·구조. 완료(done)·실패(error)한 렌더만 저장한다(진행 중 상태는
   *  VideoCardGenerator.tsx의 localStorage가 같은 브라우저 한정으로
   *  이미 커버). */
  videoPreview?: {
    input: string;
    /** google(2026-10-22)이면 voiceId가 Google 성우 이름이다. */
    provider: "polly" | "elevenlabs" | "google";
    voiceId?: string;
    modelId?: string;
    voiceSettings?: { stability: number; similarity_boost: number; style: number; use_speaker_boost: boolean; speed: number };
    pollySettings?: { voice: string; engine: string; rate?: string; volume?: string };
    format?: string;
    voiceSummary?: string | null;
    audioUrl?: string | null;
    jobId?: string | null;
    videoUrl?: string | null;
    thumbUrl?: string | null;
    renderStatus: "done" | "error";
    renderError?: string | null;
  };
}

export interface ChatThreadDetail extends ChatThreadSummary {
  messages: ChatThreadMessage[];
}

export interface PromptLabFileContent {
  id: number;
  name: string;
  content: string;
}

export interface CostEntry {
  input_tokens?: number;
  output_tokens?: number;
  cost_usd: number;
}

export interface CostResponse {
  by_lambda: Record<string, Record<string, CostEntry>>;
  total_7d_usd: number;
  note: string;
}

/* 홈 "사용자 데이터 분석" — admin/backend/routes/analytics.py 응답 (2026-11-12).
   비율은 % 숫자(예: 4.0 = 4%), 분모가 0이면 null. */
export interface AnalyticsSpan {
  from: string;
  to: string;
}

export interface AnalyticsEngagement {
  sessions: number;
  users: number;
  median_engaged_sec: number | null;
  pages_per_session: number | null;
  article_reads: number;
  read_to_end_rate: number | null;
  article_sessions: number;
  multi_article_rate: number | null;
  returning_users: number;
  returning_rate: number | null;
}

export interface AnalyticsRetention {
  new_users: number;
  returned_7d: number;
  rate: number | null;
}

export interface AnalyticsArticle {
  path: string;
  title: string;
  reads: number;
  read_to_end_rate: number | null;
  median_engaged_sec: number | null;
}

export interface AnalyticsSource {
  label: string;
  source: string | null;
  medium: string | null;
  users: number;
  multi_day_rate: number | null;
}

export interface AnalyticsWebtoon {
  variant: string;
  starts: number;
  completes: number;
  rate: number | null;
}

export interface AnalyticsSummary {
  as_of: string;
  generated_at: string;
  internal_filter_since: string;
  low_sample: number;
  windows: {
    cur: AnalyticsSpan;
    prev: AnalyticsSpan;
    retention_cur: AnalyticsSpan;
    retention_prev: AnalyticsSpan;
    month: AnalyticsSpan;
  };
  engagement: { cur: AnalyticsEngagement | null; prev: AnalyticsEngagement | null };
  retention: { cur: AnalyticsRetention | null; prev: AnalyticsRetention | null };
  articles: { top: AnalyticsArticle[]; bottom: AnalyticsArticle[]; count: number; min_reads: number };
  sources: AnalyticsSource[];
  webtoon: AnalyticsWebtoon[];
  /* 세부 분석(최근 30일) */
  breakdowns: {
    section: AnalyticsBreakdownRow[];
    source: AnalyticsBreakdownRow[];
    age: AnalyticsBreakdownRow[];
    device: AnalyticsBreakdownRow[];
  };
  landing: AnalyticsLandingRow[];
  hourly: number[]; // 0~23시(한국 시간) 방문 시작 수
  features: { total_sessions: number; items: { k: string; sessions: number; rate: number | null }[] };
  polls?: AnalyticsPollDay[] | null; // 날짜별 독자 투표. null이면 불러오지 못함
}

/* null은 "기록이 없어 모름"이고 0과 다르다. */
export interface AnalyticsPollDay {
  date: string;
  views: number | null;
  voters: number | null;
  home: number | null;
  article: number | null;
  saved: number | null; // 투표 표에 남은 수(마지막 투표일 기준, 직원 포함)
  top: { title: string; voters: number }[];
  top_from: "visits" | "saved";
  staff_excluded: boolean;
}

export interface AnalyticsBreakdownRow {
  k: string;
  reads: number;
  read_to_end_rate: number | null;
  median_engaged_sec: number | null;
}

export interface AnalyticsLandingRow {
  k: string;
  sessions: number;
  one_page_rate: number | null;
  pages_per_session: number | null;
}

export interface AuditEntry {
  ts: string;
  action: string;
  detail?: Record<string, unknown> | null;
  actor?: string | null;
  session?: string | null;
  source_ip?: string | null;
}

export interface AuditResponse {
  audits: AuditEntry[];
  count: number;
}

export interface NewsletterSubscriber {
  email: string; // masked (e.g., t****2@naver.com)
  status: string | null;
  created_at: string | null;
}

// --- CMS posts (backend/admin/routes/posts.py 와 1:1) ---

// trend_card 채널은 2026-08-17 폐기(admin/backend/routes/posts.py,
// service/backend cms_posts_public.py 둘 다 _VALID_CHANNELS에서 제거) —
// "요즘 화제의 경제 이슈" 홈 섹션을 "이슈 톡톡"에 흡수 통합하면서, 실사용
// 데이터 0건이던 이 채널도 함께 정리했다.
export type CmsChannel = "letters" | "paper" | "feed" | "webtoon" | "video" | "lens" | "home_player";
// "용어 해설"/"이슈 톡톡" — 오늘의 이슈/깊은 이야기와 같은 방식의 분류
// (2026-08-12, 이슈 톡톡을 별도 채널에서 되돌렸다가 삭제 후 다시 부활).
// "trend"(딥다이브)는 2026-08-17 제거 — 이슈 톡톡에 흡수 통합.
export type CmsCardSection = "column" | "glossary" | "issue_talk";
export type CmsStatus = "draft" | "published" | "archived";

// 경제 버티컬 카테고리(2026-08-17) — 발행된 51건을 실제로 다시 읽고 분류하며
// 확정. 처음엔 "글로벌"이었다가 "그거 금융 아닌가요?" 피드백으로 축 정리를
// 고민했는데, 서울경제 영문사이트(Markets/Property/Finance/Business/
// Technology/International)도 International을 금융·마켓과 별도 섹션으로
// 두고 있어(실제 신문사들의 일반적 관행 — 외신 소재면 국제, 국내 영향이
// 중심이면 금융/마켓/산업) "국제"로 이름만 맞추고 유지하기로 확정. 정치/
// 사회/문화/스포츠는 뺐다 — 지금 발행 콘텐츠가 100% 경제/비즈니스라 그
// 탭들은 계속 비어있게 된다(뉴닉·서울경제 전체 구조를 그대로 못 가져오는
// 이유).
//
// 2026-09-11 — "재테크"(서울경제 본지엔 없던 섹션, 개인 관점 리라이팅
// 차별점으로 신설했었음) 제거. 원문 뉴스 최상위 카테고리 어디에도
// "재테크"에 대응하는 태그가 없어 자동 파이프라인이 분류할 방법이
// 사실상 없었고, service/frontend의 /investing이 처음부터 계속 0건
// 이었다(사용자 신고로 발견) — 하위 태그 기반 보조 매칭도 실측 하루
// 1건 수준이라 카테고리 자체를 없앴다.
// 2026-10-09 분류 개편: 대분류 9개(시그널·부동산·경제·금융·산업·정치·사회·국제·문화). 증시는 시그널로 통합, 금융·정책은 금융으로 이름이 바뀌었다.
// service/frontend/src/shared/constants/econCategories.ts, pipelines/common/taxonomy.py, service/lens-cms-api/admin_posts_repo.py와 같은 값이다(의도적 복제, docs/product/분류체계/README.md).
export const ECON_CATEGORIES = ["시그널", "부동산", "경제", "금융", "산업", "정치", "사회", "국제", "문화"] as const;
export type EconCategory = (typeof ECON_CATEGORIES)[number];

// 웹툰 전용 카테고리 — 2026-08-21에 "경제/금융/기업/정치/사회/국제/문화" 7개로
// 독립시켰다가, 같은 날 사용자가 "경제 레터(ECON_CATEGORIES)와 같은 라벨
// 세트로 통일해 달라"고 확정을 뒤집어 ECON_CATEGORIES와 동일한 세트로
// 되돌렸다("재테크" 제거도 2026-09-11 같이 반영). 값은 서로 같지만 타입을
// 분리해 둔 이유는 이후 웹툰만 다른 카테고리가 필요해지면 이 한 곳만
// 바꾸면 되게 하기 위해서다.
export const WEBTOON_CATEGORIES = ECON_CATEGORIES;
export type WebtoonCategory = (typeof WEBTOON_CATEGORIES)[number];

export interface CmsKeyword {
  term: string;
  explain: string;
}

export interface CmsImage {
  url: string;
  caption?: string;
}

export interface CmsPostBody {
  my_lens_card?: string;
  body: string[];
  // 리치텍스트 에디터(Tiptap) 결과물. 있으면 렌더러가 이걸 우선하고 body[] 는
  // 무시한다 — AI 레터(daily_letters)는 여전히 body[] + 마커 방식이라 이 필드가
  // 비어있고, CMS 수동 글(cms_posts)만 여기 채운다.
  body_html?: string;
  key_points: string[];
  keywords: CmsKeyword[];
  images: CmsImage[];
  // 레거시 필드 — "분류"(이슈 톡톡/인사이트/용어해설) 축은 2026-08-19
  // 카테고리로 완전히 대체됐다. 관리자 UI 어디서도 더 이상 쓰거나 읽지
  // 않는다. 과거 발행 글에 남아있는 값을 깨뜨리지 않으려고 타입만 유지.
  section?: CmsCardSection;
  category?: string;
  // channels: ["video"] 글만 씀 — YouTube 등 외부 임베드 URL 원문 그대로.
  video_url?: string;
  // channels: ["lens"] 글만 씀 — "오늘의 이슈, 4가지 시선"(2026-08-12).
  // 하루 한 이슈를 원인/사람/내 일/숫자, 4개 고정 렌즈로 훑는다. 핵심요약은
  // 별도 필드 없이 기존 subtitle(모든 채널 공용 "요약" 필드)을 그대로 쓴다 —
  // lenses는 항상 4개(LENS_LABELS 순서 고정).
  lenses?: CmsLensItem[];
  // channels: ["lens"] 전용 — 텍스트가 박히지 않은 "순수 기사 사진"(2026-08-14).
  // cover_image_url 은 인스타 카드뉴스 완성형 그래픽이라 헤드라인·날짜가 이미
  // 이미지 안에 그려져 있어서, 웹 카드의 사진 칸에 쓰면 텍스트가 중복된다.
  // 이 필드가 채워지면 서비스 프런트가 사진 칸에 이걸 쓴다(없으면 사진 칸을
  // 아예 비운다 — service/frontend pickLensPhoto 참조).
  photo_image_url?: string | null;
  // channels: ["webtoon"] 전용 — 시리즈 제목(2026-08-21). 같은 문자열을 쓴
  // 편들이 하나의 시리즈로 묶인다. 시리즈 마스터 테이블 없이 매 편에 자유
  // 텍스트로 중복 저장하는 가장 얕은 방법 — WebtoonMode.tsx가 기존 시리즈
  // 제목을 datalist로 자동완성해서 오타로 시리즈가 갈라지는 걸 줄인다.
  series_title?: string;
}

export interface CmsLensItem {
  label: string;
  question: string;
  bullets: string[];
  /** "레터" 포맷 전용 — 실제 문단 산문(2026-08-19). 비어있으면 서비스
   *  프런트가 question+bullets로 폴백한다(LensViewClient.tsx). */
  paragraphs?: string[];
  /** "웹툰" 포맷 전용(2026-08-19) — 컷(이미지+캡션) 목록. WebtoonMode.tsx의
   *  WebtoonPanelsEditor와 같은 컴포넌트를 재사용하되, 저장 위치는 이 슬롯
   *  (channels:["webtoon"] 글의 body_inline.images와는 별개)이다. */
  images?: CmsImage[];
  /** "영상" 포맷 전용(2026-08-19) — YouTube 등 외부 임베드 URL.
   *  VideoMode.tsx(body.video_url)와 같은 입력 패턴, 저장 위치만 이 슬롯. */
  video_url?: string;
  /** "팟캐스트" 포맷 전용(2026-08-19) — YouTube 등 외부 오디오/영상 링크.
   *  home-player(media_embed_url)와 같은 "제목+링크" 패턴, 저장 위치만
   *  이 슬롯. */
  media_url?: string;
}

export interface CmsPost {
  id: string;
  slug: string;
  status: CmsStatus;
  channels: CmsChannel[];
  publish_date: string;
  editor_id: string | null;
  headline: string;
  subtitle: string | null;
  closing_line: string | null;
  body_inline: CmsPostBody;
  cover_image_url: string;
  /** 원문 기사 URL — 서울경제 원본 취재 기사 링크. SEO/GEO/AEO 신뢰 신호
   * (2026-08-13). 채널 무관하게 채울 수 있다. */
  source_url: string;
  /** 유튜브 등 웹 링크 — 있으면 홈 하단 플레이어가 TTS 대신 이걸 임베드 재생. */
  media_embed_url: string | null;
  /** channels:["home_player"] 항목의 재생 순서(오름차순). 다른 채널은 안 씀. */
  display_order: number | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  /** 2026-09-11 — true면 이 글은 자동 파이프라인이 만든 "4가지 시선" 번들의
   *  한 포맷 슬라이스를 보여주는 것뿐이다(admin_channel='lens', 이 채널의
   *  렌디션만 있어 이 목록/편집 화면에 같이 떴다). 단일 포맷 편집기(웹툰/
   *  영상/홈플레이어)에서 저장하면 서버가 거부한다(body_inline 전체가
   *  이 슬라이스 하나짜리 모양으로 덮여써져 나머지 포맷이 유실되기
   *  때문) — 프론트는 이 값이 true면 편집 자체를 잠그고 "4가지 시선"
   *  편집 화면으로 안내해야 한다. */
  is_lens_bundle?: boolean;
}

/** 생성·수정 payload — 부분 수정이므로 전부 선택적. */
export interface CmsPostInput {
  headline?: string;
  subtitle?: string | null;
  closing_line?: string | null;
  publish_date?: string;
  channels?: CmsChannel[];
  editor_id?: string | null;
  body_inline?: CmsPostBody;
  cover_image_url?: string | null;
  source_url?: string | null;
  media_embed_url?: string | null;
  display_order?: number | null;
}

// --- 용어 퀴즈 (backend/admin/repo/quiz_repo.py 와 1:1) ---
// 레터 안 "퀴즈·투표" 위젯(AiQuizData)과 다르다 — 홈 화면 "오늘의 단어 퀴즈"
// 전용 독립 콘텐츠. options/correctIndex 없이 term/explain만 저장하고, 오답
// 선택지는 공개 화면(WordsPreviewSection.tsx)이 다른 용어 풀에서 그때그때 뽑는다.

export interface Quiz {
  id: string;
  term: string;
  explain: string;
  /** 오답 3개 — 홈 화면에 정답(term)과 섞여 보기로 나간다. 발행하려면 3개 다 채워야 한다. */
  options: string[];
  status: "draft" | "published";
  publish_date: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

/** 생성·수정 payload — 부분 수정이므로 전부 선택적. */
export interface QuizInput {
  term?: string;
  explain?: string;
  options?: string[];
  publish_date?: string | null;
}

export interface PresignResponse {
  upload_url: string;
  public_url: string;
  key: string;
  expires_in: number;
}

// --- AI 레터 편집 (backend/admin/routes/letters.py 와 1:1) ---

export interface AiLetter {
  id: string;
  letter_date: string;
  editor_id: string;
  headline: string;
  subtitle: string | null;
  closing_line: string | null;
  body_inline: { body?: string[]; key_points?: string[] };
  keywords: CmsKeyword[];
  mode: string;
  created_at: string;
  /** article_id 기반 자동 생성이 안 되는 레터를 위한 수동 업로드 팟캐스트 URL. */
  podcast_audio_url?: string | null;
}

/** 레터 수정 payload — 정체성 필드(editor_id·letter_date)는 없다. */
export interface AiLetterInput {
  headline?: string;
  subtitle?: string | null;
  closing_line?: string | null;
  body_inline?: { body: string[]; key_points: string[] };
  keywords?: CmsKeyword[];
  podcast_audio_url?: string | null;
}

export interface NewsletterStatsResponse {
  subscribers: {
    total: number;
    active: number;
    recent: NewsletterSubscriber[];
  };
  metrics: {
    days: number;
    send: number;
    delivery: number;
    open: number;
    click: number;
    bounce: number;
    complaint: number;
    open_rate: number;
    click_rate: number;
    delivery_rate: number;
  };
}

// --- 웹툰 이미지 실험 (backend/admin/routes/webtoon_lab.py 와 1:1, 2026-09-05) ---
// Bedrock Stable Diffusion 호출이 30초~9분 걸려 API Gateway 통합 타임아웃(30초 고정)을
// 넘길 수 있으므로 동기 응답이 없다 — job 생성(POST generate) 후 상태(GET {job_id})를
// 폴링한다.

export interface WebtoonLabJob {
  job_id: string;
  status: "pending" | "done" | "error";
  image_url: string | null;
  s3_key: string | null;
  error: string | null;
  scene: string | null;
  camera: string | null;
  style: string | null;
  char_female: string | null;
  char_male: string | null;
  scene_reinforce: boolean | null;
  char_reinforce: boolean | null;
  prompt_preview: string | null;
  created_at: string | null;
}

/** 히스토리 항목 — prompt_preview·error는 목록엔 없음(job_id로 상세 조회해야 함). */
export type WebtoonLabHistoryItem = Omit<WebtoonLabJob, "error" | "prompt_preview">;

/** 단계별 생성 (2026-09-18) — admin/backend/routes/webtoon_lab.py "단계별
 *  생성" 섹션과 1:1 대응. "pipeline" 모델의 각 단계(번역/인물/배경/합성/
 *  화풍)를 독립적으로 호출·재시도할 수 있게 한다(사용자 요청 — "단계별로
 *  컨트롤 하고 싶은 니즈가 있어서"). */
export interface WebtoonStageTranslateResult {
  job_id: string;
  subjects: "A" | "B" | "BOTH" | "NONE";
  brief: string;
  character_prompt_a: string;
  character_prompt_b: string;
  background_prompt: string;
  style_prompt: string;
}

export interface WebtoonStageImageResult {
  job_id: string;
  image_url?: string;
  s3_key?: string;
  status?: "pending" | "done" | "error";
}

export type WebtoonStageName = "translate" | "character" | "background" | "composite" | "style";

/** GET /admin/webtoon-lab/stage/history 항목 — 컷별로 지금까지 시도한
 *  모든 단계 호출을 시간 역순으로 보여준다(사용자 요청 — "생성된
 *  이미지들을 볼 수 있어야하고, 버전별로요... 설정한 값들도 투명하게
 *  기록이 히스토리쪽에 남는게 중요"). */
export interface WebtoonStageHistoryItem {
  job_id: string;
  stage: WebtoonStageName;
  cut: number | null;
  status: "pending" | "done" | "error";
  character: "A" | "B" | null;
  prompt: string | null;
  params: Record<string, unknown> | null;
  image_url: string | null;
  s3_key: string | null;
  error: string | null;
  created_at: string | null;
}

/** GPU IP-Adapter 인스턴스 상태(2026-09-14) — "실제 품질" 컷 생성 중 클로즈업
 *  컷(A/B 단독)에서만 실제로 쓰인다. ec2 DescribeInstances의 State.Name 값. */
export interface WebtoonGpuStatus {
  state: "running" | "stopped" | "stopping" | "pending" | "shutting-down" | "terminated";
}

/** 프로덕션 기본 STYLE/FIXED_CHARACTERS/IMAGE_MODEL — 패널 필드를 항상 이
 *  값으로 채운다. image_model(2026-09-20) — 실제 발행 파이프라인이 지금
 *  쓰는 모델 id, webtoonImageModels.ts의 IMAGE_MODELS[].id와 같은 값. */
export interface WebtoonLabDefaults {
  style: string;
  char_female: string;
  char_male: string;
  image_model: string;
  /** 말풍선 얼굴 회피(Rekognition) 사용 여부 — 발행 문서의 ## BUBBLE_DETECT */
  bubble_detect?: boolean;
  /** 웹툰식 말풍선(타원·얇은 선·위쪽 흰 여백) 사용 여부 — 발행 문서의 ## BUBBLE_STYLE */
  bubble_style?: boolean;
}

/** 화풍·인물 참조 이미지(2026-09-16) — routes/webtoon_lab.py::handle_image_assets_get.
 *  키가 아직 없으면(이론상만 — 세 키 다 시딩해둠) null. */
export interface WebtoonImageAssetUrls {
  style_url: string | null;
  char_female_url: string | null;
  char_male_url: string | null;
}

export type WebtoonImageAssetKind = "style" | "char_female" | "char_male";

export interface WebtoonImageAssetPresign {
  upload_url: string;
  key: string;
  expires_in: number;
}

/** 참조 이미지 갤러리(2026-09-16) — routes/webtoon_lab.py::handle_image_assets_gallery.
 *  asset 하나의 업로드 이력, 최신순. active=true인 항목이 지금 실제
 *  생성에 쓰이는 정본과 같은 내용(ETag로 판별, 위 라우트 주석 참고). */
export interface WebtoonImageAssetGalleryItem {
  key: string;
  url: string;
  uploaded_at: string;
  active: boolean;
}

// 웹툰 스토리보드(2026-09-18부터 단일 호출) — 기사 원문 → 스크립트+장면
// 연출을 한 번에 반환한다(routes/webtoon/script.py::build_script_call/
// normalize_cuts, chat_ws.py::_run_article_flow가 실시간 스트리밍으로 부름).
// 컷별 이미지 생성은 이 응답의 image_prompt를 사용자가 WebtoonCutGenerator
// 우측 패널 슬롯에 직접 복붙해 넣는다(자동 채움 아님 — 위 컴포넌트
// docstring 참고).

export interface WebtoonStoryboardDialogueLine {
  speaker: string;
  line: string;
  tone?: string;
  /** CMS 말풍선 편집(2026-10-02) — 사람이 옮긴 위치(이미지 대비 비율 0~1). x=말풍선 가로 중심, y=말풍선 윗변. 없으면 자동 배치. */
  pos?: { x: number; y: number };
  /** 꼬리 끝이 닿을 점(비율). 없으면 화자 위치로 자동. */
  tail?: { x: number; y: number };
}

/** compose_text.compose()가 돌려주는, 실제로 그려진 말풍선의 위치·크기(이미지 대비 비율). */
export interface BubbleLayout {
  x: number;
  y: number;
  w: number;
  h: number;
  tip_x: number;
  tip_y: number;
}

export interface WebtoonStoryboardCut {
  negative_prompt?: string;
  image_seed?: number | null;
  fact_ids?: string[];
  cut_function?: string;
  location_id?: string;
  selected_facts?: { fact_id: string; fact_korean?: string; source_excerpt?: string; importance?: number; certainty?: string }[];
  cut: number;
  narration: string;
  caption: string;
  dialogue: WebtoonStoryboardDialogueLine[];
  /** 이 컷의 배경 이미지 프롬프트 — 컷 카드에서 그대로 복붙해 우측 생성
   *  패널에 붙여넣는 값(2026-09-20 이전엔 camera+scene 2필드였다가 통합,
   *  routes/webtoon/script.py::normalize_cuts 참고). */
  image_prompt: string;
  /** 1단계 산출물 — "실제 품질" 컷 이미지 생성(2026-09-14)에서 compose_text.py가
   *  제목 알약·컷8 마무리 자막을 그리는 데 쓴다. 이전엔 백엔드 cuts.append()가
   *  버리고 있었음(컷 카드 화면엔 표시하지 않음, 생성 요청 시에만 그대로 전달). */
  title?: string;
  title_keyword?: string;
  closing_caption?: string;
}

export interface WebtoonStoryboardResult {
  core_question: string | null;
  characters: Record<string, string> | null;
  cuts: WebtoonStoryboardCut[];
}

// 2026-09-11 — 테스트 실행·스토리보드 테스트를 GPT-4o에서 각 채널의 실제
// 프로덕션 모델(Bedrock Claude — 레터는 Opus 5)로 바꾸면서 비동기(작업+
// 폴링)로 전환했다. 실측 결과 레터(Opus 5)는 max_tokens을 1500까지
// 줄여도 25초에 480자밖에 못 뽑아 API Gateway 30초 벽 안에 동기 응답이
// 불가능했다 — WebtoonLabJob과 같은 job/poll 패턴을 그대로 따른다.

export interface PromptTestJob {
  job_id: string;
  status: "pending" | "done" | "error";
  output: string | null;
  error: string | null;
}

// 선정 실험실 (2026-09-28) — service/lens-cms-api/selection_repo.py의
// _run_to_dict/_article_to_dict와 필드 동일.
export interface SelectionRun {
  id: number;
  run_date: string;
  category: string;
  today_context: string | null;
  candidates_total: number | null;
  excluded_count: number | null;
  excluded_reasons: string[];
  created_at: string | null;
}

export type SelectionVerdict = "ok" | "unclear" | "bad";

export interface SelectionArticle {
  id: number;
  run_id: number;
  key: string;
  title: string;
  category: string | null;
  reason: string | null;
  verdict: SelectionVerdict | null;
  note: string | null;
  scored_by: string | null;
  scored_at: string | null;
}

export interface SelectionRunsDayResponse {
  run_date: string;
  category: string;
  runs: SelectionRun[];
  articles: SelectionArticle[];
}


// 이슈 레터(모아쓰기 레터) — lens-cms-api /admin/issue-letters*. 설계: docs/architecture/lens-erd-src/17-이슈레터-설계.md
export type IssueLetterStatus = "draft" | "in_review" | "published" | "archived";

export interface IssueLetterSummary {
  id: number;
  slug: string;
  issue_no: number | null;
  title: string;
  deck: string;
  status: IssueLetterStatus;
  author_no: string | null;
  reviewer_no: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export type IssueLetterSegment = string | { text: string; href?: string };

export interface IssueLetterDetail extends IssueLetterSummary {
  summary: string[];
  editor_note: string | null;
  /** 사이트 분류 slug (첫 번째가 주 분류) */
  categories: string[];
  category_names: string[];
  /** 주제 태그(주제 사전 항목). 주 주제가 앞에 온다. */
  topics: { slug: string; name: string; kind: string; is_primary: boolean }[];
  /** 작성 에디터 slug. 구독한 에디터가 쓴 레터가 발행되면 그 구독자에게 메일이 간다(비어 있으면 아무에게도 가지 않는다). */
  editors?: string[];
  sections: {
    axis: "news" | "substance" | "other";
    axis_label: string | null;
    heading: string;
    key_line: string;
    paragraphs: IssueLetterSegment[][];
  }[];
  sources: { article_no: string | null; title: string; url: string; axes: string[]; external: boolean }[];
  poll: { kind: string; question: string; options: { key: string; label: string; hint?: string | null }[] } | null;
}

/** 발행 전 점검 결과. note는 원문을 못 읽은 이유. */
export interface PublishPrecheck {
  marks: { format: string; text: string }[];
  overstated: { format: string; output: string; source: string }[];
  note: string | null;
}

export interface IssueLetterDetailResponse {
  letter: IssueLetterDetail;
  /** 서버의 발행 규칙 점검 결과. 비어 있으면 발행 가능. */
  publish_problems: string[];
  /** 강조 기호가 글자 그대로 보일 곳. 알림일 뿐 발행을 막지 않는다. */
  mark_warnings?: string[];
}

/** 빅카인즈 검색 결과(타임머신 API)의 기사 항목. 서울경제 기사만 나오며 original_link 가 없는 기사는 출처로 쓸 수 없다. */
export interface BigKindsArticle {
  news_id: string;
  title: string;
  content?: string;
  byline?: string;
  category?: string;
  original_link: string | null;
  published_at?: string;
}

export interface BigKindsSearchResponse {
  query: string;
  from: string;
  to: string;
  sort_applied: "relevance" | "date";
  articles: BigKindsArticle[];
}

export type CatalogSeries = {
  code: string;
  name: string;
  topic: string;
  source: string;
  cadence: string;
  unit: string;
  points: [string, number, boolean][];
};

export type DataHealth = {
  catalog: {
    series: CatalogSeries[];
    runs: {
      at: string;
      status: "published" | "failed" | "archive_failed";
      sources: { name: string; result: string; count: number | null }[];
    }[];
  } | null;
  batchRead: string | null;
  publication: {
    at: string;
    rows: {
      label: string;
      alias: string | null;
      at: string | null;
      count: number | null;
      calls: number | null;
      result: string;
    }[];
  } | null;
  checked: string;
  liveAt: string | null;
  pipeline: string | null;
  errors: string[];
  feeds: {
    name: string;
    source: string;
    screen: string;
    basis: string | null;
    period?: string | null;
    count: number;
    unit: string;
    collected: string | null;
    issues: string[];
  }[];
  keys: {
    name: string;
    alias: string;
    use: string;
    link: string;
    result?: string;
    owner: string | null;
    expiry: string | null;
    accessed: string | null;
    issues: string[];
  }[];
};
