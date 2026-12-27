/* ============================================================
   leap.js — LEAP英単語 2,300語
   ============================================================ */
(function () {
  'use strict';

  const DATA = window.LEAP_DATA;
  const PARTS = ['Part 1', 'Part 2', 'Part 3', 'Part 4', '+α'];
  const state = { part: 'all', sec: 'all', mode: 'quiz-en-ja', review: false, search: '', limit: 60 };
  let secMap = {};

  PARTS.forEach(p => { secMap[p] = [...new Set(DATA.filter(d => d.part === p).map(d => d.sec))]; });

  function basePool() {
    return state.part === 'all' ? DATA : DATA.filter(d => d.part === state.part);
  }
  function pool() {
    let l = basePool();
    if (state.sec !== 'all') l = l.filter(d => d.sec === state.sec);
    if (state.review) { const keys = new Set(APP.wrongList('leap').map(w => w.key)); l = l.filter(d => keys.has(String(d.id))); }
    return l;
  }
  function primaryMeaning(r) {
    const m = (r.mean || []).find(x => x.primary) || (r.mean || [])[0];
    return m ? m.ja : '';
  }
  function meaningText(r) {
    return (r.mean || []).map(m => (m.pos ? '[' + m.pos + '] ' : '') + m.ja).join(' / ');
  }

  function makeQuestions(list) {
    const picked = UI.sample(list, Math.min(list.length, 10));
    const full = DATA;
    if (state.mode === 'quiz-en-ja') {
      return picked.map(r => {
        const ans = primaryMeaning(r);
        const others = UI.sample(full.filter(x => primaryMeaning(x) !== ans), 3).map(primaryMeaning);
        const choices = UI.shuffle([ans, ...others]);
        return {
          key: r.id, prompt: `${UI.esc(r.word)}<span class="quiz-sub" style="margin-left:10px">${UI.esc(r.ipa || '')}</span>`,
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

  function setupHtml() {
    const cnt = pool().length;
    const pOpts = [['all', `すべて（${DATA.length}）`], ...PARTS.map(p => [p, `${p}（${DATA.filter(d => d.part === p).length}）`])];
    const secs = state.part === 'all' ? [] : secMap[state.part] || [];
    const modes = [['quiz-en-ja', '4択 英→日'], ['quiz-ja-en', '4択 日→英'], ['flash', 'フラッシュカード'], ['list', '一覧・検索']];
    return `
      <div class="card mb16">
        <div class="controls">
          <label class="field grow">Part
            <select id="lPart">${pOpts.map(([v, l]) => `<option value="${UI.esc(v)}" ${state.part === v ? 'selected' : ''}>${UI.esc(l)}</option>`).join('')}</select>
          </label>
          ${secs.length ? `<label class="field grow">セクション
            <select id="lSec"><option value="all">すべて</option>${secs.map(s => `<option value="${UI.esc(s)}" ${state.sec === s ? 'selected' : ''}>${UI.esc(s)}</option>`).join('')}</select>
          </label>` : ''}
          <label class="field" style="justify-content:flex-end">
            <span style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:var(--ink)"><input type="checkbox" id="lReview" ${state.review ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--brand)"> 苦手のみ</span>
          </label>
        </div>
        <div class="small muted mb8">学習モード</div>
        <div class="chips" id="lModeChips">${modes.map(([k, l]) => `<button class="chip ${state.mode === k ? 'active' : ''}" data-mode="${k}" type="button">${l}</button>`).join('')}</div>
        <div class="divider"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <span class="soft small">対象：<b>${cnt}</b> 語</span>
          ${state.mode === 'list' ? '' : `<button class="btn primary" id="lStart" type="button">${state.mode === 'flash' ? 'カードを始める' : 'クイズ開始（10問）'}</button>`}
        </div>
      </div>
      <div id="lStage"></div>`;
  }

  function renderList(host) {
    const q = state.search.trim().toLowerCase();
    let list = pool();
    if (q) list = list.filter(r => (r.word + ' ' + meaningText(r) + ' ' + (r.core || '') + ' ' + (r.cat || '')).toLowerCase().includes(q));
    const shown = list.slice(0, state.limit);
    host.innerHTML = `
      <div class="card">
        <input type="search" id="lSearch" placeholder="単語・意味で検索（例：agree、賛成）" value="${UI.esc(state.search)}">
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
        ${list.length > shown.length ? `<div class="center mt12"><button class="btn small" id="lMore" type="button">もっと見る（＋60）</button></div>` : ''}
      </div>`;
    const sb = UI.qs('#lSearch', host);
    sb.addEventListener('input', () => { state.search = sb.value; state.limit = 60; const pos = sb.selectionStart; renderList(host); const s2 = UI.qs('#lSearch', host); s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (e) { } });
    const more = UI.qs('#lMore', host); if (more) more.addEventListener('click', () => { state.limit += 60; renderList(host); });
    UI.qsa('[data-star]', host).forEach(b => b.addEventListener('click', () => { const on = APP.toggleFlag('leap', b.dataset.star); b.classList.toggle('on', on); b.textContent = on ? '★ 苦手' : '☆ 苦手'; }));
  }

  function start(host) {
    const stage = UI.qs('#lStage', host);
    const list = pool();
    if (!list.length) { stage.innerHTML = '<div class="empty">この条件に単語がありません（「苦手のみ」はクイズで間違えると追加されます）。</div>'; return; }
    if (state.mode === 'flash') {
      const cards = list.slice(0, 300).map(r => ({ key: r.id, front: UI.esc(r.word), hint: `${UI.esc(r.ipa || '')} ・ ${UI.esc(r.part)}`, back: backHtml(r) }));
      UI.runDeck(stage, { subject: 'leap', title: 'LEAP フラッシュカード', cards, onExit: () => { stage.innerHTML = ''; } });
    } else {
      UI.runQuiz(stage, { subject: 'leap', title: 'LEAP英単語', questions: makeQuestions(list), onExit: () => { stage.innerHTML = ''; } });
    }
  }

  function render(main, query) {
    if (query && query.mode === 'review') state.review = true;
    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">LEAP 2,300</div><h1>🔤 LEAP英単語 2,300語</h1><p>Part 1〜4＋α。語源・コアイメージ・混同ペア・関連語・例文つき。</p></div>
      </div>
      <div id="lSetup"></div>`;
    const host = UI.qs('#lSetup', main);
    const draw = () => {
      host.innerHTML = setupHtml();
      UI.qs('#lPart', host).addEventListener('change', e => { state.part = e.target.value; state.sec = 'all'; state.limit = 60; draw(); });
      const sc = UI.qs('#lSec', host); if (sc) sc.addEventListener('change', e => { state.sec = e.target.value; state.limit = 60; draw(); });
      UI.qs('#lReview', host).addEventListener('change', e => { state.review = e.target.checked; draw(); });
      host.querySelectorAll('#lModeChips .chip').forEach(c => c.addEventListener('click', () => { state.mode = c.dataset.mode; draw(); }));
      const sb = UI.qs('#lStart', host); if (sb) sb.addEventListener('click', () => start(host));
      const stage = UI.qs('#lStage', host);
      if (state.mode === 'list') renderList(stage);
      else if (query && query.mode === 'review' && state.review && !host._auto) { host._auto = true; start(host); }
    };
    draw();
  }

  window.renderLeap = render;
})();
