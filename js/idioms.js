/* ============================================================
   idioms.js — 厳選イディオム500（マジ講義 / クイズ / カード / 一覧・検索）
   ============================================================ */
(function () {
  'use strict';

  const D = window.IDIOM_DATA;
  const G = window.IDIOM_GUIDES || { prepositions: [], verbs: [], pairs: [] };
  const ALL = D.items, HAND = D.handwritten;
  const IKEY = 'esp_idioms_custom_v1';   // 熟語＋α（マイ熟語）独自キー
  let CUSTOM = [];
  let EVERY = [...ALL, ...HAND];
  const BY_ID = {};
  EVERY.forEach(x => { BY_ID[String(x.id)] = x; });

  /* ---------- 厳選イディオム＋α（マイ熟語） ---------- */
  function normalizeCustom(x) {
    const id = /^m\d+$/.test(String(x.id || '')) ? String(x.id) : 'm' + nextCustomNo();
    return {
      id: id,
      en: String(x.en || '').trim(),
      ja: String(x.ja || '').trim(),
      eq: String(x.eq || '').trim(),
      note: String(x.note || '').trim(),
      ex: String(x.ex || '').trim(),
      exJa: String(x.exJa || '').trim(),
      custom: true,
      createdAt: Number(x.createdAt) || Date.now(),
      updatedAt: Number(x.updatedAt) || Number(x.createdAt) || Date.now()
    };
  }
  function nextCustomNo() {
    let mx = 0;
    CUSTOM.forEach(x => { const m = /^m(\d+)$/.exec(String(x.id)); if (m) mx = Math.max(mx, Number(m[1])); });
    return mx + 1;
  }
  function rebuildEvery() {
    EVERY = [...ALL, ...HAND, ...CUSTOM];
    Object.keys(BY_ID).forEach(k => delete BY_ID[k]);
    EVERY.forEach(x => { BY_ID[String(x.id)] = x; });
  }
  function loadCustom() {
    CUSTOM = [];
    try {
      const raw = localStorage.getItem(IKEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) arr.forEach(x => {
        if (!x || !String(x.en || '').trim() || !String(x.ja || '').trim()) return;
        CUSTOM.push(normalizeCustom(x));
      });
    } catch (e) { CUSTOM = []; }
    rebuildEvery();
  }
  function saveCustom() {
    try { localStorage.setItem(IKEY, JSON.stringify(CUSTOM)); } catch (e) { /* ignore */ }
    try { if (window.CloudSync && CloudSync.onLocalChange) CloudSync.onLocalChange('idiomsCustom'); } catch (e) { /* ignore */ }
  }
  function addCustom(d) {
    const nowMs = Date.now();
    const x = normalizeCustom(Object.assign({}, d, { id: 'm' + (nextCustomNo()), createdAt: nowMs, updatedAt: nowMs }));
    if (!x.en || !x.ja) return null;
    CUSTOM.push(x); rebuildEvery(); saveCustom(); return x;
  }
  function updateCustom(id, d) {
    const i = CUSTOM.findIndex(x => String(x.id) === String(id)); if (i < 0) return null;
    const next = normalizeCustom(Object.assign({}, CUSTOM[i], d, { id: CUSTOM[i].id, createdAt: CUSTOM[i].createdAt, updatedAt: Date.now() }));
    if (!next.en || !next.ja) return null;
    CUSTOM[i] = next; rebuildEvery(); saveCustom(); return next;
  }
  function removeCustom(id) {
    const gone = CUSTOM.find(x => String(x.id) === String(id)) || null;
    CUSTOM = CUSTOM.filter(x => String(x.id) !== String(id));
    rebuildEvery(); saveCustom();
    try { if (window.CloudSync && CloudSync.onCustomDelete) CloudSync.onCustomDelete('idioms', gone); } catch (e) { /* ignore */ }
  }
  loadCustom();

  const STOP = new Set(['a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'and', 'or', 'be', 'by', 'as', 'is', 'it', 'one', 'ones', 'oneself', 'ones\'', 'someone', 'something', 'some', 'any', 'no', 'not', 'out', 'up', 'off', 'down', 'from', 'into', 'over', 'away', 'A', 'B', 'Ving', 'V', 'SV', 'A\'s']);

  const state = {
    tab: 'guide',           // guide | quiz | card | list
    range: 'all',
    listRange: 'all',
    quizMode: 'quiz-en-ja', // quiz-en-ja | quiz-ja-en | quiz-blank
    quizCount: 10,
    filter: 'all',         // all | due(今日の復習) | todo(未達成=一度もクイズしていない) | wrong(間違えたやつ) | learning(習得中1〜2/3) | flag(★ 苦手)
    listFlagOnly: false,   // 一覧：★ 苦手だけに絞る
    search: '',
    autoStartDue: false,   // ?mode=due で今日の復習クイズを即開始
    guideTarget: ''         // 例: 'prep-in'
  };

  const PREP_IDS = G.prepositions.map(p => p.id);
  const VERB_IDS = G.verbs.map(v => v.id);

  function label(x) { const s = String(x.id); if (/^h/.test(s)) return s.toUpperCase(); if (/^m\d+$/.test(s)) return '＋' + s.slice(1); return s.padStart(3, '0'); }
  function esc(s) { return UI.esc(s); }

  function containsWord(en, w) {
    return new RegExp('(^|[^A-Za-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z]|$)', 'i').test(en);
  }
  function idiomsWithPrep(w) { return EVERY.filter(x => containsWord(x.en, w)); }
  function prepsIn(en) { return PREP_IDS.filter(p => containsWord(en, p)); }
  function verbIn(en) {
    const v = VERB_IDS.find(v => containsWord(en, v));
    return v || null;
  }
  function guideHint(en) {
    const parts = [];
    const ps = prepsIn(en);
    if (ps.length) {
      const p = G.prepositions.find(x => x.id === ps[0]);
      parts.push(`<b>${esc(p.word)}</b> のコアイメージ＝「${esc(p.core)}」`);
    }
    const v = verbIn(en);
    if (v) {
      const vd = G.verbs.find(x => x.id === v);
      parts.push(`<b>${esc(vd.word)}</b>＝「${esc(vd.core)}」`);
    }
    return parts.length ? `<b>マジ講義ヒント：</b>${parts.join(' ／ ')}<br><span class="muted">くわしくは「📖 マジ講義」で。</span>` : '';
  }

  function pool() {
    if (state.range === 'hand') return HAND.map(h => ({ id: h.id, en: h.en, ja: h.ja, eq: h.eq || '', note: h.note || '', ex: h.ex || '', exJa: h.exJa || '' }));
    if (state.range === 'custom') return CUSTOM.slice();
    if (state.range === 'review') {
      const keys = new Set(APP.wrongList('idioms').map(w => w.key));
      return EVERY.filter(x => keys.has(String(x.id)));
    }
    if (state.range === 'all') return ALL.concat(CUSTOM);
    const [a, b] = state.range.split('-').map(Number);
    return ALL.filter(x => x.id >= a && x.id <= b);
  }
  function listPool() {
    if (state.listRange === 'hand') return HAND;
    if (state.listRange === 'custom') return CUSTOM.slice();
    if (state.listRange === 'review') {
      const keys = new Set(APP.wrongList('idioms').map(w => w.key));
      return EVERY.filter(x => keys.has(String(x.id)));
    }
    if (state.listRange === 'all') return EVERY;
    const [a, b] = state.listRange.split('-').map(Number);
    return ALL.filter(x => x.id >= a && x.id <= b);
  }
  /* クイズ用：範囲（review はフィルタに移行）＋出題対象フィルタ */
  function quizBasePool() {
    const r = state.range === 'review' ? 'all' : state.range;
    if (r === 'hand') return HAND.map(h => ({ id: h.id, en: h.en, ja: h.ja, eq: h.eq || '', note: h.note || '', ex: h.ex || '', exJa: h.exJa || '' }));
    if (r === 'custom') return CUSTOM.slice();
    if (r === 'all') return ALL.concat(CUSTOM);
    const [a, b] = r.split('-').map(Number);
    return ALL.filter(x => x.id >= a && x.id <= b);
  }
  function quizPool() {
    const base = quizBasePool();
    if (state.filter && state.filter !== 'all') return base.filter(x => UI.filterMatch('idioms', String(x.id), state.filter));
    return base;
  }

  function eqText(x) {
    const eq = (x.eq || '').trim();
    if (!eq) return '';
    return eq.replace(/^=\s*/, '');
  }

  /* 例文＋和訳の共通枠（クイズ解説・カード裏面で使用。＋αマイ熟語も同じ枠） */
  function exampleBox(x) {
    const ex = x && String(x.ex || '').trim();
    if (!ex) return '';
    const ja = String(x.exJa || '').trim();
    return `<div class="ex-box"><div class="ex-en">${esc(ex)}</div>${ja ? `<div class="ex-ja">${esc(ja)}</div>` : ''}</div>`;
  }

  /* ---------- マイ熟語 追加・編集モーダル（イディオム＋α） ---------- */
  let plusModalEl = null;
  function closePlusModal() {
    if (plusModalEl) { plusModalEl.remove(); plusModalEl = null; }
  }
  function openCustomModal(main, editId) {
    closePlusModal();
    const ed = editId != null ? CUSTOM.find(x => String(x.id) === String(editId)) : null;
    const el = document.createElement('div');
    el.className = 'plus-modal';
    el.id = 'idiomCustomModal';
    el.innerHTML = `<div class="plus-modal-back" data-plus-close></div>
      <div class="plus-modal-card" role="dialog" aria-modal="true" aria-labelledby="idiomCustomTitle">
        <div class="plus-modal-head">
          <h3 id="idiomCustomTitle">${ed ? '✏️ マイ熟語を編集' : '＋ マイ熟語を追加（イディオム＋α）'}</h3>
          <button type="button" class="plus-modal-x" data-plus-close aria-label="閉じる">✕</button>
        </div>
        <form id="idiomCustomForm" class="plus-form" novalidate>
          <label class="plus-field"><span>熟語・表現 <b class="plus-req">必須</b></span><input type="text" id="idiomCE" autocomplete="off" autocapitalize="off" placeholder="例：be up to …" value="${esc(ed ? ed.en : '')}"></label>
          <label class="plus-field"><span>意味 <b class="plus-req">必須</b></span><input type="text" id="idiomCJ" autocomplete="off" placeholder="例：〜をやっている、〜次第" value="${esc(ed ? ed.ja : '')}"></label>
          <div class="plus-grid2">
            <label class="plus-field"><span>例文・英文（任意）</span><input type="text" id="idiomCEx" autocomplete="off" placeholder="例：What are you up to?" value="${esc(ed ? ed.ex : '')}"></label>
            <label class="plus-field"><span>例文の訳（任意）</span><input type="text" id="idiomCExJa" autocomplete="off" placeholder="例：何してるの？" value="${esc(ed ? ed.exJa : '')}"></label>
          </div>
          <label class="plus-field"><span>ニュアンス・メモ・出典（任意）</span><input type="text" id="idiomCNote" autocomplete="off" placeholder="例：授業で出た / くだけた言い方" value="${esc(ed ? ed.note : '')}"></label>
          <div class="plus-form-foot">
            ${ed ? '' : '<label class="bb-check"><input type="checkbox" id="idiomCKeep" checked> 追加後も続けて入力する</label>'}
            <button type="submit" class="bb-btn primary big" id="idiomCSave">${ed ? '保存する' : '登録する'}</button>
          </div>
          <div class="plus-msg" id="idiomCMsg" role="status"></div>
        </form>
      </div>`;
    document.body.appendChild(el);
    plusModalEl = el;
    const onHash = () => { closePlusModal(); window.removeEventListener('hashchange', onHash); };
    window.addEventListener('hashchange', onHash);
    el.querySelectorAll('[data-plus-close]').forEach(b => b.addEventListener('click', closePlusModal));
    const form = el.querySelector('#idiomCustomForm');
    const msgEl = el.querySelector('#idiomCMsg');
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const en = el.querySelector('#idiomCE').value.trim();
      const ja = el.querySelector('#idiomCJ').value.trim();
      if (!en || !ja) {
        msgEl.textContent = '熟語表現と意味の2つは必須だよ';
        msgEl.className = 'plus-msg bad';
        el.querySelector(en ? '#idiomCJ' : '#idiomCE').focus();
        return;
      }
      const data = { en: en, ja: ja, ex: el.querySelector('#idiomCEx').value.trim(), exJa: el.querySelector('#idiomCExJa').value.trim(), note: el.querySelector('#idiomCNote').value.trim() };
      if (ed) {
        updateCustom(ed.id, data);
        closePlusModal();
        UI.toast('「' + en + '」を保存しました');
        render(main);
        return;
      }
      addCustom(data);
      UI.toast('＋α に「' + en + '」を追加しました！');
      msgEl.className = 'plus-msg good';
      msgEl.textContent = '✅ 「' + en + '」を追加しました（＋α 合計 ' + CUSTOM.length + ' 件）';
      render(main);
      const keep = el.querySelector('#idiomCKeep');
      if (keep && keep.checked) {
        ['#idiomCE', '#idiomCJ', '#idiomCEx', '#idiomCExJa', '#idiomCNote'].forEach(sel => { const n = el.querySelector(sel); if (n) n.value = ''; });
        try { el.querySelector('#idiomCE').focus(); } catch (e) { }
      } else {
        closePlusModal();
      }
    });
    setTimeout(() => { try { el.querySelector('#idiomCE').focus(); } catch (e) { } }, 40);
  }

  /* ============================================================
     マジ講義タブ
     ============================================================ */
  function idiomMini(x, note) {
    return `<div class="idiom-mini">
      <div class="im-en"><span class="im-id">${esc(label(x))}</span>${esc(x.en)}</div>
      <div class="im-ja">${esc(x.ja)}${eqText(x) ? ` <span class="muted">（＝ ${esc(eqText(x))}）</span>` : ''}</div>
      ${note ? `<div class="im-note">${esc(note)}</div>` : ''}
    </div>`;
  }

  function prepCardHtml(p) {
    const all = idiomsWithPrep(p.id === 'out' ? 'out' : p.word);
    const featured = p.ids.map(id => BY_ID[String(id)]).filter(Boolean);
    return `<article class="prep-card" id="prep-${esc(p.id)}">
      <div class="prep-head">
        <span class="prep-word">${esc(p.word)}</span>
        <span class="prep-core">コア：${esc(p.core)}</span>
      </div>
      <div class="prep-sub">${esc(p.sub || '')}</div>
      <p class="prep-body">${esc(p.body)}</p>
      <div class="sense-list">
        ${p.senses.map(s => `<div class="sense">
          <div class="st">${esc(s.t)}</div>
          <div><div class="se">${esc(s.en)}</div><div class="sj">${esc(s.ja)}</div></div>
        </div>`).join('')}
      </div>
      <details class="prep-idioms">
        <summary>この語を含む熟語（${all.length}件）を見る</summary>
        <div class="idiom-mini-list">${featured.map(x => idiomMini(x)).join('')}</div>
        ${all.length > featured.length ? `<div class="small muted" style="margin:var(--sp-3) 0 var(--sp-1)">ほか ${all.length - featured.length} 件（データ内のすべて）</div>
        <div class="idiom-mini-list">${all.filter(x => !p.ids.map(String).includes(String(x.id))).map(x => idiomMini(x)).join('')}</div>` : ''}
      </details>
    </article>`;
  }

  function verbCardHtml(v) {
    return `<article class="prep-card" id="verb-${esc(v.id)}">
      <div class="prep-head">
        <span class="prep-word">${esc(v.word)}</span>
        <span class="prep-core">イメージ：${esc(v.core)}</span>
      </div>
      <div class="prep-sub">${esc(v.sub || '')}</div>
      <p class="prep-body">${esc(v.body)}</p>
      <div class="verb-patterns">
        ${v.groups.map(g => `<div class="verb-pattern">
          <div class="vp-t">${esc(g.t)}</div>
          <div class="vp-ids">${g.ids.map(id => { const x = BY_ID[String(id)]; return x ? `<span class="idiom-pill"><b><i>${esc(label(x))}</i>${esc(x.en)}</b><span>${esc(x.ja)}</span></span>` : ''; }).join('')}</div>
        </div>`).join('')}
      </div>
    </article>`;
  }

  function pairCardHtml(pr) {
    return `<article class="pair-card" id="pair-${esc(pr.id)}">
      <div class="pc-title">${esc(pr.title)}</div>
      <span class="pc-point">${esc(pr.point)}</span>
      <p class="pc-body">${esc(pr.body)}</p>
      <div class="pair-entries">
        ${pr.entries.map(e => {
          if (e.id != null && BY_ID[String(e.id)]) {
            const x = BY_ID[String(e.id)];
            return `<div class="pair-entry">
              <div class="pe-main"><span class="pe-id">${esc(label(x))}</span>${esc(x.en)}</div>
              <div class="pe-ja">${esc(x.ja)}${eqText(x) ? ` <span class="muted">（＝ ${esc(eqText(x))}）</span>` : ''}</div>
              ${e.note ? `<div class="pe-note">💡 ${esc(e.note)}</div>` : ''}
            </div>`;
          }
          return `<div class="pair-entry">
            <div class="pe-main">${esc(e.en)}</div>
            <div class="pe-ja">${esc(e.ja)}</div>
            ${e.note ? `<div class="pe-note">💡 ${esc(e.note)}</div>` : ''}
          </div>`;
        }).join('')}
      </div>
    </article>`;
  }

  /* ---------- SVG図解（前置詞のコアイメージ図） ---------- */
  const IDIOM_FIG_PREP = `<svg class="kj-svg" viewBox="0 0 640 420" role="img" aria-label="前置詞のコアイメージ図（in / on / at / to / for / from）">
  <defs>
    <marker id="ig1-r" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand)"/></marker>
    <marker id="ig1-t" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand-2)"/></marker>
    <marker id="ig1-g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--good)"/></marker>
    <marker id="ig1-w" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--warn)"/></marker>
  </defs>

  <rect class="box-brand" x="12" y="12" width="200" height="190" rx="16"/>
  <text x="28" y="46" font-size="26" font-weight="800" class="t-brand">in</text>
  <text x="28" y="70" font-size="14" class="t-soft">広がりの中に囲まれている</text>
  <circle cx="132" cy="128" r="42" fill="none" stroke="var(--brand)" stroke-width="3"/>
  <circle cx="132" cy="128" r="8" fill="var(--brand)"/>
  <text x="28" y="190" font-size="13" class="t-mute">in the room ／ in 2026 ／ in love</text>

  <rect class="box-teal" x="220" y="12" width="200" height="190" rx="16"/>
  <text x="236" y="46" font-size="26" font-weight="800" class="t-teal">on</text>
  <text x="236" y="70" font-size="14" class="t-soft">表面にピタッと接触</text>
  <line x1="258" y1="134" x2="380" y2="134" stroke="var(--brand-2)" stroke-width="4" stroke-linecap="round"/>
  <circle cx="320" cy="122" r="9" fill="var(--brand-2)"/>
  <text x="236" y="190" font-size="13" class="t-mute">on the desk ／ on Monday ／ on foot</text>

  <rect class="box-good" x="428" y="12" width="200" height="190" rx="16"/>
  <text x="444" y="46" font-size="26" font-weight="800" class="t-good">at</text>
  <text x="444" y="70" font-size="14" class="t-soft">「ここ」という一点</text>
  <circle cx="528" cy="128" r="24" fill="none" stroke="var(--good)" stroke-width="3"/>
  <circle cx="528" cy="128" r="6" fill="var(--good)"/>
  <line x1="496" y1="128" x2="560" y2="128" stroke="var(--good)" stroke-width="2" stroke-dasharray="4 3"/>
  <line x1="528" y1="96" x2="528" y2="160" stroke="var(--good)" stroke-width="2" stroke-dasharray="4 3"/>
  <text x="444" y="190" font-size="13" class="t-mute">at the station ／ at 7:00 ／ at once</text>

  <rect class="box-brand" x="12" y="218" width="200" height="190" rx="16"/>
  <text x="28" y="252" font-size="26" font-weight="800" class="t-brand">to</text>
  <text x="28" y="276" font-size="14" class="t-soft">〜へ向かって到達する</text>
  <circle cx="60" cy="330" r="8" fill="var(--brand)"/>
  <line x1="72" y1="330" x2="166" y2="330" stroke="var(--brand)" stroke-width="3.5" marker-end="url(#ig1-r)"/>
  <circle cx="180" cy="330" r="10" fill="none" stroke="var(--brand)" stroke-width="3"/>
  <text x="28" y="394" font-size="13" class="t-mute">go to Tokyo ／ give it to me</text>

  <rect class="box-warn" x="220" y="218" width="200" height="190" rx="16"/>
  <text x="236" y="252" font-size="26" font-weight="800" class="t-warn">for</text>
  <text x="236" y="276" font-size="14" class="t-soft">〜の方へ顔を向けている</text>
  <circle cx="268" cy="330" r="8" fill="var(--warn)"/>
  <path d="M 282 330 C 310 300, 350 300, 372 322" fill="none" stroke="var(--warn)" stroke-width="3.5" stroke-dasharray="6 4" marker-end="url(#ig1-w)"/>
  <text x="386" y="336" font-size="20">★</text>
  <text x="236" y="394" font-size="13" class="t-mute">leave for Tokyo ／ a gift for you</text>

  <rect class="box-teal" x="428" y="218" width="200" height="190" rx="16"/>
  <text x="444" y="252" font-size="26" font-weight="800" class="t-teal">from</text>
  <text x="444" y="276" font-size="14" class="t-soft">〜を起点とする</text>
  <line x1="476" y1="330" x2="568" y2="330" stroke="var(--brand-2)" stroke-width="3.5" marker-end="url(#ig1-t)"/>
  <circle cx="466" cy="330" r="10" fill="none" stroke="var(--brand-2)" stroke-width="3"/>
  <circle cx="580" cy="330" r="8" fill="var(--brand-2)"/>
  <text x="444" y="394" font-size="13" class="t-mute">from Osaka ／ from this morning</text>
</svg>`;

  function guideHtml() {
    return `<div class="lecture">
      <div class="guide-hero">
        <div class="gh-kicker">📖 マジ講義 ・ IDIOMS 500</div>
        <h2>イディオムは「前置詞と動詞のイメージ」で読める</h2>
        <p class="tagline">暗記の前に、空間のイメージを1枚の地図に。${G.prepositions.length}の前置詞・${G.verbs.length}の基本動詞・${G.pairs.length}組の紛らわしいペア。</p>
        <div class="gh-meta"><span class="pill">🧭 前置詞 ${G.prepositions.length}</span><span class="pill">🏃 基本動詞 ${G.verbs.length}</span><span class="pill">⚖️ ペア比較 ${G.pairs.length}</span><span class="pill">🖼 図解 1点</span></div>
      </div>
      <div class="lecture-block">
        <p class="cl-why">${esc(G.intro || '')}</p>
      </div>
      <div class="guide-toc">
        <a href="#ig-fig-prepositions">🖼 前置詞コア図</a>
        <a href="#ig-prepositions">🧭 前置詞のコアイメージ</a>
        <a href="#ig-verbs">🏃 基本動詞のイメージ</a>
        <a href="#ig-pairs">⚖️ 紛らわしいペア比較</a>
      </div>

      <div class="section-head" id="ig-prepositions">
        <h2>🧭 前置詞のコアイメージ講義</h2>
        <p>「日本語訳の丸暗記」ではなく、1つの空間イメージから意味の広がりをたどる。</p>
      </div>
      <figure class="kj-fig en-fig" id="ig-fig-prepositions">
        <div class="kj-fig-head"><span class="kj-fig-kicker">🖼 SVG図解</span><figcaption class="kj-fig-title">前置詞のコアイメージ図（in / on / at / to / for / from）</figcaption></div>
        <div class="kj-fig-svg">${IDIOM_FIG_PREP}</div>
        <ul class="kj-fig-legend">
          <li>in＝広がりの中に囲まれている／on＝表面にピタッと接触している／at＝「ここ」という一点</li>
          <li>to＝〜へ向かって到達する／for＝〜の方へ顔を向けている（目的・方向）／from＝〜を起点とする</li>
        </ul>
      </figure>
      ${G.prepositions.map(prepCardHtml).join('')}

      <div class="section-head" id="ig-verbs">
        <h2>🏃 基本動詞のイメージ整理</h2>
        <p>take / make / get / go … 動詞1語のコアイメージから、前置詞との組み合わせを読む。</p>
      </div>
      ${G.verbs.map(verbCardHtml).join('')}

      <div class="section-head" id="ig-pairs">
        <h2>⚖️ 紛らわしい熟語ペア比較</h2>
        <p>1語違うだけで意味が変わる組を並べて確認。最後に【発展】として頻出の一般ペアも。</p>
      </div>
      ${G.pairs.map(pairCardHtml).join('')}
    </div>`;
  }

  function renderGuide(body, main) {
    body.innerHTML = guideHtml();
    if (state.guideTarget) {
      const id = state.guideTarget; state.guideTarget = '';
      const el = document.getElementById(id);
      if (el) setTimeout(() => { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.style.boxShadow = '0 0 0 3px var(--brand)'; setTimeout(() => { el.style.boxShadow = ''; }, 1400); }, 30);
    }
  }

  /* ============================================================
     クイズタブ
     ============================================================ */
  function makeQuestions(list) {
    const n = UI.resolveCount(list.length, state.quizCount);
    const picked = UI.sample(list, n);
    const fullPool = EVERY;
    if (state.quizMode === 'quiz-en-ja') {
      return picked.map(it => {
        const others = UI.sample(fullPool.filter(x => x.ja !== it.ja), 3).map(x => x.ja);
        const choices = UI.shuffle([it.ja, ...others]);
        const x = BY_ID[String(it.id)] || it;
        return {
          key: it.id, word: it.en,
          prompt: esc(it.en) + (it.eq ? `<div class="quiz-sub">${esc(it.eq)}</div>` : ''),
          sub: `${label(it)} の意味は？`, choices: choices.map(esc), answer: choices.indexOf(it.ja),
          explain: `<span class="ec-answer">${esc(it.en)} ＝ ${esc(it.ja)}</span>${eqText(it) ? `（＝ ${esc(eqText(it))}）` : ''}${exampleBox(x)}`,
          hint: guideHint(it.en)
        };
      });
    }
    if (state.quizMode === 'quiz-ja-en') {
      return picked.map(it => {
        const x = BY_ID[String(it.id)] || it;
        const others = UI.sample(fullPool.filter(x => x.en !== it.en), 3).map(x => x.en);
        const choices = UI.shuffle([it.en, ...others]);
        return {
          key: it.id, word: it.en, prompt: esc(it.ja),
          sub: `${label(it)} にあう英語は？`, choices: choices.map(esc), answer: choices.indexOf(it.en),
          explain: `<span class="ec-answer">${esc(it.en)} ＝ ${esc(it.ja)}</span>${exampleBox(x)}`,
          hint: guideHint(it.en)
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
      const blanked = esc(it.en).replace(re, '<span class="blank">＿＿＿</span>');
      const others = UI.sample(vocab.filter(w => w.toLowerCase() !== target.toLowerCase()), 3);
      const choices = UI.shuffle([target, ...others]);
      const x = BY_ID[String(it.id)] || it;
      out.push({
        key: it.id, word: it.en, prompt: blanked,
        sub: `空所に当てはまる語は？（${esc(it.ja)}）`, choices: choices.map(esc), answer: choices.indexOf(target),
        explain: `<span class="ec-answer">${esc(it.en)} ＝ ${esc(it.ja)}</span>${exampleBox(x)}`,
        hint: guideHint(it.en)
      });
    }
    return out;
  }

  function rangeDefs() {
    return [['all', `全範囲 001–500${CUSTOM.length ? '＋α' : ''}`], ['1-100', '001–100'], ['101-200', '101–200'], ['201-300', '201–300'], ['301-400', '301–400'], ['401-500', '401–500'], ['hand', `手書きメモ ${HAND.length}`], ['custom', `＋α マイ熟語 (${CUSTOM.length})`], ['review', '苦手のみ']];
  }
  const QMODES = [['quiz-en-ja', '英→日 4択'], ['quiz-ja-en', '日→英 4択'], ['quiz-blank', '空所補充']];

  function rangeChipsHtml() {
    return `<div class="chips">${rangeDefs().map(([k, l]) => `<button class="chip ${state.range === k ? 'active' : ''}" data-range="${k}" type="button">${l}</button>`).join('')}</div>`;
  }

  function renderQuizTab(host, main) {
    const base = quizBasePool();
    const counts = UI.filterCounts('idioms', base.map(x => String(x.id)));
    const poolNow = quizPool();
    const n = UI.resolveCount(poolNow.length, state.quizCount);
    host.innerHTML = `<div class="quiz-setup">
      <div class="bb-plus-bar">
        <button type="button" class="btn primary" id="idiomAddCustom">＋ マイ熟語を追加</button>
        <span>＋α マイ熟語 <b>${CUSTOM.length}</b> 件 ・ 授業で出た熟語を足して、クイズ・カード・一覧で回せるよ</span>
      </div>
      <div class="lecture-block">
        <div class="setup-block">
          <div class="setup-label">📏 出題範囲</div>
          <div id="rangeChips"><div class="chips">${rangeDefs().filter(r => r[0] !== 'review').map(([k, l]) => `<button class="chip ${state.range === k ? 'active' : ''}" data-range="${k}" type="button">${l}</button>`).join('')}</div></div>
        </div>
        <div class="setup-block">
          <div class="setup-label">🎯 出題対象</div>
          <div class="chips" id="idiomFilterChips">${UI.filterChipsHtml('idioms', state.filter, 'qfilter', counts, { flag: true })}</div>
          <div class="fl-hint">${UI.filterHintHtml('idioms', { flag: true })}</div>
        </div>
        <div class="setup-block">
          <div class="setup-label">✍️ 出題形式</div>
          <div class="chips" id="modeChips">${QMODES.map(([k, l]) => `<button class="chip ${state.quizMode === k ? 'active' : ''}" data-qmode="${k}" type="button">${l}</button>`).join('')}</div>
        </div>
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">🔢 問題数</div>
          <div class="chips" id="countChips">${UI.countChipsHtml(state.quizCount, 'qcount', [5, 10, 20])}</div>
        </div>
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${poolNow.length}</b> 件 ・ 出題 <b>${n}</b> 問</div>
          <div class="btn-row">
            <button class="btn big" id="idiomGuideBtn" type="button">📖 マジ講義を読む</button>
            <button class="btn primary big" id="idiomStart" type="button" ${poolNow.length ? '' : 'disabled'}>クイズ開始 →</button>
          </div>
        </div>
        ${UI.filterEmptyNote(poolNow.length)}
      </div>
    </div><div id="idiomStage"></div>`;
    const setup = UI.qs('.quiz-setup', host);
    const stage = UI.qs('#idiomStage', host);
    host.querySelectorAll('[data-range]').forEach(c => c.addEventListener('click', () => { state.range = c.dataset.range; renderQuizTab(host, main); }));
    host.querySelectorAll('[data-qfilter]').forEach(c => c.addEventListener('click', () => { state.filter = c.dataset.qfilter; renderQuizTab(host, main); }));
    host.querySelectorAll('[data-qmode]').forEach(c => c.addEventListener('click', () => { state.quizMode = c.dataset.qmode; renderQuizTab(host, main); }));
    host.querySelectorAll('[data-qcount]').forEach(c => c.addEventListener('click', () => { state.quizCount = c.dataset.qcount === 'all' ? 'all' : Number(c.dataset.qcount); renderQuizTab(host, main); }));
    UI.qs('#idiomGuideBtn', host).addEventListener('click', () => { state.tab = 'guide'; render(main); });
    UI.qs('#idiomAddCustom', host).addEventListener('click', () => openCustomModal(main));
    const startNow = () => {
      const list = quizPool();
      if (!list.length) { UI.toast('この条件に問題がありません'); return; }
      main.classList.add('in-quiz'); setup.classList.add('hidden'); try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
      UI.runQuiz(stage, { subject: 'idioms', title: '厳選イディオム500 クイズ', questions: makeQuestions(list), flagToggle: true, onExit: () => { main.classList.remove('in-quiz'); stage.innerHTML = ''; renderQuizTab(host, main); } });
    };
    UI.qs('#idiomStart', host).addEventListener('click', startNow);
    if (state.autoStartDue) {
      state.autoStartDue = false;
      if (poolNow.length) startNow();
      else UI.toast('今日の復習はありません');
    }
  }

  /* ============================================================
     カードタブ（フラッシュカード）
     ============================================================ */
  function renderCardTab(host, main) {
    host.innerHTML = `<div class="quiz-setup">
      <div class="lecture-block">
        <div class="setup-block">
          <div class="setup-label">📏 カードの範囲</div>
          <div id="cardRangeChips">${rangeChipsHtml().split('data-range=').join('data-crange=')}</div>
        </div>
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${pool().length}</b> 件 ・ タップで裏返して「わかった／もう一度」</div>
          <div class="btn-row"><button class="btn primary big" id="cardStart" type="button">カードを始める →</button></div>
        </div>
      </div>
    </div><div id="cardStage"></div>`;
    const setup = UI.qs('.quiz-setup', host);
    const stage = UI.qs('#cardStage', host);
    host.querySelectorAll('[data-crange]').forEach(c => c.addEventListener('click', () => { state.range = c.dataset.crange; renderCardTab(host, main); }));
    UI.qs('#cardStart', host).addEventListener('click', () => {
      const list = pool();
      if (!list.length) { UI.toast('この範囲に項目がありません'); return; }
      const cards = list.map(it => ({
        key: it.id, front: esc(it.en), hint: label(it),
        back: `<div class="answer">${esc(it.ja)}</div>${it.eq ? `<div class="small muted">${esc(it.eq)}</div>` : ''}${exampleBox(it)}${it.note ? `<div class="small muted" style="margin-top:var(--sp-2)">${esc(it.note)}</div>` : ''}${guideHint(it.en) ? `<div style="margin-top:var(--sp-3)">${guideHint(it.en)}</div>` : ''}<div class="small muted" style="margin-top:8px">${label(it)} ・ ${esc(it.en)}</div>`
      }));
      main.classList.add('in-quiz'); setup.classList.add('hidden'); try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
      UI.runDeck(stage, { subject: 'idioms', title: '厳選イディオム カード', cards, flagToggle: true, onExit: () => { main.classList.remove('in-quiz'); stage.innerHTML = ''; renderCardTab(host, main); } });
    });
  }

  /* ============================================================
     一覧・検索タブ
     ============================================================ */
  function starButton(x) {
    return UI.flagBtnHtml('idioms', String(x.id), { title: '苦手マーク' });
  }

  function passBadgeHtml(x) {
    const c = APP.passCount('idioms', String(x.id));
    if (c >= 3) return '<span class="badge good">✓ 習得 3/3</span>';
    if (c > 0) return `<span class="badge warn">習得中 ${c}/3・あと${3 - c}回</span>`;
    return '';
  }

  function listFiltered() {
    let list = listPool();
    if (state.listFlagOnly) list = list.filter(x => UI.isFlagged('idioms', String(x.id)));
    const q = state.search.trim();
    if (q) {
      const ql = q.toLowerCase();
      list = list.filter(x => (x.en + ' ' + x.ja + ' ' + (x.eq || '') + ' ' + (x.ex || '') + ' ' + (x.exJa || '')).toLowerCase().includes(ql));
    }
    return list;
  }

  function renderList(host, main) {
    const lRanges = [['all', `すべて（${EVERY.length}）`], ...rangeDefs().slice(1)];
    const flagCount = listPool().filter(x => UI.isFlagged('idioms', String(x.id))).length;
    // 検索<input>は静的部分に1回だけ描き、結果リスト(#idiomList)だけを差し替える
    host.innerHTML = `
      <div class="bb-plus-bar">
        <button type="button" class="btn primary" id="idiomAddCustomList">＋ マイ熟語を追加</button>
        <span>＋α マイ熟語 <b>${CUSTOM.length}</b> 件 ・ 追加した熟語はここで検索・編集・削除できるよ</span>
      </div>
      <div class="lecture-block">
        <div class="chips mb12">${lRanges.map(([k, l]) => `<button class="chip ${state.listRange === k ? 'active' : ''}" type="button" data-lrange="${k}">${l}</button>`).join('')}<button class="chip fl-chip ${state.listFlagOnly ? 'active' : ''}" type="button" data-lflag="1" aria-pressed="${state.listFlagOnly}">★ 苦手 <b class="fl-n">(${flagCount})</b></button></div>
        <input type="search" id="idiomSearch" placeholder="英語・日本語で検索（例：granted、腹を立てる）" value="${esc(state.search)}" aria-label="イディオムを検索" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
        <div class="small muted mt8" id="idiomCount"></div>
        <div class="list mt12" id="idiomList"></div>
      </div>`;
    const listEl = UI.qs('#idiomList', host);
    const countEl = UI.qs('#idiomCount', host);
    const paintList = () => {
      const q = state.search.trim();
      const list = listFiltered();
      countEl.textContent = `${list.length} 件表示 ・ 「🧭 前置詞」を押すとマジ講義のイメージ解説へ飛べます`;
      listEl.innerHTML = list.map(x => {
        const srsLb = APP.nextReviewLabel('idioms', String(x.id));
        return `<div class="row-item">
            <span class="idx">${label(x)}</span>
            <div class="body">
              <div class="en">${UI.hl(x.en, q)}${x.custom ? ' <span class="badge good">＋α マイ熟語</span>' : ''}</div>
              <div class="ja">${UI.hl(x.ja, q)}</div>
              ${x.eq ? `<div class="eq">${UI.hl(x.eq, q)}</div>` : ''}
              ${x.ex ? `<div class="id-ex"><div class="id-ex-en">${UI.hl(x.ex, q)}</div>${x.exJa ? `<div class="id-ex-ja">${UI.hl(x.exJa, q)}</div>` : ''}</div>` : ''}
              ${x.note ? `<div class="eq">📝 ${UI.hl(x.note, q)}</div>` : ''}
              <div class="chips" style="margin-top:var(--sp-2)">${passBadgeHtml(x)}${srsLb ? `<span class="badge srs-badge">🧠 ${esc(srsLb)}</span>` : ''}${prepsIn(x.en).map(p => `<button class="chip" style="padding:0 var(--sp-3);font-size:var(--fs-caption)" type="button" data-openprep="${p}">🧭 ${p} のイメージ</button>`).join('')}${verbIn(x.en) ? `<button class="chip" style="padding:0 var(--sp-3);font-size:var(--fs-caption)" type="button" data-openverb="${verbIn(x.en)}">🏃 ${verbIn(x.en)} のイメージ</button>` : ''}</div>
            </div>
            <div class="acts">${starButton(x)}${x.custom ? `<button class="star" type="button" data-iedit="${esc(String(x.id))}">✏️ 編集</button><button class="star" type="button" data-idel="${esc(String(x.id))}">🗑 削除</button>` : ''}</div>
          </div>`;
      }).join('') || '<div class="empty">見つかりませんでした</div>';
      UI.qsa('[data-iedit]', listEl).forEach(btn => btn.addEventListener('click', () => openCustomModal(main, btn.dataset.iedit)));
      UI.qsa('[data-idel]', listEl).forEach(btn => btn.addEventListener('click', () => {
        const x = CUSTOM.find(c => String(c.id) === String(btn.dataset.idel)); if (!x) return;
        if (!confirm('マイ熟語「' + x.en + '」を削除しますか？（追加した熟語だけ消えます）')) return;
        removeCustom(x.id);
        UI.toast('「' + x.en + '」を削除しました');
        render(main);
      }));
      UI.bindFlagToggles(listEl, 'idioms');
      if (!listEl._flagCountHooked) {
        listEl._flagCountHooked = true;
        listEl.addEventListener('flagtoggle', () => {
          const fb = host.querySelector('[data-lflag] b');
          if (fb) fb.textContent = '(' + listPool().filter(x => UI.isFlagged('idioms', String(x.id))).length + ')';
          if (state.listFlagOnly) paintList();
        });
      }
      UI.qsa('[data-openprep]', listEl).forEach(btn => btn.addEventListener('click', () => {
        state.tab = 'guide'; state.guideTarget = 'prep-' + btn.dataset.openprep; render(main);
      }));
      UI.qsa('[data-openverb]', listEl).forEach(btn => btn.addEventListener('click', () => {
        state.tab = 'guide'; state.guideTarget = 'verb-' + btn.dataset.openverb; render(main);
      }));
    };
    paintList();
    // IME未確定中は描画スキップ・確定時に1回だけ描画（input自体は再生成しない）
    UI.bindSearchInput(UI.qs('#idiomSearch', host), (v) => { state.search = v; paintList(); });
    UI.qs('#idiomAddCustomList', host).addEventListener('click', () => openCustomModal(main));
    UI.qsa('[data-lrange]', host).forEach(b => b.addEventListener('click', () => { state.listRange = b.dataset.lrange; renderList(host, main); }));
    host.querySelectorAll('[data-lflag]').forEach(b => b.addEventListener('click', () => { state.listFlagOnly = !state.listFlagOnly; renderList(host, main); }));
  }

  /* ============================================================
     ルーター
     ============================================================ */
  function render(main, query) {
    if (query && query.mode === 'review') { state.filter = 'wrong'; state.range = 'all'; state.tab = 'quiz'; }
    if (query && query.mode === 'due') { state.filter = 'due'; state.range = 'all'; state.tab = 'quiz'; state.autoStartDue = true; }
    if (query && query.tab) {
      const t = query.tab;
      if (t === 'guide' || t === 'lecture') state.tab = 'guide';
      else if (t === 'quiz') state.tab = 'quiz';
      else if (t === 'card' || t === 'flash') state.tab = 'card';
      else if (t === 'list' || t === 'search') state.tab = 'list';
    }
    if (query && query.prep) { state.tab = 'guide'; state.guideTarget = 'prep-' + query.prep; }

    const modes = [
      { id: 'guide', icon: '📖', label: 'マジ講義', sub: '前置詞・動詞・ペア比較' },
      { id: 'quiz', icon: '⚡', label: 'クイズ', sub: '4択・空所補充・50/100/全問' },
      { id: 'card', icon: '🃏', label: 'カード', sub: 'フラッシュカード' },
      { id: 'list', icon: '🔍', label: '一覧・検索', sub: '500＋手書き22＋＋α' }
    ];

    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">IDIOMS 500</div><h1>📘 厳選イディオム500</h1><p>001〜500＋手書きメモ22件＋授業で出た熟語を足せる<b>＋α マイ熟語</b>。<b>3回合格で習得</b>。マジ講義でイメージをつかんで、クイズで確認。</p></div>
      </div>
      ${UI.modebar(modes, state.tab)}
      <div class="prog-slot">${UI.progressPanel('idioms')}</div>
      <div id="idiomBody"></div>`;

    const body = UI.qs('#idiomBody', main);
    UI.qsa('.mode-item', main).forEach(b => b.addEventListener('click', () => { state.tab = b.dataset.mode; render(main); }));

    if (state.tab === 'guide') renderGuide(body, main);
    else if (state.tab === 'quiz') renderQuizTab(body, main);
    else if (state.tab === 'card') renderCardTab(body, main);
    else renderList(body, main);
  }

  /* ---------- 達成率プロバイダ：3回合格で習得 ---------- */
  APP.registerProgress('idioms', function () {
    const allKeys = EVERY.map(x => String(x.id));
    const bounds = [[1, 100], [101, 200], [201, 300], [301, 400], [401, 500]];
    const sections = bounds.map(([a, b]) => ({
      id: 'r' + a, label: `${String(a).padStart(3, '0')}–${String(b).padStart(3, '0')}`,
      keys: ALL.filter(x => x.id >= a && x.id <= b).map(x => String(x.id))
    }));
    sections.push({ id: 'hand', label: `手書きメモ ${HAND.length}`, keys: HAND.map(x => String(x.id)) });
    if (CUSTOM.length) sections.push({ id: 'plus', label: `＋α マイ熟語 ${CUSTOM.length}`, keys: CUSTOM.map(x => String(x.id)) });
    return APP.buildProgress('idioms', allKeys, sections, { unit: '項目' });
  });

  window.renderIdioms = render;
  window.IDIOM_PLUS = {
    key: IKEY,
    reload: loadCustom,
    list: () => CUSTOM.slice(),
    add: addCustom, update: updateCustom, remove: removeCustom,
    open: (editId) => openCustomModal(document.getElementById('main'), editId)
  };
})();
