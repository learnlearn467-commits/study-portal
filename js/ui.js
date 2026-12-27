/* ============================================================
   ui.js — 共通ヘルパー・クイズエンジン・フラッシュカードエンジン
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

  /* ---------- 汎用クイズエンジン ----------
     options: {
       subject: 'idioms',
       title: '厳選イディオム500',
       questions: [{ key, prompt(html), sub, choices:[html], answer: index, explain(html) }],
       onExit(), onDone(result)
     }
  */
  UI.runQuiz = function (host, options) {
    const qs = options.questions;
    if (!qs || !qs.length) { host.innerHTML = '<div class="empty">出題できる問題がありません。</div>'; return; }
    let idx = 0, correctCount = 0, answered = false;
    const wrongKeys = [];
    const startTime = Date.now();

    function render() {
      if (idx >= qs.length) return renderResult();
      const q = qs[idx]; answered = false;
      host.innerHTML = `
        <div class="card">
          <div class="quiz-head">
            <span>${UI.esc(options.title || '')}</span>
            <span>${idx + 1} / ${qs.length}</span>
          </div>
          <div class="quiz-progress"><i style="width:${(idx / qs.length) * 100}%"></i></div>
          <div class="quiz-prompt">${q.prompt}</div>
          ${q.sub ? `<div class="quiz-sub">${q.sub}</div>` : ''}
          <div class="choices" id="qChoices">
            ${q.choices.map((c, i) => `<button class="choice" data-i="${i}" type="button"><span class="k">${'ABCD'[i]}</span><span>${c}</span></button>`).join('')}
          </div>
          <div id="qExplain"></div>
          <div class="quiz-foot">
            <button class="btn ghost small" id="qQuit" type="button">中断する</button>
            <button class="btn primary" id="qNext" type="button" disabled>${idx + 1 === qs.length ? '結果を見る' : '次の問題へ'}</button>
          </div>
        </div>`;
      const choices = UI.qsa('.choice', host);
      choices.forEach(btn => btn.addEventListener('click', () => onChoose(parseInt(btn.dataset.i, 10))));
      UI.qs('#qQuizQuit', host);
      UI.qs('#qQuit', host).addEventListener('click', () => { if (options.onExit) options.onExit(); });
      UI.qs('#qNext', host).addEventListener('click', () => { if (!answered) return; idx++; render(); });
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
        if (bi === i && !correct) btn.classList.add('wrong');
      });
      const ex = UI.qs('#qExplain', host);
      ex.innerHTML = `<div class="explain ${correct ? 'good' : 'bad'}"><b>${correct ? '正解！' : 'ざんねん…'}</b> ${q.explain || ''}</div>`;
      const nb = UI.qs('#qNext', host); nb.disabled = false; nb.focus({ preventScroll: true });
    }

    function renderResult() {
      const n = qs.length, pct = Math.round(correctCount / n * 100);
      const secs = Math.round((Date.now() - startTime) / 1000);
      const msg = pct >= 90 ? '最高！この調子 🎉' : pct >= 70 ? 'いい感じ！👍' : pct >= 50 ? '半分クリア。あと少し 💪' : 'ここは復習リストに入れておこう 📝';
      host.innerHTML = `
        <div class="card center">
          <div class="kicker">RESULT</div>
          <div class="result-score">${correctCount}<small> / ${n} 問正解</small></div>
          <p class="soft mt8">${pct}% ・ ${secs}秒 ・ ${msg}</p>
          <div class="mt16">
            <div class="quiz-progress" style="max-width:320px;margin:0 auto"><i style="width:${pct}%"></i></div>
          </div>
          ${wrongKeys.length ? `<p class="small muted mt12">間違えた ${wrongKeys.length} 問は「苦手復習キュー」に入りました。</p>` : ''}
          <div class="btn-row mt16" style="justify-content:center">
            ${wrongKeys.length ? '<button class="btn primary" id="rRetryWrong" type="button">間違えた問題をもう一度</button>' : ''}
            <button class="btn" id="rAgain" type="button">もう一回やる</button>
            <button class="btn ghost" id="rHome" type="button">ホームへ</button>
          </div>
        </div>`;
      const again = UI.qs('#rAgain', host); if (again) again.addEventListener('click', () => { idx = 0; correctCount = 0; wrongKeys.length = 0; render(); });
      const rw = UI.qs('#rRetryWrong', host);
      if (rw) rw.addEventListener('click', () => {
        const set = new Set(wrongKeys.map(String));
        const sub = qs.filter(q => set.has(String(q.key)));
        UI.runQuiz(host, Object.assign({}, options, { questions: UI.shuffle(sub), onExit: options.onExit }));
      });
      const rh = UI.qs('#rHome', host); if (rh) rh.addEventListener('click', () => { location.hash = '#/home'; });
      if (options.onDone) options.onDone({ correct: correctCount, total: n, wrongKeys });
    }

    render();
  };

  /* ---------- フラッシュカード ---------- */
  /* cards: [{ key, front(html), back(html) }] */
  UI.runDeck = function (host, options) {
    const cards = options.cards || [];
    if (!cards.length) { host.innerHTML = '<div class="empty">カードがありません。</div>'; return; }
    let i = 0, shown = false; const marks = { good: 0, bad: 0 };
    const order = UI.shuffle(cards);

    function render() {
      if (i >= order.length) {
        host.innerHTML = `<div class="card center">
          <div class="kicker">DECK COMPLETE</div>
          <h2>${order.length} 枚おわり！</h2>
          <p class="soft mt8">わかった ${marks.good} 枚 ／ もう一度 ${marks.bad} 枚</p>
          <div class="btn-row mt16" style="justify-content:center">
            <button class="btn primary" id="dAgain">もう一周</button>
            <button class="btn ghost" id="dHome">ホームへ</button>
          </div></div>`;
        UI.qs('#dAgain', host).addEventListener('click', () => { i = 0; marks.good = marks.bad = 0; render(); });
        UI.qs('#dHome', host).addEventListener('click', () => location.hash = '#/home');
        return;
      }
      const c = order[i];
      host.innerHTML = `
        <div class="card">
          <div class="quiz-head"><span>${UI.esc(options.title || 'フラッシュカード')}</span><span>${i + 1} / ${order.length}</span></div>
          <div class="quiz-progress"><i style="width:${i / order.length * 100}%"></i></div>
          <div class="flash" id="flashCard" tabindex="0" role="button" aria-label="タップで裏返す">
            ${shown ? `<div class="detail">${c.back}</div>` : `<div class="word">${c.front}</div>${c.hint ? `<div class="ipa">${c.hint}</div>` : ''}<div class="hint">タップで答えと解説を表示</div>`}
          </div>
          <div class="quiz-foot">
            <button class="btn ghost small" id="dQuit">やめる</button>
            <div class="btn-row">
              <button class="btn" id="dBad" ${shown ? '' : 'disabled'}>もう一度 😵</button>
              <button class="btn primary" id="dGood" ${shown ? '' : 'disabled'}>わかった 😊</button>
            </div>
          </div>
        </div>`;
      const flip = () => { shown = !shown; render(); };
      UI.qs('#flashCard', host).addEventListener('click', flip);
      UI.qs('#flashCard', host).addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } });
      UI.qs('#dQuit', host).addEventListener('click', () => { if (options.onExit) options.onExit(); });
      UI.qs('#dGood', host).addEventListener('click', () => { marks.good++; APP.recordAnswer(options.subject, c.key, true); i++; shown = false; render(); });
      UI.qs('#dBad', host).addEventListener('click', () => { marks.bad++; APP.recordAnswer(options.subject, c.key, false); i++; shown = false; render(); });
    }
    render();
  };

  window.UI = UI;
})();
