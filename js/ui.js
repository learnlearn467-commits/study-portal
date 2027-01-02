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

  /* ---------- 検索欄のIME対応（全教科共通） ----------
     - 検索 <input> 要素自体は再描画しない前提。値の変化だけを onApply(value) に渡す。
     - 日本語IMEや iPhone の10キー入力では英語も未確定（コンポジション）状態のまま input が来るため、
       compositionstart〜compositionend の間は描画をスキップし、確定時に1回だけ反映する。
     - input ハンドラ内で focus() / setSelectionRange() は絶対に呼ばない（未確定バッファ・キャレットが壊れるため）。
  */
  UI.bindSearchInput = function (inp, onApply) {
    if (!inp) return;
    let composing = false;
    let last = inp.value;
    const apply = () => {
      const v = inp.value;
      if (v === last) return;   // compositionend 直後の重複 input でも描画は1回だけ
      last = v;
      onApply(v);
    };
    inp.addEventListener('compositionstart', () => { composing = true; });
    inp.addEventListener('compositionend', () => { composing = false; apply(); });
    inp.addEventListener('input', (e) => {
      if (composing || (e && e.isComposing)) return;
      apply();
    });
    // 未確定のままフォーカスが外れた場合の保険
    inp.addEventListener('blur', () => { if (composing) { composing = false; apply(); } });
  };

  UI.shuffle = function (a) {
    const arr = a.slice();
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  };
  UI.sample = function (a, n) { return UI.shuffle(a).slice(0, n); };

  /* ---------- 出題数・出題対象フィルタの共通ヘルパー ----------
     - 出題数: 数値（問）または 'all'（全問）。母数より大きい数値は母数すべてを出題。
     - フィルタ: all(すべて) / todo(未達成) / wrong(間違えたやつ) / learning(習得中：合格3回の教科のみ)
       todo     = 3回合格の教科(need > 1)は「まだ1回もクイズしていない（未着手）」項目。
                  esp_state_v1.seen に記録がなく、passCount 0・wrong 記録なしの項目だけ（習得中・誤答済みは含めない）。
                  それ以外の教科(need === 1)は従来どおり「まだ1回も正解していない（未正解）」項目 = passCount < need。
       wrong    = esp_state_v1.wrong[subject] に記録がある項目（誤答・分からないで記録。正解2回で自動的に外れる）
       learning = need > 1 で 0 < passCount < need の項目（合格1〜2回）
  */
  UI.countLabel = function (v) { return String(v) === 'all' ? '全問' : String(v) + '問'; };
  UI.resolveCount = function (poolLength, count) {
    if (String(count) === 'all' || String(count) === '99') return poolLength;
    const n = Number(count) || 0;
    return Math.min(poolLength, n);
  };
  UI.countChipsHtml = function (current, attr, base) {
    const list = [];
    (base || [10, 20]).forEach(v => { const s = String(v); if (!list.includes(s)) list.push(s); });
    ['50', '100', 'all'].forEach(s => { if (!list.includes(s)) list.push(s); });
    return list.map(s => `<button type="button" class="chip ${String(current) === s ? 'active' : ''}" data-${attr}="${s}" aria-pressed="${String(current) === s}">${UI.countLabel(s)}</button>`).join('');
  };
  UI.filterDefs = function (subjectId, opts) {
    const need = APP.passNeed(subjectId);
    const defs = [
      { id: 'all', label: 'すべて' },
      { id: 'due', label: '🧠 今日の復習' },
      { id: 'todo', label: need > 1 ? '未達成' : '未達成(未正解)' },
      { id: 'wrong', label: '間違えたやつ' }
    ];
    if (need > 1) defs.push({ id: 'learning', label: '習得中(1〜2/' + need + ')' });
    if (opts && opts.flag) defs.push({ id: 'flag', label: '★ 苦手' });
    return defs;
  };
  /* ---------- ★ 苦手（esp_state_v1.flag）トグル＆判定（全教科共通） ---------- */
  UI.isFlagged = function (subjectId, key) {
    const f = (APP.state().flag || {})[subjectId] || {};
    return !!f[String(key)];
  };
  UI.flagLabel = function (on, long) {
    if (long) return on ? '★ 苦手登録済み' : '☆ 苦手に登録';
    return on ? '★ 苦手' : '☆ 苦手';
  };
  UI.flagBtnHtml = function (subjectId, key, opts) {
    opts = opts || {};
    const on = UI.isFlagged(subjectId, key);
    const long = !!opts.long;
    return `<button type="button" class="star flag-toggle${on ? ' on' : ''}" data-flag-key="${UI.esc(String(key))}"${long ? ' data-flag-long="1"' : ''} aria-pressed="${on}" title="${UI.esc(opts.title || '苦手マーク')}">${UI.flagLabel(on, long)}</button>`;
  };
  /* root 内の [data-flag-key] ボタンを現在の flag 状態にそろえる（再描画しないので状態維持） */
  UI.paintFlagButtons = function (root, subjectId) {
    if (!root) return;
    UI.qsa('[data-flag-key]', root).forEach(b => {
      const on = UI.isFlagged(subjectId, b.dataset.flagKey);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
      b.textContent = UI.flagLabel(on, b.dataset.flagLong === '1');
    });
  };
  /* root へクリック委譲を1回だけ張る（動的に増える結果行にも効く） */
  UI.bindFlagToggles = function (root, subjectId) {
    if (!root || root._flagToggleBound) return;
    root._flagToggleBound = true;
    root.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('[data-flag-key]') : null;
      if (!b || !root.contains(b)) return;
      e.preventDefault();
      APP.toggleFlag(subjectId, b.dataset.flagKey);
      UI.paintFlagButtons(root, subjectId);
      try { root.dispatchEvent(new CustomEvent('flagtoggle', { bubbles: false })); } catch (err) { /* ignore */ }
    });
  };
  /* 1回でもクイズ・カードで解いた記録があるか（seen が正本。旧データ対策で pass>0 / wrong 記録も見る） */
  UI.isAttempted = function (subjectId, key) {
    const k = String(key);
    const st = APP.state();
    if (st.seen && st.seen[subjectId] && st.seen[subjectId][k]) return true;
    if (APP.passCount(subjectId, k) > 0) return true;
    const w = (st.wrong || {})[subjectId] || {};
    return !!w[k];
  };
  UI.filterMatch = function (subjectId, key, filterId) {
    if (!filterId || filterId === 'all') return true;
    const k = String(key);
    if (filterId === 'due') return APP.isDue(subjectId, k);
    if (filterId === 'flag') return UI.isFlagged(subjectId, k);
    if (filterId === 'wrong') {
      const w = (APP.state().wrong || {})[subjectId] || {};
      return !!w[k];
    }
    const need = APP.passNeed(subjectId);
    const c = APP.passCount(subjectId, k);
    if (filterId === 'todo') return need > 1 ? !UI.isAttempted(subjectId, k) : c < need;
    if (filterId === 'learning') return need > 1 && c > 0 && c < need;
    return true;
  };
  UI.filterHintHtml = function (subjectId, opts) {
    const need = APP.passNeed(subjectId);
    const dueNote = '「🧠 今日の復習」は一度学習した項目のうち、忘却曲線の復習期限が今日以前にきた項目だけ（未着手は入りません。★苦手に登録すると期限を今日に引き戻します）。';
    const flagNote = (opts && opts.flag) ? '「★ 苦手」は☆/★ボタンで登録した項目だけに絞り込みます。' : '';
    if (need > 1) {
      return '「未達成」はまだ1回もクイズしていない項目（未着手）。「習得中(1〜2/' + need + ')」は合格1〜' + (need - 1) + '回（あと1〜' + (need - 1) + '回で習得）。「間違えたやつ」は誤答・分からないで記録され、正解2回で自動的に外れます。' + dueNote + flagNote;
    }
    return '「未達成(未正解)」はまだ1回も正解していない項目（1回正解で達成）。「間違えたやつ」は誤答・分からないで記録され、正解2回で自動的に外れます。' + dueNote + flagNote;
  };
  UI.applyFilter = function (subjectId, items, keyFn, filterId) {
    if (!filterId || filterId === 'all') return items;
    return items.filter(it => UI.filterMatch(subjectId, keyFn ? keyFn(it) : it.key, filterId));
  };
  UI.filterCounts = function (subjectId, keys) {
    const out = { all: 0, due: 0, todo: 0, wrong: 0, learning: 0, flag: 0 };
    const need = APP.passNeed(subjectId);
    const w = (APP.state().wrong || {})[subjectId] || {};
    const fl = (APP.state().flag || {})[subjectId] || {};
    const seen = new Set();
    (keys || []).forEach(raw => {
      const k = String(raw);
      if (seen.has(k)) return;
      seen.add(k);
      out.all++;
      const c = APP.passCount(subjectId, k);
      if (APP.isDue(subjectId, k)) out.due++;
      if (need > 1) { if (!UI.isAttempted(subjectId, k)) out.todo++; }
      else if (c < need) out.todo++;
      if (need > 1 && c > 0 && c < need) out.learning++;
      if (w[k]) out.wrong++;
      if (fl[k]) out.flag++;
    });
    return out;
  };
  UI.filterChipsHtml = function (subjectId, current, attr, counts, opts) {
    return UI.filterDefs(subjectId, opts).map(d => {
      const n = counts && counts[d.id] != null ? counts[d.id] : null;
      const on = current === d.id;
      return `<button type="button" class="chip fl-chip ${on ? 'active' : ''}" data-${attr}="${d.id}" aria-pressed="${on}">${UI.esc(d.label)}${n != null ? ` <b class="fl-n">(${Number(n).toLocaleString('en-US')})</b>` : ''}</button>`;
    }).join('');
  };
  UI.filterEmptyNote = function (poolLength) {
    return poolLength ? '' : '<div class="filter-empty" role="status">🌱 該当する問題はまだありません。範囲やフィルタを変えてみてね。</div>';
  };

  /* ---------- セッション完了画面：詳細モーダル（ぼんぼん・汎用クイズ共通） ---------- */
  UI.openDetailModal = function (title, bodyHtml, opts) {
    opts = opts || {};
    const prevModal = document.getElementById('resDetailModal');
    if (prevModal) prevModal.remove();
    const prevFocus = document.activeElement;
    const el = document.createElement('div');
    el.className = 'res-modal';
    el.id = 'resDetailModal';
    el.innerHTML = `<div class="res-modal-back" data-res-close></div>
      <div class="res-modal-card" role="dialog" aria-modal="true" aria-label="${UI.esc(title || '詳細')}">
        <div class="res-modal-head"><span class="res-modal-title">${UI.esc(title || '詳細')}</span><button type="button" class="res-modal-x" data-res-close aria-label="閉じる">✕</button></div>
        <div class="res-modal-body">${bodyHtml}</div>
      </div>`;
    document.body.appendChild(el);
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    const close = () => {
      document.removeEventListener('keydown', onKey);
      if (el.parentNode) el.remove();
      try { if (prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true }); } catch (e) { }
    };
    el.querySelectorAll('[data-res-close]').forEach(b => b.addEventListener('click', close));
    document.addEventListener('keydown', onKey);
    const x = el.querySelector('.res-modal-x'); if (x) { try { x.focus({ preventScroll: true }); } catch (e) { } }
    el._close = close;
    if (opts.onOpen) opts.onOpen(el, close);
    return el;
  };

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

  /* ---------- 忘却曲線SRSの共通表示パーツ ---------- */
  /* クイズ解説内の1行バッジ：「次回の復習：1日後（段階 1/5）」 */
  UI.srsLineHtml = function (subjectId, key) {
    let info = null;
    try { info = APP.nextReviewInfo(subjectId, String(key)); } catch (e) { info = null; }
    if (!info) return '';
    return `<div class="ec-srs" data-srs-stage="${info.stage}" data-srs-due="${UI.esc(info.due)}">🧠 次回の復習：<b>${UI.esc(info.daysLabel)}</b>（段階 ${info.stage}/${info.max}）</div>`;
  };
  /* 教科ページ上部（プログレスパネル直下）の「🧠 今日の復習：N問」ピル＋即開始ボタン */
  UI.dueBannerHtml = function (subjectId) {
    let n = 0;
    try { n = APP.dueCount(subjectId); } catch (e) { n = 0; }
    const href = (window.PORTAL_DUE_HREF && window.PORTAL_DUE_HREF[subjectId]) || null;
    return `<div class="srs-due-row${n ? ' has' : ''}" data-due-subject="${UI.esc(subjectId)}" data-due-count="${n}">` +
      `<span class="srs-pill">🧠 今日の復習：<b>${n}</b>問</span>` +
      (n ? (href ? `<a class="btn small primary srs-go" href="${href}">▶ 今日の復習を始める</a>` : '<span class="small muted srs-due-note">クイズの「🧠 今日の復習」フィルタから復習できます</span>')
        : '<span class="small muted srs-due-done">今日の復習は完了 ✨</span>') +
      '</div>';
  };

  function decodeEntities(s) {
    return String(s == null ? '' : s).replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos|nbsp);/g, (m, e) => {
      if (e === 'amp') return '&';
      if (e === 'lt') return '<';
      if (e === 'gt') return '>';
      if (e === 'quot') return '"';
      if (e === 'apos') return "'";
      if (e === 'nbsp') return ' ';
      const n = e.charAt(1) === 'x' || e.charAt(1) === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return isNaN(n) ? m : String.fromCodePoint(n); } catch (err) { return m; }
    });
  }
  function stripHtml(s) {
    return decodeEntities(String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
  }

  /* ---------- 達成率パネル（全教科共通・3回合格基準の明示） ---------- */
  UI.progressPanel = function (subjectId) {
    let p;
    try { p = APP.progressOf(subjectId); } catch (e) { p = null; }
    if (!p) return '';
    const sub = (APP.getSubject && APP.getSubject(subjectId)) || {};
    const need = p.need;
    const rule = need > 1 ? '合格' + need + '回で習得' : '1回正解で達成';
    const doneWord = need > 1 ? '習得' : '達成';
    const learn = (need > 1 && p.learning) ? ' ・ 習得中 ' + p.learning : '';
    const secs = (p.sections || []).filter(s => s.total > 0);
    return '<section class="prog-panel" aria-label="' + UI.esc(sub.name || subjectId) + 'の達成率" data-progress-subject="' + UI.esc(subjectId) + '" data-progress-pct="' + p.pct + '">' +
      '<div class="prog-head">' +
      '<div class="prog-title">📊 達成率 <b class="prog-pct">' + p.pctText + '</b></div>' +
      '<div class="prog-nums"><b>' + p.done + '</b> / ' + p.total + ' ' + UI.esc(p.unit) + doneWord + learn + ' ・ <span class="prog-rule">' + rule + '</span></div>' +
      '</div>' +
      '<div class="prog-bar" role="img" aria-label="達成率 ' + p.pctText + '"><i style="width:' + p.barPct + '%"></i></div>' +
      (secs.length ? '<div class="prog-sections">' + secs.map(s =>
        '<div class="prog-sec" data-sec="' + UI.esc(s.id) + '">' +
        '<div class="prog-sec-head"><span class="prog-sec-label">' + UI.esc(s.label) + '</span><span class="prog-sec-num">' + s.done + '/' + s.total + (s.total ? '（' + s.pctText + '）' : '') + '</span></div>' +
        '<div class="prog-sec-bar"><i style="width:' + s.barPct + '%"></i></div>' +
        '</div>').join('') + '</div>' : '') +
      '</section>' + UI.dueBannerHtml(subjectId);
  };

  /* ---------- 統一モードバー（📖 マジ講義 / ⚡ クイズ / …） ---------- */
  UI.modebar = function (items, active) {
    return `<nav class="modebar" role="tablist" aria-label="学習モード">${items.map(it => `
      <button class="mode-item ${it.id === active ? 'on' : ''}${it.hot ? ' mode-hot' : ''}" data-mode="${it.id}" type="button" role="tab" aria-selected="${it.id === active}">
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
       questions: [{ key, word, prompt(html), sub, choices:[html], answer: index, explain(html), hint(html) }],
       onExit(), onDone(result)
     }
  */
  UI.runQuiz = function (host, options) {
    const qs = options.questions;
    if (!qs || !qs.length) { host.innerHTML = '<div class="empty">出題できる問題がありません。</div>'; return; }
    document.body.classList.add('quiz-focus');
    const subject = options.subject;
    const need = APP.passNeed(subject);
    let idx = 0, correctCount = 0, answered = false;
    let combo = 0, maxCombo = 0, newlyMastered = 0;
    const wrongKeys = [];
    const results = [];
    let startTime = Date.now();
    const total = qs.length;
    const title = options.title || '';
    const flagToggle = !!options.flagToggle;   /* ★ 苦手トグルを出すか（ぼんぼん・イディオム等） */
    let keyHandler = null;

    function clearKeys() {
      if (keyHandler) { document.removeEventListener('keydown', keyHandler); keyHandler = null; }
    }

    function exit() {
      clearKeys();
      endFocus();
      if (options.onExit) options.onExit();
    }

    function bindKeys() {
      clearKeys();
      keyHandler = function (e) {
        const ae = document.activeElement;
        if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) return;
        if (answered) {
          if (e.key === 'Enter') { e.preventDefault(); const nb = UI.qs('#qNext', host); if (nb) nb.click(); }
          return;
        }
        if (qs[idx] && qs[idx].type === 'typing') return;   /* タイピング問題は入力欄のEnterで回答 */
        if (/^[1-4]$/.test(e.key)) { e.preventDefault(); onChoose(parseInt(e.key, 10) - 1); }
        else if (e.key === '0') { e.preventDefault(); onChoose(-1); }
        else if (flagToggle && (e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          const cq = qs[idx]; if (cq) { APP.toggleFlag(subject, cq.key); UI.paintFlagButtons(host, subject); }
        }
      };
      document.addEventListener('keydown', keyHandler);
    }

    function render() {
      if (idx >= total) return renderResult();
      const q = qs[idx]; answered = false;
      const isTyping = q.type === 'typing';
      host.innerHTML = `
        <div class="quiz-card" role="group" aria-label="クイズ">
          <div class="quiz-top">
            <button class="quiz-quit" id="qQuit" type="button" aria-label="クイズをやめる">✕ やめる</button>
            <div class="quiz-top-mid">${UI.esc(title)}</div>
            <div class="quiz-badges">
              <span class="quiz-score" aria-label="現在の正解数">✓ 正解 ${correctCount}</span>
              <span class="quiz-count" aria-label="問題番号">${idx + 1} / ${total}</span>
              ${window.FX ? FX.toggleHtml('small') : ''}
            </div>
          </div>
          <div class="quiz-progress" aria-hidden="true"><i style="width:${(idx / total) * 100}%"></i></div>
          ${flagToggle
            ? `<div class="q-meta-row">${need > 1 ? `<div class="q-pass-badge ${APP.passCount(subject, q.key) >= need ? 'good' : ''}">${APP.passCount(subject, q.key) >= need ? '✓ 習得 ' + need + '/' + need : '合格 ' + APP.passCount(subject, q.key) + '/' + need}</div>` : ''}${UI.flagBtnHtml(subject, q.key, { title: '苦手マーク (F)' })}</div>`
            : (need > 1 ? `<div class="q-pass-badge ${APP.passCount(subject, q.key) >= need ? 'good' : ''}">${APP.passCount(subject, q.key) >= need ? '✓ 習得 ' + need + '/' + need : '合格 ' + APP.passCount(subject, q.key) + '/' + need}</div>` : '')}
          <div class="quiz-prompt">${q.prompt}</div>
          ${q.sub ? `<div class="quiz-sub">${q.sub}</div>` : ''}
          ${isTyping
            ? `<div class="ix-type-box">
                 <input type="text" id="qTypeInput" class="ix-type-input" placeholder="${UI.esc(q.placeholder || '英語で入力')}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="答えを英語で入力">
                 <button class="btn primary ix-type-submit" id="qTypeSubmit" type="button">答える</button>
               </div>
               <div class="ix-type-fb" id="qTypeFeedback" role="status"></div>`
            : `<div class="choices" id="qChoices">
            ${q.choices.map((c, i) => `<button class="choice" data-i="${i}" type="button"><span class="k" aria-hidden="true">${i + 1}</span><span class="ct">${c}</span></button>`).join('')}
          </div>`}
          <button class="qn-dontknow" id="qDontKnow" type="button">？ 分からない（要復習に記録）<span class="kbd" aria-hidden="true">${isTyping ? '?' : '0'}</span></button>
          <div id="qExplain"></div>
        </div>`;
      if (isTyping) {
        const inp = UI.qs('#qTypeInput', host);
        const sb = UI.qs('#qTypeSubmit', host);
        const submitTyping = () => {
          if (answered) return;
          const v = inp ? String(inp.value || '') : '';
          if (!v.trim()) { if (inp) inp.focus(); return; }
          onChoose(0, v);
        };
        if (sb) sb.addEventListener('click', submitTyping);
        if (inp) {
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submitTyping(); } });
          setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (e) { try { inp.focus(); } catch (e2) { } } }, 30);
        }
      } else {
        UI.qsa('.choice', host).forEach(btn => btn.addEventListener('click', () => onChoose(parseInt(btn.dataset.i, 10))));
      }
      const dk = UI.qs('#qDontKnow', host); if (dk) dk.addEventListener('click', () => onChoose(-1));
      UI.qs('#qQuit', host).addEventListener('click', exit);
      if (flagToggle) UI.bindFlagToggles(host, subject);
      bindKeys();
    }

    function onChoose(i, typed) {
      if (answered) return; answered = true;
      clearKeys();
      const q = qs[idx];
      const isTyping = q.type === 'typing';
      let correct;
      let typedText = '';
      if (isTyping) {
        typedText = String(typed == null ? '' : typed).trim();
        const norm = (s) => String(s == null ? '' : s).toLowerCase().replace(/[’‘]/g, "'").replace(/[.,!?;:"]/g, ' ').replace(/\s+/g, ' ').trim();
        correct = i >= 0 && !!typedText && (q.accept || []).some(a => norm(a) === norm(typedText));
      } else {
        correct = i >= 0 && i === q.answer;
      }
      const before = APP.passCount(subject, q.key);
      if (correct) {
        correctCount++; combo++; if (combo > maxCombo) maxCombo = combo;
      } else {
        combo = 0; wrongKeys.push(q.key);
      }
      APP.recordAnswer(subject, q.key, correct);
      const after = APP.passCount(subject, q.key);
      const isNew = correct && need > 1 && before < need && after >= need;
      if (isNew) newlyMastered++;
      results.push({ correct: correct, prompt: stripHtml(q.prompt), answer: stripHtml(q.explain), key: q.key, rawPrompt: q.prompt, rawExplain: q.explain, rawSub: q.sub, rawHint: q.hint, word: q.word || '' });
      if (isTyping) {
        const inp = UI.qs('#qTypeInput', host);
        const sb = UI.qs('#qTypeSubmit', host);
        if (inp) { inp.disabled = true; inp.classList.add(correct ? 'correct' : 'wrong'); }
        if (sb) sb.disabled = true;
        const fb = UI.qs('#qTypeFeedback', host);
        if (fb) fb.innerHTML = correct
          ? `⭕ 正解！ <b>${UI.esc(q.answerText || typedText)}</b>`
          : `答え： <b>${UI.esc(q.answerText || '')}</b>${typedText ? `（あなたの答え：${UI.esc(typedText)}）` : ''}`;
      } else {
        UI.qsa('.choice', host).forEach(btn => {
          const bi = parseInt(btn.dataset.i, 10);
          btn.disabled = true;
          if (bi === q.answer) btn.classList.add('correct');
          else if (bi === i) btn.classList.add('wrong');
          else btn.classList.add('dim');
        });
      }
      const dk = UI.qs('#qDontKnow', host); if (dk) dk.disabled = true;
      const pb = UI.qs('.q-pass-badge', host);
      if (pb && need > 1) {
        pb.classList.toggle('good', after >= need);
        pb.textContent = after >= need ? '✓ 習得 ' + need + '/' + need : '合格 ' + after + '/' + need;
      }
      const scoreEl = UI.qs('.quiz-score', host);
      if (scoreEl) scoreEl.textContent = '✓ 正解 ' + correctCount;
      const bar = UI.qs('.quiz-progress i', host);
      if (bar) bar.style.width = ((idx + 1) / total) * 100 + '%';
      /* 演出（正解時）：タップ位置からパーティクル＋波紋、コンボ／MASTEREDトースト */
      if (correct && window.FX) {
        let cx = null, cy = null;
        if (i >= 0) {
          const b = UI.qsa('.choice', host)[i];
          if (b) { const r = b.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
        }
        if (cx == null) { const rc = UI.qs('.quiz-card', host); if (rc) { const r = rc.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + 140; } }
        const label = q.word || stripHtml(q.prompt).slice(0, 28);
        FX.burst(cx, cy, { combo: combo, mastered: isNew });
        FX.combo(combo);
        if (FX.se) { if (isNew) FX.se.mastered(); else FX.se.correct(combo); }
        if (isNew) FX.mastered(label);
      } else if (!correct && window.FX && FX.se) {
        FX.se.wrong(i < 0 ? 'dontknow' : 'wrong');
      }
      const passLine = need > 1
        ? `<div class="ec-pass">${after >= need ? (isNew ? `🎉 合格 ${after}/${need} ・ 習得済みになりました！` : `✅ 習得済み（${after}/${need}）`) : `📌 合格 ${after}/${need} ・ あと${need - after}回で習得`}</div>`
        : '';
      const ex = UI.qs('#qExplain', host);
      ex.innerHTML = `
        <div class="explain-card ${correct ? 'good' : 'bad'}" role="status">
          <div class="ec-head">${correct ? '✅ 正解！' : (i < 0 ? '🤔 分からない → 要復習に記録' : '❌ ざんねん…')}${correct && combo >= 3 ? ` <span class="ec-combo">${combo} COMBO!</span>` : ''}</div>
          <div class="ec-body">${q.explain || ''}</div>
          ${passLine}
          ${UI.srsLineHtml(subject, q.key)}
          ${q.hint ? `<div class="ec-hint">💡 ${q.hint}</div>` : ''}
          ${flagToggle ? `<div class="ec-flag">${UI.flagBtnHtml(subject, q.key, { title: '苦手マーク' })}</div>` : ''}
        </div>
        <button class="next-btn" id="qNext" type="button">${idx + 1 === total ? '結果を見る' : '次の問題へ'} (Enter) →</button>`;
      const nb = UI.qs('#qNext', host);
      nb.addEventListener('click', () => { idx++; render(); });
      try { ex.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { }
      nb.focus({ preventScroll: true });
    }

    function renderResult() {
      clearKeys();
      try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
      const n = qs.length, pct = Math.round(correctCount / n * 100);
      if (window.FX && FX.se) FX.se.complete(pct);
      const secs = Math.round((Date.now() - startTime) / 1000);
      const msg = pct >= 90 ? '最高！この調子 🎉' : pct >= 70 ? 'いい感じ！👍' : pct >= 50 ? '半分クリア。あと少し 💪' : 'ここは復習リストに入れておこう 📝';
      const wrongN = wrongKeys.length;
      const isExCloze = /例文穴埋め/.test(title || '');
      const listTitle = subject === 'idioms' ? (isExCloze ? '出題一覧' : '出題イディオム一覧') : '出題一覧';
      const fmtNo = (r, ri) => {
        const k = String(r.key == null ? '' : r.key);
        if (subject === 'idioms' && /^\d+$/.test(k)) return k.padStart(3, '0');
        if (/^\d+$/.test(k) && k.length <= 4) return k.padStart(4, '0');
        return String(ri + 1).padStart(3, '0');
      };
      const listMean = (r) => {
        let t = r.answer || '';
        if (subject === 'idioms') {
          const mm = r.rawExplain ? /<span class="ec-answer">([\s\S]*?)<\/span>/.exec(r.rawExplain) : null;
          if (mm) t = stripHtml(mm[1]);
          const w = String(r.word || '');
          if (w && t.indexOf(w) === 0) t = t.slice(w.length).replace(/^\s*[＝=]\s*/, '');
          const eqPos = t.indexOf('＝') >= 0 ? t.indexOf('＝') : t.indexOf('=');
          if (eqPos >= 0) {
            const right = t.slice(eqPos + 1).trim();
            t = right || t.slice(0, eqPos).trim();
          }
        }
        return t;
      };
      /* 全問（数百〜2,000問）でも軽く保つため、出題一覧は先頭100件から「もっと見る」で追加表示 */
      const ROW_STEP = 100;
      const rowHtml = (r, ri) => `<li class="res-row result-row ${r.correct ? 'ok' : 'ng'}" data-res-ri="${ri}">
              <span class="rl-mark res-mark" aria-label="${r.correct ? '正解' : '不正解'}">${r.correct ? '✓' : '✕'}</span>
              <span class="rl-no res-no">${fmtNo(r, ri)}</span>
              <span class="rl-main res-main"><b class="rl-prompt res-word">${UI.esc(r.prompt || r.word || '')}</b><span class="rl-ans res-mean">${UI.esc(listMean(r))}</span></span>
              <button type="button" class="res-det" data-res-detail="${ri}" aria-label="${UI.esc((r.word || r.prompt || '').slice(0, 30))}の詳細を開く">詳細</button>
            </li>`;
      const firstRows = Math.min(results.length, ROW_STEP);
      const listHtml = results.length ? `<div class="res-card res-list-card result-list-wrap">
          <div class="res-list-h result-list-title">${listTitle}<span>（${results.length}問）</span></div>
          <ol class="res-list result-list" id="qResultList">
            ${results.slice(0, firstRows).map(rowHtml).join('')}
          </ol>
          ${results.length > firstRows ? `<button class="res-more-btn" id="qMoreList" type="button">もっと見る（残り ${results.length - firstRows} 問）</button>` : ''}
        </div>` : '';
      const metaPills = [
        `<span class="res-meta-pill">⏱ ${secs}秒 ・ ${UI.esc(msg)}</span>`,
        (maxCombo >= 2 || need > 1) ? `<span class="res-meta-pill">${maxCombo >= 2 ? `🔥 最大 ${maxCombo} 連続正解` : ''}${maxCombo >= 2 && need > 1 ? ' ・ ' : ''}${need > 1 ? `🏅 新たに習得 ${newlyMastered} 件（合格${need}回で習得）` : ''}</span>` : '',
        wrongN ? `<span class="res-meta-pill">📝 間違えた${wrongN}問は「苦手復習キュー」へ</span>` : ''
      ].filter(Boolean).join('');
      host.innerHTML = `
        <div class="res-screen">
          <div class="res-card res-main-card result-card">
            <h2 class="res-title result-title">セッション完了</h2>
            <div class="res-kpis result-stats">
              <div class="res-kpi"><span class="res-kpi-k">正解数</span><b class="res-kpi-v ok">${correctCount}<span class="res-kpi-sub"> / ${n}</span></b></div>
              <div class="res-kpi"><span class="res-kpi-k">正答率</span><b class="res-kpi-v pct">${pct}<span class="res-kpi-sub">%</span></b></div>
            </div>
            <div class="res-actions">
              ${wrongN ? `<button class="res-btn retry" id="rRetryWrong" type="button">↻ 間違えた${wrongN}問だけ復習</button>` : ''}
              <div class="res-sub">
                <button class="res-btn go" id="rAgain" type="button">▷ 同じ設定でもう一度</button>
                ${options.onExit ? '<button class="res-btn back" id="rSetup" type="button">設定に戻る</button>' : ''}
              </div>
              <button class="res-home" id="rHome" type="button">ホームへ</button>
            </div>
          </div>
          ${metaPills ? `<div class="res-meta-row">${metaPills}</div>` : ''}
          ${listHtml}
        </div>`;
      const again = UI.qs('#rAgain', host);
      if (again) again.addEventListener('click', () => { idx = 0; correctCount = 0; wrongKeys.length = 0; results.length = 0; combo = 0; maxCombo = 0; newlyMastered = 0; startTime = Date.now(); render(); });
      const rw = UI.qs('#rRetryWrong', host);
      if (rw) rw.addEventListener('click', () => {
        const set = new Set(wrongKeys.map(String));
        const sub = qs.filter(q => set.has(String(q.key)));
        UI.runQuiz(host, Object.assign({}, options, { questions: UI.shuffle(sub), title: (title ? title + '・' : '') + '間違えた問題' }));
      });
      const openDetail = (ri) => {
        const r = results[ri]; if (!r) return;
        const body = `
          <div class="res-m-status ${r.correct ? 'ok' : 'ng'}"><span class="res-mark">${r.correct ? '✓' : '✕'}</span><b>${r.correct ? '正解' : '不正解'}</b></div>
          ${r.rawSub ? `<div class="res-m-sub">${r.rawSub}</div>` : ''}
          <div class="res-m-prompt">${r.rawPrompt || UI.esc(r.prompt || '')}</div>
          ${r.rawExplain ? `<div class="res-m-explain">${r.rawExplain}</div>` : (r.answer ? `<div class="res-m-explain">${UI.esc(r.answer)}</div>` : '')}
          ${r.rawHint ? `<div class="res-m-hint">💡 ${r.rawHint}</div>` : ''}
          ${UI.srsLineHtml(subject, r.key)}
          ${flagToggle ? `<div class="res-m-flag">${UI.flagBtnHtml(subject, r.key, { long: true, title: '苦手マーク' })}</div>` : ''}
          <div class="res-m-key">No. ${fmtNo(r, ri)}</div>`;
        UI.openDetailModal('詳細', body, {
          onOpen: (m) => { if (flagToggle) UI.bindFlagToggles(m, subject); }
        });
      };
      const ol = UI.qs('#qResultList', host);
      if (ol) ol.addEventListener('click', (e) => {
        const b = e.target && e.target.closest ? e.target.closest('[data-res-detail]') : null;
        if (b) openDetail(parseInt(b.dataset.resDetail, 10));
      });
      const more = UI.qs('#qMoreList', host);
      if (more) {
        let shownRows = firstRows;
        more.addEventListener('click', () => {
          const listEl = UI.qs('#qResultList', host);
          if (!listEl) return;
          const next = Math.min(results.length, shownRows + ROW_STEP);
          listEl.insertAdjacentHTML('beforeend', results.slice(shownRows, next).map((r, k) => rowHtml(r, shownRows + k)).join(''));
          shownRows = next;
          if (shownRows >= results.length) more.remove();
          else more.textContent = `もっと見る（残り ${results.length - shownRows} 問）`;
        });
      }
      if (flagToggle) UI.bindFlagToggles(host, subject);
      const rs = UI.qs('#rSetup', host); if (rs) rs.addEventListener('click', exit);
      const rh = UI.qs('#rHome', host); if (rh) rh.addEventListener('click', () => { clearKeys(); endFocus(); location.hash = '#/home'; });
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
    const subject = options.subject;
    const need = APP.passNeed(subject);
    const flagToggle = !!options.flagToggle;
    let i = 0, shown = false, newlyMastered = 0;
    const marks = { good: 0, bad: 0 };
    const order = UI.shuffle(cards);
    if (flagToggle) UI.bindFlagToggles(host, subject);

    function exit() { endFocus(); if (options.onExit) options.onExit(); }

    function render() {
      if (i >= order.length) {
        const deckPct = (marks.good + marks.bad) ? Math.round(marks.good / (marks.good + marks.bad) * 100) : 0;
        if (window.FX && FX.se) FX.se.complete(deckPct);
        host.innerHTML = `<div class="result-card">
          <div class="kicker">SESSION COMPLETE</div>
          <h2 class="result-title">カード完了</h2>
          <div class="result-stats">
            <div class="rs-box"><span class="rs-k">わかった</span><b class="rs-v">${marks.good}<small> / ${order.length}</small></b></div>
            <div class="rs-box"><span class="rs-k">もう一度</span><b class="rs-v">${marks.bad}<small> 枚</small></b></div>
          </div>
          ${need > 1 ? `<div class="result-pass-note">🏅 合格${need}回で習得 ・ このセッションで新たに習得 <b>${newlyMastered}</b> 件</div>` : ''}
          <div class="result-actions">
            <button class="btn primary big" id="dAgain" type="button">▷ もう一周</button>
            ${options.onExit ? '<button class="btn big" id="dSetup" type="button">設定に戻る</button>' : ''}
            <button class="btn ghost big" id="dHome" type="button">ホームへ</button>
          </div></div>`;
        UI.qs('#dAgain', host).addEventListener('click', () => { i = 0; marks.good = marks.bad = 0; newlyMastered = 0; order.sort(() => Math.random() - 0.5); render(); });
        const ds = UI.qs('#dSetup', host); if (ds) ds.addEventListener('click', exit);
        UI.qs('#dHome', host).addEventListener('click', () => { endFocus(); location.hash = '#/home'; });
        return;
      }
      const c = order[i];
      const pc = APP.passCount(subject, c.key);
      const passTag = need > 1 ? `<div class="q-pass-badge ${pc >= need ? 'good' : ''}">${pc >= need ? '✓ 習得 ' + need + '/' + need : '合格 ' + pc + '/' + need + ' ・ あと' + (need - pc) + '回で習得'}</div>` : '';
      host.innerHTML = `
        <div class="quiz-card">
          <div class="quiz-top">
            <button class="quiz-quit" id="dQuit" type="button">✕ やめる</button>
            <div class="quiz-top-mid">${UI.esc(options.title || 'フラッシュカード')}</div>
            <div class="quiz-badges"><span class="quiz-count">${i + 1} / ${order.length}</span>${window.FX ? FX.toggleHtml('small') : ''}</div>
          </div>
          <div class="quiz-progress" aria-hidden="true"><i style="width:${(i / order.length) * 100}%"></i></div>
          ${flagToggle
            ? `<div class="q-meta-row">${passTag}${UI.flagBtnHtml(subject, c.key, { title: '苦手マーク' })}</div>`
            : passTag}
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
      UI.qs('#dGood', host).addEventListener('click', () => {
        const before = APP.passCount(subject, c.key);
        marks.good++;
        APP.recordAnswer(subject, c.key, true);
        const after = APP.passCount(subject, c.key);
        const justMastered = need > 1 && before < need && after >= need;
        if (window.FX && FX.se) { if (justMastered) FX.se.mastered(); else FX.se.correct(1); }
        if (need > 1) {
          if (before < need && after >= need) {
            newlyMastered++;
            if (window.FX) { FX.burstAt(UI.qs('#flashCard', host), { mastered: true }); FX.mastered(stripHtml(c.front).slice(0, 28)); }
            UI.toast('🎉 3回合格！習得しました');
          } else if (after < need) {
            UI.toast('合格 ' + after + '/' + need + '・あと' + (need - after) + '回で習得');
          }
        }
        i++; shown = false; render();
      });
      UI.qs('#dBad', host).addEventListener('click', () => {
        marks.bad++;
        APP.recordAnswer(subject, c.key, false);
        if (window.FX && FX.se) FX.se.wrong('wrong');
        if (need > 1) {
          const pc2 = APP.passCount(subject, c.key);
          UI.toast('合格 ' + pc2 + '/' + need + ' のまま（あと' + (need - pc2) + '回で習得）');
        }
        i++; shown = false; render();
      });
    }
    render();
  };

  /* ---------- 無料辞書API（dictionaryapi.dev・キー不要）で英英定義と例文を取得 ---------- */
  UI.dictPosToJa = function (p) {
    p = String(p || '').toLowerCase();
    if (p === 'noun') return '名';
    if (p === 'verb') return '他動';
    if (p === 'adjective') return '形';
    if (p === 'adverb') return '副';
    return '';
  };
  UI.dictLookup = function (word) {
    const q = String(word || '').trim();
    if (!q) return Promise.resolve({ ok: false, reason: 'empty' });
    if (typeof fetch !== 'function') return Promise.resolve({ ok: false, reason: 'offline' });
    const url = 'https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(q);
    return fetch(url).then(function (r) {
      if (!r.ok) return { ok: false, reason: r.status === 404 ? 'notfound' : 'http' };
      return r.json().then(function (data) {
        if (!Array.isArray(data) || !data.length) return { ok: false, reason: 'notfound' };
        const e = data[0] || {};
        let def = '', example = '', posEn = '', posJa = '', phonetic = '';
        const meanings = Array.isArray(e.meanings) ? e.meanings : [];
        for (let i = 0; i < meanings.length && !def; i++) {
          const m = meanings[i] || {};
          const defs = Array.isArray(m.definitions) ? m.definitions : [];
          if (defs.length) {
            def = String((defs[0] && defs[0].definition) || '').trim();
            posEn = String(m.partOfSpeech || '');
            posJa = UI.dictPosToJa(posEn);
            for (let j = 0; j < defs.length && !example; j++) {
              if (defs[j] && defs[j].example) example = String(defs[j].example).trim();
            }
          }
        }
        if (!example && Array.isArray(e.meanings)) {
          for (let i = 0; i < e.meanings.length && !example; i++) {
            const defs = (e.meanings[i] && e.meanings[i].definitions) || [];
            for (let j = 0; j < defs.length && !example; j++) {
              if (defs[j] && defs[j].example) example = String(defs[j].example).trim();
            }
          }
        }
        if (Array.isArray(e.phonetics)) {
          for (let i = 0; i < e.phonetics.length && !phonetic; i++) {
            if (e.phonetics[i] && e.phonetics[i].text) phonetic = String(e.phonetics[i].text).trim();
          }
        }
        if (!phonetic && e.phonetic) phonetic = String(e.phonetic).trim();
        if (!def) return { ok: false, reason: 'notfound' };
        return { ok: true, word: q, definition: def, example: example, posEn: posEn, posJa: posJa, phonetic: phonetic };
      });
    }).catch(function () { return { ok: false, reason: 'offline' }; });
  };
  /* 軽い注意ラベル用：定義文に答えの見出し語（または活用形・派生形）が含まれるか */
  UI.dictLeaksWord = function (word, def) {
    const w = String(word || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const d = String(def || '').toLowerCase().replace(/\s+/g, ' ');
    if (!w || !d) return false;
    if (w.indexOf(' ') >= 0 && d.indexOf(w) >= 0) return true;
    const parts = w.match(/[a-z][a-z'\-]*/g) || [];
    const tokens = d.match(/[a-z][a-z'\-]*/g) || [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.length < 3) continue;
      if (p.length >= 4 && tokens.some(function (t) { return t.indexOf(p) === 0; })) return true;
      if (tokens.indexOf(p) >= 0) return true;
    }
    return false;
  };

  window.UI = UI;
})();
