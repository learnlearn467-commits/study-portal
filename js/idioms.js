/* ============================================================
   idioms.js — 厳選イディオム500
   ============================================================ */
(function () {
  'use strict';

  const D = window.IDIOM_DATA;
  const ALL = D.items, HAND = D.handwritten;
  const STOP = new Set(['a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'and', 'or', 'be', 'by', 'as', 'is', 'it', 'one', 'ones', 'oneself', 'ones\'', 'someone', 'something', 'some', 'any', 'no', 'not', 'out', 'up', 'off', 'down', 'from', 'into', 'over', 'away', 'A', 'B', 'Ving', 'V', 'SV', 'A\'s']);

  const state = { mode: 'quiz-en-ja', range: 'all', search: '' };

  function pool() {
    if (state.range === 'hand') return HAND.map(h => ({ id: h.id, en: h.en, ja: h.ja, eq: h.eq || '' }));
    if (state.range === 'review') {
      const keys = new Set(APP.wrongList('idioms').map(w => w.key));
      return [...ALL, ...HAND].filter(x => keys.has(String(x.id)));
    }
    if (state.range === 'all') return ALL;
    const [a, b] = state.range.split('-').map(Number);
    return ALL.filter(x => x.id >= a && x.id <= b);
  }

  function label(x) { return x.id.toString().match(/^h/) ? x.id.toUpperCase() : String(x.id).padStart(3, '0'); }

  function makeQuestions(list) {
    const n = Math.min(list.length, 10);
    const picked = UI.sample(list, n);
    const fullPool = [...ALL, ...HAND];
    if (state.mode === 'quiz-en-ja') {
      return picked.map(it => {
        const others = UI.sample(fullPool.filter(x => x.ja !== it.ja), 3).map(x => x.ja);
        const choices = UI.shuffle([it.ja, ...others]);
        return {
          key: it.id, prompt: UI.esc(it.en) + (it.eq ? `<div class="quiz-sub">${UI.esc(it.eq)}</div>` : ''),
          sub: `${label(it)} の意味は？`, choices: choices.map(UI.esc), answer: choices.indexOf(it.ja),
          explain: `<b>${UI.esc(it.en)}</b> ＝ ${UI.esc(it.ja)}`
        };
      });
    }
    if (state.mode === 'quiz-ja-en') {
      return picked.map(it => {
        const others = UI.sample(fullPool.filter(x => x.en !== it.en), 3).map(x => x.en);
        const choices = UI.shuffle([it.en, ...others]);
        return {
          key: it.id, prompt: UI.esc(it.ja),
          sub: `${label(it)} にあう英語は？`, choices: choices.map(UI.esc), answer: choices.indexOf(it.en),
          explain: `<b>${UI.esc(it.en)}</b> ＝ ${UI.esc(it.ja)}`
        };
      });
    }
    // 空所補充
    const vocab = [];
    fullPool.forEach(x => String(x.en).split(/\s+/).forEach(w => { const c = w.replace(/[.,!?()]/g, ''); if (c.length > 2 && !STOP.has(c) && /^[a-zA-Z'’\-]+$/.test(c)) vocab.push(c); }));
    const out = [];
    for (const it of picked) {
      const words = String(it.en).split(/\s+/).map(w => w.replace(/[.,!?()]/g, '')).filter(w => w.length > 2 && !STOP.has(w) && /^[a-zA-Z'’\-]+$/.test(w));
      if (!words.length) continue;
      const target = UI.sample(words, 1)[0];
      const re = new RegExp(target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const blanked = UI.esc(it.en).replace(re, '<span class="blank">＿＿＿</span>');
      const others = UI.sample(vocab.filter(w => w.toLowerCase() !== target.toLowerCase()), 3);
      const choices = UI.shuffle([target, ...others]);
      out.push({
        key: it.id, prompt: blanked,
        sub: `空所に当てはまる語は？（${UI.esc(it.ja)}）`, choices: choices.map(UI.esc), answer: choices.indexOf(target),
        explain: `<b>${UI.esc(it.en)}</b> ＝ ${UI.esc(it.ja)}`
      });
    }
    return out;
  }

  function setupHtml() {
    const cnt = pool().length;
    const ranges = [['all', '全範囲 001–500'], ['1-100', '001–100'], ['101-200', '101–200'], ['201-300', '201–300'], ['301-400', '301–400'], ['401-500', '401–500'], ['hand', `手書きメモ ${HAND.length}`], ['review', '苦手のみ']];
    const modes = [['quiz-en-ja', '英→日 4択'], ['quiz-ja-en', '日→英 4択'], ['quiz-blank', '空所補充'], ['flash', 'フラッシュカード'], ['list', '一覧・検索']];
    return `
      <div class="card mb16">
        <div class="small muted mb8">出題範囲</div>
        <div class="chips" id="rangeChips">
          ${ranges.map(([k, l]) => `<button class="chip ${state.range === k ? 'active' : ''}" data-range="${k}" type="button">${l}</button>`).join('')}
        </div>
        <div class="small muted mb8 mt16">学習モード</div>
        <div class="chips" id="modeChips">
          ${modes.map(([k, l]) => `<button class="chip ${state.mode === k ? 'active' : ''}" data-mode="${k}" type="button">${l}</button>`).join('')}
        </div>
        <div class="divider"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <span class="soft small">対象：<b>${cnt}</b> 件 ${state.range === 'review' ? '（間違えた・苦手マークした項目）' : ''}</span>
          ${state.mode === 'list' ? '' : `<button class="btn primary" id="idiomStart" type="button">${state.mode === 'flash' ? 'カードを始める' : 'クイズ開始（10問）'}</button>`}
        </div>
      </div>
      <div id="idiomStage"></div>`;
  }

  function starButton(x) {
    const on = !!(APP.state().flag.idioms && APP.state().flag.idioms[String(x.id)]);
    return `<button class="star ${on ? 'on' : ''}" data-star="${UI.esc(String(x.id))}" type="button" title="苦手マーク">${on ? '★ 苦手' : '☆ 苦手'}</button>`;
  }

  function renderList(host) {
    const q = state.search.trim();
    let list = pool();
    if (q) {
      const ql = q.toLowerCase();
      list = list.filter(x => (x.en + ' ' + x.ja + ' ' + (x.eq || '')).toLowerCase().includes(ql));
    }
    host.innerHTML = `
      <div class="card">
        <input type="search" id="idiomSearch" placeholder="英語・日本語で検索（例：granted、腹を立てる）" value="${UI.esc(q)}">
        <div class="small muted mt8">${list.length} 件表示</div>
        <div class="list mt12" id="idiomList">
          ${list.map(x => `<div class="row-item">
            <span class="idx">${label(x)}</span>
            <div class="body">
              <div class="en">${UI.hl(x.en, q)}</div>
              <div class="ja">${UI.hl(x.ja, q)}</div>
              ${x.eq ? `<div class="eq">${UI.hl(x.eq, q)}</div>` : ''}
            </div>
            <div class="acts">${starButton(x)}</div>
          </div>`).join('') || '<div class="empty">見つかりませんでした</div>'}
        </div>
      </div>`;
    const sb = UI.qs('#idiomSearch', host);
    sb.addEventListener('input', () => { state.search = sb.value; const pos = sb.selectionStart; renderList(host); const s2 = UI.qs('#idiomSearch', host); s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (e) { } });
    UI.qsa('[data-star]', host).forEach(btn => btn.addEventListener('click', () => {
      const on = APP.toggleFlag('idioms', btn.dataset.star);
      btn.classList.toggle('on', on); btn.textContent = on ? '★ 苦手' : '☆ 苦手';
    }));
  }

  function start(host) {
    const stage = UI.qs('#idiomStage', host);
    const list = pool();
    if (!list.length) { stage.innerHTML = '<div class="empty">この範囲に項目がありません（「苦手のみ」は、クイズで間違えると追加されます）。</div>'; return; }
    if (state.mode === 'flash') {
      const cards = list.map(it => ({
        key: it.id, front: UI.esc(it.en), hint: `${label(it)}`,
        back: `<div class="answer">${UI.esc(it.ja)}</div>${it.eq ? `<div class="small muted">${UI.esc(it.eq)}</div>` : ''}<div class="small muted" style="margin-top:6px">${label(it)} ・ ${UI.esc(it.en)}</div>`
      }));
      UI.runDeck(stage, { subject: 'idioms', title: '厳選イディオム フラッシュカード', cards, onExit: () => { stage.innerHTML = ''; } });
    } else {
      const qs = makeQuestions(list);
      UI.runQuiz(stage, { subject: 'idioms', title: '厳選イディオム500', questions: qs, onExit: () => { stage.innerHTML = ''; } });
    }
  }

  function render(main, query) {
    if (query && query.mode === 'review') state.range = 'review';
    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">IDIOMS 500</div><h1>📘 厳選イディオム500</h1><p>001〜500＋最終見開きの手書きメモ22件。範囲と形式を選んで演習。</p></div>
      </div>
      <div id="idiomSetup"></div>`;
    const setupHost = UI.qs('#idiomSetup', main);
    const draw = () => {
      setupHost.innerHTML = setupHtml();
      setupHost.querySelectorAll('#rangeChips .chip').forEach(c => c.addEventListener('click', () => { state.range = c.dataset.range; draw(); }));
      setupHost.querySelectorAll('#modeChips .chip').forEach(c => c.addEventListener('click', () => { state.mode = c.dataset.mode; draw(); }));
      const sb = UI.qs('#idiomStart', setupHost);
      if (sb) sb.addEventListener('click', () => start(setupHost));
      const stage = UI.qs('#idiomStage', setupHost);
      if (state.mode === 'list') renderList(stage);
      else if (query && query.mode === 'review' && state.range === 'review' && !setupHost._auto) { setupHost._auto = true; start(setupHost); }
    };
    draw();
  }

  window.renderIdioms = render;
})();
