/* ============================================================
   leap.js — LEAP英単語 2,300語（クイズ / カード / 一覧・検索）
   ============================================================ */
(function () {
  'use strict';

  const DATA = window.LEAP_DATA;
  const PARTS = ['Part 1', 'Part 2', 'Part 3', 'Part 4', '+α'];
  const state = { tab: 'quiz', part: 'all', sec: 'all', quizMode: 'quiz-en-ja', quizCount: 10, review: false, search: '', limit: 60 };
  let secMap = {};
  PARTS.forEach(p => { secMap[p] = [...new Set(DATA.filter(d => d.part === p).map(d => d.sec))]; });

  function basePool() { return state.part === 'all' ? DATA : DATA.filter(d => d.part === state.part); }
  function pool() {
    let l = basePool();
    if (state.sec !== 'all') l = l.filter(d => d.sec === state.sec);
    if (state.review) { const keys = new Set(APP.wrongList('leap').map(w => w.key)); l = l.filter(d => keys.has(String(d.id))); }
    return l;
  }
  function primaryMeaning(r) { const m = (r.mean || []).find(x => x.primary) || (r.mean || [])[0]; return m ? m.ja : ''; }
  function meaningText(r) { return (r.mean || []).map(m => (m.pos ? '[' + m.pos + '] ' : '') + m.ja).join(' / '); }

  function makeQuestions(list) {
    const picked = UI.sample(list, Math.min(list.length, state.quizCount));
    const full = DATA;
    if (state.quizMode === 'quiz-en-ja') {
      return picked.map(r => {
        const ans = primaryMeaning(r);
        const others = UI.sample(full.filter(x => primaryMeaning(x) !== ans), 3).map(primaryMeaning);
        const choices = UI.shuffle([ans, ...others]);
        return {
          key: r.id, prompt: `${UI.esc(r.word)}<span class="quiz-sub" style="margin-left:var(--sp-3)">${UI.esc(r.ipa || '')}</span>`,
          sub: `${UI.esc(r.part)} ・ ${UI.esc(r.cat)} — 意味は？`, choices: choices.map(UI.esc), answer: choices.indexOf(ans),
          explain: `<b>${UI.esc(r.word)}</b>：${UI.esc(meaningText(r))}${r.core ? `<br>コアイメージ：${UI.esc(r.core)}` : ''}`
        };
      });
    }
    return picked.map(r => {
      const ans = r.word;
      const others = UI.sample(full.filter(x => x.word !== ans && x.word.toLowerCase() !== ans.toLowerCase()), 3).map(x => x.word);
      const choices = UI.shuffle([ans, ...others]);
      return {
        key: r.id, prompt: `${UI.esc(meaningText(r))}`,
        sub: `${UI.esc(r.part)} ・ ${UI.esc(r.cat)} — この意味の単語は？`, choices: choices.map(UI.esc), answer: choices.indexOf(ans),
        explain: `<b>${UI.esc(r.word)}</b> ${UI.esc(r.ipa || '')}：${UI.esc(meaningText(r))}${r.core ? `<br>コアイメージ：${UI.esc(r.core)}` : ''}`
      };
    });
  }

  function backHtml(r) {
    const parts = [];
    parts.push(`<div class="answer">${UI.esc(r.word)} <span class="small muted" style="font-weight:600">${UI.esc(r.ipa || '')}</span></div>`);
    parts.push(`<div class="mt8">${(r.mean || []).map(m => `<div><b>${UI.esc(m.pos || '')}</b> ${UI.esc(m.ja)}</div>`).join('')}</div>`);
    if (r.core) parts.push(`<h4>コアイメージ</h4><div>${UI.esc(r.core)}</div>`);
    if (r.ety && (r.ety.b || r.ety.n)) parts.push(`<h4>語源</h4><div>${r.ety.b ? UI.esc(r.ety.b) : ''}${r.ety.n ? '<br>' + UI.esc(r.ety.n) : ''}</div>`);
    if (r.cmp && r.cmp.length) parts.push(`<h4>比較・混同ペア</h4><div>${r.cmp.map(c => UI.esc(typeof c === 'string' ? c : JSON.stringify(c))).join('<br>')}</div>`);
    if (r.expr && r.expr.length) parts.push(`<h4>重要表現</h4><div>${r.expr.map(e => `<div>・<b>${UI.esc(e.en)}</b> ${UI.esc(e.ja)}${e.note ? `<span class="muted small"> ${UI.esc(e.note)}</span>` : ''}</div>`).join('')}</div>`);
    if (r.rel && r.rel.length) parts.push(`<h4>関連語</h4><div>${r.rel.map(x => `<span class="small">[${UI.esc(x.t || '')}] ${UI.esc(x.w)} ${UI.esc(x.m || '')}</span>`).join(' ／ ')}</div>`);
    if (r.notes && r.notes.length) parts.push(`<h4>注意</h4><div>${r.notes.map(n => UI.esc(n)).join('<br>')}</div>`);
    if (r.ex && r.ex.length) parts.push(`<h4>例文</h4><div>${r.ex.slice(0, 3).map(e => `<div>${UI.esc(e.en)}<br><span class="muted">${UI.esc(e.ja)}</span></div>`).join('<div style="height:6px"></div>')}</div>`);
    return parts.join('');
  }

  function filterControlsHtml() {
    const pOpts = [['all', `すべて（${DATA.length}）`], ...PARTS.map(p => [p, `${p}（${DATA.filter(d => d.part === p).length}）`])];
    const secs = state.part === 'all' ? [] : secMap[state.part] || [];
    return `<div class="controls" style="margin-bottom:0">
      <label class="field grow">Part
        <select id="lPart">${pOpts.map(([v, l]) => `<option value="${UI.esc(v)}" ${state.part === v ? 'selected' : ''}>${UI.esc(l)}</option>`).join('')}</select>
      </label>
      ${secs.length ? `<label class="field grow">セクション
        <select id="lSec"><option value="all">すべて</option>${secs.map(s => `<option value="${UI.esc(s)}" ${state.sec === s ? 'selected' : ''}>${UI.esc(s)}</option>`).join('')}</select>
      </label>` : ''}
      <label class="field" style="justify-content:flex-end">
        <span style="display:flex;align-items:center;gap:var(--sp-2);font-size:var(--fs-sub);font-weight:700;color:var(--ink)"><input type="checkbox" id="lReview" ${state.review ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--brand)"> 苦手のみ</span>
      </label>
    </div>`;
  }
  function bindFilterControls(host, redraw) {
    const p = UI.qs('#lPart', host); if (p) p.addEventListener('change', e => { state.part = e.target.value; state.sec = 'all'; state.limit = 60; redraw(); });
    const s = UI.qs('#lSec', host); if (s) s.addEventListener('change', e => { state.sec = e.target.value; state.limit = 60; redraw(); });
    const r = UI.qs('#lReview', host); if (r) r.addEventListener('change', e => { state.review = e.target.checked; state.limit = 60; redraw(); });
  }

  /* ---------- クイズタブ ---------- */
  function renderQuizTab(host, main) {
    const cnt = pool().length;
    host.innerHTML = `<div class="quiz-setup">
      <div class="lecture-block">
        <div class="setup-block">${filterControlsHtml()}</div>
        <div class="setup-block">
          <div class="setup-label">✍️ 出題形式</div>
          <div class="chips" id="lModeChips">${[['quiz-en-ja', '4択 英→日'], ['quiz-ja-en', '4択 日→英']].map(([k, l]) => `<button class="chip ${state.quizMode === k ? 'active' : ''}" data-qmode="${k}" type="button">${l}</button>`).join('')}</div>
        </div>
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">🔢 問題数</div>
          <div class="chips" id="lCountChips">${[5, 10, 20].map(n => `<button class="chip ${state.quizCount === n ? 'active' : ''}" data-count="${n}" type="button">${n}問</button>`).join('')}</div>
        </div>
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${cnt}</b> 語 ・ 出題 <b>${Math.min(cnt, state.quizCount)}</b> 問</div>
          <div class="btn-row"><button class="btn primary big" id="lStart" type="button">クイズ開始 →</button></div>
        </div>
      </div>
    </div><div id="lStage"></div>`;
    const setup = UI.qs('.quiz-setup', host);
    const stage = UI.qs('#lStage', host);
    const redraw = () => renderQuizTab(host, main);
    bindFilterControls(host, redraw);
    host.querySelectorAll('[data-qmode]').forEach(b => b.addEventListener('click', () => { state.quizMode = b.dataset.qmode; redraw(); }));
    host.querySelectorAll('[data-count]').forEach(b => b.addEventListener('click', () => { state.quizCount = Number(b.dataset.count); redraw(); }));
    UI.qs('#lStart', host).addEventListener('click', () => {
      const list = pool();
      if (!list.length) { UI.toast('この条件に単語がありません'); return; }
      main.classList.add('in-quiz'); setup.classList.add('hidden'); try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
      UI.runQuiz(stage, { subject: 'leap', title: 'LEAP英単語 クイズ', questions: makeQuestions(list), onExit: () => { main.classList.remove('in-quiz'); setup.classList.remove('hidden'); stage.innerHTML = ''; } });
    });
  }

  /* ---------- カードタブ ---------- */
  function renderCardTab(host, main) {
    const cnt = pool().length;
    host.innerHTML = `<div class="quiz-setup">
      <div class="lecture-block">
        <div class="setup-block">${filterControlsHtml()}</div>
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${cnt}</b> 語（先頭300語まで）・ タップで裏返す</div>
          <div class="btn-row"><button class="btn primary big" id="lCardStart" type="button">カードを始める →</button></div>
        </div>
      </div>
    </div><div id="lStage"></div>`;
    const setup = UI.qs('.quiz-setup', host);
    const stage = UI.qs('#lStage', host);
    const redraw = () => renderCardTab(host, main);
    bindFilterControls(host, redraw);
    UI.qs('#lCardStart', host).addEventListener('click', () => {
      const list = pool();
      if (!list.length) { UI.toast('この条件に単語がありません'); return; }
      const cards = list.slice(0, 300).map(r => ({ key: r.id, front: UI.esc(r.word), hint: `${UI.esc(r.ipa || '')} ・ ${UI.esc(r.part)}`, back: backHtml(r) }));
      main.classList.add('in-quiz'); setup.classList.add('hidden'); try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
      UI.runDeck(stage, { subject: 'leap', title: 'LEAP 単語カード', cards, onExit: () => { main.classList.remove('in-quiz'); setup.classList.remove('hidden'); stage.innerHTML = ''; } });
    });
  }

  /* ---------- 一覧・検索タブ ---------- */
  function renderListTab(host, main) {
    host.innerHTML = `<div class="lecture-block" style="margin-bottom:16px">${filterControlsHtml()}</div>
      <div class="lecture-block" id="lListWrap"></div>`;
    const redraw = () => { const h2 = UI.qs('#lListWrap', host); if (h2) { h2.innerHTML = listHtml(); bindList(h2); } };
    bindFilterControls(host, redraw);
    const wrap = UI.qs('#lListWrap', host);
    wrap.innerHTML = listHtml();
    bindList(wrap);
  }
  function listHtml() {
    const q = state.search.trim().toLowerCase();
    let list = pool();
    if (q) list = list.filter(r => (r.word + ' ' + meaningText(r) + ' ' + (r.core || '') + ' ' + (r.cat || '')).toLowerCase().includes(q));
    const shown = list.slice(0, state.limit);
    return `<input type="search" id="lSearch" placeholder="単語・意味で検索（例：agree、賛成）" value="${UI.esc(state.search)}" aria-label="単語を検索">
      <div class="small muted mt8">${list.length} 語ヒット${list.length > shown.length ? `（上位 ${shown.length} 語を表示）` : ''}</div>
      <div class="list mt12">
        ${shown.map(r => {
          const on = !!(APP.state().flag.leap && APP.state().flag.leap[String(r.id)]);
          return `<div class="row-item">
            <span class="idx">${r.id}</span>
            <div class="body">
              <div class="en">${UI.hl(r.word, q)} <span class="small muted">${UI.esc(r.ipa || '')}</span> <span class="badge" style="font-size:10px">${UI.esc(r.part)}</span></div>
              <div class="ja">${UI.esc(meaningText(r))}</div>
              ${r.core ? `<div class="eq">コア：${UI.esc(r.core)}</div>` : ''}
            </div>
            <div class="acts"><button class="star ${on ? 'on' : ''}" data-star="${r.id}" type="button">${on ? '★ 苦手' : '☆ 苦手'}</button></div>
          </div>`;
        }).join('') || '<div class="empty">見つかりませんでした</div>'}
      </div>
      ${list.length > shown.length ? `<div class="center mt12"><button class="btn small" id="lMore" type="button">もっと見る（＋60）</button></div>` : ''}`;
  }
  function bindList(wrap) {
    const sb = UI.qs('#lSearch', wrap);
    if (sb) sb.addEventListener('input', () => { state.search = sb.value; state.limit = 60; const pos = sb.selectionStart; wrap.innerHTML = listHtml(); bindList(wrap); const s2 = UI.qs('#lSearch', wrap); s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (e) { } });
    const more = UI.qs('#lMore', wrap); if (more) more.addEventListener('click', () => { state.limit += 60; wrap.innerHTML = listHtml(); bindList(wrap); });
    UI.qsa('[data-star]', wrap).forEach(b => b.addEventListener('click', () => { const on = APP.toggleFlag('leap', b.dataset.star); b.classList.toggle('on', on); b.textContent = on ? '★ 苦手' : '☆ 苦手'; }));
  }

  /* ---------- ルーター ---------- */
  function render(main, query) {
    const review = query && query.mode === 'review';
    if (query && query.tab) {
      const t = query.tab;
      if (t === 'quiz') state.tab = 'quiz';
      else if (t === 'card' || t === 'flash') state.tab = 'card';
      else if (t === 'list' || t === 'search') state.tab = 'list';
    }
    if (review) { state.tab = 'quiz'; state.review = true; }

    const modes = [
      { id: 'quiz', icon: '⚡', label: 'クイズ', sub: '4択 英→日 / 日→英' },
      { id: 'card', icon: '🃏', label: 'カード', sub: '語源・コア・例文つき' },
      { id: 'list', icon: '🔍', label: '一覧・検索', sub: '2,300語を検索' }
    ];
    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">LEAP 2,300</div><h1>🔤 LEAP英単語 2,300語</h1><p>Part 1〜4＋α。語源・コアイメージ・混同ペア・関連語・例文つき。</p></div>
      </div>
      ${UI.modebar(modes, state.tab)}
      <div id="lBody"></div>`;
    const body = UI.qs('#lBody', main);
    UI.qsa('.mode-item', main).forEach(b => b.addEventListener('click', () => { state.tab = b.dataset.mode; render(main); }));
    if (state.tab === 'quiz') renderQuizTab(body, main);
    else if (state.tab === 'card') renderCardTab(body, main);
    else renderListTab(body, main);

    if (review && state.tab === 'quiz') {
      const list = pool();
      if (list.length) {
        setTimeout(() => {
          const st = UI.qs('.quiz-setup', body), stage = UI.qs('#lStage', body);
          if (st) st.classList.add('hidden');
          main.classList.add('in-quiz');
          UI.runQuiz(stage, { subject: 'leap', title: 'LEAP英単語 ・ 苦手復習', questions: makeQuestions(list), onExit: () => { main.classList.remove('in-quiz'); if (st) st.classList.remove('hidden'); stage.innerHTML = ''; } });
        }, 0);
      }
    }
  }

  window.renderLeap = render;
})();
