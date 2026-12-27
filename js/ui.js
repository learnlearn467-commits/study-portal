/* ============================================================
   ui.js — 共通ヘルパー・モードバー・クイズエンジン（1問1画面フォーカス）・カード
   ============================================================ */
(function () {
  'use strict';
  const UI = {};

  UI.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  };
  UI.qs = (sel, root) => (root || document).querySelector(sel);
  UI.qsa = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  UI.shuffle = function (a) {
    const arr = a.slice();
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  };
  UI.sample = function (a, n) { return UI.shuffle(a).slice(0, n); };

  UI.toast = function (msg) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._tm); t._tm = setTimeout(() => t.classList.remove('show'), 1800);
  };

  UI.applyTheme = function () {
    const th = (APP.state().settings.theme) || 'auto';
    document.documentElement.setAttribute('data-theme', th);
  };

  UI.hl = function (text, q) {
    const esc = UI.esc(text || '');
    if (!q) return esc;
    const re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
    return esc.replace(re, '<mark>$1</mark>');
  };

  UI.fmtPct = (c, a) => (a ? Math.round(c / a * 100) + '%' : '—');

  /* ---------- 統一モードバー（📖 マジ講義 / ⚡ クイズ / …） ---------- */
  UI.modebar = function (items, active) {
    return `<nav class="modebar" role="tablist" aria-label="学習モード">${items.map(it => `
      <button class="mode-item ${it.id === active ? 'on' : ''}" data-mode="${it.id}" type="button" role="tab" aria-selected="${it.id === active}">
        <span class="mi-ic" aria-hidden="true">${it.icon}</span>
        <span class="mi-tx"><b>${UI.esc(it.label)}</b>${it.sub ? `<small>${UI.esc(it.sub)}</small>` : ''}</span>
      </button>`).join('')}</nav>`;
  };

  /* クイズ集中モードの後始末 */
  function endFocus() {
    document.body.classList.remove('quiz-focus');
  }

  /* ---------- 汎用クイズエンジン（1問1画面フォーカス） ----------
     options: {
       subject: 'idioms',
       title: '厳選イディオム500',
       questions: [{ key, prompt(html), sub, choices:[html], answer: index, explain(html), hint(html) }],
       onExit(), onDone(result)
     }
  */
  UI.runQuiz = function (host, options) {
    const qs = options.questions;
    if (!qs || !qs.length) { host.innerHTML = '<div class="empty">出題できる問題がありません。</div>'; return; }
    document.body.classList.add('quiz-focus');
    let idx = 0, correctCount = 0, answered = false;
    const wrongKeys = [];
    let startTime = Date.now();
    const total = qs.length;
    const title = options.title || '';
    let scoreBefore = 0;

    function exit() {
      endFocus();
      if (options.onExit) options.onExit();
    }

    function render() {
      if (idx >= total) return renderResult();
      const q = qs[idx]; answered = false;
      host.innerHTML = `
        <div class="quiz-card" role="group" aria-label="クイズ">
          <div class="quiz-top">
            <button class="quiz-quit" id="qQuit" type="button" aria-label="クイズをやめる">✕ やめる</button>
            <div class="quiz-top-mid">${UI.esc(title)}</div>
            <div class="quiz-badges">
              <span class="quiz-score" aria-label="現在の正解数">✓ 正解 ${correctCount}</span>
              <span class="quiz-count" aria-label="問題番号">${idx + 1} / ${total}</span>
            </div>
          </div>
          <div class="quiz-progress" aria-hidden="true"><i style="width:${(idx / total) * 100}%"></i></div>
          <div class="quiz-prompt">${q.prompt}</div>
          ${q.sub ? `<div class="quiz-sub">${q.sub}</div>` : ''}
          <div class="choices" id="qChoices">
            ${q.choices.map((c, i) => `<button class="choice" data-i="${i}" type="button"><span class="k" aria-hidden="true">${'ABCD'[i]}</span><span>${c}</span></button>`).join('')}
          </div>
          <div id="qExplain"></div>
        </div>`;
      UI.qsa('.choice', host).forEach(btn => btn.addEventListener('click', () => onChoose(parseInt(btn.dataset.i, 10))));
      UI.qs('#qQuit', host).addEventListener('click', exit);
      scoreBefore = correctCount;
    }

    function onChoose(i) {
      if (answered) return; answered = true;
      const q = qs[idx]; const correct = i === q.answer;
      if (correct) correctCount++; else wrongKeys.push(q.key);
      APP.recordAnswer(options.subject, q.key, correct);
      UI.qsa('.choice', host).forEach(btn => {
        const bi = parseInt(btn.dataset.i, 10);
        btn.disabled = true;
        if (bi === q.answer) btn.classList.add('correct');
        else if (bi === i) btn.classList.add('wrong');
        else btn.classList.add('dim');
      });
      const scoreEl = UI.qs('.quiz-score', host);
      if (scoreEl) scoreEl.textContent = '✓ 正解 ' + correctCount;
      const bar = UI.qs('.quiz-progress i', host);
      if (bar) bar.style.width = ((idx + 1) / total) * 100 + '%';
      const ex = UI.qs('#qExplain', host);
      ex.innerHTML = `
        <div class="explain-card ${correct ? 'good' : 'bad'}" role="status">
          <div class="ec-head">${correct ? '✅ 正解！' : '❌ ざんねん…'}</div>
          <div class="ec-body">${q.explain || ''}</div>
          ${q.hint ? `<div class="ec-hint">💡 ${q.hint}</div>` : ''}
        </div>
        <button class="next-btn" id="qNext" type="button">${idx + 1 === total ? '結果を見る →' : '次の問題へ →'}</button>`;
      const nb = UI.qs('#qNext', host);
      nb.addEventListener('click', () => { idx++; render(); });
      try { ex.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { }
      nb.focus({ preventScroll: true });
    }

    function renderResult() {
      const n = qs.length, pct = Math.round(correctCount / n * 100);
      const secs = Math.round((Date.now() - startTime) / 1000);
      const msg = pct >= 90 ? '最高！この調子 🎉' : pct >= 70 ? 'いい感じ！👍' : pct >= 50 ? '半分クリア。あと少し 💪' : 'ここは復習リストに入れておこう 📝';
      host.innerHTML = `
        <div class="result-card">
          <div class="kicker">RESULT</div>
          <div class="result-score">${correctCount}<small> / ${n} 問正解</small></div>
          <p class="result-msg">${pct}% ・ ${secs}秒 ・ ${msg}</p>
          <div class="result-bar"><i style="width:${pct}%"></i></div>
          ${wrongKeys.length ? `<p class="small muted mt12">間違えた ${wrongKeys.length} 問は「苦手復習キュー」に入りました。</p>` : ''}
          <div class="result-actions">
            ${wrongKeys.length ? '<button class="btn primary big" id="rRetryWrong" type="button">間違えた問題をもう一度</button>' : ''}
            <button class="btn big" id="rAgain" type="button">もう一回やる</button>
            ${options.onExit ? '<button class="btn ghost big" id="rSetup" type="button">設定にもどる</button>' : ''}
            <button class="btn ghost big" id="rHome" type="button">ホームへ</button>
          </div>
        </div>`;
      const again = UI.qs('#rAgain', host); if (again) again.addEventListener('click', () => { idx = 0; correctCount = 0; wrongKeys.length = 0; startTime = Date.now(); render(); });
      const rw = UI.qs('#rRetryWrong', host);
      if (rw) rw.addEventListener('click', () => {
        const set = new Set(wrongKeys.map(String));
        const sub = qs.filter(q => set.has(String(q.key)));
        UI.runQuiz(host, Object.assign({}, options, { questions: UI.shuffle(sub), title: (title ? title + '・' : '') + '間違えた問題' }));
      });
      const rs = UI.qs('#rSetup', host); if (rs) rs.addEventListener('click', exit);
      const rh = UI.qs('#rHome', host); if (rh) rh.addEventListener('click', () => { endFocus(); location.hash = '#/home'; });
      if (options.onDone) options.onDone({ correct: correctCount, total: n, wrongKeys });
    }

    render();
  };

  /* ---------- フラッシュカード ---------- */
  /* cards: [{ key, front(html), back(html), hint }] */
  UI.runDeck = function (host, options) {
    const cards = options.cards || [];
    if (!cards.length) { host.innerHTML = '<div class="empty">カードがありません。</div>'; return; }
    document.body.classList.add('quiz-focus');
    let i = 0, shown = false; const marks = { good: 0, bad: 0 };
    const order = UI.shuffle(cards);

    function exit() { endFocus(); if (options.onExit) options.onExit(); }

    function render() {
      if (i >= order.length) {
        host.innerHTML = `<div class="result-card">
          <div class="kicker">DECK COMPLETE</div>
          <h2>${order.length} 枚おわり！</h2>
          <p class="result-msg">わかった ${marks.good} 枚 ／ もう一度 ${marks.bad} 枚</p>
          <div class="result-actions">
            <button class="btn primary big" id="dAgain" type="button">もう一周</button>
            ${options.onExit ? '<button class="btn big" id="dSetup" type="button">設定にもどる</button>' : ''}
            <button class="btn ghost big" id="dHome" type="button">ホームへ</button>
          </div></div>`;
        UI.qs('#dAgain', host).addEventListener('click', () => { i = 0; marks.good = marks.bad = 0; render(); });
        const ds = UI.qs('#dSetup', host); if (ds) ds.addEventListener('click', exit);
        UI.qs('#dHome', host).addEventListener('click', () => { endFocus(); location.hash = '#/home'; });
        return;
      }
      const c = order[i];
      host.innerHTML = `
        <div class="quiz-card">
          <div class="quiz-top">
            <button class="quiz-quit" id="dQuit" type="button">✕ やめる</button>
            <div class="quiz-top-mid">${UI.esc(options.title || 'フラッシュカード')}</div>
            <div class="quiz-badges"><span class="quiz-count">${i + 1} / ${order.length}</span></div>
          </div>
          <div class="quiz-progress" aria-hidden="true"><i style="width:${(i / order.length) * 100}%"></i></div>
          <div class="flash" id="flashCard" tabindex="0" role="button" aria-label="タップで裏返す">
            ${shown ? `<div class="detail">${c.back}</div>` : `<div class="word">${c.front}</div>${c.hint ? `<div class="ipa">${c.hint}</div>` : ''}<div class="hint">タップで答えと解説を表示</div>`}
          </div>
          <div class="quiz-foot">
            <div class="btn-row" style="width:100%">
              <button class="btn big" id="dBad" style="flex:1" ${shown ? '' : 'disabled'}>もう一度 😵</button>
              <button class="btn primary big" id="dGood" style="flex:1" ${shown ? '' : 'disabled'}>わかった 😊</button>
            </div>
          </div>
        </div>`;
      const flip = () => { shown = !shown; render(); };
      UI.qs('#flashCard', host).addEventListener('click', flip);
      UI.qs('#flashCard', host).addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } });
      UI.qs('#dQuit', host).addEventListener('click', exit);
      UI.qs('#dGood', host).addEventListener('click', () => { marks.good++; APP.recordAnswer(options.subject, c.key, true); i++; shown = false; render(); });
      UI.qs('#dBad', host).addEventListener('click', () => { marks.bad++; APP.recordAnswer(options.subject, c.key, false); i++; shown = false; render(); });
    }
    render();
  };

  window.UI = UI;
})();
