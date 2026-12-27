/* ============================================================
   grammar.js — 英文法（第6〜9・11〜12章）演習＋リファレンス
   ============================================================ */
(function () {
  'use strict';

  const D = window.GRAMMAR_DATA, JUDGE = window.GRAMMAR_JUDGE || [];
  const CH = D.chapters, RULES = D.rules, EX = D.examples;
  const chTitle = id => (CH.find(c => c.id === id) || {}).title || ('第' + id + '章');

  const state = { ch: 'all', mode: 'quiz-blank', refCh: 'all', refQ: '' };

  function exPool() {
    return state.ch === 'all' ? EX : EX.filter(e => e.ch === state.ch);
  }
  function reviewKeys() {
    const s = new Set(APP.wrongList('grammar').map(w => w.key));
    return EX.filter(e => s.has(String(e.id)));
  }

  function noLabel(e) { return e.noLabel || (typeof e.no === 'number' ? e.no : e.no); }

  /* ---------- 空所化 ---------- */
  function blankOut(en, key) {
    const tries = [key];
    if (key.indexOf(' / ') >= 0) tries.push(...key.split(' / '));
    if (key.indexOf('...') >= 0) tries.push(...key.split('...').map(s => s.trim()).filter(Boolean));
    for (const t of tries) {
      const k = t.trim();
      if (k.length < 2) continue;
      const re = new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      if (re.test(en)) return { html: UI.esc(en).replace(new RegExp(re.source, 'i'), '<span class="blank">＿＿＿</span>'), key: k };
    }
    // フォールバック：最後の語を空所に
    const m = en.match(/([A-Za-z][A-Za-z'\-]*)([^A-Za-z]*)$/);
    if (m) {
      const idx = en.lastIndexOf(m[1]);
      return { html: UI.esc(en.slice(0, idx)) + '<span class="blank">＿＿＿</span>' + UI.esc(en.slice(idx + m[1].length)), key: m[1] };
    }
    return null;
  }

  function distractorsForKey(correctKey, ch, n) {
    const wc = correctKey.trim().split(/\s+/).length;
    const pool = [...new Set(EX.filter(e => e.ch === ch && e.key !== correctKey && e.key.length < 42).map(e => e.key))].filter(k => k.toLowerCase() !== correctKey.toLowerCase());
    const same = pool.filter(k => k.trim().split(/\s+/).length === wc);
    if (same.length >= n) return UI.sample(same, n);
    const near = pool.filter(k => Math.abs(k.trim().split(/\s+/).length - wc) <= 1 && !same.includes(k));
    const out = [...same, ...UI.sample(near, Math.max(0, n - same.length))];
    if (out.length < n) out.push(...UI.sample(pool.filter(k => !out.includes(k)), n - out.length));
    return out.slice(0, n);
  }

  function buildQuestions() {
    const pool = exPool();
    const n = Math.min(pool.length, 10);
    let items = UI.sample(pool, n);
    if (state.mode === 'judge') {
      const poolJ = state.ch === 'all' ? JUDGE : JUDGE.filter(j => j.ch === state.ch);
      return UI.sample(poolJ, Math.min(poolJ.length, 10)).map((j, i) => ({
        key: 'judge-' + j.ch + '-' + i + '-' + j.en.slice(0, 12),
        prompt: `次の英文は正しい？ <span style="font-size:16px">○ / ×</span><div class="card-soft mt8" style="font-weight:700">${UI.esc(j.en)}</div>`,
        sub: `第${j.ch}章 ${UI.esc(chTitle(j.ch))}`,
        choices: ['○ 正しい', '× 誤り'], answer: j.ok ? 0 : 1,
        explain: UI.esc(j.explain)
      }));
    }
    const out = [];
    for (const e of items) {
      if (state.mode === 'quiz-ja') {
        const others = UI.sample(EX.filter(x => x.ch === e.ch && x.ja !== e.ja), 3).map(x => x.ja);
        const choices = UI.shuffle([e.ja, ...others]);
        out.push({
          key: e.id, prompt: UI.esc(e.en), sub: `#${noLabel(e)} の和訳は？`,
          choices: choices.map(UI.esc), answer: choices.indexOf(e.ja),
          explain: `<b>${UI.esc(e.en)}</b> ＝ ${UI.esc(e.ja)}<br>${UI.esc(e.pt)}（第${e.ch}章 p.${e.page}）`
        });
      } else if (state.mode === 'quiz-blank' || state.mode === 'quiz-key') {
        const bo = blankOut(e.en, e.key);
        if (!bo) continue;
        const ds = distractorsForKey(bo.key, e.ch, 3);
        if (ds.length < 3) continue;
        const choices = UI.shuffle([bo.key, ...ds]);
        out.push({
          key: e.id,
          prompt: bo.html,
          sub: state.mode === 'quiz-blank'
            ? `#${noLabel(e)} 空所に当てはまる語句は？`
            : `<span class="soft">${UI.esc(e.ja)}</span><div class="small muted mt8">この和訳に合う語句は？</div>`,
          choices: choices.map(UI.esc), answer: choices.indexOf(bo.key),
          explain: `<b>${UI.esc(e.en)}</b>（${UI.esc(e.ja)}）<br>${UI.esc(e.pt)}（第${e.ch}章 p.${e.page}）`
        });
      }
    }
    return out;
  }

  function setupHtml() {
    const cnt = state.ch === 'all' ? EX.length : EX.filter(e => e.ch === state.ch).length;
    const chs = [['all', `すべて（${EX.length}）`], ...CH.map(c => [String(c.id), `第${c.id}章 ${c.title}（${EX.filter(e => e.ch === c.id).length}）`])];
    const modes = [['quiz-blank', '空所補充（4択）'], ['quiz-key', '語句選択（和訳ヒント）'], ['quiz-ja', '4択（英→日）'], ['judge', '正誤（○×）']];
    return `
      <div class="card mb16">
        <div class="small muted mb8">章を選ぶ</div>
        <div class="chips" id="gChChips">${chs.map(([k, l]) => `<button class="chip ${state.ch === k ? 'active' : ''}" data-ch="${k}" type="button">${UI.esc(l)}</button>`).join('')}</div>
        <div class="small muted mb8 mt16">出題形式</div>
        <div class="chips" id="gModeChips">${modes.map(([k, l]) => `<button class="chip ${state.mode === k ? 'active' : ''}" data-mode="${k}" type="button">${l}</button>`).join('')}</div>
        <div class="divider"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <span class="soft small">対象：<b>${cnt}</b> 例文${state.mode === 'judge' ? '／正誤問題バンク' : ''} ・ 出題は10問（毎回ランダム）</span>
          <div class="btn-row">
            <button class="btn" id="gRefBtn" type="button">📖 この章のリファレンス</button>
            <button class="btn primary" id="gStart" type="button">クイズ開始</button>
          </div>
        </div>
      </div>
      <div id="gStage"></div>`;
  }

  /* ---------- リファレンス ---------- */
  function refHtml() {
    const q = state.refQ.trim().toLowerCase();
    const chs = state.refCh === 'all' ? CH : CH.filter(c => String(c.id) === state.refCh);
    const parts = [];
    for (const c of chs) {
      let rs = RULES.filter(r => r.ch === c.id);
      let es = EX.filter(e => e.ch === c.id);
      if (q) {
        rs = rs.filter(r => (r.title + ' ' + r.body + ' ' + r.kind).toLowerCase().includes(q));
        es = es.filter(e => (String(e.no) + ' ' + e.en + ' ' + e.ja + ' ' + e.key + ' ' + e.pt).toLowerCase().includes(q));
      }
      if (!rs.length && !es.length) continue;
      parts.push(`
        <div class="sec-title"><h2>第${c.id}章 ${UI.esc(c.title)} <span class="small muted">p.${c.pages[0]}–${c.pages[1]} ・ 例文${es.length} ・ ルール${rs.length}</span></h2></div>
        <div class="grid">
          ${rs.map(r => `<div class="rule ${r.kind === 'Focus' ? 'k-focus' : r.kind === 'TOPIC' ? 'k-topic' : ''}">
            <span class="kind">${UI.esc(r.kind.toUpperCase())}</span> ${r.id ? `<span class="small muted">${UI.esc(r.id)}</span>` : ''}
            <h3>${UI.esc(r.title)}</h3>
            <div class="body">${UI.esc(r.body)}</div>
            <div class="small muted mt8">p.${r.page}</div>
          </div>`).join('')}
          ${es.map(e => `<div class="ex-item">
            <span class="no">${UI.esc(noLabel(e))}</span>
            <div>
              <div class="en">${highlightKey(e.en, e.key)}</div>
              <div class="ja">${UI.esc(e.ja)}</div>
              <div class="pt">💡 ${UI.esc(e.pt)}</div>
            </div>
          </div>`).join('')}
        </div>`);
    }
    if (!parts.length) parts.push('<div class="empty">該当する項目がありません。</div>');
    if (state.refCh === 'all' && !q) {
      parts.unshift(`<p class="small muted mb8">第10章「接続詞」（p.294–325・例文424–472）は指示によりスキップしています。</p>`);
    }
    return parts.join('');
  }
  function highlightKey(en, key) {
    let out = UI.esc(en);
    const tries = [key, ...key.split(' / ')].map(s => s.trim()).filter(s => s.length > 1);
    for (const t of tries) {
      const re = new RegExp('(' + UI.esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'i');
      if (re.test(out)) { out = out.replace(re, '<span class="key">$1</span>'); break; }
    }
    return out;
  }

  function renderRef(host) {
    const chs = [['all', 'すべて'], ...CH.map(c => [String(c.id), `第${c.id}章 ${c.title}`])];
    host.innerHTML = `
      <div class="card mb16">
        <div class="chips mb12">${chs.map(([k, l]) => `<button class="chip ${state.refCh === k ? 'active' : ''}" data-rch="${k}" type="button">${UI.esc(l)}</button>`).join('')}</div>
        <input type="search" id="refQ" placeholder="キーワード検索（例：the、関係代名詞、as、仮定…）" value="${UI.esc(state.refQ)}">
      </div>
      <div id="refBody">${refHtml()}</div>`;
    UI.qsa('[data-rch]', host).forEach(b => b.addEventListener('click', () => { state.refCh = b.dataset.rch; renderRef(host); }));
    const inp = UI.qs('#refQ', host);
    inp.addEventListener('input', () => { state.refQ = inp.value; const pos = inp.selectionStart; UI.qs('#refBody', host).innerHTML = refHtml(); });
  }

  function render(main, query) {
    const review = query && query.mode === 'review';
    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">GRAMMAR</div><h1>🧩 英文法</h1><p>第6・7・8・9・11・12章（第10章 接続詞はスキップ）— 基本例文${EX.length}・ルール${RULES.length}を収録。</p></div>
      </div>
      <div class="seg mb16" id="gTabs">
        <button data-tab="quiz" class="${review ? '' : 'active'}">演習</button>
        <button data-tab="ref" class="${review ? 'active' : ''}">リファレンス</button>
      </div>
      <div id="gQuizWrap" class="${review ? 'hidden' : ''}">${setupHtml()}</div>
      <div id="gRefWrap" class="${review ? '' : 'hidden'}"></div>`;
    const qWrap = UI.qs('#gQuizWrap', main), rWrap = UI.qs('#gRefWrap', main);

    qWrap.querySelectorAll('#gChChips .chip').forEach(c => c.addEventListener('click', () => { state.ch = c.dataset.ch; qWrap.innerHTML = setupHtml(); bindSetup(); }));
    qWrap.querySelectorAll('#gModeChips .chip').forEach(c => c.addEventListener('click', () => { state.mode = c.dataset.mode; qWrap.innerHTML = setupHtml(); bindSetup(); }));
    function bindSetup() {
      UI.qs('#gStart', qWrap).addEventListener('click', start);
      UI.qs('#gRefBtn', qWrap).addEventListener('click', () => switchTab('ref'));
    }
    bindSetup();
    renderRef(rWrap);

    function switchTab(t) {
      main.querySelectorAll('#gTabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
      qWrap.classList.toggle('hidden', t !== 'quiz'); rWrap.classList.toggle('hidden', t !== 'ref');
      if (t === 'ref') renderRef(rWrap);
    }
    main.querySelectorAll('#gTabs button').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

    function start() {
      const stage = UI.qs('#gStage', qWrap);
      let qs;
      if (review) {
        const keys = reviewKeys();
        if (!keys.length) { stage.innerHTML = '<div class="empty">苦手キューは空です。まずは演習で10問解いてみよう。</div>'; return; }
        const savedMode = state.mode; const savedCh = state.ch;
        state.ch = 'all'; state.mode = 'quiz-blank';
        qs = buildQuestionsFrom(keys);
        state.mode = savedMode; state.ch = savedCh;
        UI.runQuiz(stage, { subject: 'grammar', title: '英文法・苦手復習', questions: qs, onExit: () => { stage.innerHTML = ''; } });
        return;
      }
      qs = buildQuestions();
      if (!qs.length) { stage.innerHTML = '<div class="empty">この条件では出題できません。別の形式を選んでください。</div>'; return; }
      UI.runQuiz(stage, { subject: 'grammar', title: '英文法 演習', questions: qs, onExit: () => { stage.innerHTML = ''; } });
    }
    function buildQuestionsFrom(list) {
      const out = [];
      for (const e of UI.shuffle(list).slice(0, 10)) {
        const bo = blankOut(e.en, e.key); if (!bo) continue;
        const ds = distractorsForKey(bo.key, e.ch, 3); if (ds.length < 3) continue;
        const choices = UI.shuffle([bo.key, ...ds]);
        out.push({ key: e.id, prompt: bo.html, sub: `#${noLabel(e)} 空所に当てはまる語句は？`, choices: choices.map(UI.esc), answer: choices.indexOf(bo.key), explain: `<b>${UI.esc(e.en)}</b>（${UI.esc(e.ja)}）<br>${UI.esc(e.pt)}（第${e.ch}章 p.${e.page}）` });
      }
      return out;
    }
    if (review) start();
  }

  window.renderGrammar = render;
})();
