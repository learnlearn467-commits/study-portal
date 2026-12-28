/* ============================================================
   grammar.js — 英文法（マジ講義 / クイズ / 一覧・検索）
   ============================================================ */
(function () {
  'use strict';

  const D = window.GRAMMAR_DATA, JUDGE = window.GRAMMAR_JUDGE || [];
  const G = window.GRAMMAR_GUIDES || { chapters: {} };
  const CH = D.chapters, RULES = D.rules, EX = D.examples;
  const chTitle = id => (CH.find(c => c.id === id) || {}).title || ('第' + id + '章');

  const state = {
    tab: 'guide',          // guide | quiz | ref
    guideCh: '6',          // マジ講義の表示章
    guideQ: '',            // 講義ノート内検索
    quizCh: 'all',
    quizMode: 'quiz-blank',
    quizCount: 10,
    filter: 'all',         // all | todo(未達成) | wrong(間違えたやつ)
    refCh: 'all',
    refQ: ''
  };

  /* ---------- ルール → 関連例文の紐づけ（同じ章・同じページ優先） ---------- */
  const REL_EX = {};
  RULES.forEach(r => {
    let list = EX.filter(e => e.ch === r.ch && e.page === r.page);
    if (!list.length) {
      for (const d of [1, 2, 3]) {
        const near = EX.filter(e => e.ch === r.ch && Math.abs(e.page - r.page) <= d);
        if (near.length) { list = near; break; }
      }
    }
    REL_EX[r.id] = list;
  });

  function exPool() {
    return state.quizCh === 'all' ? EX : EX.filter(e => e.ch === Number(state.quizCh));
  }
  function reviewKeys() {
    const s = new Set(APP.wrongList('grammar').map(w => w.key));
    return EX.filter(e => s.has(String(e.id)));
  }
  function noLabel(e) { return e.noLabel || e.no; }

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

  /* 関連するルール（同じ章・同じページ）の見出しをヒントに */
  function ruleHint(e) {
    const r = RULES.find(x => x.ch === e.ch && x.page === e.page);
    return r ? `マジ講義 第${r.ch}章「${UI.esc(r.title)}」` : '';
  }

  function judgeKey(j) { return 'judge-' + j.ch + '-' + JUDGE.indexOf(j); }
  function judgeBase() { return state.quizCh === 'all' ? JUDGE.slice() : JUDGE.filter(j => j.ch === Number(state.quizCh)); }
  function judgePool() {
    let list = judgeBase();
    if (state.filter && state.filter !== 'all') list = list.filter(j => UI.filterMatch('grammar', judgeKey(j), state.filter));
    return list;
  }
  function filteredExPool() {
    const base = exPool();
    if (state.filter && state.filter !== 'all') return base.filter(e => UI.filterMatch('grammar', e.id, state.filter));
    return base;
  }

  function buildQuestions(list) {
    if (state.quizMode === 'judge') {
      const poolJ = list ? judgeBase() : judgePool();
      return UI.sample(poolJ, UI.resolveCount(poolJ.length, state.quizCount)).map((j) => ({
        key: judgeKey(j),
        prompt: UI.esc(j.en),
        sub: `第${j.ch}章 ${UI.esc(chTitle(j.ch))} — この英文は正しい？（○ / ×）`,
        choices: ['○ 正しい', '× 誤り'], answer: j.ok ? 0 : 1,
        explain: UI.esc(j.explain)
      }));
    }
    const pool = list || filteredExPool();
    const n = UI.resolveCount(pool.length, state.quizCount);
    const items = UI.sample(pool, n);
    const out = [];
    for (const e of items) {
      if (state.quizMode === 'quiz-ja') {
        const others = UI.sample(EX.filter(x => x.ch === e.ch && x.ja !== e.ja), 3).map(x => x.ja);
        const choices = UI.shuffle([e.ja, ...others]);
        out.push({
          key: e.id, prompt: UI.esc(e.en), sub: `#${noLabel(e)} の和訳は？`,
          choices: choices.map(UI.esc), answer: choices.indexOf(e.ja),
          explain: `<b>${UI.esc(e.en)}</b> ＝ ${UI.esc(e.ja)}<br>${UI.esc(e.pt)}（第${e.ch}章 p.${e.page}）`,
          hint: ruleHint(e)
        });
      } else if (state.quizMode === 'quiz-blank' || state.quizMode === 'quiz-key') {
        const bo = blankOut(e.en, e.key);
        if (!bo) continue;
        const ds = distractorsForKey(bo.key, e.ch, 3);
        if (ds.length < 3) continue;
        const choices = UI.shuffle([bo.key, ...ds]);
        out.push({
          key: e.id, prompt: bo.html,
          sub: state.quizMode === 'quiz-blank'
            ? `#${noLabel(e)} 空所に当てはまる語句は？`
            : `「${UI.esc(e.ja)}」に合う語句は？`,
          choices: choices.map(UI.esc), answer: choices.indexOf(bo.key),
          explain: `<b>${UI.esc(e.en)}</b>（${UI.esc(e.ja)}）<br>${UI.esc(e.pt)}（第${e.ch}章 p.${e.page}）`,
          hint: ruleHint(e)
        });
      }
    }
    return out;
  }

  /* ============================================================
     マジ講義タブ
     ============================================================ */
  function kindClass(kind) {
    if (kind === 'Focus') return 'k-focus';
    if (kind === 'TOPIC') return 'k-topic';
    if (kind === 'Core point') return 'k-core';
    return 'k-rule';
  }
  function highlightKey(en, key) {
    let out = UI.esc(en);
    const tries = [key, ...String(key).split(' / ')].map(s => s.trim()).filter(s => s.length > 1);
    for (const t of tries) {
      const re = new RegExp('(' + UI.esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'i');
      if (re.test(out)) { out = out.replace(re, '<span class="key">$1</span>'); break; }
    }
    return out;
  }

  function ruleNoteHtml(r, q) {
    const rel = REL_EX[r.id] || [];
    const shownEx = rel.slice(0, 4);
    const titleHtml = q ? UI.hl(r.title, q) : UI.esc(r.title);
    const bodyHtml = q ? UI.hl(r.body, q) : UI.esc(r.body);
    const idAttr = r.id.replace(/[^A-Za-z0-9_-]/g, '');
    return `<article class="lecture-note ${kindClass(r.kind)}" id="note-${idAttr}" data-rule="${idAttr}">
      <div class="ln-head"><span class="kind">${UI.esc(r.kind.toUpperCase())}</span><span class="ln-id">${UI.esc(r.id)} ・ p.${r.page}</span></div>
      <h4>${titleHtml}</h4>
      <div class="ln-body">${bodyHtml}</div>
      <div class="ln-foot">
        <span class="ln-page">📖 p.${r.page} ・ 関連例文 ${rel.length}件</span>
        ${rel.length ? `<button class="ex-toggle" type="button" data-extoggle="${idAttr}" aria-expanded="false"><span>関連例文を見る</span>（${rel.length}）<span class="ar">▼</span></button>` : ''}
      </div>
      ${rel.length ? `<div class="note-exs hidden" data-exs="${idAttr}">
        ${shownEx.map(e => `<div class="note-ex">
          <span class="no">#${UI.esc(noLabel(e))}</span>
          <div><div class="en">${highlightKey(e.en, e.key)}</div><div class="ja">${UI.esc(e.ja)}</div><div class="pt">💡 ${UI.esc(e.pt)}</div></div>
        </div>`).join('')}
        ${rel.length > shownEx.length ? `<div class="small muted">ほか ${rel.length - shownEx.length} 件（同じ p.${r.page} 付近の例文）</div>` : ''}
      </div>` : ''}
    </article>`;
  }

  function notesBodyHtml() {
    const q = state.guideQ.trim();
    if (q) {
      const ql = q.toLowerCase();
      const rs = RULES.filter(r => (r.id + ' ' + r.title + ' ' + r.body + ' ' + r.kind).toLowerCase().includes(ql));
      const es = EX.filter(e => (String(e.no) + ' ' + e.en + ' ' + e.ja + ' ' + e.key + ' ' + e.pt).toLowerCase().includes(ql));
      return `<div class="small muted mb12">全章から検索：「${UI.esc(q)}」— ルール <b>${rs.length}</b> 件 ／ 例文 <b>${es.length}</b> 件</div>
        ${rs.map(r => ruleNoteHtml(r, q)).join('') || '<div class="empty">該当するルールがありません。</div>'}
        ${es.length ? `<h3 style="font-size:var(--fs-headline);margin:var(--sp-5) 0 var(--sp-3)">📝 ヒットした例文（${es.length}件・先頭20件）</h3>
          <div class="list">${es.slice(0, 20).map(e => `<div class="ref-ex">
            <span class="no">#${UI.esc(noLabel(e))}</span>
            <div><div class="en" style="font-weight:700">${highlightKey(e.en, e.key)}</div><div class="ja" style="font-size:13.5px;color:var(--ink-soft)">${UI.esc(e.ja)}</div><div class="pt" style="font-size:12.5px;color:var(--ink-mute)">💡 ${UI.esc(e.pt)}（第${e.ch}章 p.${e.page}）</div></div>
          </div>`).join('')}</div>` : ''}`;
    }
    const ch = Number(state.guideCh);
    const rs = RULES.filter(r => r.ch === ch);
    return `<div class="toc-scroll" aria-label="この章の目次">${rs.map(r => `<button class="toc-chip" type="button" data-toc="${r.id}">${UI.esc(r.title.length > 22 ? r.title.slice(0, 22) + '…' : r.title)}</button>`).join('')}</div>
      ${rs.map(r => ruleNoteHtml(r)).join('')}`;
  }

  /* ---------- SVG図解（時制タイムライン） ---------- */
  const GRAMMAR_FIG_TENSE = `<svg class="kj-svg" viewBox="0 0 640 400" role="img" aria-label="英語の時制タイムライン（現在・過去・未来と完了形・進行形）">
  <defs>
    <marker id="gr1-r" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand)"/></marker>
    <marker id="gr1-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand-2)"/></marker>
  </defs>
  <line x1="24" y1="168" x2="616" y2="168" stroke="var(--brand)" stroke-width="3.5" marker-end="url(#gr1-r)"/>
  <line class="dash" x1="320" y1="36" x2="320" y2="352"/>
  <circle cx="112" cy="168" r="7" fill="var(--brand)"/>
  <circle cx="320" cy="168" r="7" fill="var(--brand)"/>
  <circle cx="526" cy="168" r="7" fill="var(--brand)"/>
  <text x="112" y="196" text-anchor="middle" font-size="19" font-weight="700" class="t-brand">過去</text>
  <text x="320" y="196" text-anchor="middle" font-size="19" font-weight="700" class="t-brand">現在</text>
  <text x="526" y="196" text-anchor="middle" font-size="19" font-weight="700" class="t-brand">未来</text>

  <rect class="box" x="28" y="42" width="168" height="76" rx="12"/>
  <text x="112" y="70" text-anchor="middle" font-size="18" font-weight="700">過去形</text>
  <text x="112" y="96" text-anchor="middle" font-size="19" class="t-brand">did / was</text>
  <rect class="box-teal" x="232" y="42" width="176" height="76" rx="12"/>
  <text x="320" y="70" text-anchor="middle" font-size="18" font-weight="700">現在形</text>
  <text x="320" y="96" text-anchor="middle" font-size="19" class="t-teal">do / does</text>
  <rect class="box" x="440" y="42" width="172" height="76" rx="12"/>
  <text x="526" y="70" text-anchor="middle" font-size="18" font-weight="700">未来形</text>
  <text x="526" y="96" text-anchor="middle" font-size="19" class="t-brand">will do</text>

  <rect class="box-brand" x="28" y="222" width="168" height="72" rx="12"/>
  <text x="112" y="250" text-anchor="middle" font-size="17" font-weight="700" class="t-brand">過去完了</text>
  <text x="112" y="274" text-anchor="middle" font-size="16">had done</text>
  <text x="112" y="290" text-anchor="middle" font-size="12" class="t-mute">過去のある時点より前</text>
  <rect class="box-teal" x="232" y="222" width="176" height="72" rx="12"/>
  <text x="320" y="250" text-anchor="middle" font-size="17" font-weight="700" class="t-teal">現在完了</text>
  <text x="320" y="274" text-anchor="middle" font-size="16">have done</text>
  <text x="320" y="290" text-anchor="middle" font-size="12" class="t-mute">過去と今をつなぐ</text>
  <rect class="box-brand" x="440" y="222" width="172" height="72" rx="12"/>
  <text x="526" y="250" text-anchor="middle" font-size="17" font-weight="700" class="t-brand">未来完了</text>
  <text x="526" y="274" text-anchor="middle" font-size="16">will have done</text>
  <text x="526" y="290" text-anchor="middle" font-size="12" class="t-mute">未来のある時点までに完了</text>

  <path d="M 108 214 C 180 200, 250 200, 312 216" fill="none" stroke="var(--brand-2)" stroke-width="3" stroke-dasharray="5 4" marker-end="url(#gr1-b)"/>
  <text x="210" y="212" text-anchor="middle" font-size="12" class="t-teal">過去 → 今</text>

  <rect class="box-good" x="28" y="310" width="384" height="74" rx="12"/>
  <text x="44" y="338" font-size="16" font-weight="700" class="t-good">進行形：be + doing（その時点で進行中）</text>
  <text x="44" y="362" font-size="15" class="t-soft">I am reading now. ／ I was reading then.</text>
  <rect class="box-warn" x="424" y="310" width="188" height="74" rx="12"/>
  <text x="438" y="338" font-size="16" font-weight="700" class="t-warn">完了進行形</text>
  <text x="438" y="362" font-size="16" class="t-soft">have been doing</text>
  <text x="438" y="380" font-size="12" class="t-mute">ずっと続いている</text>
</svg>`;

  function guideHtml() {
    const ch = state.guideCh;
    const c = G.chapters[ch];
    const meta = CH.find(x => String(x.id) === ch) || {};
    const rs = RULES.filter(r => r.ch === Number(ch));
    const es = EX.filter(e => e.ch === Number(ch));
    const chips = `<div class="chapter-chips">${CH.map(x => `<button class="chapter-chip ${String(x.id) === ch ? 'active' : ''}" type="button" data-gch="${x.id}">第${x.id}章 ${UI.esc(x.title)} <b>${RULES.filter(r => r.ch === x.id).length}</b></button>`).join('')}</div>`;
    if (!c) return chips + '<div class="empty">この章のガイドは準備中です。</div>';
    return `<div class="lecture">
      ${chips}
      <div class="guide-hero">
        <div class="gh-kicker">📖 マジ講義 ・ 第${c.id}章</div>
        <h2>第${c.id}章 ${UI.esc(c.title)}</h2>
        <p class="tagline">${UI.esc(c.tagline)}</p>
        <div class="gh-meta">
          <span class="pill">📄 p.${meta.pages ? meta.pages[0] + '–' + meta.pages[1] : ''}</span>
          <span class="pill">📏 ルール ${rs.length}</span>
          <span class="pill">✏️ 基本例文 ${es.length}</span>
          <span class="pill">📖 講義ノートで流し読み</span>
          <span class="pill">🖼 時制タイムライン図解</span>
        </div>
      </div>

      <figure class="kj-fig en-fig" id="gr-fig-tense">
        <div class="kj-fig-head"><span class="kj-fig-kicker">🖼 SVG図解</span><figcaption class="kj-fig-title">時制タイムライン — 過去・現在・未来と完了形／進行形</figcaption></div>
        <div class="kj-fig-svg">${GRAMMAR_FIG_TENSE}</div>
        <ul class="kj-fig-legend">
          <li>基本時制：過去形 did ／ 現在形 do(does) ／ 未来形 will do</li>
          <li>完了形：had done（過去完了）／ have done（現在完了＝過去と今をつなぐ）／ will have done（未来完了）</li>
          <li>進行形：be + doing（その時点で進行中）／完了進行形：have been doing（ずっと続いている）</li>
        </ul>
      </figure>

      <section class="lecture-block">
        <h3>🎯 この章で問われること（阪大・共テ）</h3>
        <ul class="exam-list">${c.exam.map(t => `<li>${UI.esc(t)}</li>`).join('')}</ul>
      </section>

      <section class="lecture-block">
        <h3>🗺 ${UI.esc(c.map.title || '全体マップ')}</h3>
        <div class="step-list">${c.map.steps.map((s, i) => `<div class="step-card"><span class="step-no">${i + 1}</span><div><div class="step-t">${UI.esc(s.t)}</div><div class="step-b">${UI.esc(s.body)}</div></div></div>`).join('')}</div>
        ${c.map.table ? `<h4 style="font-size:var(--fs-headline);margin:var(--sp-4) 0 var(--sp-2)">📊 ${UI.esc(c.map.table.title)}</h4>
        <div class="table-wrap"><table class="compare-table">
          <thead><tr>${c.map.table.head.map(h => `<th>${UI.esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${c.map.table.rows.map(row => `<tr>${row.map(cell => `<td>${UI.esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>` : ''}
      </section>

      <section class="lecture-block">
        <h3>⚠️ 間違えやすい落とし穴（${c.pitfalls.length}個）</h3>
        <div class="pitfall-list">${c.pitfalls.map(p => `<div class="pitfall">
          <span class="pf-ic" aria-hidden="true">⚠️</span>
          <div class="pf-body">
            <div class="pf-t">${UI.esc(p.t)}</div>
            <div class="pf-b">${UI.esc(p.body)}</div>
            ${p.ref ? `<button class="ref-jump" type="button" data-ref="${UI.esc(p.ref)}">→ 講義ノートの ${UI.esc(p.ref)} へ</button>` : ''}
          </div>
        </div>`).join('')}</div>
      </section>

      ${c.terms && c.terms.length ? `<section class="lecture-block">
        <h3>📝 この章の用語</h3>
        <div class="terms-grid">${c.terms.map(t => `<div class="term-card"><b>${UI.esc(t.term)}</b><span>${UI.esc(t.body)}</span></div>`).join('')}</div>
      </section>` : ''}

      <div class="cta-row">
        <button class="btn primary big" type="button" data-guide-quiz="${c.id}">⚡ この章のクイズを解く →</button>
        <button class="btn big" type="button" data-guide-ref="${c.id}">🔍 この章を一覧で見る</button>
      </div>

      <div class="sec-title" id="gNotes"><h2>📚 講義ノート（ルール${rs.length}・全章から検索OK）</h2><span class="small muted">各ルールの「関連例文を見る」で確認</span></div>
      <div class="lecture-block" id="gNotesBlock">
        <div class="notes-search" style="margin-bottom:12px">
          <input type="search" id="gGuideQ" placeholder="講義ノートを検索（例：the、関係代名詞、仮定、as …）— 全章から探します" value="${UI.esc(state.guideQ)}" aria-label="講義ノートを検索" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
        </div>
        <div id="gNotesBody">${notesBodyHtml()}</div>
      </div>
    </div>`;
  }

  function bindGuide(host, main) {
    UI.qsa('[data-gch]', host).forEach(b => b.addEventListener('click', () => { state.guideCh = b.dataset.gch; state.guideQ = ''; render(main); }));
    bindNotes(host, main);
    // 落とし穴 → 該当ルールへジャンプ
    UI.qsa('[data-ref]', host).forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.ref;
      const r = RULES.find(x => x.id === id);
      if (!r) return;
      const jump = () => {
        const el = document.getElementById('note-' + id.replace(/[^A-Za-z0-9_-]/g, ''));
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.style.boxShadow = '0 0 0 3px var(--brand)';
        setTimeout(() => { el.style.boxShadow = ''; }, 1600);
      };
      if (String(r.ch) !== state.guideCh) { state.guideCh = String(r.ch); state.guideQ = ''; render(main); setTimeout(jump, 30); }
      else jump();
    }));
    // 章末CTA
    UI.qsa('[data-guide-quiz]', host).forEach(b => b.addEventListener('click', () => {
      state.tab = 'quiz'; state.quizCh = b.dataset.guideQuiz; render(main);
    }));
    UI.qsa('[data-guide-ref]', host).forEach(b => b.addEventListener('click', () => {
      state.tab = 'ref'; state.refCh = b.dataset.guideRef; render(main);
    }));
  }

  function bindNotes(host, main) {
    const body = UI.qs('#gNotesBody', host);
    const qInp = UI.qs('#gGuideQ', host);
    // IME未確定中は描画スキップ・確定時に1回だけ描画（input自体は再生成しない）
    if (qInp) UI.bindSearchInput(qInp, (v) => {
      state.guideQ = v;
      body.innerHTML = notesBodyHtml();
      bindNoteActions(body, host, main);
    });
    bindNoteActions(body, host, main);
  }
  function bindNoteActions(body, host, main) {
    UI.qsa('[data-extoggle]', body).forEach(btn => btn.addEventListener('click', () => {
      const id = btn.dataset.extoggle;
      const panel = UI.qs(`[data-exs="${id}"]`, body);
      if (!panel) return;
      const open = panel.classList.toggle('hidden') === false;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.querySelector('span:first-child').textContent = open ? '関連例文を閉じる' : '関連例文を見る';
    }));
    UI.qsa('[data-toc]', body).forEach(chip => chip.addEventListener('click', () => {
      const el = document.getElementById('note-' + chip.dataset.toc.replace(/[^A-Za-z0-9_-]/g, ''));
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.style.boxShadow = '0 0 0 3px var(--brand-soft)'; setTimeout(() => { el.style.boxShadow = ''; }, 1200); }
    }));
  }

  /* ============================================================
     クイズタブ（設定画面 → 1問1画面フォーカスへ分離）
     ============================================================ */
  function setupHtml() {
    const chs = [['all', `すべて（${EX.length}）`], ...CH.map(c => [String(c.id), `第${c.id}章 ${c.title}（${EX.filter(e => e.ch === c.id).length}）`])];
    const modes = [['quiz-blank', '空所補充（4択）'], ['quiz-key', '語句選択（和訳ヒント）'], ['quiz-ja', '4択（英→日）'], ['judge', '正誤（○×）']];
    const srcKeys = state.quizMode === 'judge' ? judgeBase().map(judgeKey) : exPool().map(e => String(e.id));
    const counts = UI.filterCounts('grammar', srcKeys);
    const poolN = srcKeys.filter(k => UI.filterMatch('grammar', k, state.filter)).length;
    const cnt = UI.resolveCount(poolN, state.quizCount);
    return `<div class="quiz-setup">
      <div class="lecture-block">
        <div class="setup-block">
          <div class="setup-label">📏 範囲（章）</div>
          <div class="chips" id="gChChips">${chs.map(([k, l]) => `<button class="chip ${state.quizCh === k ? 'active' : ''}" data-ch="${k}" type="button">${UI.esc(l)}</button>`).join('')}</div>
        </div>
        <div class="setup-block">
          <div class="setup-label">🎯 出題対象</div>
          <div class="chips" id="gFilterChips">${UI.filterChipsHtml('grammar', state.filter, 'qfilter', counts)}</div>
          <div class="fl-hint">${UI.filterHintHtml('grammar')}</div>
        </div>
        <div class="setup-block">
          <div class="setup-label">✍️ 出題形式</div>
          <div class="chips" id="gModeChips">${modes.map(([k, l]) => `<button class="chip ${state.quizMode === k ? 'active' : ''}" data-qmode="${k}" type="button">${l}</button>`).join('')}</div>
        </div>
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">🔢 問題数</div>
          <div class="chips" id="gCountChips">${UI.countChipsHtml(state.quizCount, 'qcount', [5, 10, 20])}</div>
        </div>
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${poolN}</b> ${state.quizMode === 'judge' ? '問（正誤バンク）' : '例文'} ・ 出題 <b>${cnt}</b> 問（毎回ランダム）</div>
          <div class="btn-row">
            <button class="btn big" id="gRefBtn" type="button">📖 この章のマジ講義</button>
            <button class="btn primary big" id="gStart" type="button" ${poolN ? '' : 'disabled'}>クイズ開始 →</button>
          </div>
        </div>
        ${UI.filterEmptyNote(poolN)}
      </div>
    </div>`;
  }

  function renderQuizTab(host, main) {
    host.innerHTML = setupHtml() + '<div id="gStage"></div>';
    const setup = UI.qs('.quiz-setup', host);
    const stage = UI.qs('#gStage', host);
    const bind = () => {
      host.querySelectorAll('#gChChips .chip').forEach(c => c.addEventListener('click', () => { state.quizCh = c.dataset.ch; renderQuizTab(host, main); }));
      host.querySelectorAll('#gFilterChips .chip').forEach(c => c.addEventListener('click', () => { state.filter = c.dataset.qfilter; renderQuizTab(host, main); }));
      host.querySelectorAll('#gModeChips .chip').forEach(c => c.addEventListener('click', () => { state.quizMode = c.dataset.qmode; renderQuizTab(host, main); }));
      host.querySelectorAll('#gCountChips .chip').forEach(c => c.addEventListener('click', () => { state.quizCount = c.dataset.qcount === 'all' ? 'all' : Number(c.dataset.qcount); renderQuizTab(host, main); }));
      UI.qs('#gStart', host).addEventListener('click', start);
      UI.qs('#gRefBtn', host).addEventListener('click', () => { if (state.quizCh !== 'all') state.guideCh = state.quizCh; state.tab = 'guide'; render(main); });
    };
    const enterFocus = () => {
      main.classList.add('in-quiz');
      if (setup) setup.classList.add('hidden');
      try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    };
    const leaveFocus = () => {
      main.classList.remove('in-quiz');
      stage.innerHTML = '';
      renderQuizTab(host, main);
    };
    function start() {
      const qs = buildQuestions();
      if (!qs.length) { UI.toast('この条件では出題できません。別の形式・フィルタを選んでください'); return; }
      enterFocus();
      UI.runQuiz(stage, { subject: 'grammar', title: `英文法クイズ ・ 第${state.quizCh === 'all' ? 'すべて' : state.quizCh + '章'}`, questions: qs, onExit: leaveFocus });
    }
    bind();
  }

  function renderReviewQuiz(host, main) {
    host.innerHTML = '<div id="gStage"></div>';
    const stage = UI.qs('#gStage', host);
    const keys = reviewKeys();
    if (!keys.length) { host.innerHTML = '<div class="empty">苦手キューは空です。まずはクイズで5問解いてみよう。</div><div class="center mt16"><button class="btn primary" id="gToSetup">クイズ設定へ</button></div>'; UI.qs('#gToSetup', host).addEventListener('click', () => renderQuizTab(host, main)); return; }
    main.classList.add('in-quiz');
    const leaveFocus = () => { main.classList.remove('in-quiz'); stage.innerHTML = ''; renderQuizTab(host, main); };
    const qs = buildQuestions(keys);
    UI.runQuiz(stage, { subject: 'grammar', title: '英文法クイズ ・ 苦手復習', questions: qs, onExit: leaveFocus });
  }

  /* ============================================================
     一覧・検索タブ
     ============================================================ */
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
          ${rs.map(r => `<article class="lecture-note ${kindClass(r.kind)}">
            <div class="ln-head"><span class="kind">${UI.esc(r.kind.toUpperCase())}</span><span class="ln-id">${UI.esc(r.id)} ・ p.${r.page}</span></div>
            <h4>${UI.esc(r.title)}</h4>
            <div class="ln-body">${UI.esc(r.body)}</div>
          </article>`).join('')}
          ${es.map(e => `<div class="ref-ex">
            <span class="no">#${UI.esc(noLabel(e))}</span>
            <div><div class="en" style="font-weight:700">${highlightKey(e.en, e.key)}</div><div class="ja" style="font-size:13.5px;color:var(--ink-soft)">${UI.esc(e.ja)}</div><div class="pt" style="font-size:12.5px;color:var(--ink-mute);line-height:1.7">💡 ${UI.esc(e.pt)}</div></div>
          </div>`).join('')}
        </div>`);
    }
    if (!parts.length) parts.push('<div class="empty">該当する項目がありません。</div>');
    if (state.refCh === 'all' && !q) parts.unshift(`<p class="small muted mb12">第10章「接続詞」（p.294–325・例文424–472）は指示によりスキップしています。</p>`);
    return parts.join('');
  }

  function renderRefTab(host) {
    const chs = [['all', 'すべて'], ...CH.map(c => [String(c.id), `第${c.id}章 ${c.title}`])];
    host.innerHTML = `
      <div class="lecture-block" style="margin-bottom:var(--sp-5)">
        <div class="chips mb12">${chs.map(([k, l]) => `<button class="chip ${state.refCh === k ? 'active' : ''}" data-rch="${k}" type="button">${UI.esc(l)}</button>`).join('')}</div>
        <input type="search" id="refQ" placeholder="キーワード検索（例：the、関係代名詞、as、仮定…）" value="${UI.esc(state.refQ)}" aria-label="ルールと例文を検索" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
      </div>
      <div id="refBody">${refHtml()}</div>`;
    host.querySelectorAll('[data-rch]').forEach(b => b.addEventListener('click', () => { state.refCh = b.dataset.rch; renderRefTab(host); }));
    const inp = UI.qs('#refQ', host);
    // IME未確定中は描画スキップ・確定時に1回だけ描画（input自体は再生成しない）
    UI.bindSearchInput(inp, (v) => { state.refQ = v; UI.qs('#refBody', host).innerHTML = refHtml(); });
  }

  /* ============================================================
     ルーター（タブ）
     ============================================================ */
  function render(main, query) {
    const review = query && query.mode === 'review';
    if (query && query.tab) {
      const t = query.tab;
      if (t === 'guide' || t === 'lecture') state.tab = 'guide';
      else if (t === 'quiz') state.tab = 'quiz';
      else if (t === 'ref' || t === 'list') state.tab = 'ref';
    }
    if (review) state.tab = 'quiz';

    const modes = [
      { id: 'guide', icon: '📖', label: 'マジ講義', sub: '章の地図・講義ノート・例文' },
      { id: 'quiz', icon: '⚡', label: 'クイズ', sub: '4択・正誤でサクサク' },
      { id: 'ref', icon: '🔍', label: '一覧・検索', sub: 'ルール237・例文409' }
    ];

    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">GRAMMAR</div><h1>🧩 英文法</h1><p>第6・7・8・9・11・12章（第10章 接続詞はスキップ）。<b>マジ講義</b>で流し読み → <b>クイズ</b>で確認。</p></div>
      </div>
      ${UI.modebar(modes, state.tab)}
      <div class="prog-slot">${UI.progressPanel('grammar')}</div>
      <div id="gBody"></div>`;

    const body = UI.qs('#gBody', main);
    UI.qsa('.mode-item', main).forEach(b => b.addEventListener('click', () => { state.tab = b.dataset.mode; render(main); }));

    if (state.tab === 'guide') { body.innerHTML = guideHtml(); bindGuide(body, main); }
    else if (state.tab === 'quiz') {
      if (review) renderReviewQuiz(body, main);
      else renderQuizTab(body, main);
    } else {
      body.innerHTML = '<div class="lecture"><div id="gRefWrap"></div></div>';
      renderRefTab(UI.qs('#gRefWrap', body));
    }
  }

  /* ---------- 達成率プロバイダ（例文409＋正誤バンク24、1回正解で達成） ---------- */
  APP.registerProgress('grammar', function () {
    const exKeys = EX.map(e => String(e.id));
    const judgeKeys = JUDGE.map((j, i) => 'judge-' + j.ch + '-' + i);
    const sections = CH.map(c => ({
      id: 'ch' + c.id,
      label: `第${c.id}章 ${c.title}`,
      keys: EX.filter(e => Number(e.ch) === Number(c.id)).map(e => String(e.id))
        .concat(JUDGE.map((j, i) => ({ j: j, k: 'judge-' + j.ch + '-' + i })).filter(o => Number(o.j.ch) === Number(c.id)).map(o => o.k))
    }));
    return APP.buildProgress('grammar', exKeys.concat(judgeKeys), sections, { unit: '項目' });
  });

  window.renderGrammar = render;
})();
