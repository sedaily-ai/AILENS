import { DATA } from './catalog.js';
import { LIVE, LIVE_ON, townCache } from './observations.js';
import { esc } from './format.js';
import { icon } from './icons.js';
import { state } from './state.js';
import { externalLink, actionHTML } from './dashboard.js';
import { liveArticlesOn, liveArticlesFor, liveArticlesEmptyHTML } from './news.js';

function dialogFooter(leftAction, leftText, rightAction, rightText) {
  return `<div class="dialog-footer">
    <button class="btn" data-do="${leftAction}">${esc(leftText)}</button>
    <button class="btn primary" data-do="${rightAction}">${esc(rightText)}</button>
  </div>`;
}
function metricsHTML(metrics) {
  return `<div class="metric-row">${metrics.map(([label, value]) => `<div class="metric-item"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join('')}</div>`;
}
function nextActionsHTML(model) {
  return `<div class="next-head"><h3>${icon('bolt')}다음 행동</h3><span>NEXT ACTION</span></div>
    <div class="next-buttons ${model.actions.length === 3 ? 'three' : model.actions.length === 1 ? 'single' : ''}">
      ${model.actions
        .map((action, index) =>
          actionHTML(action, model, {
            primary: index === 0,
          }),
        )
        .join('')}
    </div>
    <p class="action-note">${esc(DATA.meta.actionNotice)}</p>
    ${model.investmentNotice ? `<p class="investment-notice">${esc(DATA.meta.investmentNotice)}</p>` : ''}`;
}
function extraNoticeHTML(id) {
  if (!LIVE_ON) return '';
  if (id === 'parking') {
    const lots = townCache[state.profile.district]?.parking?.lots || [];
    const rows = lots.map((l) => {
      const base =
        l.baseFee > 0 && l.baseMinutes > 0
          ? `기본 ${l.baseMinutes}분 ${l.baseFee.toLocaleString('ko-KR')}원`
          : '';
      const fees = [l.admission, base, l.additionalCharge].filter(Boolean).join(' · ');
      const hours = [
        l.weekdayHours && '평일 ' + l.weekdayHours,
        l.weekendHours && '주말 ' + l.weekendHours,
        l.holidayHours && '공휴일 ' + l.holidayHours,
      ].filter(Boolean);
      return `<p><strong>${esc(l.name)}</strong><br>${esc(fees || '요금 확인 전')}${hours.length ? '<br>' + esc(hours.join(' · ')) : ''}</p>`;
    });
    return rows.length
      ? `<div class="brief-text"><h3>주차장별 운영 안내</h3>${rows.join('')}<p>토요일과 공휴일 요금은 현장에서 확인하세요.</p></div>`
      : '';
  }
  if (id === 'housing') {
    const periods = [
      ['special', '특별공급'],
      ['firstLocal', '1순위 해당지역'],
      ['firstOther', '1순위 기타지역'],
      ['secondLocal', '2순위 해당지역'],
      ['secondOther', '2순위 기타지역'],
      ['contract', '계약 체결'],
    ];
    const rows = (LIVE.subscriptions?.items || [])
      .map((x) => {
        const s = x.schedule;
        if (!s) return '';
        const lines = [];
        for (const [key, label] of periods) {
          const pair = s[key];
          if (!Array.isArray(pair) || pair.length !== 2 || !pair.every((v) => /^\d{4}-\d{2}-\d{2}$/.test(v)))
            continue;
          const [a, b] = pair;
          if (a > b) continue;
          lines.push(label + ' · ' + (a === b ? a : a + ' ~ ' + b));
        }
        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(s.moveMonth)) {
          lines.push('입주 예정 · ' + s.moveMonth.slice(0, 4) + '년 ' + Number(s.moveMonth.slice(5)) + '월');
        }
        return lines.length
          ? `<details><summary>${esc(x.houseName)}</summary><p>${esc(lines.join('\n'))}</p></details>`
          : '';
      })
      .join('');
    return rows
      ? `<div class="brief-text benefit-terms"><h3>서울 아파트 청약 일정</h3>${rows}<p>청약홈 기준입니다. 지역 구분과 신청 자격은 모집공고 원문에서 확인하세요.</p></div>`
      : '';
  }
  if (id !== 'benefits') return '';
  const items = LIVE.govBenefits?.items || [];
  const rows = items
    .map((x) => {
      const target = typeof x.selectionCriteria === 'string' ? x.target : '';
      const sections = new Map();
      for (const [label, value] of [
        ['지원 대상', target],
        ['선정 기준', x.selectionCriteria],
        ['지원 내용', x.supportDetails],
      ]) {
        if (typeof value !== 'string' || !value.trim()) continue;
        const key = value.replace(/\s+/g, '');
        if (sections.has(key)) sections.get(key).labels.push(label);
        else
          sections.set(key, {
            labels: [label],
            value,
          });
      }
      if (!sections.size) return '';
      const body = [...sections.values()]
        .map((s) => `<p><strong>${s.labels.join(' · ')}</strong><br>${esc(s.value)}</p>`)
        .join('');
      const link =
        typeof x.url === 'string' && /^https:\/\/(?:(?:www|plus)\.)?gov\.kr\/[^\s\\]+$/.test(x.url)
          ? `<a class="text-button" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">정부24 원문 확인</a>`
          : '';
      return `<details><summary>${esc(x.serviceName)}</summary>${body}${link}</details>`;
    })
    .join('');
  return rows
    ? `<div class="brief-text benefit-terms"><h3>생활지원 혜택별 지원 내용</h3><p>개인별 자격과 신청 조건은 정부24 원문에서 확인하세요.</p>${rows}</div>`
    : '';
}
function reportLinks(model) {
  const links = [];
  model.providers.forEach((provider) => {
    if (!model.actions.includes(provider) || model.calc) {
      links.push(externalLink(provider, '', 'text-button'));
    }
  });
  if (model.event) {
    links.push(
      `<button class="text-button" data-do="calendar" data-event="${model.event.id}">${icon('calendar')}경제 달력에서 보기</button>`,
    );
  }
  return links.length ? `<div class="brief-extra">${links.join('')}</div>` : '';
}
function detailNewsHTML(model) {
  return `<div class="detail-news">
    <h3>함께 볼 뉴스</h3>
    ${
      liveArticlesOn()
        ? (() => {
            const list = liveArticlesFor(model, 2);
            return list.length
              ? list
                  .map(
                    (article) => `
      <a class="detail-article" href="${esc(article.link)}" target="_blank" rel="noopener noreferrer">
        <span><small><b>${esc(article.publisher)}</b> 기사 시각 ${esc(article.basis)} · ${esc(article.reason)}</small>${esc(article.title)}</span>
        ${icon('external')}
      </a>`,
                  )
                  .join('')
              : liveArticlesEmptyHTML(model, true);
          })()
        : liveArticlesEmptyHTML(model, true)
    }
  </div>`;
}
export { dialogFooter, metricsHTML, nextActionsHTML, extraNoticeHTML, reportLinks, detailNewsHTML };
