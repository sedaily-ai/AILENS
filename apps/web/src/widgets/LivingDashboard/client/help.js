import { DATA } from './catalog.js';
import { dateKey, timeKey, maxPins, formatDate } from './format.js';
import { icon } from './icons.js';
import { badge, statusLegend } from './availability.js';
import { state } from './state.js';
import { openDialog } from './dialog.js';

function openInfo() {
  state.dialogParent = null;
  const body = `<p class="dialog-sub"><strong>까치 · 생활경제 AI</strong>는 내 돈·집·동네에서 달라진 것과 챙겨야 할 마감 일정을 먼저 짚어드리는 개인 경제 비서입니다. MY LENS에서 직접 확인해 보세요. 연결되지 않은 항목은 숫자를 비워 둡니다.</p>
    <div class="info-list">
      <section class="info-item">
        <h3>01. 오늘의 브리핑부터 확인하세요</h3>
        <p>기준일은 ${formatDate(dateKey, 'full')} ${timeKey}입니다. 브리핑을 누르면 세부 내용을 확인할 수 있습니다. 자주 보는 지표는 ‘내 관심 지표’에서 편집하고, 나머지는 ‘경제 지표’에서 찾아보세요.</p>
      </section>
      <section class="info-item">
        <h3>02. 직접 계산하는 항목은 세 가지입니다</h3>
        <p>${badge(true)} 대출 이자 비교, 전세 추가 대출 월 이자, 환율·환전 비용은 입력값을 바꾸는 즉시 계산됩니다. 초기 입력값은 공시·시장 지표 기준이므로 실제 조건으로 수정해 주세요.</p>
      </section>
      <section class="info-item">
        <h3>03. 배지로 데이터 상태를 구분합니다</h3>
        <p><span class="kind live">실데이터</span> 한국은행·금융감독원·DART·서울시 자료를 연결한 값입니다. <span class="kind pending">자료 미확인</span> 원자료를 확인하지 못한 항목은 숫자를 비워 둡니다. 예시나 가상 값은 싣지 않습니다.</p>
      </section>
      <section class="info-item">
        <h3>04. 오늘의 브리핑을 고르는 방식</h3>
        <p>설정한 기준선을 새로 넘은 변화를 우선합니다. 전일 대비 변화폭과 고정 관심사를 반영해 변화 ${DATA.meta.maxChanges}건을 선정합니다. ${DATA.meta.deadlineWindow}일 이내의 관심 마감 중 가장 가까운 ${DATA.meta.maxDeadlines}건을 더하며, 해당하는 마감이 없으면 다음 경제 일정을 표시합니다.</p>
        <div class="legend">${statusLegend()}</div>
        <p>주의는 관심가 통과나 임박한 마감 등을 표시합니다. 색상은 투자 판단이나 위험도 평가를 뜻하지 않습니다.</p>
      </section>
      <section class="info-item">
        <h3>05. 내 조건과 관심 지표</h3>
        <p>대출 유형, 종목, 거주 구, 관심 지역, 개인별 기준선을 바꿀 수 있습니다. ‘경제 지표’에서 별을 눌러 최대 ${maxPins}개의 관심사를 고정하세요. 계정에 저장하려면 로그인 후 내 계정에서 직접 선택하세요. 금액과 금리는 이 기기에만 남습니다.</p>
      </section>
      <section class="info-item">
        <h3>06. 내 캘린더에 일정 추가하기</h3>
        <p>경제 달력의 ‘내 캘린더에 추가’에서 원하는 일정을 여러 개 골라 .ics 파일 하나로 받을 수 있어요. 파일을 열어 사용하는 캘린더에 가져올 수 있습니다. 기준일과 기기의 현재 한국 날짜보다 이전인 일정은 다운로드에서 제외합니다.</p>
      </section>
      <section class="info-item">
        <h3>07. 데이터 갱신과 외부 연결</h3>
        <p>서버가 하루 한 번 정리한 공식 자료와 요청 시점의 일별 지표·서울시 실시간 자료를 불러옵니다. 자동 알림은 보내지 않으며, 저장한 조건은 이 기기에만 남습니다.</p>
      </section>
      <section class="info-item">
        <h3>08. 기사와 금융 정보</h3>
        <p>기사 카드는 발행본 기사이며, 카드를 누르면 원문 또는 관련 기사 검색으로 연결됩니다. 모든 수치는 실제 거래·투자·대출 승인·지원금 수급을 보장하지 않습니다.</p>
      </section>
    </div>`;
  openDialog(
    '까치 서비스 안내',
    body,
    'info',
    `<div class="dialog-footer"><button class="btn" data-do="close">확인했어요</button><button class="btn primary" data-do="calc" data-id="interest">${icon('calc')}바로 계산</button></div>`,
  );
}
export { openInfo };
