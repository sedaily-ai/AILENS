# instagram_seoul_economic — 서울경제 지면 1면 사진 카드 인스타그램 자동 게시

> **이전 중 (2026-12-06~): 이 폴더의 코드는 더 이상 여기서 수정하지 않는다.**
> 서울경제 계열 인스타(서울경제·코주부·어썸머니·경제용)와 직접 올리기 사이트(`insta.sedaily.ai`)는 국문 콘텐츠 AX 저장소
> [`sedaily-ai/AI-contents`](https://github.com/sedaily-ai/AI-contents)의 `backend/pipelines/instagram/seoul-economic`으로 옮겼고,
> 운영 Lambda도 그 저장소의 코드로 배포돼 있다(2026-12-06 확인).
> 이 폴더에는 12/4 14:40~14:56 KST에 들어간 변경(#303 다른 매체 기사 붙여넣기, #304 광고·ⓒ 제거, #305 AI 호출 동시 처리)이 있고,
> 아직 그쪽에 없다. 이식이 끝나면 이 폴더는 삭제한다. 그 전에 고칠 것이 있으면 이 폴더가 아니라 `AI-contents`에서 고친다.
> 경위: `docs/worklog/2026-12/2026-12-06-서울경제-인스타-AI-contents-이전.md`

매일 06·07·08·12·14시 KST엔 서울경제 **지면 1면** 기사, 10·16·19·21시엔 **연예·영화** 기사를 1건씩 인스타그램 `@seoul_economic`에
**사진 1장 + 본문형 캡션**으로 올린다(하루 최대 1면 5건 + 연예 4건). LENS 시험 채널(`../instagram_single/`)과 같은 카드 형식이다.

> **상태(2026-11-26): 게시 권한 연결 완료, AWS 미설치.** "Seoul Economic" 포트폴리오가 "서울경제 LENS"(1277934024536624)에
> `@seoul_economic` 콘텐츠 권한을 파트너 할당했고, 시스템 사용자 `seoul-economic-publisher`에 앱·계정을 배정해
> 토큰을 받았다. 게시 준비(컨테이너 FINISHED)까지 시험함, 실제 게시는 아직 안 함.

## LENS 카드(`instagram_single`)와 다른 점

| | LENS (`@lens.sedaily`) | 서울경제 (`@seoul_economic`) |
|---|---|---|
| 기사 출처 | LENS 공개 API의 1면 탭(07:00 발행 뒤) | **S3 `daily-xml` 직접** — 새벽 6시 게시 가능 |
| 시간 | 09·12·15·18시, 하루 4건 | 06·07·08·12·14시, 하루 5건 |
| 순서 | LENS display_order | 지면 맨 위(TOP) 먼저 → 나머지는 웹 게재 시각 순 |
| 제목 말투 | SNS 썸네일 말투(ㄷㄷ 허용) | 담백한 뉴스 제목체(인터넷 말투 금지) |
| 로고·날짜 | 오른쪽 위 LENS, 제목 위 날짜 | 아래 가운데 S 아이콘 + 서울경제(높이 65px), 날짜 없음 |
| 사진 설명 | 원문 페이지 figcaption | XML `image` 의 caption 속성 |
| 알림 | Slack #03_lens-alarm | 보내지 않음(CloudWatch 로그만) |

같은 점: 1080×1350, 제목 2줄(1줄 흰색·2줄 파란색 (91,141,239)), 글자는 가운데 900px 안,
캡션 형식(도입 → 📌×2 → 마무리 → `사진=출처` → 기사 출처 인용 줄 → AI 해시태그 5~7개).
기사 출처 인용 줄(11/30 요청, 예전 `원문: 서울경제신문`): `📰 남윤정 기자 (2026. 11. 29.). 원 기사 제목. 서울경제, https://www.sedaily.com/article/{번호}` —
기자 여러 명은 `A·B 기자`, 기자 이름이 없으면 `📰 서울경제 (날짜). 제목. URL`, 제목이 ?·!·…로 끝나면 마침표를 겹치지 않는다(`citation()`).

## 기사 고르기

1면 기사는 신문 날짜 **전날 저녁 5시 반~7시 반**(맨 위 기사는 밤 11시 반 전후, 가끔 자정 직후)에 웹에 올라온다
(11/17~26 지면 9일 실측). 그래서 지면 날짜 D의 1면은 `daily-xml/{D-1}.xml`과 `{D}.xml`을 함께 보고
`paper/editingInfo/paperNumber == "1"` 이고 `paper/publishInfo/date == D` 인 기사만 고른다.

- 1면은 하루 4~5건 → 4건뿐인 날은 14시 칸이 비고 아무것도 하지 않는다.
- 일요일·휴간일은 1면 기사가 없어 하루 내내 아무것도 하지 않는다.
- 사진 없는 기사, 가로 500px 미만 사진 기사는 건너뛴다(로그에 남김, 12/1 600→500). 면머리(TOP)는 사진만 있으면 작아도·그래픽이어도 넣는다(12/1).

## 연예 기사(10·16·19·21시)

- 후보: 그 시각 기준 **최근 24시간**에 웹에 올라온 기사 중 분류가 `연예,…` 이거나 `문화·라이프,문화,영화`인 것
  (m.sedaily.com/culture/movie "영화·미디어" 페이지에 나오는 기사와 같다), 사진 500px 이상.
- 서울경제 모바일 **"문화 많이 본 뉴스"**(조회수 순위)에 오른 후보가 있으면 먼저, 아니면 AI가 1건 고른다.
- 빼는 것(민감): 사건·사고·범죄·마약 논란, 투병·건강 악화, 폭로·악플.
  열애설·결별·이혼·불륜 소식(11/30 결정으로 허용), 공식 결혼·열애 발표, 임신·출산, 자녀 이야기, 고인 추모, 성형·시술 고백은 허용(11/26 결정).
- 영화 분류는 리뷰·인터뷰·흥행 소식만. 최근 3일 올린 것과 같은 이야기, 바로 전 게시물과 같은 종류 소재는 뺀다.
- AI가 "올릴 만한 기사 없음"이라고 하면 그 칸은 비운다(애매하면 안 올리는 쪽).
- 평일엔 연예 기사가 하루 9~13건이라 충분하지만, 주말·월요일엔 하루 1건 정도라 0~1건만 올라간다(11/19~26 실측).

## 코주부(@co.ju.boo) 자동 게시 (평일 하루 10건, 11/30 시간표 변경)

| KST(평일) | 주제 | EventBridge 규칙 | 입력 |
|---|---|---|---|
| 05:30·06:30·07:30·08:30 | 주식 | `sedaily-instagram-seoul-economic-cojuboo` cron(30 20-23 ? * SUN-THU *) | `{"kind":"cojuboo","topic":"주식"}` |
| 10:00·13:00·16:00 | 부동산 | `sedaily-instagram-seoul-economic-cojuboo-realestate` cron(0 1,4,7 ? * MON-FRI *) | `{"kind":"cojuboo","topic":"부동산"}` |
| 11:30·14:30·17:30 | 코인 | `sedaily-instagram-seoul-economic-cojuboo-coin` cron(30 2,5,8 ? * MON-FRI *) | `{"kind":"cojuboo","topic":"코인"}` |

- 새벽 주식 칸은 UTC로 전날이라 요일이 SUN-THU다(= KST 월~금). 하루 최대 10건(`MAX_COJUBOO_PER_DAY`) = 주식 4·부동산 3·코인 3(`COJUBOO_QUOTA`).
- 그 주제 후보가 없으면 몫이 남은 다른 주제, 그래도 없으면 아무 주제로 채운다. `topic`이 없으면 시간표 순서(`COJUBOO_ORDER`) n번째 주제(하위 호환).

아래는 11/27 첫 설계(평일 09·11·13·15·17시, 5건) 기록이다.

같은 Lambda·같은 카드(서울경제 로고 그대로)로 코주부 계정에도 올린다. EventBridge 규칙
`sedaily-instagram-seoul-economic-cojuboo` cron(0 0,2,4,6,8 ? * MON-FRI *) 입력 `{"kind":"cojuboo"}`, 하루 최대 5건 = 주식 3·부동산 1·코인 1(순서 주식→부동산→주식→코인→주식, 그 주제가 없으면 다른 주제로 채움). 1~5면 종합면 기사는 제외. 코드의 `COJUBOO_START`(2026-11-30) 전엔 게시하지 않는다.

- **후보:** 그날 지면(publishInfo/date = 오늘) 기사 중
  - 주식 = **마켓 시그널 면**에 실린 기사(12/1). XML엔 면 이름이 없어 `market_signal_pages()`가 찾는다 — 산업 섹션(어썸머니 4개 면) 바로 뒤에서
    첫 분류가 `증권`·`Signal`인 기사가 과반인 면부터 그런 면이 이어지는 데까지(12/1자 17·19면 — 사용자가 지면으로 확인, 21·22면은 부동산 면).
    10~12월 보유 지면 전부에서 증권 면 2~3개로 잡힘. 못 찾으면(토·일 등) 예전 규칙: 첫 분류가 `증권`인 6면 이상 기사.
  - 부동산 = 분류 `부동산,…`
  - 코인 = 분류 `블록체인,…` 또는 분류·제목에 코인·가상자산
  - 사진 500px 이상, 사진 설명이 그래픽·표·로고·캡처로 보이면 제외, 사진 설명이 비고 이미지 주소가 그래픽(`news-g`)이면 제외(설명만 빠진 사진 `news-p`는 통과, 12/1).
    **단 면머리(TOP)는 이미지가 표·그래프뿐이어도 넣는다(12/1).**
- **고르기(규칙):** 시각별 주제(topic) → 그 주제의 **면머리(TOP) 먼저(12/1)** → 지면 앞쪽 → 먼저 올라온 기사. 주제 기사가 없으면 몫이 남은 다른 주제.
- 세 계정(서울경제·코주부·어썸머니) 어디든 한 번 올린 기사는 다시 올리지 않는다(12/1부터, 수동 게시 포함). 기록 키 `{날짜}_cojuboo`, 이미지 `media/instagram/seoul_economic/cojuboo/{날짜}/`.
- **권한 구조:** 코주부 계정은 별도 비즈니스 포트폴리오(인스타 로그인 신분이 전체 관리자)에 있고, 그 포트폴리오가 "서울경제 LENS"에
  콘텐츠 권한을 파트너 할당 → 시스템 사용자 `seoul-economic-publisher`에 co.ju.boo(콘텐츠) 배정. **토큰은 서울경제와 같은 것**
  (`/sedaily-lens/instagram/token-seoul-economic`). IG 사용자 ID `17841446436396009`(환경변수 `COJUBOO_IG_ID`로 바꿀 수 있음).
- 11/27 규칙을 평일(MON-FRI)로 바꿔 켬, 실제 첫 게시는 11/30(월) 09시(코드의 시작일 조건). 끄기: `aws events disable-rule --name sedaily-instagram-seoul-economic-cojuboo`.

## 어썸머니(@awsomemoney_official) 자동 게시 (평일 하루 10건, 12/1 시작)

같은 Lambda·같은 카드(서울경제 로고, 파란 둘째 줄)·같은 토큰. kind `"awm"`, 하루 최대 10건(`MAX_AWM_PER_DAY`, 12/1 5→10).
코드의 `AWM_START`(기본 2026-12-01) 전엔 게시하지 않는다(dry_run은 됨).

- **시각:** 12/1 첫 운영은 평일 09·11·13·15·17시(규칙 `sedaily-instagram-seoul-economic-awm` cron(0 0,2,4,6,8 ? * MON-FRI *)).
  평일 09~18시 매시(12/1 변경) — cron(0 0-9 ? * MON-FRI *), 12/1 10:55 배포와 함께 규칙 수정(입력 `{"kind":"awm"}` 그대로).
  **평일 06~15시 매시, 10건(12/3 변경, 운영 담당 요청)** — 규칙 2개로 나눔(둘 다 입력 `{"kind":"awm"}`, 코드 변경 없음):
  - `sedaily-instagram-seoul-economic-awm` cron(0 0-6 ? * MON-FRI *) = 09~15시 KST (7건)
  - `sedaily-instagram-seoul-economic-awm-early` cron(0 21-23 ? * SUN-THU *) = 06·07·08시 KST (3건) + Lambda 리소스 정책 `events-awm-early`
  - 나눈 이유: cron은 UTC라 KST 06~08시는 UTC로 **전날** 21~23시다. 요일이 하루 앞당겨져(KST 월요일 06시 = UTC 일요일 21시) 한 규칙에 같이 못 적는다.
- **후보(12/1 결정 — 차장님 요청 "Biz&Company 외 Tech&biz·Bio&biz·Life&biz 면도"):** 그날 지면 **산업 섹션** 기사.
  - XML엔 면 이름이 없고 면 번호는 날마다 바뀐다(11/30·12/1자 11·12·14·16면, 10/27자 13·14·15·16면, 11/20자 14·16·18·19면).
    순서는 늘 Biz → Tech → Bio → Life라서 `awm_section_pages()`가 **Biz&Company 기사가 과반인 첫 면(6면 이상, 2건 이상)부터 산업 섹션 기사가
    절반 이상인 면이 이어지는 데까지**를 섹션으로 잡는다(한 분야가 2~3개 면에 걸치는 날, 바이오 기사가 증권 기사와 한 면에 섞인 날 포함).
  - 분야(`awm_section()`): `산업,생활`·`문화·라이프,라이프` → Life / 생명과학·바이오·건강·의료·제약 → Bio / `IT·과학`·`산업,중기·벤처` → Tech / 그 밖 `산업` → Biz.
    **면의 분야 = 그 면 기사 분야 중 가장 많은 것**이고 기사는 면을 따른다(16면 Life에 실린 '산업,기업' 분류 빈폴 기사 → Life).
  - 섹션 면의 '경제' 분류 기사는 넣고(10/27자 13면 K타이어), 증권·부동산 등 다른 분류는 뺀다.
  - 사진 규칙은 코주부와 같다 — 500px 이상, 그래픽·표 사진 제외, 설명 없는 그래픽(`news-g`) 제외.
    **단 면머리(TOP)는 이미지가 표·그래프뿐이어도 넣고(12/1 차장님 "표 있어도 괜찮음"), 분류가 증권 등이어도 그 면 대표로 넣는다.**
    면머리 중 그래픽뿐인 비율: Bio&biz 6/11, Biz&Company 16/39, Life&biz 4/18, Tech&biz 3/28(10~12월 보유 지면 기준).
  - 12/1 확인: 12/1자·10/27자 면 예측(Biz·Tech·Bio·Life 면 번호)을 지면과 대조해 모두 맞음.
- **순서(`pick_awm`):** 후보가 남은 분야 중 **오늘 가장 덜 올린 분야**부터(같으면 Biz → Tech → Bio → Life). 분야 안에서는 **면머리(`paragraph` TOP)** →
  앞 면 → 먼저 올라온 기사. 바로 전 게시물과 제목 첫 낱말이 같으면(같은 회사) 다음 후보(`_lead_word`).
- **중복:** 세 계정 어디든 이미 올린 기사는 뺀다(12/1). 기록 키 `{날짜}_awm`(자동)·`{날짜}_awm_manual`(직접).
- 카드·캡션 규칙은 서울경제와 같다(숫자 대조·따옴표·한자·제목 검토), 면책 문구 없음. 이미지 `media/instagram/seoul_economic/awm/{날짜}/`.
- 2주치 지면 모의(12/1): 사진 조건 통과 후보 하루 8~24건. 면머리 사진이 작거나(500px) 설명이 없어 빠지는 날이 많고(12/1자 11·14면 면머리),
  바이오 후보는 0~1건인 날이 많다 → 후보가 10건보다 적은 날은 남은 시각을 건너뛴다.

## 게시 기록 동시 저장 (12/1 사고·수정)

게시 기록은 S3 파일 하나(`instagram/seoul_economic_posted.json`)를 세 계정·자동·수동이 같이 쓴다. 12/1 어썸머니를 매시로 바꾸자
같은 시각에 두 실행이 겹쳤고, 각자 **시작할 때 읽은 기록 전체를 끝에 덮어써** 서로의 줄을 지웠다(10시 연예↔코주부, 12시 1면↔어썸머니,
13시 코주부↔어썸머니) → 기록이 지워진 어썸머니 12시 기사가 13시에 또 올라감. 지워진 3줄은 손으로 복구(백업 `state_before_restore_1201.json`).
수정: 기록 추가는 `update_state(add_row(...))` — 저장 직전 최신 기록·ETag를 다시 읽어 자기 줄만 더하고 **If-Match 조건부 쓰기**,
그 사이 다른 실행이 썼으면 412 → 다시 읽어 다시 더함(최대 6회). 시작할 때 `load_state()`로 읽은 값은 기사 고르기에만 쓴다.
`save_state()`(전체 덮어쓰기)는 복구용으로만 남김. 테스트 `test_state.py`.

## 서울경제 '연예' 칸 → 홈페이지 '많이 본 뉴스' 순위 (12/1 변경)

매일 10·16·19·21시(규칙 `sedaily-instagram-seoul-economic-ent`, 입력 `{"kind":"ent"}`, 기록 키 `{날짜}_ent` 모두 그대로)에
연예·영화 기사 대신 **홈페이지 www.sedaily.com '많이 본 뉴스' 순위**대로 1건씩 올린다(하루 4건, `MAX_ENT_PER_DAY`).

- 순서(`popular_queue`): 홈 1~10위 → 다 쓰면 **사회(/society)·정치(/politics) '많이 본 뉴스' 번갈아**(사회1·정치1·사회2…).
- 제외: **오피니언(칼럼·사설)만** — 목록 분야(`cate`)가 '오피니언'이거나 XML 첫 분류가 '오피니언'. 사건사고 등은 올린다(12/1 결정).
- 세 채널 어디든 이미 올린 기사·실패 기사는 건너뜀. 사진 규칙은 일반 기사와 같다(`_photo_ok`, 설명 없는 그래픽 제외).
- 기사 찾기(`articles_by_keys`): 링크의 기사 번호 = XML `<key>`. 며칠 지난 기사도 순위에 있어 오늘부터 하루씩 거슬러 최대 7일 읽고 다 찾으면 멈춤. 못 찾으면 다음 순위.
- 화면 읽기 실패·구조 변경 → 그 페이지는 빈 목록(로그). 홈이 안 되면 사회·정치만, 다 안 되면 그 칸 건너뜀.
- 우리 회사 사이트라 robots.txt 허용(네이버 언론사 페이지는 robots.txt 전체 금지라 하지 않기로 함).
- 기록 줄 `group`에 "홈 3위"·"사회 1위"처럼 출처·순위를 남긴다. 예전 연예 고르기(`ent_candidates`·`pick_ent`·`ENT_PICK_PROMPT`)는 되돌릴 때를 위해 코드에 남겨 두고 쓰지 않는다.

## 숫자 규칙 (11/27, 1면·연예·코주부·어썸머니 공통)

- **12/1:** 기사 날짜(웹 게재일·지면 날짜)와 그 전날의 연·월·일("12월", "1일", "12.1")은 기사 본문에 없어도 통과(`_article_date_words`). 다른 날짜는 그대로 잡는다.

AI가 지시를 어기고 기사에 없는 숫자를 만든 적이 있어(700조·2000조 → "3배") 프롬프트와 코드 둘 다로 막는다.

- **프롬프트:** 기사 숫자 그대로·단위 필수("3000억 원"), %와 %p 구분, 반올림하면 "약", 전망·목표를 확정처럼 쓰지 않기, 계산해 새 숫자 만들기 금지.
- **코드 대조(`copy_problems` → `missing_numbers`):** 카드 제목 2줄과 캡션 본문(출처·원문·해시태그 제외)의 숫자를 뽑아
  기사(제목·부제·본문·사진 설명)와 대조한다. 쉼표·띄어쓰기·전각은 무시하고 조·억·만·천을 값으로 바꿔 비교한다(3,000억 원 = 3000억).
  - %·%p·배는 기사에도 같은 단위여야 한다(1.2%P를 "1.2%"로 쓰면 불일치).
  - 날짜·서수(년·월·일·분기·차·호·위 등)는 숫자만 기사에 있으면 통과.
  - "약 72만 명"처럼 "약"이 붙으면 기사 숫자(72만6454)를 같은 자리에서 내림·반올림한 값까지 인정, "약" 없는 "73만명"은 불일치
    (기사 제목에 73만명이 따로 있으면 통과).
- 걸리면 문제 목록을 붙여 AI에 **1회 다시 쓰게** 하고, 그래도 걸리면 `CopyCheckError`로 그 기사를 실패 처리한다
  (`{키}_failed`에 기록, 다음 칸은 다음 기사).
- **코주부만:** 투자 권유 표현(매수·매도 권유, "지금 사야", "급등 예상", "추천 종목", "투자 기회" 등, `ADVICE_RE`)도 같은 방식으로 검사하고,
  "순매수·매도세" 같은 사실 서술은 걸리지 않는다. 캡션 끝 면책 문구(`※ 본 게시물은 투자 권유가 아닙니다.`)는 12/1 요청으로 뺐다(자동·수동 모두).
- 프롬프트 첫 줄 기사 소개를 종류별로 바꾼다(1면 / 연예·영화 / 증권·부동산·코인). 11/27 전엔 코주부도 '연예·영화 기사'로 소개되던 버그가 있었다.
- 프롬프트는 `%` 포맷을 쓰므로 규칙 문구 안의 퍼센트 기호는 `%%`로 써야 한다.

## 제목 규칙에서 특히 막는 것

- 기사 속 서로 다른 대상·조치를 한 문장으로 합치기(예: 내신 '퇴학' + 국가시험 '징역 5년' → "퇴학+징역 5년")
- 따옴표 안 발언을 바꿔 쓰기(줄이는 것만 허용) — 두 줄에 걸친 따옴표도 이어서 검사(11/27) — 지시문으로 막고, 코드(`check_quotes`)가 따옴표 속 단어가 기사의 한 문장
  안에 다 있는지 검사해 없으면 따옴표를 뗀다(지어낸 말이 발언처럼 보이지 않게)
- 기사 제목·부제에 없는 본문 소재로 주제 바꾸기
- **한자(12/1)** — 제목 글꼴 Pretendard엔 한자가 없어 네모로 깨졌다(11/28 LENS "현대차 中서 고백").
  12/1 한자 그대로 그리기를 잠깐 했다가 **가독성이 떨어져 한글로** 바꿨다. 소리가 아니라 **뜻대로** 푼다:
  AI 지시("中→중국, 美→미국, 習→시진핑, 訪中→방중, 韓美→한미")와 표(`HANJA_WORDS` 여러 글자 단어 먼저 → `HANJA` 한 글자,
  나라·지역 약칭은 나라 이름 전체: 中→중국, 美→미국, 日→일본, 北→북한 …, 나머지는 소리대로 332자). "현대차 中서 고백" → "현대차 중국서 고백".
  표로도 못 바꾼 한자가 첫 답에 있으면 한 번 다시 쓰게 하고(`hanja_after_table`), 그래도 남으면 그 글자만 대체 글꼴
  `NotoSansCJKkr-Black-hanja.otf`(Noto Sans CJK KR Black에서 KS X 1001 한자 4888자만 남긴 약 3MB 서브셋, OFL — `pipelines/_fonts/`)로
  그린다(**안전장치**, `draw_title`). 대체 글꼴에도 없는 글자는 자동 게시 실패·사이트 400. 사이트에서 사람이 고친 제목의 한자도 같은 표로 한글로.
  `build_zip.py`가 `pipelines/_fonts/`의 글꼴을 zip `fonts/`에 넣는다.

## 리소스 (계정 887078546492, us-east-1, 태그 6키 `Workload=instagram-seoul-economic`)

| 리소스 | 이름 |
|---|---|
| Lambda | `sedaily-instagram-seoul-economic` (python3.12, x86_64, 300초, 1024MB, 비동기 재시도 0) |
| IAM 역할 | `sedaily-instagram-seoul-economic-role` — `iam-policy.json` + 관리형 AWSLambdaBasicExecutionRole |
| EventBridge | `sedaily-instagram-seoul-economic-front` cron(0 21,22,23,3,5 * * ? *) 입력 {"kind":"front"} = 06·07·08·12·14시 KST / `sedaily-instagram-seoul-economic-ent` cron(0 1,7,10,12 * * ? *) 입력 {"kind":"ent"} = 10·16·19·21시 KST / `sedaily-instagram-seoul-economic-cojuboo` cron(0 0,2,4,6,8 ? * MON-FRI *) 입력 {"kind":"cojuboo"} = 평일 09·11·13·15·17시 KST (+ Lambda 리소스 정책 `events-front`·`events-ent`·`events-cojuboo`). 1면 11/26·연예 11/27 켬, 코주부는 11/27 켬(11/30부터 게시). 어썸머니 `sedaily-instagram-seoul-economic-awm` cron(0 0-6 ? * MON-FRI *) + `sedaily-instagram-seoul-economic-awm-early` cron(0 21-23 ? * SUN-THU *) 입력 {"kind":"awm"} 평일 06~15시 매시(12/3 변경, 전엔 09~18시 매시)(+ `events-awm`·`events-awm-early`, 11/30 생성, 첫 게시 12/1). 코주부는 11/30부터 규칙 3개(주식 새벽·부동산·코인, 위 코주부 표) + `events-cojuboo-realestate`·`events-cojuboo-coin` |
| Bedrock 앱 프로필 | `seoul-economic-instagram-sonnet-5` (02pyphvnvieh) — `us.anthropic.claude-sonnet-5` 복사, 비용 태그용 |
| 토큰 | SSM SecureString `/sedaily-lens/instagram/token-seoul-economic` — "서울경제 LENS" 시스템 사용자 `seoul-economic-publisher`(ID 61596631964956, Employee, 만료 없음, instagram_basic·instagram_content_publish) |
| 게시 기록 | `s3://sedaily-mbti-cms-media-dev/instagram/seoul_economic_posted.json` |

Lambda 환경변수: `MODEL_ID`(앱 프로필 ARN). 나머지는 코드 기본값(`IG_USER_ID=17841401925138933`, `MAX_PER_DAY=5`).

## 배포·수동 실행

```bash
python pipelines/instagram_seoul_economic/build_zip.py
aws lambda update-function-code --function-name sedaily-instagram-seoul-economic \
  --zip-file fileb://pipelines/instagram_seoul_economic/build/function.zip --region us-east-1 --profile sedaily
# 만들기만(업로드·게시·기록 없음)
aws lambda invoke --function-name sedaily-instagram-seoul-economic --payload '{"dry_run": true}' \
  --cli-binary-format raw-in-base64-out --region us-east-1 --profile sedaily out.json
```

## 로고 파일

`sedaily-logo-white.png`는 sedaily.com이 쓰는 로고 두 개를 합친 것이다 — CSS 안의 "서울경제" 글자 SVG(검정 → 흰색)와
`static.sedaily.com/img/favicon-228.png`(파란 S). 공식 원본 파일을 받으면 같은 이름으로 바꾸면 된다.

## 직접 올리기 사이트 "서울경제 인스타 — 인스타 바로 게시" (11/27 배포)

- **12/1:** [카드 만들기]는 숫자·표현 검사에 걸려도 실패하지 않는다. 캡션 문제는 결과 `warnings`로 캡션 위에 "⚠️ 확인 후 올려 주세요", 걸린 제목 후보는 그 후보 아래 경고와 함께(통과한 후보가 우선, 모자랄 때만). 사람이 고쳐 올리므로 /publish는 숫자 검사로 막지 않는다. 자동 게시는 그대로(다시 쓰기 후 실패).

**주소:** https://insta.sedaily.ai (공용 비밀번호는 SSM에만 — 문서에 적지 않는다)
원래 주소 https://dokvadx52y5zlcpqcykjiewc5u0mqgzw.lambda-url.us-east-1.on.aws/ 도 그대로 열린다(새 주소는 그 앞에 CloudFront를 둔 것).

기자가 고른 기사 링크를 붙여 넣고 채널을 고르면, 자동 게시와 같은 카드·캡션 규칙(숫자 대조·한자·따옴표 검사 포함)으로
만들어 **확인 없이 바로** 올리고, 카드·캡션·해시태그·게시물 링크와 그 채널의 최근 게시 목록을 보여 준다.
카드뉴스 사이트(AX-CONTENTS-LAB)는 최신 원본이 GitHub에 없어(서버엔 컴파일본만, 마지막 배포 8/10) 손대지 않고
**별도 사이트**로 둔다(같은 Lambda의 Function URL).

| 구성 | 내용 |
|---|---|
| 화면 | `page.html` (`GET /`, 누구나) — 공용 비밀번호를 한 번 넣으면 브라우저가 기억(localStorage) |
| 비밀번호 | 헤더 `X-Upload-Key` ↔ SSM SecureString `/sedaily-lens/instagram/upload-password`(5분 캐시). 틀리면 401 + 1초 지연 |
| 확인 | `GET /auth` → 200/401 |
| 카드 만들기 | `POST /prepare` `{"url", "channel", "prepare_id"(화면이 정한 32자리 hex), "force"}` → 후보 최대 3개(미리보기 data URI)·캡션. 게시 안 함 |
| 결과 다시 받기 | `GET /prepare?id=` → 200 결과 / 202 아직 / 400 오류 (60초에 504로 끊겨도 Lambda는 끝까지 돌고 화면이 4초마다 다시 받음) |
| 제목 고쳐 미리보기 | `POST /render` `{"prepare_id", "choice", "title1", "title2"}` → 같은 사진·가로 위치(focus_x)로 카드를 다시 그려 미리보기(data URI). 고친 카드는 `instagram/preview/{id}/{n}.edit.jpg`에 보관. 한 줄 30자까지, 한자는 그대로 그리고(12/1) 대체 글꼴에도 없는 한자만 400. 게시 안 함 (12/1) |
| 고른 카드 올리기 | `POST /publish` `{"prepare_id", "choice": 1~3, "force", "title1"?, "title2"?, "caption"?}` → 게시·기록, 두 번 눌러도 한 번만. 제목이 AI 것과 다르면 고친 카드(미리보기한 것, 없으면 다시 그림)로, caption은 사람이 고친 그대로(줄 끝 공백·빈 줄 정리, 2200자). 사람이 고친 글엔 숫자 대조 등 AI 검사를 하지 않음. 고쳤으면 기록 줄에 `"edited": true` (12/1) |
| 바로 올리기(예전) | `POST /post` `{"url": "...", "channel": "seoul_economic"\|"co.ju.boo", "force": false}` → `post_url()` — 화면은 안 씀, 호환용 |
| 기록 | `GET /history?channel=...` → 그 채널 최근 30건 |
| 수동 호출 | `{"action": "post_url", "url": "...", "channel": "...", "dry_run": true}`, `{"action": "prepare", "url": "...", "channel": "..."}`(후보만, S3 저장 안 함), `{"action": "history", "channel": "..."}` |
| 자동 게시 | 그 밖의 이벤트 → `auto_post()` (front·ent(12/1부터 홈페이지 많이 본 뉴스)·cojuboo·awm) |

- 채널: 서울경제(@seoul_economic) · 코주부(@co.ju.boo) · 어썸머니(@awsomemoney_official, 11/30) 연결됨. 어썸머니는 사이트 직접 올리기 + 평일 자동 게시(12/1~), 카드·캡션은 서울경제와 같은 규칙(면책 문구 없음).
- 코주부로 올리면 프롬프트 라벨 "증권·부동산·코인", 투자 권유 금지 검사, 캡션 끝 면책 문구가 적용된다.
  서울경제는 분류가 연예·영화면 연예 말투, 아니면 1면 뉴스 제목체.
- 기록 키: 서울경제 `{날짜}_manual`, 코주부 `{날짜}_cojuboo_manual`, 어썸머니 `{날짜}_awm_manual` — 자동 게시 하루 한도와 섞이지 않는다.
  중복은 **계정별**로 막는다(`account_of_key`: `_cojuboo` = 코주부, `_awm` = 어썸머니, 나머지 = 서울경제, `force`로 허용).
  이미지는 `media/instagram/seoul_economic/{cojuboo|awm}/{날짜}/`(서울경제는 `{날짜}/`).
- 링크 인식: `…sedaily.com/…/article/{번호}` (www·m·signal). 최근 4일 daily-xml에서 `key`로 찾고, 없으면 기사 페이지를
  직접 읽는다(og:title·og:image·부제·본문·figcaption).

### 카드 후보 3개 보고 고르기 (11/30)

화면 흐름: 채널·링크 → [카드 만들기] → 후보 카드 3장 → [이걸로 선택] → [인스타에 업로드]. [다시 만들기]로 새 후보.

- 후보 = 제목 2줄이 서로 다른 카드. AI에 **4개**(1개 예비)를 한 번에 받아 숫자 대조·투자 권유(코주부)·한자·따옴표 검사를
  통과한 앞의 3개를 보여 준다. 3개가 안 되거나 캡션이 걸리면, 첫 답이 15초 안에 왔을 때만 1번 다시 쓰게 한다(60초 한도).
- 사진: 기사의 XML `image` 중 카드로 쓸 만한 것(가로 500px 이상, 그래픽·표 아님) 최대 3장 → 후보마다 다른 사진(모자라면
  앞에서부터 돌려 씀). 1장뿐이면 같은 사진에 제목만 다르다. 기사 페이지 경로(XML에 없는 기사)는 대표 사진 1장.
- 캡션은 1개. 사진 출처 줄(`사진=…`)만 고른 사진에 맞춰 바뀐다.
- 고르기 전 카드·캡션은 비공개 `instagram/preview/{prepare_id}/{n}.jpg`·`{prepare_id}.json`(+`.resp.json` 화면 응답)에 둔다.
  만든 지 24시간 지난 후보는 올리지 않는다. 고른 카드만 공개 `media/instagram/seoul_economic/…/manual-{기사}.jpg`로 올라간다.
  기록은 예전과 같은 `{날짜}_manual` / `{날짜}_cojuboo_manual`(via `manual_pick`).
- IAM: `iam-policy.json`에 `PreviewDraft`(instagram/preview/* Get·Put) 추가 필요.
- 11/30 로컬 실측: 사진 3장 기사 31.5초(응답 249KB), 사진 1장 코주부 기사 58초(응답 169KB) — 그래서 504 뒤 다시 받기를 둔다.

배포 기록(11/27 11:24 KST):
1. SSM SecureString `/sedaily-lens/instagram/upload-password` 생성(태그 6키, Workload=instagram-seoul-economic).
   비밀번호 바꾸기: `aws ssm put-parameter --name /sedaily-lens/instagram/upload-password --type SecureString --overwrite --value '<새 값>'` → 5분 안에 반영.
2. IAM 인라인 정책 `instagram-seoul-economic` 갱신(upload-password GetParameter 추가).
3. Lambda 코드 교체 → 자동 게시 dry_run 3종(front·ent·cojuboo) 정상.
4. Function URL(AuthType NONE) + 리소스 정책 `function-url-public`(lambda:InvokeFunctionUrl, principal *).
   확인: `GET /` 200, `/history` 비밀번호 없음·틀림 401, 맞음 200(채널별 기록). `POST /post`는 실제 게시라 시험하지 않음.
5. 새 주소 `insta.sedaily.ai` 연결(11/27 13시경):
   - ACM 인증서 `insta.sedaily.ai`(us-east-1, DNS 검증 — sedaily.ai 호스팅 영역에 `_5313944a….insta` CNAME).
   - CloudFront `EGM2ROBIJ6HKV`(`d36zxwhc6kzoq1.cloudfront.net`): 원본 = Function URL(https-only), 캐시 끔(CachingDisabled),
     원본 요청 정책 AllViewerExceptHostHeader(`X-Upload-Key` 헤더 전달), 모든 메서드 허용, http→https, **원본 응답 대기 60초**.
   - Route53 `insta.sedaily.ai` A/AAAA → CloudFront 별칭.
   - 확인: `GET /` 200, 비밀번호 없음 401, 맞음 `/auth`·`/history` 200, http 301.
   - 주의: 게시가 60초를 넘기면 인스타엔 올라가도 화면엔 실패(504)로 보일 수 있다(자동 게시 실측 약 33초).

되돌리기:
- 새 주소만 없애기: Route53 `insta.sedaily.ai` A/AAAA 삭제 → CloudFront `EGM2ROBIJ6HKV` 끄고 삭제 → ACM 인증서 삭제(원래 주소는 그대로).
- 사이트만 닫기: `aws lambda delete-function-url-config --function-name sedaily-instagram-seoul-economic` (자동 게시는 그대로).
- 코드까지 되돌리기: 배포 직전 코드(CodeSha256 `sn5sNMyGKc3LxTBDTZ8fEEa0RgD8nytq67RmR9mqsXw=`, 브랜치 feat/instagram-seoul-economic a541543d)를
  그 브랜치에서 `build_zip.py`로 다시 묶어 `update-function-code`.

## 어썸머니(@awsomemoney_official) 연결 (2026-11-30)

- IG 사용자 ID `17841457699213582`(환경변수 `AWESOME_IG_ID`로 바꿀 수 있음). 토큰은 서울경제·코주부와 같은 것
  (`/sedaily-lens/instagram/token-seoul-economic`, 시스템 사용자 `seoul-economic-publisher`).
- 계정은 자기 비즈니스 포트폴리오 **"어썸머니"** 소유이고, 인스타 로그인 신분이 그 포트폴리오 전체 관리자다.
- 연결 순서(이대로 해야 됐다):
  1. 어썸머니 포트폴리오(인스타 로그인)에서 **파트너 할당** → "서울경제 LENS"(`1277934024536624`), Instagram 계정 · 콘텐츠 권한만.
  2. "서울경제 LENS"에서 시스템 사용자에 배정하려 하니 어썸머니 칸이 회색("추가 설정을 사용하려면 Instagram에 로그인하세요")이고,
     [로그인]은 "사용자 이름이 일치하지 않습니다"로 계속 실패했다(브라우저에 여러 인스타 계정이 로그인된 상태).
  3. 해결: 어썸머니 포트폴리오에서 **서경미래(ai09@sedaily.com)를 사람으로 초대**(포트폴리오 Basic, @awsomemoney_official **Full access**).
     자산 고를 때 뜨는 "Allow Instagram profile access?"에서 [Confirm] → 초대 메일로 수락(이름 서경미래).
  4. 그 뒤 "서울경제 LENS" → 시스템 사용자 → seoul-economic-publisher → 자산 할당에서 어썸머니 칸이 풀림 → 콘텐츠 권한 배정.
     ("모두 선택"을 누르면 이미 할당된 계정까지 잡혀 권한이 바뀔 수 있으니 어썸머니만 체크.)
  5. 확인: 토큰으로 계정 조회, 컨테이너 생성 FINISHED(게시 안 함), 게시 한도 0/100.

## 경제용(@seoul_economic_daily, "서울경제_경제용") — 사이트 직접 올리기만 (2026-12-04)

- **자동 게시 없음.** EventBridge 규칙을 만들지 않는다. 사이트 채널 목록에서 고르고 기사 링크 → 카드 3개 중 고르기 → (수정) → 게시.
- IG 사용자 ID `17841465105603989`(환경변수 `DAILY_IG_ID`). 토큰은 다른 채널과 같다(`/sedaily-lens/instagram/token-seoul-economic`).
- 기록 키 `{날짜}_daily_manual`, 이미지 `media/instagram/seoul_economic/daily/{날짜}/`. 세 계정과 마찬가지로 어느 계정이든 이미 올린 기사는 막는다.
- 연결 순서(12/4):
  1. 계정 소유 포트폴리오 **"경제용"**(인스타 로그인으로 들어감) → 계정 → Instagram 계정 → seoul_economic_daily → **파트너 할당**
     → 비즈니스 ID `1277934024536624`("서울경제 LENS"), **콘텐츠** 권한만.
  2. "서울경제 LENS" → 시스템 사용자 → seoul-economic-publisher → 자산 할당 → seoul_economic_daily만 체크 → 콘텐츠 권한.
  3. 확인: `me/assigned_instagram_accounts`에 ID가 보이고, 계정 조회·게시 한도(0/100) 조회 됨.
- **카드(kind `daily`, `card_style()`)** — 이 계정에 원래 올라가던 게시물을 재서 맞춤(`_make_daily_image`):
  오른쪽 위 S 아이콘(로고 PNG에서 잘라 흰 테두리), 아래 로고 없음, 아래쪽은 거의 검정,
  1줄 흰색(기본 90px) + 2줄 파란색 `(86,122,182)`(기본 128px, 더 큼), 2줄 글자 아래끝 y≈1226. 다른 채널 카드는 바뀌지 않는다(같은 바이트, `test_daily`).
- **제목·캡션 규칙(`DAILY_TITLE_RULES`·`DAILY_CAPTION_RULES`)** — 1줄은 눈길 끄는 말(구어체·물음표 가능), 2줄은 핵심 사실, "ㄷㄷ"는 가끔.
  사실·숫자 규칙과 검사(숫자 대조·따옴표·한자·글꼴)는 서울경제와 같다. 캡션은 이야기체 도입 → "📌 소제목" 2~3개 → 물음·전망 마무리.
- **캡션 끝** — 기존 경제용 게시물처럼 "사진=…" 다음 바로 해시태그. 기사 출처 줄("📰 기자 (날짜). 제목. 서울경제, 링크")은 **기본 끔**,
  Lambda 환경변수 `DAILY_CITATION=1`이면 붙는다.


## 다른 매체 기사 직접 입력 (2026-12-04)

사이트 [다른 매체 기사 직접 입력] 탭: 크롤링 없이 사람이 **제목·본문을 붙여 넣고 사진을 직접 올린다**
(다른 매체 사진을 그대로 쓰지 않도록 — 운영 담당 확인). 네 계정 모두, 각 계정의 카드·캡션 규칙 그대로.

- 입력(12/4 2차, 휴대폰용): **기사 페이지 전체 붙여넣기 1칸**(80~30,000자, 광고·메뉴 섞여도 됨) + **사진 1장**. 그 밖엔 묻지 않는다.
  붙여 넣은 글은 접수 때 `{pid}.src.json`에 보관하고, 기사 뽑기는 **비동기 작업 안에서**(`ext_load` → `ext_extract`) 한다.
  - 빠른 길: 글을 조각(빈 줄 제외한 줄, 300자 넘는 줄은 문장 끝 "…다./…요./…?\"" 에서 나눔)으로 나눠 S1…번호를 붙여 보내고,
    AI는 제목·부제·본문 **조각 번호**와 짧은 값(언론사·기자·사진 출처·링크)만 답한다(maxTokens 4000). 제목·본문은 서버가
    원래 글을 잘라 만든다(글자 그대로). 제목 번호가 없거나 틀리면 첫 조각(보통 제목). 본문이 200자 미만이거나
    기사다운 글(40자 이상 조각)의 20% 미만이면, 또는 호출이 실패하면 ↓
  - 느린 길: AI가 제목·본문을 옮겨 쓰고, 붙여 넣은 글에 (공백 무시) 그대로 있는 제목·문단만 남긴다. 제목이 없으면 실패
    ("기사 제목부터 포함해 복사"), 남은 본문이 없으면 실패. CloudWatch 로그 `기사 뽑기 N초(조각 번호|옮겨 쓰기(느린 길))`.
  - 언론사·기자·사진 출처·링크는 글에 실제로 있을 때만 쓰고 아니면 빈칸. 언론사가 없으면 출처 줄이 `📰 출처: 「제목」`,
    사진 출처가 없으면 `사진=` 줄을 뺀다. 지어내거나 사람에게 더 묻지 않는다. 중복 확인(같은 기사)은 제목을 뽑은 뒤 작업에서.
  - 예전 칸별 입력(제목*, 부제, 본문*, 언론사*, 기자, 링크, 사진 출처*)도 서버는 계속 받는다(`manual`에 `paste`가 없으면).
- 사진: 화면에서 긴 변 2048px 이하 JPEG(품질 0.9)로 줄여 base64(data URL)로 보낸다 → Function URL 요청 6MB 한도 안.
  서버(`ext_photo`)는 그림 파일이 아니거나 열 수 없을 때만 거절하고, **작은 사진도 받는다**(가로 500px 미만이면 경고 칸에
  "사진이 작아요"만 띄움, 카드는 키워서 자름). 휴대폰 사진 회전(EXIF)을 반영해 JPEG로 바꿔
  비공개 `instagram/preview/{pid}/upload.jpg`에 두고, 입력값은 `{pid}.src.json`에 둔다.
  비동기 작업 이벤트(256KB 한도)엔 pid만 넘기고 작업이 S3에서 다시 읽는다(`ext_load`). 사진 주소는 `s3://버킷/키`(`photo_bytes`).
- 캡션 끝: `사진=○○`(찾은/입력한 사진 출처, "사진="을 안 썼으면 붙임, 없으면 줄 없음) + `📰 출처: 언론사 「제목」 링크`(링크 없으면 링크 빼고).
  **경제용에도 넣는다**(서울경제 기사 경제용 캡션엔 여전히 출처 줄 없음). 이 두 줄은 편집 가능한 캡션 안에 들어 있고,
  게시 때 다시 붙이지 않는다(고친 그대로 올라감).
- 검사: 숫자 대조(붙여 넣은 본문 기준, 날짜는 넣은 날·전날 허용)·따옴표·한자·글꼴에 없는 글자 — 링크 기사와 같다(사이트는 경고로).
  AI 프롬프트의 기사 출처 이름은 "○○ 기사(사람이 본문을 붙여 넣음)".
- 중복: 기사 번호 = `ext_` + sha1(제목|언론사, 띄어쓰기·문장부호 무시) 앞 16자 → 같은 기사를 세 계정 어디든 두 번 못 올림.
  게시 기록 줄에 `outlet`을 남기고, 최근 기록엔 "[언론사] 제목"으로 보인다.
- API: `POST /prepare` 본문 `{"manual": {"paste": "…"}, "photo": "data:image/…;base64,…", "channel", "prepare_id"}`
  (예전 칸별 입력은 `manual`에 `{title, sub_title, content, outlet, reporter, link, photo_credit}`).
  나머지(`GET /prepare?id=`, `/render`, `/publish`)는 링크 기사와 같다.
