import { HOME, bands, sources } from './contract.js';
import { CALC } from './calculate.js';
import { won, say, el } from './format.js';
import { today, store } from './storage.js';
import { wrong, styles } from './data.js';
import { tripChoices, tripPrefs, savedQuote, compareYen, tripButtons } from './travel.js';
import { site } from './mount.js';

class LensCard extends HTMLElement {
  connectedCallback() {
    if (document.readyState !== 'loading')
      this.draw(); // 읽는 중이면 안쪽 JSON이 덜 들어왔을 수 있다
    else document.addEventListener('DOMContentLoaded', () => this.draw(), { once: true });
  }

  draw() {
    if (this.shadowRoot || this.busy) return;
    let c = this.card || null; // attach()가 넘긴 값, 없으면 안쪽 JSON(서버가 넣어 준 카드)
    if (!c)
      try {
        c = JSON.parse(this.querySelector('script[type="application/json"]').textContent);
      } catch {
        /* 아래 검사에서 걸린다 */
      }
    const bad = wrong(c);
    this.dataset.state = bad || 'loading';
    if (bad) return;
    this.busy = true;
    styles().then((css) => {
      this.busy = false;
      if (!css) {
        this.dataset.state = 'css';
        return;
      }
      if (this.shadowRoot) return;
      this.paint(c, css);
      this.dataset.state = 'ready';
    });
  }

  paint(c, css) {
    const root = this.attachShadow({ mode: 'open' }),
      framed = this.hasAttribute('framed');
    if (css.sheet) root.adoptedStyleSheets = [css.sheet];
    else root.append(el('style', '', css.text));
    const tell = (name, more) =>
      this.dispatchEvent(
        new CustomEvent('lens-card', {
          bubbles: true,
          composed: true,
          detail: { name, card: c.id, article_id: article, ...more },
        }),
      ); // 금액·금리는 싣지 않는다

    const article = this.getAttribute('article') || '',
      slot = c.fixed ? `${c.id}@${article}` : c.id; // 기사 숫자로 고정한 카드는 기사마다 따로 적는다
    const travel = this.landing && c.id === 'fx-jpy';
    const preview = !this.landing && c.id === 'fx-jpy' && this.hasAttribute('travel-preview');
    const daily = el('p', 'daily');
    let refreshMemo = () => {};
    const ask = el('button', 'ask'),
      box = el('div', 'box'),
      seen = store.last(slot),
      keptLine = el('p', 'kept');
    ask.append(el('span', '', '까치 · '), c.ask);
    ask.type = 'button';
    ask.setAttribute('aria-expanded', 'true');
    box.hidden = false;
    if (!framed && !c.fixed && seen && seen.as_of < c.as_of) ask.append(el('small', '', '새 값 나옴'));

    const input = el('div', 'in'),
      big = el('p', 'big'),
      sub = el('p', 'sub'),
      err = el('p', 'err'),
      pick = c.input.kind === 'pick';
    input.setAttribute('role', 'group');
    input.setAttribute('aria-label', c.input.label);
    big.setAttribute('aria-live', 'polite');
    err.setAttribute('role', 'alert');
    err.hidden = true;
    let mine = pick ? [...c.input.preset] : c.input.preset * 1e4,
      own = false,
      restored = false;
    /* 이 기기에 기록한 입력값(금액 포함)이 있으면 새로고침·재방문 때 바로 되살린다 */
    if (this.landing) {
      const saved = travel && Number.isSafeInteger(seen?.mine) && bands(c).includes(seen.mine / 1e4);
      const value = this.landing.value ?? (saved ? seen.mine : null);
      if (value != null) {
        mine = value;
        own = restored = true;
      }
    } else if (
      !framed &&
      c.keep === 'mine' &&
      seen &&
      seen.as_of === c.as_of &&
      (pick ? Array.isArray(seen.mine) && seen.mine.length : typeof seen.mine === 'number')
    ) {
      mine = pick ? [...seen.mine] : seen.mine;
      own = true;
      restored = true;
    }

    const trip = this.landing?.trip;
    const caption = el('div', 'stamp');
    const summary = el('p', 'trip-summary');
    const savedBtn = el('button', '', '저장 당시');
    const daysLabel = el('summary', '', '여행 일수로 하루 예산 계산하기');
    let useSaved = false;
    const example = el('p', 'example', '예시 조건으로 계산한 결과입니다.');
    const go = el('a', '', 'MY LENS에서 이어 보기');
    const updateLink = (value) => {
      if (this.landing) return;
      const url = new URL(go.href),
        choices = bands(c);
      url.searchParams.delete('amount');
      go.textContent = pick ? 'MY LENS에서 품목 다시 고르기' : 'MY LENS에서 이어 보기';
      if (!pick && value != null && choices.length) {
        const band = choices.reduce((a, b) =>
          Math.abs(value / 1e4 - a) < Math.abs(value / 1e4 - b) ? a : b,
        );
        url.searchParams.set('amount', String(band * 1e4));
        go.textContent = won(band * 1e4) + ' 구간으로 이어 보기';
      }
      go.href = url.href;
    };
    const answer = () => {
      updateLink(own || preview ? mine : null);
      example.hidden = own;
      const r = CALC[c.calc](mine, c.vars),
        d = r[c.by || 'diff'],
        t = d > 0 ? c.say.up : d < 0 ? c.say.down : c.say.same;
      const words = { ...r, mine: pick ? r.names : won(mine) + (own ? '' : '(예시)') };
      big.textContent = say(t[0], words);
      sub.textContent = say(t[1] || '', words);
      if (travel || preview) {
        const prior = CALC[c.calc](mine, { ...c.vars, now: c.vars.ref }).get;
        const delta = r.get - prior;
        const diff = delta
          ? '전 영업일보다 ' +
            Math.abs(delta).toLocaleString('ko-KR') +
            '엔 ' +
            (delta > 0 ? '더' : '덜') +
            ' 받습니다.'
          : '전 영업일과 같습니다.';
        const yen = r.get.toLocaleString('ko-KR') + '엔';
        if (preview) {
          big.textContent = won(mine) + '으로 약 ' + yen + ' · ' + diff;
          sub.textContent = '일본 여행에서 이 돈으로 얼마나 쓸 수 있을까?';
          go.textContent = '면세 환급·결제 비용 확인하기 →';
        } else {
          big.textContent = '약 ' + yen;
          const row = store.last(slot);
          const date = savedQuote(row, c, mine);
          if (!date) useSaved = false;
          const base = useSaved ? '저장 당시' : trip.base || '전 영업일';
          const change = compareYen(c, mine, base, row);
          const detail = useSaved ? '저장한 ' + date.date + ' 환율' : base + ' 환율';
          sub.textContent =
            change == null
              ? detail + ' 비교 자료 없음'
              : detail +
                ' 대비 ' +
                (change === 0
                  ? '같아요'
                  : Math.abs(change).toLocaleString('ko-KR') + '엔 ' + (change > 0 ? '더' : '덜'));
          savedBtn.hidden = !date;
          savedBtn.textContent = date ? '저장 당시 ' + date.rate.toFixed(2) + '원' : '저장 당시';
          savedBtn.setAttribute('aria-pressed', String(useSaved));
          box.querySelectorAll('.compare-options button').forEach((btn) => {
            if (btn !== savedBtn)
              btn.setAttribute('aria-pressed', String(!useSaved && btn.textContent === base));
          });
          daysLabel.textContent = trip.days
            ? '하루 예산 · ' + trip.days + '일 일정'
            : '여행 일수로 하루 예산 계산하기';
          caption.textContent = (own ? '' : '[예시] ') + won(mine) + '을 바꾸면';
          daily.textContent = trip.days
            ? '이해용 예시 · ' +
              trip.days +
              '일간 하루 약 ' +
              Math.round(r.get / trip.days).toLocaleString('ko-KR') +
              '엔'
            : '일수를 고르면 하루 예산을 나눠 볼 수 있어요.';
          summary.textContent = [
            trip.days && trip.days + '일',
            trip.stage,
            !useSaved && trip.base && trip.base + ' 비교',
          ]
            .filter(Boolean)
            .join(' · ');
          this.tripAmount = mine;
          this.showTrip?.(mine);
          refreshMemo();
        }
      }
      const a = Math.abs(d);
      this.bucket = a < 1e4 ? '1만 미만' : a < 1e5 ? '1만–10만' : a < 1e6 ? '10만–100만' : '100만 이상';
    };
    const press = () =>
      input
        .querySelectorAll('button')
        .forEach((b) =>
          b.setAttribute('aria-pressed', pick ? mine.includes(b.value) : Number(b.value) * 1e4 === mine),
        );
    const fail = (m) => {
      err.textContent = m;
      err.hidden = !m;
    };

    for (const o of pick
      ? c.vars.items.map((i) => [i.id, i.name])
      : (bands(c).length ? bands(c) : c.input.chips).map((v) => [v, won(v * 1e4)])) {
      const b = el('button', '', o[1]);
      b.type = 'button';
      b.value = o[0];
      input.append(b);
    }
    input.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (!pick) {
        mine = Number(b.value) * 1e4;
        if (typed) typed.value = '';
      } else if (!mine.includes(b.value)) mine = [...mine, b.value];
      else if (mine.length > 1) mine = mine.filter((i) => i !== b.value);
      else return fail('하나는 남겨 두세요');
      if (travel)
        history.replaceState({ ...history.state, lensFx: { card: c.id, article, amount: mine } }, '');
      own = true;
      fail('');
      press();
      answer();
      tell('lens_card_answer', { bucket: this.bucket });
    });
    let typed = null;
    if (!pick) {
      const lab = el('label');
      typed = el('input');
      typed.inputMode = 'numeric';
      typed.autocomplete = 'off';
      typed.maxLength = 12;
      typed.setAttribute('aria-label', c.input.label + ' 직접 입력, 만 원 단위');
      typed.placeholder = '직접';
      lab.append(typed, '만 원');
      input.append(lab);
      typed.addEventListener('input', () => {
        const s = typed.value.normalize('NFKC').replace(/[,\s]/g, ''); // 전각·쉼표·공백만 한 번 풀어 준다
        updateLink(null);
        if (!s) return fail('');
        if (!/^\d+$/.test(s)) return fail('숫자만 넣어 주세요(만 원 단위)');
        const v = Number(s);
        if (v < c.input.min || v > c.input.max)
          return fail(`${won(c.input.min * 1e4)}부터 ${won(c.input.max * 1e4)}까지 계산합니다`);
        mine = v * 1e4;
        own = true;
        fail('');
        press();
        answer();
      });
      typed.addEventListener('change', () => own && tell('lens_card_answer', { bucket: this.bucket }));
    }
    if (restored && typed) typed.value = String(mine / 1e4);
    const mineName = (m) =>
      pick
        ? c.vars.items
            .filter((i) => Array.isArray(m) && m.includes(i.id))
            .map((i) => i.name)
            .join('·')
        : won(m);
    const paintKept = () => {
      // 기록된 지난 입력을 묻지 않고 바로 보여 준다
      const row = !framed && c.keep === 'mine' ? store.last(slot) : null;
      const m = row && (travel || row.as_of === c.as_of) ? row.mine : null;
      const has = pick ? Array.isArray(m) && m.length > 0 : typeof m === 'number';
      keptLine.hidden = !has;
      if (travel) box.querySelector('.conditions a').hidden = !has;
      keptLine.textContent = '';
      if (has) {
        keptLine.append(
          travel ? '이 브라우저에 저장한 금액 · ' : '이 기기에 기록된 입력: ',
          el('span', '', mineName(m)),
          ` · ${row.on}`,
        );
      }
    };

    /* MY LENS로 돌아가는 길 — 예시 기본값은 제외한다 */
    const act = el('div', 'act');
    go.href = `${HOME}?${new URLSearchParams({ ...(c.topic ? { topic: c.topic } : {}), from: sources.has(this.getAttribute('from')) ? this.getAttribute('from') : site(), card: c.id, article: /^\d{8}$/.test(article) ? article : '', as_of: c.as_of })}`;
    go.target = '_top';
    go.addEventListener('click', () => tell('lens_card_go'));
    if (!framed) {
      // 다른 사이트의 iframe 안 저장소는 나뉘므로 기록 단추를 두지 않는다
      const save = el('button'),
        kept = () => {
          const row = store.last(slot);
          return travel
            ? row?.mine === mine && Object.keys(tripChoices).every((k) => tripPrefs(row)[k] === trip[k])
            : row?.as_of === c.as_of;
        };
      const name = () => {
        save.textContent = travel
          ? kept()
            ? '메모 지우기'
            : !own
              ? '환전 금액 고르기 ↑'
              : store.last(slot)
                ? '변경한 조건 저장하기'
                : 'MY LENS 홈에 저장하기'
          : kept()
            ? '기록 지우기'
            : '이 기기에 기록';
      };
      refreshMemo = name;
      save.type = 'button';
      name();
      save.addEventListener('click', () => {
        if (travel && !own) {
          input.querySelector('button').focus();
          input.scrollIntoView?.({ block: 'center' });
          return fail('먼저 환전할 금액을 선택하세요.');
        }
        const rest = travel ? store.read().filter((row) => row.card !== slot) : store.rest(slot, c.as_of);
        if (kept()) {
          if (!store.write(rest)) return fail('이 브라우저에서 메모를 지울 수 없습니다');
        } else if (
          !store.write([
            ...rest,
            {
              card: slot,
              as_of: c.as_of,
              article,
              on: today(),
              ...(travel ? { trip, rate: c.vars.now } : {}),
              ...(c.keep === 'mine' ? { mine } : {}),
            },
          ])
        )
          return fail('이 브라우저가 저장을 막아 두었습니다');
        else tell('lens_card_keep');
        fail('');
        name();
        paintKept();
        if (travel) {
          answer();
          window.dispatchEvent(new Event('mylens-memo'));
        }
      });
      act.append(save);
    }
    if (!this.landing) act.append(go);
    else if (this.landing.back) {
      const back = el('a', '', travel ? '원래 기사로 돌아가기 ←' : '읽던 기사로 돌아가기');
      back.href = this.landing.back;
      back.rel = 'noreferrer';
      act.append(back);
    }

    const basis = el('p', 'basis', `${c.basis} · `);
    c.source.forEach((s, i) => {
      const a = el('a', '', s.name);
      a.href = s.url;
      a.target = '_blank';
      a.rel = 'noopener';
      basis.append(i ? ', ' : '', a);
    });
    const note = el(
      'p',
      'note',
      [
        c.next
          ? `다음 값은 ${c.next.what}(${Number(c.next.on.slice(5, 7))}월 ${Number(c.next.on.slice(8))}일)에 바뀝니다.`
          : '',
        c.limit || '',
        '서울경제 MY LENS의 계산입니다.',
        this.landing || pick ? '' : '이어 보기에는 가장 가까운 금액 구간만 전달합니다.',
        framed
          ? ''
          : c.keep === 'mine'
            ? '기록은 이 기기에 1년 동안 남습니다. 기록 지우기 버튼으로 바로 지울 수 있습니다.'
            : '기록해도 금액은 남기지 않고, 1년 뒤 지웁니다.',
      ]
        .filter(Boolean)
        .join(' '),
    );
    if (c.fixed) box.append(el('p', 'example', `기사 기준일 ${c.as_of} · 기사 당시 수치`));
    if (travel) {
      input.querySelector('label').hidden = true;
      const guide = el('details', 'guide');
      this.updateTrip = answer;
      note.textContent =
        '실제 환전액은 수수료와 우대율에 따라 달라집니다. 선택한 금액과 여행 조건은 이 브라우저에서만 1년간 보관합니다.';
      guide.append(el('summary', '', '계산 기준과 메모 보관 안내'), basis, note);
      const hero = el('div', 'notebook');
      const price = el('div', 'price');
      const changeBase = el('details', 'compare-options');
      const baseLabel = el('summary', '', '비교 기준 변경');
      const group = tripButtons(
        'base',
        trip,
        () => {
          useSaved = false;
          answer();
        },
        !!this.tripRange,
      );
      savedBtn.type = 'button';
      savedBtn.onclick = () => {
        useSaved = true;
        answer();
      };
      group.append(savedBtn);
      changeBase.append(baseLabel, group);
      sub.classList.add('trip-reading');
      sub.setAttribute('aria-live', 'polite');
      const line = el('div', 'answer-line');
      line.append(sub, changeBase);
      const art = el('slot');
      art.name = 'poster';
      const days = el('details', 'duration');
      days.open = !!trip.days;
      days.append(daysLabel, tripButtons('days', trip, answer), daily);
      const title = el('div', 'trip-title');
      title.append(el('h1', '', '일본 여행 수첩'));
      const home = el('a', '', 'MY LENS 홈으로 ←');
      home.href = '/mylens';
      title.append(home);
      const conditions = el('div', 'conditions');
      const toHome = el('a', '', 'MY LENS 홈에서 보기 →');
      toHome.href = '/mylens';
      conditions.append(summary, toHome);
      price.append(caption, big, line, input, err, act, conditions, keptLine);
      const previous = savedQuote(seen, c, mine);
      useSaved = !!previous;
      if (previous) changeBase.open = true;
      hero.append(price, art, days);
      const credit = el('small', 'credit', '한국은행 ECOS · ' + c.as_of + ' · 수수료 제외');
      price.insertBefore(credit, input);
      box.append(title, hero, el('slot'), guide);
      root.append(box);
    } else {
      if (preview) {
        ask.hidden = true;
        box.classList.add('teaser');
        input.querySelector('label').hidden = true;
        act.classList.add('preview');
        act.replaceChildren(go);
        note.textContent = '환전 수수료 제외';
      }
      box.append(input, err, example, big, sub, basis, act, note);
      root.append(ask, keptLine, box);
    }
    press();
    answer();
    paintKept();
    ask.addEventListener('click', () => {
      const open = box.hidden;
      box.hidden = !open;
      ask.setAttribute('aria-expanded', String(open));
      if (open) tell('lens_card_open');
    });
    new IntersectionObserver(
      (es, io) => {
        if (es.some((e) => e.isIntersecting)) {
          io.disconnect();
          tell('lens_card_view');
        }
      },
      { threshold: 0.5 },
    ).observe(travel || preview ? box : ask);
  }
}
if (!customElements.get('lens-card')) customElements.define('lens-card', LensCard);
