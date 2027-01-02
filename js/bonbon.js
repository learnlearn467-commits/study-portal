/* ============================================================
   bonbon.js — ぼんぼんでてくる英単語 全2,000語
   （ポルンガさんの LEAP Vocab Arena を参考にした
     ホーム / ソロ学習 / カード / 単語帳・語源 / 対戦）
   ------------------------------------------------------------
   ・データ: window.BONBON_DATA（data/bonbon.js）
     Stage 1 = #1–750 / Stage 2 = #751–1500 / Stage 3 = #1501–2000
   ・記録: 正誤・苦手は APP.state（subject:'bonbon'）へ。
     習得度（連続正解ストリーク）は別キー esp_bonbon_v1。
   ・ランキングへは Firestore 既存キー 'leap' で送信（ranking.js 側で対応）。
   ============================================================ */
(function () {
  'use strict';

  const esc = UI.esc;
  const RAW = window.BONBON_DATA || { meta: {}, words: [] };
  const DATA = RAW.words || [];
  const META = RAW.meta || {};
  /* 英英定義（data/bonbon_en.js）を全2,000語に合流（既存データは壊さずメモリ上で付与） */
  const ENDEF = window.BONBON_ENDEF || {};
  DATA.forEach(w => { w.enDef = String(w.enDef || ENDEF[String(w.id)] || '').trim(); });
  /* 語法データ（data/bonbon_usage.js）: { id: { vtvi, patterns, note, trap, quiz, quizzes } } */
  const USAGE = window.BONBON_USAGE || {};
  const STAGES = META.stages || [
    { id: 1, label: 'Stage 1', from: 1, to: 750 },
    { id: 2, label: 'Stage 2', from: 751, to: 1500 },
    { id: 3, label: 'Stage 3', from: 1501, to: 2000 }
  ];
  const SUBJECT = 'bonbon';
  const BKEY = 'esp_bonbon_v1';
  const CKEY = 'esp_bonbon_custom_v1';   // ぼんたん＋α（マイ単語）独自キー
  const CUSTOM_BASE_ID = 2000;          // 既存 #1〜#2000 と衝突しない連番（2001〜）
  const BY_ID = {};
  DATA.forEach(w => { BY_ID[w.id] = w; });
  let CUSTOM = [];
  const CMAP = {};
  function byId(id) { return BY_ID[id] || CMAP[String(id)]; }

  const POS_LIST = ['名', '他動', '形', '自動', '副'];
  const TIPS_TYPES = (function () {
    const m = {};
    DATA.forEach(w => { if (w.tipsType) m[w.tipsType] = (m[w.tipsType] || 0) + 1; });
    return Object.keys(m).sort((a, b) => m[b] - m[a]).map(k => ({ name: k, count: m[k] }));
  })();

  /* ---------- ぼんぼん専用の学習設定・合格カウント（3回合格で習得） ---------- */
  const NEED = 3;                     // 単語は3回合格で「習得」（固定）
  function defaultB() {
    return {
      v: 1,
      streak: {},                       // { wordId: 合格回数 }（互換用に同期）
      settings: { need: NEED, autoPron: false, sfx: true, fx: 'リッチ' },
      updated: null
    };
  }
  let B = defaultB();
  function migratePass() {
    /* 旧 B.streak（連続正解数）を APP の合格カウント（esp_state_v1.pass.bonbon）へ移行。
       既存ユーザーの学習記録を壊さないよう、多い方を採用して 3 で頭打ち。 */
    try {
      const st = APP.state();
      if (!st.pass || typeof st.pass !== 'object') st.pass = {};
      const pb = st.pass[SUBJECT] || (st.pass[SUBJECT] = {});
      let changed = false;
      Object.keys(B.streak || {}).forEach(k => {
        const v = Math.min(NEED, Number(B.streak[k]) || 0);
        if (v > (Number(pb[k]) || 0)) { pb[k] = v; changed = true; }
      });
      if (changed) APP.save();
    } catch (e) { /* ignore */ }
  }
  function loadB() {
    try {
      const raw = localStorage.getItem(BKEY);
      if (raw) {
        const s = JSON.parse(raw);
        B = Object.assign(defaultB(), s);
        B.streak = Object.assign({}, s.streak || {});
        B.settings = Object.assign({ need: NEED, autoPron: false, sfx: true, fx: 'リッチ' }, s.settings || {});
      }
    } catch (e) { B = defaultB(); }
    B.settings.need = NEED;
    migratePass();
    applyFx();
    return B;
  }
  function saveB() {
    B.updated = new Date().toISOString();
    try { localStorage.setItem(BKEY, JSON.stringify(B)); } catch (e) { /* ignore */ }
  }
  function applyFx() {
    try { document.body.setAttribute('data-bbfx', B.settings.fx || 'リッチ'); } catch (e) { }
  }
  function mstreak(id) {
    const k = String(id);
    const c = APP.passCount(SUBJECT, k);
    if (c) return c;
    return Math.min(NEED, Number(B.streak[k]) || 0);
  }
  function isMastered(w) { return mstreak(w.id) >= NEED; }
  function reviewSet() { return new Set(APP.wrongList(SUBJECT).map(x => String(x.key))); }
  function pctPair(done, total) { return APP.pctOf(done, total); }

  function markResult(id, correct) {
    const k = String(id);
    APP.recordAnswer(SUBJECT, id, correct);
    const c = APP.passCount(SUBJECT, k);
    if (c > 0) B.streak[k] = c; else delete B.streak[k];
    saveB();
    return c;
  }

  /* ---------- 小物 ---------- */
  function meaningText(w) { return w.meaning + ((w.sub && w.sub.length) ? ' / ' + w.sub.join(' / ') : ''); }
  function allMeanings(w) { return [w.meaning].concat(w.sub || []); }
  /* ---------- 語法（文型・前置詞） ---------- */
  function usageEntry(w) {
    if (!w) return null;
    if (w.custom) {
      const t = String(w.usage || '').trim();
      return t ? { custom: t, vtvi: '', patterns: [], note: '', trap: '' } : null;
    }
    const u = USAGE[String(w.id)];
    if (!u) return null;
    const out = {
      custom: '',
      vtvi: String(u.vtvi || ''),
      patterns: Array.isArray(u.patterns) ? u.patterns.map(String) : [],
      note: String(u.note || ''),
      trap: String(u.trap || '')
    };
    if (!out.vtvi && !out.patterns.length && !out.note && !out.trap) return null;
    return out;
  }
  function hasUsage(w) { return !!usageEntry(w); }
  function hasVtvi(w) { const u = usageEntry(w); return !!(u && u.vtvi); }
  function usageQuizList(w) {
    if (!w || w.custom) return [];
    const u = USAGE[String(w.id)];
    if (!u) return [];
    const out = [];
    if (u.quiz && typeof u.quiz === 'object') out.push(u.quiz);
    if (Array.isArray(u.quizzes)) u.quizzes.forEach(q => { if (q && typeof q === 'object') out.push(q); });
    return out;
  }
  function usageTotalQuizzes(words) {
    return (words || []).reduce((n, w) => n + usageQuizList(w).length, 0);
  }
  function usageInlineText(w) {
    const u = usageEntry(w);
    if (!u) return '';
    if (u.custom) return u.custom;
    const ps = u.patterns || [];
    if (!ps.length) return u.vtvi || '';
    return ps.slice(0, 2).join(' / ') + (ps.length > 2 ? ' ほか' : '');
  }
  function usageBlockHtml(w) {
    const u = usageEntry(w);
    if (!u) return '';
    const out = [];
    out.push('<div class="bb-d-block bb-usage-block">');
    out.push('<div class="bb-d-k bb-usage-k">📐 語法（文型・前置詞）</div>');
    if (u.vtvi) out.push(`<div class="bb-usage-vtvi"><span aria-hidden="true">🔀</span> ${esc(u.vtvi)}</div>`);
    if (u.custom) {
      out.push(`<div class="bb-usage-note">${esc(u.custom)}</div>`);
    } else {
      if (u.patterns && u.patterns.length) out.push(`<ul class="bb-usage-pats">${u.patterns.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`);
      if (u.note) out.push(`<div class="bb-usage-note"><b class="bb-usage-lb">ポイント</b>${esc(u.note)}</div>`);
      if (u.trap) out.push(`<div class="bb-usage-trap"><b class="bb-usage-lb">⚠ 誤用注意</b>${esc(u.trap)}</div>`);
    }
    out.push('</div>');
    return out.join('');
  }
  function detailHtml(w) {
    const parts = [];
    parts.push(`<div class="bb-d-word">${esc(w.word)} <span class="bb-d-pron">${esc(w.pron)}</span></div>`);
    parts.push(`<div class="bb-d-mean"><b>${esc(w.meaning)}</b>${(w.sub && w.sub.length) ? ' / ' + esc(w.sub.join(' / ')) : ''}</div>`);
    if (w.enDef) parts.push(`<div class="bb-d-block bb-d-endef-block"><div class="bb-d-k">English definition（英英）</div><div class="bb-d-endef">${esc(w.enDef)}</div></div>`);
    parts.push(`<div class="bb-chips"><span class="bb-tag">${esc(w.pos)}</span>${w.pattern ? `<span class="bb-tag">${esc(w.pattern)}</span>` : ''}${w.tipsType ? `<span class="bb-tag brand">${esc(w.tipsType)}</span>` : ''}<span class="bb-tag">#${w.id}</span></div>`);
    const uHtml = usageBlockHtml(w);
    if (uHtml) parts.push(uHtml);
    if (w.deriv && w.deriv.length) {
      parts.push(`<div class="bb-d-block bb-deriv-block"><div class="bb-d-k">派生語・関連</div>${w.deriv.map(d => `<div class="bb-d-line"><b>${esc(d[1] || d[0])}</b>${d[0] ? ` <small>${esc(d[0])}</small>` : ''} — ${esc(d[2] || '')}${d[3] ? ` <span class="bb-star">${esc(d[3])}</span>` : ''}</div>`).join('')}</div>`);
    }
    parts.push(`<div class="bb-d-block"><div class="bb-d-k">例文</div><div class="bb-d-ex">${esc(w.en)}</div><div class="bb-d-ja">${esc(w.ja)}</div></div>`);
    if (w.tips) parts.push(`<div class="bb-d-block"><div class="bb-d-k">${w.tipsType ? esc(w.tipsType) + 'のひとこと' : 'ひとこと'}</div><div class="bb-d-tips">${esc(w.tips)}</div></div>`);
    return parts.join('');
  }
  function speak(text) {
    try {
      if (!('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'en-US'; u.rate = 0.9;
      speechSynthesis.speak(u);
    } catch (e) { }
  }
  let audioCtx = null;
  function beep(ok) {
    if (!B.settings.sfx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = audioCtx || new AC();
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.value = ok ? 880 : 220;
      g.gain.value = 0.04;
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + (ok ? 0.09 : 0.16));
    } catch (e) { }
  }
  function comboMsg(n) {
    if (n >= 30) return '神域の連続正解！';
    if (n >= 15) return '絶好調！止まらない';
    if (n >= 10) return 'ナイス連続正解！';
    if (n >= 5) return 'いい調子！🔥';
    return '';
  }
  function fmtDate(d) {
    const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  }
  function lastNDates(n) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
      out.push(fmtDate(d));
    }
    return out;
  }
  function bonbonDaily(dateStr) {
    const st = APP.state();
    const d = st.daily && st.daily[dateStr];
    if (!d) return { answered: 0, correct: 0 };
    const a = (d.bySubject && Number(d.bySubject[SUBJECT])) || 0;
    return { answered: a, correct: 0 };
  }
  function streakDays() {
    const st = APP.state();
    const today = APP.todayStr();
    const yest = APP.todayStr(new Date(Date.now() - 86400000));
    if (st.streak && (st.streak.last === today || st.streak.last === yest)) return st.streak.count || 0;
    return 0;
  }

  /* ---------- 画面状態 ---------- */
  const state = {
    tab: 'home',
    // ソロ学習
    stage: 'all', from: '', to: '', pos: 'all', tipsType: 'all',
    filter: 'all',                  // all | todo(未達成=一度もクイズしていない) | wrong(間違えたやつ) | learning(習得中1〜2/3) | flag(★ 苦手)
    quizMode: 'en-ja', quizCount: 10, shuffle: true, meaningMode: 'first',
    // カード
    cBack: { pron: true, pos: true, meaning: true, endef: true, usage: true, deriv: true, ex: true, tips: true },
    // 単語帳
    listQ: '', listStage: 'all', listRange: 'all', listType: 'all', listLimit: 50,
    // 対戦
    battleLevel: '中級', battleCount: 10,
    // 内部
    session: null, cardDeck: null, autoStartReview: false
  };
  let activeKeyHandler = null;
  function clearKey() {
    if (activeKeyHandler) { document.removeEventListener('keydown', activeKeyHandler); activeKeyHandler = null; }
  }

  /* ---------- 出題プール ---------- */
  function allWords() { return CUSTOM.length ? DATA.concat(CUSTOM) : DATA; }
  function maxWordId() { let m = CUSTOM_BASE_ID; CUSTOM.forEach(w => { if (Number(w.id) > m) m = Number(w.id); }); return m; }
  function rangePool(st) {
    let list = st.stage === 'custom' ? CUSTOM.slice() : allWords();
    if (st.stage !== 'all' && st.stage !== 'custom') list = list.filter(w => w.stage === Number(st.stage));
    if (st.from !== '' && !isNaN(Number(st.from))) { const a = Number(st.from); list = list.filter(w => w.id >= a); }
    if (st.to !== '' && !isNaN(Number(st.to))) { const b = Number(st.to); list = list.filter(w => w.id <= b); }
    if (st.pos !== 'all') list = list.filter(w => w.pos === st.pos);
    if (st.tipsType !== 'all') list = list.filter(w => w.tipsType === st.tipsType);
    return list;
  }
  function filterPool(st) {
    const base = rangePool(st);
    if (st.filter && st.filter !== 'all') return base.filter(w => UI.filterMatch(SUBJECT, String(w.id), st.filter));
    return base;
  }
  function quizPool() { return filterPool(state); }
  function cardPool() { return filterPool(state); }
  /* 忘却曲線SRS：「今日の復習」対象（一度学習済みで復習期限が今日以前）の語数 */
  function dueWordCount() {
    try { return APP.dueKeys(SUBJECT, allWords().map(w => String(w.id))).length; } catch (e) { return 0; }
  }

  /* 選択肢の抽出元（全語分をキャッシュして使い回す。全問出題でも軽い） */
  let MEAN_POOL = [], WORD_POOL = [], ENDEF_POOL = [], WORD_BY_POS = {};
  function rebuildPools() {
    const aw = allWords();
    MEAN_POOL = aw.map(w => meaningText(w));
    WORD_POOL = aw.map(w => w.word);
    ENDEF_POOL = aw.filter(w => w.enDef).map(w => ({ id: w.id, def: w.enDef, pos: w.pos }));
    WORD_BY_POS = {};
    aw.forEach(w => { (WORD_BY_POS[w.pos] || (WORD_BY_POS[w.pos] = [])).push(w.word); });
  }

  /* ---------- ぼんたん＋α（マイ単語） ---------- */
  function normalizeCustom(x) {
    const id = Number(x.id) > CUSTOM_BASE_ID ? Number(x.id) : (maxWordId() + 1);
    return {
      id: id,
      word: String(x.word || '').trim(),
      pron: String(x.pron || '').trim(),
      pos: String(x.pos || '名'),
      pattern: String(x.pattern || '').trim(),
      meaning: String(x.meaning || '').trim(),
      enDef: String(x.enDef || '').trim(),
      sub: Array.isArray(x.sub) ? x.sub.map(String) : [],
      en: String(x.en || '').trim(),
      ja: String(x.ja || '').trim(),
      tips: String(x.tips || '').trim(),
      usage: String(x.usage || '').trim(),
      tipsType: '',
      stage: 0,
      custom: true,
      createdAt: Number(x.createdAt) || Date.now(),
      updatedAt: Number(x.updatedAt) || Number(x.createdAt) || Date.now()
    };
  }
  function loadCustom() {
    CUSTOM = [];
    Object.keys(CMAP).forEach(k => delete CMAP[k]);
    try {
      const raw = localStorage.getItem(CKEY);
      const arr = raw ? JSON.parse(raw) : [];
      if (Array.isArray(arr)) {
        arr.forEach(x => {
          if (!x || !String(x.word || '').trim() || !String(x.meaning || '').trim()) return;
          const w = normalizeCustom(x);
          CUSTOM.push(w); CMAP[String(w.id)] = w;
        });
      }
    } catch (e) { CUSTOM = []; Object.keys(CMAP).forEach(k => delete CMAP[k]); }
    rebuildPools();
  }
  function saveCustom() {
    try { localStorage.setItem(CKEY, JSON.stringify(CUSTOM)); } catch (e) { /* ignore */ }
    try { if (window.CloudSync && CloudSync.onLocalChange) CloudSync.onLocalChange('bonbonCustom'); } catch (e) { /* ignore */ }
  }
  function addCustom(d) {
    const nowMs = Date.now();
    const w = normalizeCustom(Object.assign({}, d, { id: maxWordId() + 1, createdAt: nowMs, updatedAt: nowMs }));
    if (!w.word || !w.meaning) return null;
    CUSTOM.push(w); CMAP[String(w.id)] = w;
    saveCustom(); rebuildPools();
    return w;
  }
  function updateCustom(id, d) {
    const w = CMAP[String(id)]; if (!w) return null;
    const next = normalizeCustom(Object.assign({}, w, d, { id: w.id, createdAt: w.createdAt, updatedAt: Date.now() }));
    if (!next.word || !next.meaning) return null;
    Object.keys(w).forEach(k => delete w[k]);
    Object.assign(w, next);
    CMAP[String(w.id)] = w;
    saveCustom(); rebuildPools();
    return w;
  }
  function removeCustom(id) {
    const k = String(id);
    const gone = CUSTOM.find(w => String(w.id) === k) || null;
    CUSTOM = CUSTOM.filter(w => String(w.id) !== k);
    delete CMAP[k];
    saveCustom(); rebuildPools();
    try { if (window.CloudSync && CloudSync.onCustomDelete) CloudSync.onCustomDelete('bonbon', gone); } catch (e) { /* ignore */ }
  }
  loadCustom();

  /* ---------- マイ単語 追加・編集モーダル（ぼんたん＋α） ---------- */
  let plusModalEl = null;
  function closePlusModal() {
    if (plusModalEl) { plusModalEl.remove(); plusModalEl = null; }
  }
  function openCustomModal(main, editId) {
    closePlusModal();
    const ed = editId != null ? CMAP[String(editId)] : null;
    const el = document.createElement('div');
    el.className = 'plus-modal';
    el.id = 'bbCustomModal';
    el.innerHTML = `<div class="plus-modal-back" data-plus-close></div>
      <div class="plus-modal-card" role="dialog" aria-modal="true" aria-labelledby="bbCustomTitle">
        <div class="plus-modal-head">
          <h3 id="bbCustomTitle">${ed ? '✏️ マイ単語を編集' : '＋ マイ単語を追加（ぼんたん＋α）'}</h3>
          <button type="button" class="plus-modal-x" data-plus-close aria-label="閉じる">✕</button>
        </div>
        <form id="bbCustomForm" class="plus-form" novalidate>
          <label class="plus-field"><span>英単語 <b class="plus-req">必須</b></span><input type="text" id="bbCWWord" autocomplete="off" autocapitalize="off" placeholder="例：ubiquitous" value="${esc(ed ? ed.word : '')}"></label>
          <label class="plus-field"><span>意味 <b class="plus-req">必須</b></span><input type="text" id="bbCWMeaning" autocomplete="off" placeholder="例：どこにでもある、遍在する" value="${esc(ed ? ed.meaning : '')}"></label>
          <div class="plus-field">
            <span class="plus-field-head">英語定義（英英・任意）<button type="button" class="btn small plus-fetch" id="bbCWFetch">📖 辞書から自動取得（英英・例文）</button></span>
            <textarea id="bbCWEnDef" rows="2" autocomplete="off" autocapitalize="off" placeholder="例：able to recover quickly from difficulties">${esc(ed ? ed.enDef : '')}</textarea>
            <div class="plus-msg" id="bbCWFetchMsg" role="status"></div>
          </div>
          <div class="plus-grid2">
            <label class="plus-field"><span>品詞（任意）</span><select id="bbCWPos">${POS_LIST.map(p => `<option value="${p}" ${(ed ? ed.pos : '名') === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
            <label class="plus-field"><span>発音記号（任意）</span><input type="text" id="bbCWPron" autocomplete="off" placeholder="例：juːbíkwɪtəs" value="${esc(ed ? ed.pron : '')}"></label>
          </div>
          <label class="plus-field"><span>例文・英文（任意）</span><input type="text" id="bbCWEn" autocomplete="off" placeholder="例：Smartphones are ubiquitous now." value="${esc(ed ? ed.en : '')}"></label>
          <label class="plus-field"><span>例文の訳（任意）</span><input type="text" id="bbCWJa" autocomplete="off" placeholder="例：スマホは今やどこにでもある。" value="${esc(ed ? ed.ja : '')}"></label>
          <label class="plus-field"><span>語法（文型・前置詞・注意・任意）</span><textarea id="bbCWUsage" rows="2" autocomplete="off" autocapitalize="off" placeholder="例：be aware of A（Aに気づいている）／avoid doing（〜するのを避ける）">${esc(ed ? ed.usage : '')}</textarea></label>
          <label class="plus-field"><span>メモ・出典（任意）</span><input type="text" id="bbCWTips" autocomplete="off" placeholder="例：授業（コミュ英）で出た / 9/12" value="${esc(ed ? ed.tips : '')}"></label>
          <div class="plus-form-foot">
            ${ed ? '' : '<label class="bb-check"><input type="checkbox" id="bbCWKeep" checked> 追加後も続けて入力する</label>'}
            <button type="submit" class="bb-btn primary big" id="bbCWSave">${ed ? '保存する' : '登録する'}</button>
          </div>
          <div class="plus-msg" id="bbCWMsg" role="status"></div>
        </form>
      </div>`;
    document.body.appendChild(el);
    plusModalEl = el;
    const onHash = () => { closePlusModal(); window.removeEventListener('hashchange', onHash); };
    window.addEventListener('hashchange', onHash);
    el.querySelectorAll('[data-plus-close]').forEach(b => b.addEventListener('click', closePlusModal));
    const form = el.querySelector('#bbCustomForm');
    const msgEl = el.querySelector('#bbCWMsg');
    const fetchBtn = el.querySelector('#bbCWFetch');
    const fetchMsg = el.querySelector('#bbCWFetchMsg');
    const enDefEl = el.querySelector('#bbCWEnDef');
    const enEl = el.querySelector('#bbCWEn');
    const pronEl = el.querySelector('#bbCWPron');
    const posEl = el.querySelector('#bbCWPos');
    let fetched = null;
    const applyDict = (word, res, overwrite) => {
      let filled = [];
      if (!enDefEl.value.trim() || overwrite) { enDefEl.value = res.definition; filled.push('英英'); }
      if (res.example && (!enEl.value.trim() || overwrite)) { enEl.value = res.example; filled.push('例文'); }
      if (res.phonetic && !pronEl.value.trim()) pronEl.value = res.phonetic;
      if (res.posJa && posEl && (!posEl.value || posEl.value === '名') && !ed) posEl.value = res.posJa;
      if (!filled.length) filled.push('英英');
      if (UI.dictLeaksWord(word, res.definition)) {
        fetchMsg.className = 'plus-msg warn';
        fetchMsg.textContent = '⚠ 取得した英語定義に「' + word + '」が含まれています。気になるなら編集してね（そのまま保存もOK）';
      } else {
        fetchMsg.className = 'plus-msg good';
        fetchMsg.textContent = '✅ 辞書から取得しました（' + filled.join('・') + '）— 必要なら編集して保存してね';
      }
    };
    const runFetch = (overwrite) => {
      const word = el.querySelector('#bbCWWord').value.trim();
      if (!word) { fetchMsg.className = 'plus-msg bad'; fetchMsg.textContent = '英単語を入力してから押してね'; return Promise.resolve(null); }
      if (fetched && fetched.word.toLowerCase() !== word.toLowerCase()) {
        if (enDefEl.value === fetched.def) enDefEl.value = '';
        if (enEl.value === fetched.ex) enEl.value = '';
        if (pronEl && pronEl.value === fetched.pron) pronEl.value = '';
        fetched = null;
      }
      fetchBtn.disabled = true; const oldLabel = fetchBtn.textContent; fetchBtn.textContent = '取得中…';
      fetchMsg.className = 'plus-msg'; fetchMsg.textContent = '';
      return UI.dictLookup(word).then(res => {
        fetchBtn.disabled = false; fetchBtn.textContent = oldLabel;
        if (!res || !res.ok) {
          fetchMsg.className = 'plus-msg warn';
          fetchMsg.textContent = '見つかりませんでした（手入力でOKです）';
          return null;
        }
        fetched = { word: word, def: res.definition, ex: res.example || '', pron: res.phonetic || '' };
        applyDict(word, res, overwrite);
        return res;
      });
    };
    if (fetchBtn) fetchBtn.addEventListener('click', () => runFetch(false));
    const autoFetch = (id, word, skip) => {
      if (skip) return;
      UI.dictLookup(word).then(res => {
        if (!res || !res.ok) return;
        const cur = CMAP[String(id)]; if (!cur || cur.enDef) return;
        updateCustom(id, { enDef: res.definition, en: cur.en || res.example || '', pron: cur.pron || res.phonetic || '' });
        UI.toast('「' + word + '」の英英を辞書から自動追加しました');
      });
    };
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const word = el.querySelector('#bbCWWord').value.trim();
      const meaning = el.querySelector('#bbCWMeaning').value.trim();
      if (!word || !meaning) {
        msgEl.textContent = '英単語と意味の2つは必須だよ';
        msgEl.className = 'plus-msg bad';
        el.querySelector(word ? '#bbCWMeaning' : '#bbCWWord').focus();
        return;
      }
      const enDefVal = enDefEl.value.trim();
      const data = {
        word: word, meaning: meaning, enDef: enDefVal,
        pos: el.querySelector('#bbCWPos').value,
        pron: el.querySelector('#bbCWPron').value.trim(),
        en: el.querySelector('#bbCWEn').value.trim(),
        ja: el.querySelector('#bbCWJa').value.trim(),
        usage: el.querySelector('#bbCWUsage').value.trim(),
        tips: el.querySelector('#bbCWTips').value.trim()
      };
      if (ed) {
        updateCustom(ed.id, data);
        closePlusModal();
        UI.toast('「' + word + '」を保存しました');
        render(main);
        if (!enDefVal) autoFetch(ed.id, word, false);
        return;
      }
      const w = addCustom(data);
      if (w) autoFetch(w.id, w.word, !!enDefVal);
      UI.toast('＋α に「' + word + '」を追加しました！');
      msgEl.className = 'plus-msg good';
      msgEl.textContent = '✅ 「' + word + '」を追加しました（＋α 合計 ' + CUSTOM.length + ' 語）';
      render(main);
      const keep = el.querySelector('#bbCWKeep');
      if (keep && keep.checked) {
        ['#bbCWWord', '#bbCWMeaning', '#bbCWEnDef', '#bbCWPron', '#bbCWEn', '#bbCWJa', '#bbCWUsage', '#bbCWTips'].forEach(sel => { const n = el.querySelector(sel); if (n) n.value = ''; });
        if (fetchMsg) { fetchMsg.textContent = ''; fetchMsg.className = 'plus-msg'; }
        try { el.querySelector('#bbCWWord').focus(); } catch (e) { }
      } else {
        closePlusModal();
      }
    });
    setTimeout(() => { try { el.querySelector('#bbCWWord').focus(); } catch (e) { } }, 40);
  }

  function sampleChoices(correct, distPool, n) {
    const uniq = [];
    const seen = new Set([String(correct)]);
    const len = distPool.length;
    const maxTries = n * 20 + 20;
    for (let t = 0; uniq.length < n && t < maxTries && len > 0; t++) {
      const x = distPool[Math.floor(Math.random() * len)];
      const k = String(x);
      if (seen.has(k)) continue;
      seen.add(k); uniq.push(x);
    }
    if (uniq.length < n) {
      for (const x of UI.shuffle(distPool)) {
        if (uniq.length >= n) break;
        const k = String(x);
        if (seen.has(k)) continue;
        seen.add(k); uniq.push(x);
      }
    }
    const all = UI.shuffle([correct].concat(uniq));
    return { choices: all, answer: all.indexOf(correct) };
  }

  /* 例文の空所化: 活用形もできる限り拾う */
  function blankExample(w) {
    const en = w.en || '';
    const wd = w.word.toLowerCase();
    let m = en.match(new RegExp('(^|[^A-Za-z])(' + wd.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-z]*|[A-Z][a-z]*' + wd.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-z]*)($|[^A-Za-z])', 'i'));
    if (!m) {
      const stems = [wd];
      if (wd.endsWith('e')) stems.push(wd.slice(0, -1));
      if (wd.endsWith('y')) stems.push(wd.slice(0, -1) + 'i');
      if (wd.endsWith('ie')) stems.push(wd.slice(0, -2) + 'y');
      for (const st of stems) {
        if (st.length < 3) continue;
        const esc = st.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        m = en.match(new RegExp('(^|[^A-Za-z])([A-Za-z]*' + esc + '[a-z]*)($|[^A-Za-z])', 'i'));
        if (m) break;
      }
    }
    if (!m) return null;
    const target = m[2];
    const idx = en.indexOf(target);
    if (idx < 0) return null;
    const before = en.slice(0, idx), after = en.slice(idx + target.length);
    return `<span class="bb-cloze-s">${esc(before)}</span><span class="bb-blank">＿＿＿＿</span><span class="bb-cloze-s">${esc(after)}</span>`;
  }

  /* 英→英 4択の誤答（同品詞・近い長さを優先） */
  function sampleDefChoices(w, n) {
    const ans = w.enDef;
    const same = [], other = [];
    ENDEF_POOL.forEach(x => {
      if (String(x.id) === String(w.id) || !x.def || x.def === ans) return;
      (x.pos === w.pos ? same : other).push(x.def);
    });
    const pool = UI.shuffle(same).concat(UI.shuffle(other));
    const uniq = [], seen = new Set([String(ans)]);
    for (const x of pool) {
      if (uniq.length >= n) break;
      const k = String(x);
      if (seen.has(k)) continue;
      seen.add(k); uniq.push(x);
    }
    const all = UI.shuffle([ans].concat(uniq));
    return { choices: all, answer: all.indexOf(ans) };
  }
  /* 英英→単語 4択の誤答（同品詞を優先） */
  function sampleWordChoicesByPos(w, n) {
    const ans = w.word;
    const posSet = new Set(WORD_BY_POS[w.pos] || []);
    const same = [], other = [];
    WORD_POOL.forEach(x => { if (x !== ans) (posSet.has(x) ? same : other).push(x); });
    const pool = UI.shuffle(same).concat(UI.shuffle(other));
    const uniq = [], seen = new Set([String(ans)]);
    for (const x of pool) {
      if (uniq.length >= n) break;
      const k = String(x);
      if (seen.has(k)) continue;
      seen.add(k); uniq.push(x);
    }
    const all = UI.shuffle([ans].concat(uniq));
    return { choices: all, answer: all.indexOf(ans) };
  }
  function buildQuestion(w, mode) {
    if (mode === 'cloze' && !w.en) mode = 'en-ja'; // 例文のないマイ単語は英→日4択にフォールバック
    if ((mode === 'en-en' || mode === 'en-en-rev') && !w.enDef) mode = 'en-ja'; // 英語定義のないマイ単語もフォールバック
    const q = { key: w.id, w: w, mode: mode };
    if (mode === 'en-en') {
      const sc = sampleDefChoices(w, 3);
      q.promptHtml = `<div class="bb-qword">${esc(w.word)}</div><div class="bb-qpron">${esc(w.pron)}</div>`;
      q.sub = `${esc(w.pos)} ・ ${esc(w.pattern)} — この単語の英語の定義は？`;
      q.choices = sc.choices.map(esc); q.answer = sc.answer;
      q.type = 'choice';
    } else if (mode === 'en-en-rev') {
      const sc = sampleWordChoicesByPos(w, 3);
      q.promptHtml = `<div class="bb-qendef">${esc(w.enDef)}</div><div class="bb-qpron">${esc(w.pos)}</div>`;
      q.sub = 'この英語の定義に当てはまる単語は？';
      q.choices = sc.choices.map(esc); q.answer = sc.answer;
      q.type = 'choice';
    } else if (mode === 'en-ja') {
      const ans = meaningText(w);
      const sc = sampleChoices(ans, MEAN_POOL, 3);
      q.promptHtml = `<div class="bb-qword">${esc(w.word)}</div><div class="bb-qpron">${esc(w.pron)}</div>`;
      q.sub = `${esc(w.pos)} ・ ${esc(w.pattern)} — 意味は？`;
      q.choices = sc.choices.map(esc); q.answer = sc.answer;
      q.type = 'choice';
    } else if (mode === 'ja-en') {
      let ansJa = w.meaning;
      if (state.meaningMode === 'sub' && w.sub && w.sub.length) ansJa = w.sub[0];
      else if (state.meaningMode === 'random' && w.sub && w.sub.length && Math.random() < 0.5) ansJa = w.sub[Math.floor(Math.random() * w.sub.length)];
      const ans = w.word;
      const sc = sampleChoices(ans, WORD_POOL, 3);
      q.promptHtml = `<div class="bb-qmeaning">${esc(ansJa)}</div><div class="bb-qpron">${esc(w.pos)} ・ ${esc(w.pattern)}</div>`;
      q.sub = 'この意味の英単語は？';
      q.choices = sc.choices.map(esc); q.answer = sc.answer;
      q.type = 'choice'; q.promptJa = ansJa;
    } else if (mode === 'cloze') {
      const blank = blankExample(w);
      if (blank) {
        const sc = sampleChoices(w.word, WORD_POOL, 3);
        q.promptHtml = `<div class="bb-qex">${blank}</div>`;
        q.sub = `空欄に当てはまる語は？（${esc(w.pos)}）`;
        q.choices = sc.choices.map(esc); q.answer = sc.answer; q.type = 'choice';
      } else {
        // 例文にその語形が出てこない語は「例文に合う意味」4択に切り替え
        const ans = meaningText(w);
        const sc = sampleChoices(ans, MEAN_POOL, 3);
        q.promptHtml = `<div class="bb-qex">${esc(w.en)}</div>`;
        q.sub = 'この例文の意味に合うものは？';
        q.choices = sc.choices.map(esc); q.answer = sc.answer; q.type = 'choice';
      }
    } else { // typing
      q.promptHtml = `<div class="bb-qmeaning">${esc(meaningText(w))}</div><div class="bb-qpron">${esc(w.pos)} ・ ${esc(w.pattern)}</div>`;
      q.sub = '英単語を入力してね（スペルは正確に）';
      q.type = 'typing';
    }
    return q;
  }
  /* ---------- 語法 4択 ---------- */
  function usageStemHtml(stem) {
    return esc(stem).replace(/\[\s*_+\s*\]/g, '<span class="bb-blank bb-uq-blank">＿＿＿</span>');
  }
  function buildUsageQuestion(w, qz) {
    const choices = qz.choices.slice();
    const shuffled = UI.shuffle(choices);
    const hasBlank = /\[\s*_+\s*\]/.test(String(qz.stem || ''));
    const q = { key: w.id, w: w, mode: 'usage', uq: qz, type: 'choice' };
    q.promptHtml = `<div class="bb-uq-stem">${usageStemHtml(qz.stem)}</div>`;
    q.sub = hasBlank ? '📐 語法 4択 — 空欄に最も適切なものは？' : '📐 語法 4択 — 正しいものは？';
    q.choices = shuffled.map(esc);
    q.answer = shuffled.indexOf(qz.answer);
    return q;
  }
  function buildUsageQuestions(pool, count) {
    const bank = [];
    pool.forEach(w => usageQuizList(w).forEach(qz => bank.push({ w: w, qz: qz })));
    return UI.sample(bank, Math.min(bank.length, count)).map(x => buildUsageQuestion(x.w, x.qz));
  }
  function buildQuestions(pool, mode, count) {
    if (mode === 'usage') return buildUsageQuestions(pool, count);
    const picked = UI.sample(pool, Math.min(pool.length, count));
    return picked.map(w => buildQuestion(w, mode));
  }

  /* ============================================================
     ルーター（タブ）
     ============================================================ */
  const TABS = [
    { id: 'home', icon: '🏠', label: 'ホーム' },
    { id: 'quiz', icon: '⚡', label: 'ソロ学習' },
    { id: 'card', icon: '🃏', label: 'カード' },
    { id: 'list', icon: '📖', label: '単語帳・語源' },
    { id: 'battle', icon: '⚔️', label: '対戦' },
    { id: 'ranking', icon: '🏆', label: 'ランキング' }
  ];
  /* モバイル下部固定ナビ（動画のとおり親指操作しやすい6タブ） */
  const BNAV = [
    { id: 'home', icon: '🏠', label: 'ホーム' },
    { id: 'quiz', icon: '🎓', label: '学習' },
    { id: 'card', icon: '🗂', label: 'カード' },
    { id: 'list', icon: '📖', label: '単語帳' },
    { id: 'battle', icon: '⚔️', label: '対戦' },
    { id: 'ranking', icon: '🏆', label: '順位' }
  ];

  function render(main, query) {
    loadB();
    loadCustom();
    clearKey();
    try { const ae = document.activeElement; if (ae && ae !== document.body && main && main.contains(ae) && ae.blur) ae.blur(); } catch (e) { }
    try { document.body.classList.remove('bb-focus'); document.body.classList.add('bb-route'); } catch (e) { }
    if (query && query.__route && !query.tab && !query.mode && !query.range && !query.stage) {
      state.tab = 'home'; state.session = null; state.cardDeck = null;
    }
    if (query && query.tab) {
      const t = query.tab;
      if (t === 'quiz' || t === 'study') state.tab = 'quiz';
      else if (t === 'card' || t === 'flash') state.tab = 'card';
      else if (t === 'list' || t === 'search' || t === 'word') state.tab = 'list';
      else if (t === 'battle') state.tab = 'battle';
      else if (t === 'home') state.tab = 'home';
    }
    if (query && query.mode === 'review') { state.tab = 'quiz'; state.filter = 'wrong'; state.autoStartReview = true; }
    if (query && query.mode === 'due') { state.tab = 'quiz'; state.stage = 'all'; state.from = ''; state.to = ''; state.pos = 'all'; state.tipsType = 'all'; state.filter = 'due'; state.autoStartReview = true; }
    if (query && query.range) {
      const mm = String(query.range).match(/^(\d+)-(\d+)$/);
      if (mm) { state.from = mm[1]; state.to = mm[2]; state.stage = 'all'; state.tab = 'quiz'; }
    }
    if (query && query.stage && /^[123]$/.test(String(query.stage))) { state.stage = String(query.stage); state.tab = 'quiz'; }
    sanitizeRanges();

    const mastered = allWords().filter(isMastered).length;
    const heroPct = pctPair(mastered, allWords().length);
    const dueN = dueWordCount();
    main.innerHTML = `
      <section class="bb-hero">
        <div class="bb-hero-orb a" aria-hidden="true"></div>
        <div class="bb-hero-orb b" aria-hidden="true"></div>
        <div class="bb-hero-main">
          <div class="bb-hero-kicker">🎈 BONBON VOCAB ARENA ・ 全2,000語＋α</div>
          <h1>ぼんぼんでてくる英単語</h1>
          <p class="bb-hero-desc">Stage 1〜3・全2,000語＋授業で出た単語を足せる「ぼんたん＋α」。<b>3回合格で「習得」</b>。</p>
          <div class="bb-hero-pills">
            <span class="bb-hpill">📚 ${allWords().length}語</span>
            <span class="bb-hpill">📊 習得率 ${heroPct.text}</span>
            <span class="bb-hpill">🎯 習得 ${mastered} / ${allWords().length}</span>
            <span class="bb-hpill srs-hpill" id="bbDuePill">🧠 今日の復習 <b>${dueN}</b>問</span>
            <button type="button" class="bb-hpill bb-hpill-btn" id="bbAddWordHome">＋ マイ単語を追加（＋α ${CUSTOM.length}語）</button>
            <span class="bb-hpill">🔥 ${streakDays()}日連続</span>
            ${window.FX ? FX.toggleHtml('bb-fxbtn') : ''}
          </div>
        </div>
      </section>
      <div class="bb-tabs" role="tablist" aria-label="ぼんぼんのモード">
        ${TABS.map(t => `<button type="button" role="tab" aria-selected="${state.tab === t.id}" class="bb-tab ${state.tab === t.id ? 'on' : ''}" data-bbtab="${t.id}"><span aria-hidden="true">${t.icon}</span>${esc(t.label)}</button>`).join('')}
      </div>
      <div id="bbBody"></div>
      <nav class="bb-bottom-nav" aria-label="ぼんぼんのモード（下部ナビ）">
        ${BNAV.map(t => `<button type="button" class="bb-bnav-item ${state.tab === t.id ? 'on' : ''}" aria-current="${state.tab === t.id ? 'page' : 'false'}" data-bbtab="${t.id}"><span class="ic" aria-hidden="true">${t.icon}</span><span>${esc(t.label)}</span></button>`).join('')}
      </nav>`;

    main.querySelectorAll('[data-bbtab]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.bbtab === 'ranking') { location.hash = '#/ranking'; return; }
      clearKey();
      state.tab = b.dataset.bbtab;
      state.session = null; state.cardDeck = null;
      render(main);
      try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    }));
    const addHome = document.getElementById('bbAddWordHome');
    if (addHome) addHome.addEventListener('click', () => openCustomModal(main));
    const body = document.getElementById('bbBody');
    if (state.tab === 'home') renderHome(body, main);
    else if (state.tab === 'quiz') renderQuizTab(body, main);
    else if (state.tab === 'card') renderCardTab(body, main);
    else if (state.tab === 'list') renderListTab(body, main);
    else renderBattleTab(body, main);
    applyFx();
  }

  function sanitizeRanges() {
    const maxId = maxWordId();
    ['from', 'to'].forEach(k => {
      const v = String(state[k] || '').replace(/[^0-9]/g, '');
      if (v === '' || Number(v) < 1) state[k] = '';
      else if (Number(v) > maxId) state[k] = String(maxId);
      else state[k] = String(Number(v));
    });
    if (state.from !== '' && state.to !== '' && Number(state.from) > Number(state.to)) {
      const t = state.from; state.from = state.to; state.to = t;
    }
  }

  /* ---------- 100語ブロック（ホーム・ソロ学習・カード・単語帳で共通） ---------- */
  const BLOCKS = (function () {
    const max = DATA.reduce((m, w) => Math.max(m, Number(w.id) || 0), 0) || CUSTOM_BASE_ID;
    const out = [];
    for (let a = 1; a <= max; a += 100) {
      const z = a + 99;
      out.push({ key: a + '-' + z, from: a, to: z, label: `${a}–${z}` });
    }
    return out;
  })();
  const BLOCK_KEYS = BLOCKS.map(b => b.key);
  function wordBlockKey(w) {
    if (w.custom || Number(w.id) > CUSTOM_BASE_ID) return 'custom';
    const a = Math.floor((Number(w.id) - 1) / 100) * 100 + 1;
    return a + '-' + (a + 99);
  }
  function masterySnapshot() {
    const blocks = {}, stages = {};
    BLOCKS.forEach(b => { blocks[b.key] = { total: 0, mastered: 0 }; });
    STAGES.forEach(s => { stages[String(s.id)] = { total: 0, mastered: 0 }; });
    DATA.forEach(w => {
      const k = wordBlockKey(w);
      const b = blocks[k] || (blocks[k] = { total: 0, mastered: 0 });
      const m = isMastered(w) ? 1 : 0;
      b.total++; b.mastered += m;
      const sk = String(w.stage);
      if (stages[sk]) { stages[sk].total++; stages[sk].mastered += m; }
    });
    const custom = { total: CUSTOM.length, mastered: 0 };
    CUSTOM.forEach(w => { if (isMastered(w)) custom.mastered++; });
    return { blocks: blocks, stages: stages, custom: custom };
  }
  function rangeBlockKey(from, to) {
    if (from === '' || to === '' || from == null || to == null) return '';
    const k = Number(from) + '-' + Number(to);
    return BLOCK_KEYS.indexOf(k) >= 0 ? k : '';
  }
  function currentBlockKey(st) {
    if (st.stage === 'custom' && st.from === '' && st.to === '') return 'custom';
    if (st.stage === 'all') return rangeBlockKey(st.from, st.to);
    return '';
  }
  function currentRangeSelKey(st) {
    if (st.stage === 'all' && st.from === '' && st.to === '') return 'all';
    if (/^[123]$/.test(String(st.stage)) && st.from === '' && st.to === '') return 'stage-' + st.stage;
    if (st.stage === 'custom' && st.from === '' && st.to === '') return 'custom';
    if (st.stage === 'all') return rangeBlockKey(st.from, st.to);
    return '';
  }
  function rangeBlockSeq() { return BLOCK_KEYS.concat(CUSTOM.length ? ['custom'] : []); }

  /* ============================================================
     🏠 ホーム（ポルンガ LEAP ホーム風）
     ============================================================ */
  function renderHome(body, main) {
    const aw = allWords();
    const total = aw.length;
    const mastered = aw.filter(isMastered).length;
    const pctInfo = pctPair(mastered, total);
    const pctText = pctInfo.text;
    const rv = reviewSet();
    let review = 0, learning = 0;
    aw.forEach(w => {
      if (rv.has(String(w.id))) review++;
      else if (mstreak(w.id) > 0 && !isMastered(w)) learning++;
    });
    const unlearned = Math.max(0, total - mastered - review - learning);
    const ss = APP.subjectStats(SUBJECT);
    const acc = ss.answered ? Math.round(ss.correct / ss.answered * 100) : null;
    const today = bonbonDaily(APP.todayStr());
    const streak = streakDays();
    const dueN = dueWordCount();
    const rate = 1000 + mastered * 3 + learning + streak * 10;
    let nick = '';
    try {
      const au = (window.PortalAuth && PortalAuth.get) ? PortalAuth.get() : null;
      const rs = (window.RankingUI && RankingUI.state) ? RankingUI.state() : null;
      nick = (au && au.nickname) || (rs && rs.nickname) || '';
    } catch (e) { }

    // リング（達成率：3回合格で習得した語の割合）
    const R = 52, C = 2 * Math.PI * R;
    const off = C * (1 - Math.min(100, pctInfo.bar) / 100);

    // 14日推移（解答数・正解数）
    const days14 = lastNDates(14);
    const st = APP.state();
    const series = days14.map(d => {
      const day = st.daily && st.daily[d];
      const a = (day && day.bySubject && Number(day.bySubject[SUBJECT])) || 0;
      const c = (day && day.byCorrect && day.byCorrect[SUBJECT] != null) ? Number(day.byCorrect[SUBJECT]) : null;
      return { d: d, a: a, c: c };
    });
    const hasCorrect = series.some(s => s.c !== null);
    const maxN = Math.max(1, ...series.map(s => s.a), ...series.map(s => s.c || 0));
    const CW = 640, CH = 200, PL = 38, PR = 12, PT = 14, PB = 28;
    const stepX = (CW - PL - PR) / (series.length - 1);
    const yy = v => PT + (CH - PT - PB) * (1 - v / maxN);
    const xAt = i => PL + i * stepX;
    const ptsA = series.map((s, i) => [xAt(i), yy(s.a)]);
    const ptsC = series.map((s, i) => [xAt(i), yy(s.c || 0)]);
    function smoothPath(pts) {
      if (!pts.length) return '';
      let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
        const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
        d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
      }
      return d;
    }
    const lineA = smoothPath(ptsA), lineC = smoothPath(ptsC);
    const areaA = lineA + ` L${ptsA[ptsA.length - 1][0].toFixed(1)},${(CH - PB).toFixed(1)} L${ptsA[0][0].toFixed(1)},${(CH - PB).toFixed(1)} Z`;
    const gridVals = [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(maxN * f));
    const xTicks = [0, 2, 4, 6, 8, 10, 12, 13];
    const chartHtml = `<svg class="bb-trend-svg" viewBox="0 0 ${CW} ${CH}" role="img" aria-label="直近14日間の学習推移（解答数と正解数）">
        <defs>
          <linearGradient id="bbAreaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#14b8a6" stop-opacity=".30"/><stop offset="100%" stop-color="#14b8a6" stop-opacity="0"/></linearGradient>
        </defs>
        ${gridVals.map(v => `<line x1="${PL}" x2="${CW - PR}" y1="${yy(v).toFixed(1)}" y2="${yy(v).toFixed(1)}" class="bb-trend-grid"/><text x="${PL - 7}" y="${(yy(v) + 4).toFixed(1)}" text-anchor="end" class="bb-trend-ylab">${v}</text>`).join('')}
        <path d="${areaA}" fill="url(#bbAreaGrad)"/>
        ${hasCorrect ? `<path d="${lineC}" class="bb-trend-line c"/>` : ''}
        <path d="${lineA}" class="bb-trend-line a"/>
        ${ptsA.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.4" class="bb-trend-dot"><title>${series[i].d}: 解答 ${series[i].a}問${series[i].c !== null ? ' ／ 正解 ' + series[i].c + '問' : ''}</title></circle>`).join('')}
        ${xTicks.map(i => `<text x="${xAt(i).toFixed(1)}" y="${CH - 7}" text-anchor="middle" class="bb-trend-xlab">${series[i].d.slice(5).replace('-', '/')}</text>`).join('')}
      </svg>`;

    // 100語ブロック別 習熟度ヒートマップ
    const blocks = [];
    for (let b = 0; b < 20; b++) {
      const a = b * 100 + 1, z = b * 100 + 100;
      const ws = DATA.slice(a - 1, z);
      const m = ws.filter(isMastered).length;
      const rawP = ws.length ? m / ws.length * 100 : 0;
      const cls = rawP <= 0 ? 'lv0' : rawP < 25 ? 'lv1' : rawP < 70 ? 'lv2' : rawP < 100 ? 'lv3' : 'lv4';
      const pi = pctPair(m, ws.length);
      blocks.push(`<button type="button" class="bb-hm ${cls}" data-bbblock="${a}-${z}" title="#${a}–#${z} 習得率 ${pi.text}（習得 ${m} / ${ws.length}語）"><span class="bb-hm-r">${a}-${z}</span><b class="bb-hm-p">${pi.text}</b></button>`);
    }
    if (CUSTOM.length) {
      const cm = CUSTOM.filter(isMastered).length;
      const cpi = pctPair(cm, CUSTOM.length);
      const rawP = cm / CUSTOM.length * 100;
      const cls = rawP <= 0 ? 'lv0' : rawP < 25 ? 'lv1' : rawP < 70 ? 'lv2' : rawP < 100 ? 'lv3' : 'lv4';
      blocks.push(`<button type="button" class="bb-hm ${cls}" data-bbblock="custom" title="＋α マイ単語 習得率 ${cpi.text}（習得 ${cm} / ${CUSTOM.length}語）"><span class="bb-hm-r">＋α ${CUSTOM.length}語</span><b class="bb-hm-p">${cpi.text}</b></button>`);
    }

    // Stage 別
    const stageRows = STAGES.map(stg => {
      const ws = DATA.filter(w => w.stage === stg.id);
      const m = ws.filter(isMastered).length;
      const l = ws.filter(w => mstreak(w.id) > 0 && !isMastered(w)).length;
      const pi = pctPair(m, ws.length);
      return `<div class="bb-stage-row"><div class="bb-stage-head"><span class="bb-stage-name">${esc(stg.label)} <small>#${stg.from}–#${stg.to}</small></span><span class="bb-stage-num">${m} / ${ws.length} 語（${pi.text}）${l ? ` <small>習得中 ${l}</small>` : ''}</span></div><div class="bb-stage-bar"><i style="width:${pi.bar}%"></i></div></div>`;
    }).join('');

    // 品詞別
    const posRows = POS_LIST.map(p => {
      const ws = DATA.filter(w => w.pos === p);
      if (!ws.length) return '';
      const m = ws.filter(isMastered).length;
      const pi = pctPair(m, ws.length);
      return `<div class="bb-cat-card"><div class="bb-cat-top"><b>${esc(p)}</b><span>${m}/${ws.length}</span></div><div class="bb-cat-bar"><i style="width:${pi.bar}%"></i></div></div>`;
    }).join('');

    // 90日カレンダー
    const days90 = lastNDates(90);
    const cal = days90.map(d => {
      const n = (st.daily[d] && Number((st.daily[d].bySubject || {})[SUBJECT])) || 0;
      const lv = n === 0 ? 0 : n < 5 ? 1 : n < 15 ? 2 : n < 30 ? 3 : 4;
      return `<i class="bb-cal lv${lv}" title="${d}: ${n}問"></i>`;
    }).join('');

    body.innerHTML = `
      <section class="bb-panel bb-status-card" aria-label="学習ステータス">
        <div class="bb-status-top">
          <div class="bb-ring-wrap big">
            <svg viewBox="0 0 120 120" class="bb-ring" aria-hidden="true">
              <defs><linearGradient id="bbRingGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#14b8a6"/><stop offset="100%" stop-color="#0ea5e9"/></linearGradient></defs>
              <circle cx="60" cy="60" r="${R}" class="bb-ring-track"/>
              <circle cx="60" cy="60" r="${R}" class="bb-ring-fill" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
            </svg>
            <div class="bb-ring-center"><b>${pctText}</b><small>習得率</small></div>
          </div>
          <div class="bb-status-info">
            <div class="bb-status-kicker">${esc(nick || 'あなた')} の学習ステータス</div>
            <div class="bb-status-big"><b>${mastered}</b> / ${total} 語</div>
            <div class="bb-status-mini">
              <span>今日: <b>${today.answered}</b>問</span>
              <span>正答率: <b>${acc === null ? '—' : acc + '%'}</b></span>
              <span title="レート = 1000 + 習得語×3 + 学習中 + 連続日×10">レート: <b>${rate}</b></span>
            </div>
          </div>
        </div>
        <div class="bb-cta-row">
          <button type="button" class="bb-btn primary big" id="bbGoStudy">▷ ソロ学習へ</button>
          <button type="button" class="bb-btn ghost big" id="bbGoDue" ${dueN ? '' : 'disabled'}>🧠 今日の復習を始める (${dueN})</button>
          <button type="button" class="bb-btn ghost big" id="bbQuickReview" ${review ? '' : 'disabled'}>↺ 要復習だけ即復習 (${review})</button>
          <button type="button" class="bb-btn ghost big" id="bbGoBattle">⚔ 対戦アリーナ</button>
        </div>
      </section>

      <section class="bb-kpi-cards" aria-label="学習KPI">
        <div class="bb-kpi-card good"><span class="bb-kpi-ic" aria-hidden="true">✅</span><div class="bb-kpi-k">習得済み</div><div class="bb-kpi-v">${mastered.toLocaleString('en-US')}</div><div class="bb-kpi-s">3回合格で達成</div></div>
        <div class="bb-kpi-card blue"><span class="bb-kpi-ic" aria-hidden="true">💧</span><div class="bb-kpi-k">学習中</div><div class="bb-kpi-v">${learning.toLocaleString('en-US')}</div><div class="bb-kpi-s">あと1〜2回で習得</div></div>
        <div class="bb-kpi-card bad"><span class="bb-kpi-ic" aria-hidden="true">❗</span><div class="bb-kpi-k">要復習</div><div class="bb-kpi-v">${review.toLocaleString('en-US')}</div><div class="bb-kpi-s">${review ? '間違えた語・苦手マーク' : '要復習なし'}</div></div>
        <div class="bb-kpi-card mute"><span class="bb-kpi-ic" aria-hidden="true">📖</span><div class="bb-kpi-k">未学習</div><div class="bb-kpi-v">${unlearned.toLocaleString('en-US')}</div><div class="bb-kpi-s">残りの未着手単語</div></div>
      </section>

      <section class="bb-panel bb-hm-panel">
        <div class="bb-panel-h"><div><h3>100語ブロック別 習熟度ヒートマップ</h3><small>ブロックをタップすると、その番号範囲を出題設定にすぐ反映（3回合格で習得）</small></div>
          <div class="bb-hm-legend"><span><i class="bb-hm-sw lv0"></i>0%</span><span><i class="bb-hm-sw lv1"></i>25%</span><span><i class="bb-hm-sw lv3"></i>70%+</span><span><i class="bb-hm-sw lv4"></i>100%</span></div></div>
        <div class="bb-hm-grid">${blocks.join('')}</div>
      </section>

      <section class="bb-panel bb-trend-card">
        <div class="bb-panel-h"><div><h3>直近14日間の学習推移</h3><small>日別の解答数と正解数</small></div><span class="bb-trend-total">累計 <b>${ss.answered}</b> 問</span></div>
        <div class="bb-trend-chart">${chartHtml}</div>
        <div class="bb-chart-foot"><span class="bb-lg"><i class="bb-lg-a"></i>解答数</span>${hasCorrect ? '<span class="bb-lg"><i class="bb-lg-c"></i>正解数</span>' : ''}<span>総合正答率 <b>${acc === null ? '—' : acc + '%'}</b> ／ 連続学習 <b>${streak}</b>日</span></div>
      </section>

      <section class="bb-panel bb-stage-card">
        <div class="bb-panel-h"><div><h3>Stage別 達成率</h3><small>Stage 1 → 2 → 3（3回合格で習得）</small></div></div>
        ${stageRows}
      </section>

      <section class="bb-panel bb-cat-panel">
        <div class="bb-panel-h"><div><h3>品詞別 達成率</h3><small>名詞・動詞・形容詞…</small></div></div>
        <div class="bb-cat-grid">${posRows}</div>
      </section>

      <section class="bb-panel bb-cal-panel">
        <div class="bb-panel-h"><div><h3>日別学習カレンダー（直近90日）</h3></div><small>1マス = 1日</small></div>
        <div class="bb-cal-grid">${cal}</div>
      </section>

      <section class="bb-panel">
        <div class="bb-panel-h"><h3>⚙️ 学習設定・データ管理</h3><small>習得条件・音・演出</small></div>
        <div class="bb-set-row">
          <div class="bb-set-label">習得条件</div>
          <div class="bb-set-fixed">🎯 <b>3回合格で習得</b>（固定） — 正解するたびに合格カウントが増え、3回合格で「習得済み」になります。間違えても合格回数は減りません。</div>
        </div>
        <div class="bb-set-row">
          <div class="bb-set-label">音・演出</div>
          <div class="bb-set-opts">
            <label class="bb-check"><input type="checkbox" id="bbSetAutoPron" ${B.settings.autoPron ? 'checked' : ''}> 英単語を自動発音</label>
            <label class="bb-check"><input type="checkbox" id="bbSetSfx" ${B.settings.sfx ? 'checked' : ''}> 効果音 ON</label>
            <label class="bb-check">演出
              <select id="bbSetFx" class="bb-mini-select">
                ${['荘厳', '標準', '軽量'].map(f => `<option value="${f}" ${B.settings.fx === f ? 'selected' : ''}>${f}</option>`).join('')}
              </select>
            </label>
          </div>
        </div>
        <div class="btn-row mt12">
          <button type="button" class="btn" id="bbExport">⬇ JSONエクスポート</button>
          <label class="btn" style="cursor:pointer">⬆ インポート<input type="file" id="bbImport" accept="application/json,.json" hidden></label>
          <button type="button" class="btn danger" id="bbReset">リセット</button>
        </div>
        <p class="small muted mt8">※ 書き出しはぼんぼんの合格カウントと設定です。正誤・苦手・合格カウントの本体は「データ」タブのバックアップにも含まれます。</p>
      </section>`;

    document.getElementById('bbGoStudy').addEventListener('click', () => { state.tab = 'quiz'; state.session = null; render(main); });
    document.getElementById('bbGoBattle').addEventListener('click', () => { state.tab = 'battle'; state.session = null; render(main); });
    document.getElementById('bbGoCards') && document.getElementById('bbGoCards').addEventListener('click', () => { state.tab = 'card'; state.cardDeck = null; render(main); });
    const qr = document.getElementById('bbQuickReview');
    if (qr) qr.addEventListener('click', () => { state.filter = 'wrong'; state.stage = 'all'; state.from = ''; state.to = ''; state.pos = 'all'; state.tipsType = 'all'; state.tab = 'quiz'; state.autoStartReview = true; render(main); });
    const gd = document.getElementById('bbGoDue');
    if (gd) gd.addEventListener('click', () => { state.filter = 'due'; state.stage = 'all'; state.from = ''; state.to = ''; state.pos = 'all'; state.tipsType = 'all'; state.tab = 'quiz'; state.session = null; state.autoStartReview = true; render(main); });
    body.querySelectorAll('[data-bbblock]').forEach(b => b.addEventListener('click', () => {
      const v = b.dataset.bbblock;
      state.pos = 'all'; state.tipsType = 'all'; state.filter = 'all'; state.tab = 'quiz'; state.autoStartReview = false;
      if (v === 'custom') { state.stage = 'custom'; state.from = ''; state.to = ''; }
      else { const [a, z] = v.split('-'); state.stage = 'all'; state.from = a; state.to = z; }
      try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
      render(main);
      UI.toast(v === 'custom' ? '＋α マイ単語を出題設定にセットしました' : `#${v.replace('-', '–')} を出題設定にセットしました`);
    }));
    document.getElementById('bbSetAutoPron').addEventListener('change', e => { B.settings.autoPron = e.target.checked; saveB(); });
    document.getElementById('bbSetSfx').addEventListener('change', e => { B.settings.sfx = e.target.checked; saveB(); });
    document.getElementById('bbSetFx').addEventListener('change', e => { B.settings.fx = e.target.value; saveB(); applyFx(); UI.toast('演出：' + B.settings.fx); });
    document.getElementById('bbExport').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(B, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `bonbon-progress-${APP.todayStr()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      UI.toast('エクスポートしました');
    });
    document.getElementById('bbImport').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const s = JSON.parse(rd.result);
          if (!s || typeof s !== 'object' || !s.streak) throw new Error('形式が違います');
          B = Object.assign(defaultB(), s);
          B.streak = Object.assign({}, s.streak);
          B.settings = Object.assign({ need: NEED, autoPron: false, sfx: true, fx: 'リッチ' }, s.settings || {});
          B.settings.need = NEED;
          saveB(); migratePass(); UI.toast('インポートしました'); render(main);
        } catch (err) { alert('インポートに失敗しました: ' + err.message); }
      };
      rd.readAsText(f);
    });
    document.getElementById('bbReset').addEventListener('click', () => {
      if (!confirm('ぼんぼんの合格カウント・設定・正誤/苦手の記録をリセットします。よろしいですか？（＋α マイ単語は残ります）')) return;
      B = defaultB(); saveB();
      const st2 = APP.state();
      ['stats', 'wrong', 'seen', 'flag', 'pass', 'srs'].forEach(k => { if (st2[k] && st2[k][SUBJECT]) delete st2[k][SUBJECT]; });
      APP.save();
      UI.toast('ぼんぼんの記録をリセットしました'); render(main);
    });
  }

  /* ============================================================
     ⚡ ソロ学習（設定 → クイズ）
     ============================================================ */
  function filterControlsHtml(prefix, st) {
    const posOpts = ['all'].concat(POS_LIST);
    const tipOpts = [['all', 'すべてのカテゴリ']].concat(TIPS_TYPES.map(t => [t.name, `${t.name}（${t.count}）`]));
    const base = rangePool(st);
    const counts = UI.filterCounts(SUBJECT, base.map(w => String(w.id)));
    const snap = masterySnapshot();
    const selKey = currentRangeSelKey(st);
    const seq = rangeBlockSeq();
    const curIdx = selKey ? seq.indexOf(selKey) : -1;
    const prevIdx = curIdx > 0 ? curIdx - 1 : -1;
    const nextIdx = curIdx < 0 ? (seq.length ? 0 : -1) : (curIdx + 1 < seq.length ? curIdx + 1 : -1);
    return `
      <div class="bb-filter-grid">
        <div class="bb-field bb-block-field">
          <div class="bb-field-k">100語ブロック（選ぶと番号範囲に即反映）</div>
          <div class="bb-block-row">
            <select id="${prefix}Block" class="bb-select" aria-label="100語ブロックで絞り込む">
              ${selKey === '' ? '<option value="" selected disabled>（番号範囲を指定中）</option>' : ''}
              <option value="all" ${selKey === 'all' ? 'selected' : ''}>すべて（全${allWords().length}語）</option>
              ${STAGES.map(s => `<option value="stage-${s.id}" ${selKey === 'stage-' + s.id ? 'selected' : ''}>${esc(s.label)}（${s.from}–${s.to}）・習得 ${snap.stages[String(s.id)].mastered}/${snap.stages[String(s.id)].total}</option>`).join('')}
              ${BLOCKS.map(b => `<option value="${b.key}" ${selKey === b.key ? 'selected' : ''}>#${b.label} ・習得 ${snap.blocks[b.key].mastered}/${snap.blocks[b.key].total}</option>`).join('')}
              <option value="custom" ${selKey === 'custom' ? 'selected' : ''} ${CUSTOM.length ? '' : 'disabled'}>＋α マイ単語（${CUSTOM.length}語）・習得 ${snap.custom.mastered}/${snap.custom.total}</option>
            </select>
            <div class="bb-block-nav">
              <button type="button" class="bb-btn ghost small" id="${prefix}BlockPrev" ${prevIdx < 0 ? 'disabled' : ''}>← 前の100語</button>
              <button type="button" class="bb-btn primary small" id="${prefix}BlockNext" ${nextIdx < 0 ? 'disabled' : ''}>次の100語 →</button>
            </div>
          </div>
        </div>
        <div class="bb-field">
          <div class="bb-field-k">Stage</div>
          <div class="chips" data-bbstage-group>
            <button type="button" class="chip ${st.stage === 'all' ? 'active' : ''}" data-bbstage="all">すべて</button>
            ${STAGES.map(s => `<button type="button" class="chip ${st.stage === String(s.id) ? 'active' : ''}" data-bbstage="${s.id}">${esc(s.label)} <b>${s.from}–${s.to}</b></button>`).join('')}
            <button type="button" class="chip ${st.stage === 'custom' ? 'active' : ''}" data-bbstage="custom">＋α マイ単語 <b>${CUSTOM.length}</b></button>
          </div>
        </div>
        <div class="bb-field">
          <div class="bb-field-k">番号範囲（1〜${maxWordId()}）</div>
          <div class="bb-range-row">
            <input type="number" inputmode="numeric" id="${prefix}From" min="1" max="${maxWordId()}" placeholder="1" value="${esc(st.from)}" aria-label="開始番号">
            <span>〜</span>
            <input type="number" inputmode="numeric" id="${prefix}To" min="1" max="${maxWordId()}" placeholder="${maxWordId()}" value="${esc(st.to)}" aria-label="終了番号">
            <button type="button" class="btn small" id="${prefix}RangeClear">全範囲</button>
          </div>
        </div>
        <div class="bb-field">
          <div class="bb-field-k">品詞</div>
          <select id="${prefix}Pos" class="bb-select">${posOpts.map(p => `<option value="${p}" ${st.pos === p ? 'selected' : ''}>${p === 'all' ? 'すべての品詞' : esc(p)}</option>`).join('')}</select>
        </div>
        <div class="bb-field">
          <div class="bb-field-k">カテゴリ（Tipsの種類）</div>
          <select id="${prefix}Tips" class="bb-select">${tipOpts.map(([v, l]) => `<option value="${esc(v)}" ${st.tipsType === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
        </div>
      </div>
      <div class="bb-field mt16">
        <div class="bb-field-k">出題対象</div>
        <div class="chips" id="${prefix}FilterChips">${UI.filterChipsHtml(SUBJECT, st.filter, 'qfilter', counts, { flag: true })}</div>
        <div class="fl-hint">${UI.filterHintHtml(SUBJECT, { flag: true })}</div>
      </div>
      <div class="bb-toggle-row">
        <span class="bb-pool-count" id="${prefix}PoolCount"></span>
      </div>`;
  }
  function bindFilterControls(body, prefix, st, redraw, main) {
    body.querySelectorAll('[data-bbstage]').forEach(b => b.addEventListener('click', () => {
      const v = b.dataset.bbstage;
      st.stage = v;
      /* Stageや＋αを選んだら番号範囲はクリアして、そのStage全体を対象にする */
      if (v !== 'all') { st.from = ''; st.to = ''; }
      redraw();
    }));
    const applyBlockSel = (v) => {
      if (v === 'all') { st.stage = 'all'; st.from = ''; st.to = ''; }
      else if (/^stage-[123]$/.test(v)) { st.stage = v.slice(6); st.from = ''; st.to = ''; }
      else if (v === 'custom') { st.stage = 'custom'; st.from = ''; st.to = ''; }
      else if (v) { const p = v.split('-'); st.stage = 'all'; st.from = p[0]; st.to = p[1]; }
      redraw();
    };
    const blkSel = document.getElementById(prefix + 'Block');
    if (blkSel) blkSel.addEventListener('change', () => applyBlockSel(blkSel.value));
    const stepBlock = (dir) => {
      const seq = rangeBlockSeq();
      const cur = currentBlockKey(st);
      const i = cur ? seq.indexOf(cur) : -1;
      const ni = i < 0 ? (dir > 0 ? 0 : -1) : i + dir;
      if (ni < 0 || ni >= seq.length) return;
      applyBlockSel(seq[ni]);
    };
    const bp = document.getElementById(prefix + 'BlockPrev');
    if (bp) bp.addEventListener('click', () => stepBlock(-1));
    const bn = document.getElementById(prefix + 'BlockNext');
    if (bn) bn.addEventListener('click', () => stepBlock(1));
    const from = document.getElementById(prefix + 'From'), to = document.getElementById(prefix + 'To');
    const onRange = () => { st.from = from.value; st.to = to.value; sanitizeRanges(); redraw(); };
    if (from) from.addEventListener('change', onRange);
    if (to) to.addEventListener('change', onRange);
    const rc = document.getElementById(prefix + 'RangeClear');
    if (rc) rc.addEventListener('click', () => { st.from = ''; st.to = ''; redraw(); });
    const pos = document.getElementById(prefix + 'Pos'); if (pos) pos.addEventListener('change', () => { st.pos = pos.value; redraw(); });
    const tips = document.getElementById(prefix + 'Tips'); if (tips) tips.addEventListener('change', () => { st.tipsType = tips.value; redraw(); });
    body.querySelectorAll('[data-qfilter]').forEach(b => b.addEventListener('click', () => { st.filter = b.dataset.qfilter; redraw(); }));
  }

  function renderQuizTab(body, main) {
    if (state.session) { renderSession(body, main); return; }
    const pool = quizPool();
    const isUsage = state.quizMode === 'usage';
    const usageWords = isUsage ? pool.filter(w => usageQuizList(w).length) : pool;
    const usageQTotal = isUsage ? usageTotalQuizzes(usageWords) : pool.length;
    const cnt = UI.resolveCount(usageQTotal, state.quizCount);
    const dueN = dueWordCount();
    const modes = [
      ['en-ja', '英 → 日', '英語 → 日本語（4択）'],
      ['ja-en', '日 → 英', '日本語 → 英語（4択）'],
      ['en-en', '英 → 英', '英語 → 英語の定義（4択）'],
      ['en-en-rev', '英英 → 英', '英語の定義 → 単語（4択）'],
      ['cloze', '例文穴埋め', '例文の空欄に当てはまる語（4択）'],
      ['typing', '英語タイピング', '意味を見て英単語を入力'],
      ['usage', '📐 語法 4択', '文型・前置詞・自他（4択）']
    ];
    body.innerHTML = `<div class="bb-plus-bar">
        <button type="button" class="bb-btn primary" id="bbAddWordQuiz">＋ マイ単語を追加</button>
        <span>＋α マイ単語 <b>${CUSTOM.length}</b> 語 ・ 授業で出た単語を足して、そのままクイズ・カード・単語帳で回せるよ</span>
      </div>
      <div class="srs-due-row${dueN ? ' has' : ''}" data-due-subject="bonbon" data-due-count="${dueN}">
        <span class="srs-pill">🧠 今日の復習：<b>${dueN}</b>問</span>
        ${dueN ? '<button type="button" class="bb-btn primary small srs-go" id="bbDueStart">▶ 今日の復習を始める</button>' : '<span class="small muted srs-due-done">今日の復習は完了 ✨</span>'}
      </div>
      <div class="bb-setup-grid">
      <section class="bb-panel">
        <div class="bb-panel-h"><h3>🎯 対象フィルタ</h3><small>全${allWords().length}語から絞り込み</small></div>
        ${filterControlsHtml('bbq', state)}
      </section>
      <section class="bb-panel">
        <div class="bb-panel-h"><h3>✍️ 出題形式</h3><small>7つから選択</small></div>
        <div class="bb-modes">${modes.map(([id, t, s]) => `<button type="button" class="bb-mode ${state.quizMode === id ? 'on' : ''}" data-bbqmode="${id}"><b>${t}</b><small>${s}</small></button>`).join('')}</div>
        <div class="bb-field mt16">
          <div class="bb-field-k">出題する語義（日→英のとき）</div>
          <div class="chips">
            ${[['first', '第1義のみ'], ['sub', '第2義以降（多義語）'], ['random', '全語義ランダム']].map(([k, l]) => `<button type="button" class="chip ${state.meaningMode === k ? 'active' : ''}" data-bbmeaning="${k}">${l}</button>`).join('')}
          </div>
        </div>
      </section>
      <section class="bb-panel">
        <div class="bb-panel-h"><h3>🔢 出題問題数</h3><small>シャッフルして出題</small></div>
        <div class="chips" id="bbCountChips">
          ${UI.countChipsHtml(state.quizCount, 'qcount', [10, 20, 50, 100])}
        </div>
        <div class="bb-toggle-row">
          <label class="bb-check"><input type="checkbox" id="bbShuffle" ${state.shuffle ? 'checked' : ''}> 出題をシャッフル</label>
        </div>
        <div class="bb-set-summary">
          ${isUsage
            ? `<div>語法問題 <b>${usageQTotal}</b> 問（${usageWords.length}語） ・ 出題 <b>${cnt}</b> 問</div>`
            : `<div>対象 <b>${pool.length}</b> 語 ・ 出題 <b>${cnt}</b> 問</div>`}
          <button type="button" class="bb-btn primary big" id="bbStart" ${pool.length ? '' : 'disabled'}>${isUsage ? `語法クイズを開始する（${cnt}問）→` : `クイズを開始する（${cnt}問）→`}</button>
        </div>
        ${isUsage && !usageQTotal && pool.length ? '<div class="filter-empty" role="status">📐 この範囲には語法問題がありません。範囲を広げるか「すべて」にしてみてね。</div>' : UI.filterEmptyNote(pool.length)}
      </section>
    </div>`;
    const redraw = () => { try { const ae = document.activeElement; if (ae && ae !== document.body && ae.blur) ae.blur(); } catch (e) { } renderQuizTab(body, main); };
    document.getElementById('bbAddWordQuiz').addEventListener('click', () => openCustomModal(main));
    bindFilterControls(body, 'bbq', state, redraw, main);
    body.querySelectorAll('[data-bbqmode]').forEach(b => b.addEventListener('click', () => { state.quizMode = b.dataset.bbqmode; redraw(); }));
    body.querySelectorAll('[data-bbmeaning]').forEach(b => b.addEventListener('click', () => { state.meaningMode = b.dataset.bbmeaning; redraw(); }));
    body.querySelectorAll('[data-qcount]').forEach(b => b.addEventListener('click', () => { state.quizCount = b.dataset.qcount === 'all' ? 'all' : Number(b.dataset.qcount); redraw(); }));
    document.getElementById('bbShuffle').addEventListener('change', e => { state.shuffle = e.target.checked; });
    document.getElementById('bbqPoolCount').textContent = isUsage ? `語法問題 ${usageQTotal} 問（${usageWords.length} 語）` : `対象 ${pool.length} 語`;
    const bd = document.getElementById('bbDueStart');
    if (bd) bd.addEventListener('click', () => {
      state.filter = 'due'; state.stage = 'all'; state.from = ''; state.to = ''; state.pos = 'all'; state.tipsType = 'all';
      let p = quizPool(); if (!p.length) { UI.toast('今日の復習はありません'); return; }
      let mode = state.quizMode === 'typing' ? 'en-ja' : state.quizMode;
      if (mode === 'usage') { p = p.filter(w => usageQuizList(w).length); if (!p.length) { UI.toast('今日の復習に語法問題はありません'); return; } }
      const totalQ = mode === 'usage' ? usageTotalQuizzes(p) : p.length;
      startSession(body, main, { pool: p, mode: mode, count: UI.resolveCount(totalQ, state.quizCount), title: 'ぼんぼん ・ 今日の復習' });
    });
    document.getElementById('bbStart').addEventListener('click', () => {
      const p = quizPool(); if (!p.length) { UI.toast('この条件に単語がありません'); return; }
      if (state.quizMode === 'usage') {
        const uw = p.filter(w => usageQuizList(w).length);
        if (!uw.length) { UI.toast('この範囲には語法問題がありません。全体から出題するか範囲を広げてね'); return; }
        const totalQ = usageTotalQuizzes(uw);
        startSession(body, main, { pool: uw, mode: 'usage', count: UI.resolveCount(totalQ, state.quizCount), title: 'ぼんぼん ・ 語法 4択' });
        return;
      }
      startSession(body, main, { pool: p, mode: state.quizMode, count: UI.resolveCount(p.length, state.quizCount), title: 'ぼんぼん ソロ学習' });
    });
    if (state.autoStartReview) {
      state.autoStartReview = false;
      const ttl = state.filter === 'due' ? 'ぼんぼん ・ 今日の復習' : (state.filter === 'flag' ? 'ぼんぼん ・ ★苦手' : 'ぼんぼん ・ 間違えたやつ');
      let ap = pool; let amode = state.quizMode === 'typing' ? 'en-ja' : state.quizMode;
      if (amode === 'usage') ap = ap.filter(w => usageQuizList(w).length);
      if (ap.length) {
        const totalQ = amode === 'usage' ? usageTotalQuizzes(ap) : ap.length;
        startSession(body, main, { pool: ap, mode: amode, count: UI.resolveCount(totalQ, state.quizCount), title: ttl });
      } else UI.toast(amode === 'usage' ? 'この範囲には語法問題がありません' : '該当する単語はまだありません');
    }
  }

  /* ---------- セッション（クイズ / AI対戦 共通エンジン） ---------- */
  const MODE_LABEL = {
    'en-ja': '英語 → 日本語 (4択)',
    'ja-en': '日本語 → 英語 (4択)',
    'en-en': '英語 → 英語定義 (4択)',
    'en-en-rev': '英語定義 → 英語 (4択)',
    'cloze': '例文穴埋め (4択)',
    'typing': '英語タイピング',
    'usage': '📐 語法 4択'
  };

  function startSession(body, main, opts) {
    const questions = buildQuestions(opts.pool, opts.mode, opts.count);
    const session = {
      opts: opts, questions: questions, idx: 0, correct: 0, answered: false,
      combo: 0, maxCombo: 0, newlyMastered: 0, masteredKeys: [], wrongKeys: [], answeredCount: 0, startAt: Date.now(),
      typedValue: '',
      battle: opts.battle || null
    };
    state.session = session;
    try { document.body.classList.add('bb-focus'); } catch (e) { }
    renderSession(body, main);
  }

  function nextHandlerFor(session, body, main) {
    return function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (session.answered) advanceSession(body, main);
      }
      else if (!session.answered && /^[1-4]$/.test(e.key)) {
        e.preventDefault(); chooseAnswer(body, main, parseInt(e.key, 10) - 1);
      }
      else if (!session.answered && e.key === '0') {
        e.preventDefault(); chooseAnswer(body, main, -1);
      }
      else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const ae = document.activeElement;
        if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)) return;
        e.preventDefault();
        const q = session.questions[session.idx]; if (!q) return;
        APP.toggleFlag(SUBJECT, String(q.key));
        UI.paintFlagButtons(body, SUBJECT);
      }
      else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault(); const q = session.questions[session.idx]; if (q) { speak(q.w.word); }
      }
    };
  }

  function renderSession(body, main) {
    const s = state.session;
    const n = s.questions.length;
    if (s.idx >= n) { renderResult(body, main); return; }
    const q = s.questions[s.idx];
    const w = q.w;
    const sessTitle = s.opts.title || 'クイズ';
    const progress = Math.round(s.idx / n * 100);
    const pc = APP.passCount(SUBJECT, String(q.key));

    const battleHtml = s.battle ? battleBarHtml(s) : '';

    let promptZone = '';
    if (q.type === 'typing') {
      promptZone = `
        <div class="bb-prompt bb-center">${q.promptHtml}</div>
        <div class="bb-sub bb-center-sub">${esc(q.sub)}</div>
        <div class="bb-typing-row">
          <input type="text" id="bbTypeInput" class="bb-type-input" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="英単語を入力…" aria-label="英単語を入力">
          <button type="button" class="bb-btn primary" id="bbTypeSubmit">答える</button>
        </div>
        <button type="button" class="bb-dontknow" id="bbDontKnow">？ 分からない（要復習に記録）<span class="kbd" aria-hidden="true">0</span></button>
        <div id="bbFeedback"></div>`;
    } else {
      promptZone = `
        <div class="bb-prompt bb-center">${q.promptHtml}</div>
        <div class="bb-sub bb-center-sub">${esc(q.sub)}</div>
        <div class="bb-choices" id="bbChoices">
          ${q.choices.map((c, i) => `<button type="button" class="bb-choice" data-i="${i}"><span class="k" aria-hidden="true">${i + 1}</span><span class="tx">${c}</span></button>`).join('')}
        </div>
        <button type="button" class="bb-dontknow" id="bbDontKnow">？ 分からない（要復習に記録）<span class="kbd" aria-hidden="true">0</span></button>
        <div id="bbFeedback"></div>`;
    }

    body.innerHTML = `
      <div class="bb-quiz" role="group" aria-label="クイズ">
        <div class="bb-quiz-top">
          <button type="button" class="bb-quit" id="bbQuit">✕ やめる</button>
          <div class="bb-quiz-title">${esc(sessTitle)}</div>
          <div class="bb-quiz-meta">
            <span class="bb-score">✓ ${s.correct}</span>
            <span class="bb-count">${s.idx + 1} / ${n}</span>
            ${window.FX ? FX.toggleHtml('small') : ''}
          </div>
        </div>
        <div class="bb-progress"><i style="width:${progress}%"></i></div>
        ${s.combo >= 3 ? `<div class="bb-combo">🔥 ${s.combo} COMBO ${s.opts.battle ? '' : '・ ' + esc(comboMsg(s.combo))}</div>` : ''}
        ${battleHtml}
        <div class="bb-card-meta">
          <span class="bb-cmeta-id">No.${String(q.key).padStart(4, '0')}</span>
          <span class="bb-cmeta-mode">${esc(MODE_LABEL[q.mode] || '4択')}</span>
          <span class="bb-cmeta-spacer"></span>
          <span class="bb-cmeta-pass ${pc >= NEED ? 'good' : ''}" title="3回合格で習得">${pc >= NEED ? '✓ 習得' : `${pc}/3`}</span>
          <button type="button" class="bb-cmeta-audio" id="bbAudioBtn">🔊 音声 (R)</button>
          ${UI.flagBtnHtml(SUBJECT, String(q.key), { long: true, title: '苦手に登録 (F)' })}
        </div>
        ${promptZone}
        <div class="bb-keyhint">1–4: 選択 ／ 0: 分からない ／ F: ★苦手 ／ R: 音声 ／ Enter: 次へ</div>
      </div>`;

    UI.bindFlagToggles(body, SUBJECT);
    const baseKeyHandler = nextHandlerFor(s, body, main);
    activeKeyHandler = function (e) {
      if (document.activeElement && document.activeElement.id === 'bbTypeInput' && e.key !== 'Enter') return;
      baseKeyHandler(e);
    };
    document.addEventListener('keydown', activeKeyHandler);

    document.getElementById('bbQuit').addEventListener('click', () => {
      if (!confirm('クイズをやめますか？（ここまでの結果は保存済みです）')) return;
      exitSession(body, main);
    });
    const audioBtn = document.getElementById('bbAudioBtn');
    if (audioBtn) audioBtn.addEventListener('click', () => speak(w.word));

    const dk = document.getElementById('bbDontKnow');
    if (q.type === 'typing') {
      const inp = document.getElementById('bbTypeInput');
      const submit = () => {
        if (s.answered) return;
        s.typedValue = inp.value;
        const ok = normWord(inp.value) === normWord(w.word);
        judgeAnswer(body, main, ok ? 'correct' : 'wrong', -1);
      };
      document.getElementById('bbTypeSubmit').addEventListener('click', submit);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (s.answered) advanceSession(body, main); else submit(); } });
      dk.addEventListener('click', () => { if (!s.answered) { s.typedValue = inp.value; judgeAnswer(body, main, 'dontknow', -1); } });
      setTimeout(() => { try { inp.focus(); } catch (e) { } }, 30);
    } else {
      body.querySelectorAll('#bbChoices .bb-choice').forEach(b => b.addEventListener('click', () => chooseAnswer(body, main, parseInt(b.dataset.i, 10))));
      dk.addEventListener('click', () => { if (!s.answered) chooseAnswer(body, main, -1); });
    }
    if (B.settings.autoPron) speak(w.word);
  }

  function normWord(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }

  function battleBarHtml(s) {
    const b = s.battle;
    const p = Math.max(0, b.hpPlayer), a = Math.max(0, b.hpAi);
    return `<div class="bb-battle-bars">
      <div class="bb-bb-side me"><div class="bb-bb-name">🧑 あなた <b>${p}</b>/100</div><div class="bb-bb-bar"><i style="width:${p}%"></i></div></div>
      <div class="bb-bb-vs" aria-hidden="true">VS</div>
      <div class="bb-bb-side ai"><div class="bb-bb-name">🤖 AI（${esc(b.level)}）<b>${a}</b>/100</div><div class="bb-bb-bar"><i style="width:${a}%"></i></div></div>
    </div>`;
  }

  function chooseAnswer(body, main, idx) {
    const s = state.session; if (!s || s.answered) return;
    const q = s.questions[s.idx];
    const correct = idx >= 0 && idx === q.answer;
    judgeAnswer(body, main, correct ? 'correct' : (idx < 0 ? 'dontknow' : 'wrong'), idx);
  }

  function judgeAnswer(body, main, verdict, chosenIdx) {
    const s = state.session; if (!s || s.answered) return;
    const q = s.questions[s.idx];
    const w = q.w;
    const correct = verdict === 'correct';
    s.answered = true; s.answeredCount++;
    if (correct) { s.correct++; s.combo++; if (s.combo > s.maxCombo) s.maxCombo = s.combo; }
    else { s.combo = 0; s.wrongKeys.push(q.key); }
    const passBefore = APP.passCount(SUBJECT, String(q.key));
    const passAfter = markResult(q.key, correct);
    const isNewMastered = correct && passBefore < NEED && passAfter >= NEED;
    q._result = correct ? 'ok' : 'ng';
    if (isNewMastered) {
      s.newlyMastered = (s.newlyMastered || 0) + 1;
      s.masteredKeys.push(q.key);
    }
    if (window.FX && FX.se && B.settings.sfx) {
      if (correct) { if (isNewMastered) FX.se.mastered(); else FX.se.correct(s.combo); }
      else FX.se.wrong(verdict === 'dontknow' ? 'dontknow' : 'wrong');
    }

    // 対戦のHP計算
    let battleLine = '';
    if (s.battle) {
      const b = s.battle;
      const dmg = 18 + Math.min(10, Math.floor(s.combo / 2) * 2);
      if (correct) { b.hpAi = Math.max(0, b.hpAi - dmg); battleLine += `あなたの攻撃！ AIに ${dmg} ダメージ。 `; }
      const hit = Math.random() < b.aiAcc;
      if (hit) { b.hpPlayer = Math.max(0, b.hpPlayer - b.aiDmg); battleLine += `AIの攻撃！ ${b.aiDmg} ダメージを受けた。`; }
      else battleLine += 'AIの攻撃は外れた！';
    }

    // 選択肢の色付け
    if (q.type !== 'typing') {
      const buttons = body.querySelectorAll('#bbChoices .bb-choice');
      buttons.forEach(btn => {
        const bi = parseInt(btn.dataset.i, 10);
        btn.disabled = true;
        if (bi === q.answer) btn.classList.add('correct');
        else if (bi === chosenIdx) btn.classList.add('wrong');
        else btn.classList.add('dim');
      });
    } else {
      const inp = document.getElementById('bbTypeInput');
      if (inp) inp.disabled = true;
      const sub = document.getElementById('bbTypeSubmit'); if (sub) sub.disabled = true;
    }
    const dn = document.getElementById('bbDontKnow'); if (dn) dn.disabled = true;
    const scoreEl = body.querySelector('.bb-score'); if (scoreEl) scoreEl.textContent = '✓ ' + s.correct;
    const bar = body.querySelector('.bb-progress i'); if (bar) bar.style.width = Math.round((s.idx + 1) / s.questions.length * 100) + '%';
    const passBadge = body.querySelector('.bb-cmeta-pass');
    if (passBadge) {
      passBadge.classList.toggle('good', passAfter >= NEED);
      passBadge.textContent = passAfter >= NEED ? '✓ 習得' : `${passAfter}/3`;
    }

    // 派手な正解演出（紙吹雪・波紋・コンボ／MASTEREDトースト）
    if (correct && window.FX) {
      let cx = null, cy = null;
      if (q.type !== 'typing' && chosenIdx >= 0) {
        const btn = body.querySelectorAll('#bbChoices .bb-choice')[chosenIdx];
        if (btn) { const r = btn.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
      }
      if (cx == null) { const qc = body.querySelector('.bb-quiz'); if (qc) { const r = qc.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height * 0.42; } }
      FX.burst(cx, cy, { combo: s.combo, mastered: isNewMastered });
      FX.combo(s.combo);
      if (isNewMastered) FX.mastered(w.word);
    }

    const head = correct ? '✅ 正解' : (verdict === 'dontknow' ? '🤔 分からない → 要復習に記録' : '❌ 不正解');
    const correctLine = correct ? '' : (q.mode === 'usage' && q.uq
      ? `<div class="bb-correct-line">正解：<b>${esc(q.uq.answer)}</b></div>`
      : `<div class="bb-correct-line">正解：<b>${esc(w.word)}</b>（${esc(meaningText(w))}）</div>`);
    const usageJaLline = (q.mode === 'usage' && q.uq) ? `<div class="bb-uq-ja"><b class="bb-uq-jak">訳</b>${esc(q.uq.ja)}</div>` : '';
    const typedLine = (q.type === 'typing' && verdict === 'wrong' && s.typedValue) ? `<div class="bb-correct-line">あなたの解答：<span class="bb-typed-wrong">${esc(s.typedValue)}</span></div>` : '';
    const passLine = `<div class="bb-pass-line ${passAfter >= NEED ? 'good' : ''}">${passAfter >= NEED ? (isNewMastered ? '🎉 合格 3/3 ・ 習得済みになりました！' : '✅ 習得済み（3/3）') : `📌 合格 ${passAfter}/3 ・ あと${NEED - passAfter}回で習得`}</div>`;
    const fb = document.getElementById('bbFeedback');
    const isLast = s.idx + 1 >= s.questions.length;
    const battleEnd = s.battle && (s.battle.hpAi <= 0 || s.battle.hpPlayer <= 0);
    if (fb) fb.innerHTML = `
      <div class="bb-feedback ${correct ? 'good' : 'bad'}">
        <div class="bb-fb-head">${head}${correct && s.combo >= 3 ? ` <span class="bb-fb-combo">${s.combo} COMBO!</span>` : ''}</div>
        ${correctLine}${typedLine}${usageJaLline}
        ${passLine}
        ${UI.srsLineHtml(SUBJECT, String(q.key))}
        ${s.battle ? `<div class="bb-battle-line">⚔️ ${esc(battleLine)}</div>` : ''}
        <div class="bb-fb-detail">${detailHtml(w)}</div>
        ${s.battle ? battleBarHtml(s) : ''}
        <div class="bb-fb-flagrow">${UI.flagBtnHtml(SUBJECT, String(q.key), { long: true, title: '苦手に登録 (F)' })}</div>
        <button type="button" class="bb-next" id="bbNext">${battleEnd ? '対戦結果を見る →' : (isLast ? '結果を見る (Enter) →' : '次の問題へ (Enter) →')}</button>
      </div>`;
    if (fb) {
      const nb = document.getElementById('bbNext');
      if (nb) { nb.addEventListener('click', () => advanceSession(body, main)); try { nb.focus({ preventScroll: true }); } catch (e) { } }
      try { fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { }
    }
  }

  function advanceSession(body, main) {
    const s = state.session; if (!s) return;
    if (s.battle && (s.battle.hpAi <= 0 || s.battle.hpPlayer <= 0)) { s.idx = s.questions.length; renderResult(body, main); return; }
    s.idx++; s.answered = false; s.typedValue = '';
    clearKey();
    renderSession(body, main);
    try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
  }

  function exitSession(body, main) {
    clearKey();
    state.session = null;
    try { document.body.classList.remove('bb-focus'); } catch (e) { }
    render(main);
  }

  function renderResult(body, main) {
    clearKey();
    try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    const s = state.session; if (!s) { renderQuizTab(body, main); return; }
    const total = Math.max(1, s.answeredCount);
    const pct = total ? Math.round(s.correct / total * 100) : 0;
    if (window.FX && FX.se && B.settings.sfx) {
      if (s.battle) { if (s.battle.hpAi <= 0) FX.se.complete(100); else if (s.battle.hpPlayer <= 0) FX.se.wrong('wrong'); }
      else FX.se.complete(pct);
    }
    const secs = Math.round((Date.now() - s.startAt) / 1000);
    const msg = s.battle
      ? (s.battle.hpAi <= 0 ? '🏆 勝利！AIを倒した！' : (s.battle.hpPlayer <= 0 ? '💥 敗北…もう一回挑戦しよう' : '対戦終了！'))
      : (pct >= 90 ? '最高！この調子 🎉' : pct >= 70 ? 'いい感じ！👍' : pct >= 50 ? '半分クリア。あと少し 💪' : '要復習に入った語を回そう 📝');
    const wrongWords = Array.from(new Set(s.wrongKeys)).map(id => byId(id)).filter(Boolean);
    const LIST_STEP = 100;
    const listRowHtml = (q, qi) => {
      const w = q.w;
      const ok = q._result === 'ok', ng = q._result === 'ng';
      return `<div class="res-row bb-rl-row ${ok ? 'ok' : (ng ? 'ng' : '')}" data-bb-ri="${qi}">
        <span class="bb-rl-mark res-mark" aria-label="${ok ? '正解' : (ng ? '不正解' : '未回答')}">${ok ? '✓' : (ng ? '✕' : '—')}</span>
        <span class="bb-rl-id res-no">${String(w.id).padStart(4, '0')}</span>
        <span class="bb-rl-main res-main"><b class="bb-rl-word res-word">${esc(w.word)}</b><span class="bb-rl-mean res-mean">${esc(meaningText(w))}</span></span>
        <button type="button" class="res-say bb-rl-say" data-bbsay="${esc(w.word)}" aria-label="${esc(w.word)}の音声を再生">🔊</button>
        <button type="button" class="res-det" data-bb-detail="${qi}" aria-label="${esc(w.word)}の詳細を開く">詳細</button>
      </div>`;
    };
    const shownRows = Math.min(s.questions.length, LIST_STEP);
    const listRows = s.questions.slice(0, shownRows).map((q, qi) => listRowHtml(q, qi)).join('');
    const openDetail = (qi) => {
      const q = s.questions[qi]; if (!q) return;
      const w = q.w; const pc = APP.passCount(SUBJECT, String(q.key));
      const ok = q._result === 'ok', ng = q._result === 'ng';
      const detail = `
        <div class="res-m-status ${ok ? 'ok' : (ng ? 'ng' : '')}"><span class="res-mark">${ok ? '✓' : (ng ? '✕' : '—')}</span><b>${ok ? '正解' : (ng ? '不正解' : '未回答')}</b></div>
        <div class="res-m-detail">${detailHtml(w)}</div>
        <div class="res-m-foot">
          <span class="bb-rl-pass res-m-pass ${pc >= NEED ? 'good' : ''}">${pc >= NEED ? '✓ 習得 3/3' : `合格 ${pc}/3 ・ あと${NEED - pc}回で習得`}</span>
          <button type="button" class="res-m-say" data-bbsay="${esc(w.word)}">🔊 発音</button>
          ${UI.flagBtnHtml(SUBJECT, String(q.key), { long: true, title: '苦手マーク' })}
        </div>`;
      UI.openDetailModal('詳細', detail, {
        onOpen: (m) => {
          UI.bindFlagToggles(m, SUBJECT);
          m.addEventListener('click', (e) => { const b = e.target && e.target.closest ? e.target.closest('[data-bbsay]') : null; if (b) speak(b.dataset.bbsay); });
        }
      });
    };
    const metaPills = [
      `<span class="res-meta-pill">⏱ ${secs}秒 ・ ${esc(msg)}</span>`,
      `<span class="res-meta-pill">${s.maxCombo >= 2 ? `🔥 最大 ${s.maxCombo} 連続正解 ・ ` : ''}🏅 今回の新規習得 <b>+${s.newlyMastered || 0}</b> 語（3回合格で習得）</span>`,
      s.battle ? `<span class="res-meta-pill">あなた HP ${Math.max(0, s.battle.hpPlayer)} ／ AI HP ${Math.max(0, s.battle.hpAi)}</span>` : '',
      wrongWords.length ? `<span class="res-meta-pill">📝 間違えた${wrongWords.length}語は要復習に入りました</span>` : ''
    ].filter(Boolean).join('');
    body.innerHTML = `
      <div class="bb-result res-screen">
        <div class="res-card res-main-card">
          <h2 class="res-title bb-result-title">${s.battle ? '対戦結果' : 'セッション完了'}</h2>
          <div class="res-kpis bb-result-stats">
            <div class="res-kpi"><span class="res-kpi-k">正解数</span><b class="res-kpi-v ok">${s.correct}<span class="res-kpi-sub"> / ${total}</span></b></div>
            <div class="res-kpi"><span class="res-kpi-k">正答率</span><b class="res-kpi-v pct">${pct}<span class="res-kpi-sub">%</span></b></div>
          </div>
          <div class="res-actions">
            ${wrongWords.length ? `<button type="button" class="res-btn retry" id="bbRetryWrong">↻ 間違えた${wrongWords.length}語だけ復習</button>` : ''}
            <div class="res-sub">
              <button type="button" class="res-btn go" id="bbAgain">▷ 同じ設定でもう一度</button>
              <button type="button" class="res-btn back" id="bbToSetup">設定に戻る</button>
            </div>
            <button type="button" class="res-home" id="bbToHome">ホームへ</button>
          </div>
        </div>
        ${metaPills ? `<div class="res-meta-row">${metaPills}</div>` : ''}
        <div class="res-card res-list-card">
          <div class="res-list-h bb-result-list-h">出題単語一覧<span>（${s.questions.length}語）</span></div>
          <div id="bbResultRows" class="res-list">${listRows}</div>
          ${s.questions.length > shownRows ? `<button type="button" class="res-more-btn" id="bbListMore">もっと見る（残り ${s.questions.length - shownRows} 語）</button>` : ''}
        </div>
      </div>`;
    UI.bindFlagToggles(body, SUBJECT);
    const rowsBox = document.getElementById('bbResultRows');
    if (rowsBox) rowsBox.addEventListener('click', (e) => {
      const t = e.target;
      const b = t && t.closest ? t.closest('[data-bbsay]') : null;
      if (b) { speak(b.dataset.bbsay); return; }
      const d = t && t.closest ? t.closest('[data-bb-detail]') : null;
      if (d) openDetail(parseInt(d.dataset.bbDetail, 10));
    });
    const moreBtn = document.getElementById('bbListMore');
    if (moreBtn) {
      let shown = shownRows;
      moreBtn.addEventListener('click', () => {
        const next = Math.min(s.questions.length, shown + LIST_STEP);
        rowsBox.insertAdjacentHTML('beforeend', s.questions.slice(shown, next).map((q, k) => listRowHtml(q, shown + k)).join(''));
        shown = next;
        if (shown >= s.questions.length) moreBtn.remove();
        else moreBtn.textContent = `もっと見る（残り ${s.questions.length - shown} 語）`;
      });
    }
    const rw = document.getElementById('bbRetryWrong');
    const again = (pool) => {
      const opts = Object.assign({}, s.opts, { pool: pool || s.opts.pool, count: pool ? pool.length : s.opts.count });
      if (s.battle) opts.battle = { level: s.battle.level, aiAcc: s.battle.aiAcc, aiDmg: s.battle.aiDmg, hpPlayer: 100, hpAi: 100 };
      startSession(body, main, opts);
    };
    if (rw) rw.addEventListener('click', () => again(wrongWords));
    document.getElementById('bbAgain').addEventListener('click', () => again());
    document.getElementById('bbToSetup').addEventListener('click', () => { state.session = null; try { document.body.classList.remove('bb-focus'); } catch (e) { } render(main); });
    document.getElementById('bbToHome').addEventListener('click', () => { state.session = null; try { document.body.classList.remove('bb-focus'); } catch (e) { } state.tab = 'home'; render(main); });
  }

  /* ============================================================
     🃏 カード
     ============================================================ */
  function renderCardTab(body, main) {
    if (state.cardDeck) { renderCardStage(body, main); return; }
    const pool = cardPool();
    body.innerHTML = `<div class="bb-plus-bar">
        <button type="button" class="bb-btn primary" id="bbAddWordCard">＋ マイ単語を追加</button>
        <span>＋α マイ単語 <b>${CUSTOM.length}</b> 語 ・ カードにもそのまま入るよ</span>
      </div>
      <div class="bb-setup-grid">
      <section class="bb-panel">
        <div class="bb-panel-h"><h3>🃏 カードの対象</h3><small>めくって覚える</small></div>
        ${filterControlsHtml('bbc', state)}
      </section>
      <section class="bb-panel">
        <div class="bb-panel-h"><h3>👁 裏面（うら）に表示する要素</h3><small>チェックしたものを表示</small></div>
        <div class="bb-back-opts">
          ${[['pron', '発音'], ['pos', '品詞・パターン'], ['meaning', '意味'], ['endef', '英語定義（英英）'], ['usage', '語法（文型・前置詞）'], ['deriv', '派生語・関連語'], ['ex', '例文'], ['tips', 'Tips（語源・コア）']].map(([k, l]) => `<label class="bb-check"><input type="checkbox" data-bbback="${k}" ${state.cBack[k] ? 'checked' : ''}> ${l}</label>`).join('')}
        </div>
        <div class="bb-set-summary">
          <div>対象 <b>${pool.length}</b> 語 ・ タップ / Space で裏返す</div>
          <button type="button" class="bb-btn primary big" id="bbcStart" ${pool.length ? '' : 'disabled'}>カードを始める →</button>
        </div>
      </section>
    </div>`;
    const redraw = () => { try { const ae = document.activeElement; if (ae && ae !== document.body && ae.blur) ae.blur(); } catch (e) { } renderCardTab(body, main); };
    document.getElementById('bbAddWordCard').addEventListener('click', () => openCustomModal(main));
    bindFilterControls(body, 'bbc', state, redraw, main);
    body.querySelectorAll('[data-bbback]').forEach(cb => cb.addEventListener('change', () => { state.cBack[cb.dataset.bbback] = cb.checked; }));
    document.getElementById('bbcPoolCount').textContent = `対象 ${pool.length} 語`;
    document.getElementById('bbcStart').addEventListener('click', () => {
      const p = cardPool(); if (!p.length) { UI.toast('この条件に単語がありません'); return; }
      state.cardDeck = { order: UI.shuffle(p), idx: 0, shown: false, good: 0, bad: 0 };
      renderCardTab(body, main);
    });
  }

  function cardBackHtml(w) {
    const cb = state.cBack;
    const parts = [];
    if (cb.pron) parts.push(`<div class="bb-card-pron">${esc(w.pron)}</div>`);
    if (cb.pos) parts.push(`<div class="bb-chips" style="justify-content:center"><span class="bb-tag">${esc(w.pos)}</span>${w.pattern ? `<span class="bb-tag">${esc(w.pattern)}</span>` : ''}${w.tipsType ? `<span class="bb-tag brand">${esc(w.tipsType)}</span>` : ''}</div>`);
    if (cb.meaning) parts.push(`<div class="bb-card-mean"><b>${esc(w.meaning)}</b>${(w.sub && w.sub.length) ? `<div class="bb-card-sub">${esc(w.sub.join(' / '))}</div>` : ''}</div>`);
    if (cb.endef && w.enDef) parts.push(`<div class="bb-d-block bb-card-endef" style="text-align:left;width:100%"><div class="bb-d-k">English definition（英英）</div><div class="bb-d-endef">${esc(w.enDef)}</div></div>`);
    if (cb.usage) { const uh = usageBlockHtml(w); if (uh) parts.push(uh); }
    if (cb.deriv && w.deriv && w.deriv.length) parts.push(`<div class="bb-d-block" style="text-align:left;width:100%"><div class="bb-d-k">派生語・関連</div>${w.deriv.map(d => `<div class="bb-d-line"><b>${esc(d[1] || d[0])}</b>${d[0] ? ` <small>${esc(d[0])}</small>` : ''} — ${esc(d[2] || '')}</div>`).join('')}</div>`);
    if (cb.ex) parts.push(`<div class="bb-d-block" style="text-align:left;width:100%"><div class="bb-d-k">例文</div><div class="bb-d-ex">${esc(w.en)}</div><div class="bb-d-ja">${esc(w.ja)}</div></div>`);
    if (cb.tips && w.tips) parts.push(`<div class="bb-d-block" style="text-align:left;width:100%"><div class="bb-d-k">${w.tipsType ? esc(w.tipsType) : 'ひとこと'}</div><div class="bb-d-tips">${esc(w.tips)}</div></div>`);
    return parts.join('');
  }

  function renderCardStage(body, main) {
    const d = state.cardDeck;
    try { document.body.classList.add('bb-focus'); } catch (e) { }
    if (d.idx >= d.order.length) {
      if (window.FX && FX.se && B.settings.sfx) {
        const doneAll = d.good + d.bad;
        FX.se.complete(doneAll ? Math.round(d.good / doneAll * 100) : 100);
      }
      body.innerHTML = `<div class="bb-result bb-panel">
        <div class="bb-result-kicker">SESSION COMPLETE</div>
        <h2 class="bb-result-title">カード完了</h2>
        <div class="bb-result-stats">
          <div class="bb-rs"><span>覚えた</span><b>${d.good}<small> / ${d.order.length}</small></b></div>
          <div class="bb-rs"><span>要復習</span><b>${d.bad}<small> 枚</small></b></div>
          <div class="bb-rs gold"><span>新規MASTERED</span><b>+${d.newlyMastered || 0}<small> 語</small></b></div>
        </div>
        <div class="bb-result-rule">🏅 単語は3回合格で習得 ・ 今回の新規習得 <b>+${d.newlyMastered || 0}</b> 語</div>
        <div class="bb-result-actions">
          <button type="button" class="bb-btn primary big" id="bbCardAgain">▷ もう一周</button>
          <button type="button" class="bb-btn" id="bbCardSetup">設定にもどる</button>
          <button type="button" class="bb-btn ghost" id="bbCardHome">ホームへ</button>
        </div></div>`;
      const back = () => { state.cardDeck = null; render(main); };
      document.getElementById('bbCardAgain').addEventListener('click', () => { d.order = UI.shuffle(d.order); d.idx = 0; d.shown = false; d.good = 0; d.bad = 0; d.newlyMastered = 0; renderCardStage(body, main); });
      document.getElementById('bbCardSetup').addEventListener('click', back);
      document.getElementById('bbCardHome').addEventListener('click', () => { state.cardDeck = null; state.tab = 'home'; render(main); });
      return;
    }
    const w = d.order[d.idx];
    const mastered = isMastered(w);
    const passCnt = mstreak(w.id);
    body.innerHTML = `<div class="bb-cardwrap">
      <div class="bb-quiz-top">
        <button type="button" class="bb-quit" id="bbCardQuit">✕ やめる</button>
        <div class="bb-quiz-title">🃏 ぼんぼん カード</div>
        <div class="bb-quiz-meta"><span class="bb-count">${d.idx + 1} / ${d.order.length}</span>${window.FX ? FX.toggleHtml('small') : ''}</div>
      </div>
      <div class="bb-progress"><i style="width:${Math.round(d.idx / d.order.length * 100)}%"></i></div>
      <div class="bb-card-flagrow">${UI.flagBtnHtml(SUBJECT, String(w.id), { long: true, title: '苦手に登録 (F)' })}</div>
      <div class="bb-card ${d.shown ? 'is-back' : ''}" id="bbCard" tabindex="0" role="button" aria-label="タップで裏返す">
        <div class="bb-card-face">${d.shown ? 'BACK / 裏面' : 'FRONT / 表面'}</div>
        ${d.shown
          ? `<div class="bb-card-word small">${esc(w.word)} <span class="bb-card-id">#${w.id}</span></div>${cardBackHtml(w)}`
          : `<div class="bb-card-word">${esc(w.word)}</div>${state.cBack.pron ? `<div class="bb-card-pron">${esc(w.pron)}</div>` : ''}<div class="bb-chips" style="justify-content:center"><span class="bb-tag">${esc(w.pos)}</span><span class="bb-tag">#${w.id}</span>${mastered ? '<span class="bb-tag good">✓ 習得 3/3</span>' : `<span class="bb-tag brand">合格 ${passCnt}/3・あと${NEED - passCnt}回</span>`}</div><div class="bb-card-hint">クリックまたは Space で裏返す</div>`}
      </div>
      <div class="bb-card-actions">
        <button type="button" class="bb-btn ghost" id="bbCardPrev">← 前へ</button>
        <button type="button" class="bb-btn bad" id="bbCardBad" ${d.shown ? '' : 'disabled'}>要復習 <small>2</small></button>
        <button type="button" class="bb-btn primary" id="bbCardGood" ${d.shown ? '' : 'disabled'}>覚えた <small>1</small></button>
        <button type="button" class="bb-btn ghost" id="bbCardNext">次へ →</button>
      </div>
      <div class="bb-keyhint">Space: めくる ／ 1: 覚えた ／ 2: 要復習 ／ F: ★苦手 ／ ←→: 移動 ／ R: 音声</div>
    </div>`;

    UI.bindFlagToggles(body, SUBJECT);
    const flip = () => { d.shown = !d.shown; renderCardStage(body, main); };
    const move = (delta) => {
      if (d.idx + delta < 0 || d.idx + delta >= d.order.length) return;
      d.idx += delta; d.shown = false; renderCardStage(body, main);
    };
    const rate = (good) => {
      if (!d.shown) return;
      const before = APP.passCount(SUBJECT, String(w.id));
      if (good) d.good++; else d.bad++;
      const after = markResult(w.id, good);
      const justMastered = good && before < NEED && after >= NEED;
      if (window.FX && FX.se && B.settings.sfx) {
        if (good) { if (justMastered) FX.se.mastered(); else FX.se.correct(1); }
        else FX.se.wrong('wrong');
      }
      if (good) {
        if (before < NEED && after >= NEED) {
          d.newlyMastered = (d.newlyMastered || 0) + 1;
          if (window.FX) { FX.burstAt(cardEl, { mastered: true, combo: 5 }); FX.mastered(w.word); }
          UI.toast('🎉 3回合格！習得しました');
        } else if (after < NEED) {
          UI.toast('合格 ' + after + '/3・あと' + (NEED - after) + '回で習得');
        }
      } else if (after < NEED) {
        UI.toast('合格 ' + after + '/3 のまま（あと' + (NEED - after) + '回で習得）');
      }
      d.idx++; d.shown = false; renderCardStage(body, main);
    };
    const cardEl = document.getElementById('bbCard');
    cardEl.addEventListener('click', flip);
    document.getElementById('bbCardPrev').addEventListener('click', () => move(-1));
    document.getElementById('bbCardNext').addEventListener('click', () => move(1));
    document.getElementById('bbCardGood').addEventListener('click', () => rate(true));
    document.getElementById('bbCardBad').addEventListener('click', () => rate(false));
    document.getElementById('bbCardQuit').addEventListener('click', () => { state.cardDeck = null; render(main); });

    clearKey();
    activeKeyHandler = function (e) {
      if (e.key === ' ') { e.preventDefault(); flip(); }
      else if (e.key === '1') { e.preventDefault(); rate(true); }
      else if (e.key === '2') { e.preventDefault(); rate(false); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
      else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const ae = document.activeElement;
        if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)) return;
        e.preventDefault();
        APP.toggleFlag(SUBJECT, String(w.id));
        UI.paintFlagButtons(body, SUBJECT);
      }
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); speak(w.word); }
    };
    document.addEventListener('keydown', activeKeyHandler);
    if (B.settings.autoPron) speak(w.word);
  }

  /* ============================================================
     📖 単語帳・語源
     ============================================================ */
  function listDefaultLimit() { return state.listRange === 'all' ? 50 : 100; }
  function listFiltered() {
    let list = state.listStage === 'custom' ? CUSTOM.slice() : allWords();
    if (state.listStage !== 'all' && state.listStage !== 'custom') list = list.filter(w => w.stage === Number(state.listStage));
    if (state.listRange === 'custom') list = list.filter(w => w.custom);
    else if (state.listRange !== 'all') {
      const mm = String(state.listRange).match(/^(\d+)-(\d+)$/);
      if (mm) { const a = Number(mm[1]), z = Number(mm[2]); list = list.filter(w => !w.custom && w.id >= a && w.id <= z); }
    }
    if (state.listType === '__mine') list = list.filter(w => w.custom);
    else if (state.listType === '__flag') list = list.filter(w => UI.isFlagged(SUBJECT, String(w.id)));
    else if (state.listType === '__usage') list = list.filter(w => hasUsage(w));
    else if (state.listType === '__vtvi') list = list.filter(w => hasVtvi(w));
    else if (state.listType === '__uquiz') list = list.filter(w => usageQuizList(w).length);
    else if (state.listType !== 'all') list = list.filter(w => w.tipsType === state.listType);
    const q = state.listQ.trim().toLowerCase();
    if (q) {
      list = list.filter(w => {
        const u = usageEntry(w);
        const uhay = u ? [u.vtvi, u.custom, (u.patterns || []).join(' '), u.note, u.trap].join(' ') : '';
        const hay = (w.word + ' ' + w.pron + ' ' + w.pos + ' ' + w.pattern + ' ' + w.meaning + ' ' + (w.sub || []).join(' ') + ' ' + (w.enDef || '') + ' ' + w.en + ' ' + w.ja + ' ' + w.tips + ' ' + w.tipsType + ' ' + uhay + ' 語法 #' + w.id + ' ＋α マイ単語').toLowerCase();
        return hay.includes(q);
      });
    }
    return list;
  }
  function listHtml() {
    const list = listFiltered();
    const shown = list.slice(0, state.listLimit);
    const q = state.listQ.trim().toLowerCase();
    const sepMode = state.listRange === 'all';
    const sepCounts = {};
    if (sepMode) list.forEach(w => { const k = wordBlockKey(w); sepCounts[k] = (sepCounts[k] || 0) + 1; });
    let lastSep = null;
    const rows = shown.map(w => {
      let sep = '';
      if (sepMode) {
        const sk = wordBlockKey(w);
        if (sk !== lastSep) {
          lastSep = sk;
          sep = sk === 'custom'
            ? `<div class="bb-list-sep" data-bbsep="custom"><b>＋α マイ単語</b><span>${sepCounts[sk] || 0}語</span></div>`
            : `<div class="bb-list-sep" data-bbsep="${sk}"><b>${sk.split('-').map(x => '#' + x).join('–')}</b><span>${sepCounts[sk] || 0}語</span></div>`;
        }
      }
      const mastered = isMastered(w);
      const pcnt = mstreak(w.id);
      const srsLb = APP.nextReviewLabel(SUBJECT, String(w.id));
      const uInline = usageInlineText(w);
      const uQuizN = usageQuizList(w).length;
      return sep + `<details class="bb-word">
            <summary>
              <span class="bb-wid">${w.custom ? '＋' : ''}${w.id}</span>
              <span class="bb-wmain">
                <span class="bb-ww">${q ? UI.hl(w.word, q) : esc(w.word)} <span class="bb-d-pron">${esc(w.pron)}</span></span>
                <span class="bb-wm">${q ? UI.hl(meaningText(w), q) : esc(meaningText(w))}</span>
                ${w.enDef ? `<span class="bb-wen">${q ? UI.hl(w.enDef, q) : esc(w.enDef)}</span>` : ''}
                ${uInline ? `<span class="bb-wusage">📐 ${q ? UI.hl(uInline, q) : esc(uInline)}</span>` : ''}
              </span>
              <span class="bb-wtags">${w.custom ? '<span class="bb-tag brand">＋α マイ単語</span>' : ''}${hasUsage(w) ? '<span class="bb-tag usage-tag">語法</span>' : ''}${hasVtvi(w) ? '<span class="bb-tag vtvi-tag">自他注意</span>' : ''}${uQuizN ? '<span class="bb-tag quiz-tag">4択</span>' : ''}<span class="bb-tag">${esc(w.pos)}</span>${w.tipsType ? `<span class="bb-tag brand">${esc(w.tipsType)}</span>` : ''}${mastered ? '<span class="bb-tag good">習得 3/3</span>' : (pcnt > 0 ? `<span class="bb-tag brand">習得中 ${pcnt}/3</span>` : '')}${srsLb ? `<span class="bb-tag srs-tag">🧠 ${esc(srsLb)}</span>` : ''}</span>
            </summary>
            <div class="bb-wbody">
              ${detailHtml(w)}
              <div class="bb-wbody-acts">
                <button type="button" class="bb-btn ghost small" data-bbsay="${esc(w.word)}">🔊 発音を再生</button>
                ${UI.flagBtnHtml(SUBJECT, String(w.id), { title: '苦手マーク' })}
                ${w.custom ? `<button type="button" class="bb-btn ghost small" data-bbedit="${w.id}">✏️ 編集</button><button type="button" class="bb-btn ghost small danger" data-bbdel="${w.id}">🗑 削除</button>` : ''}
              </div>
            </div>
          </details>`;
    }).join('');
    return `
      <div class="bb-list-meta">${list.length} 語ヒット${list.length > shown.length ? `（上位 ${shown.length} 語を表示）` : ''}</div>
      <div class="bb-word-list">
        ${rows || '<div class="empty">見つかりませんでした</div>'}
      </div>
      ${list.length > shown.length ? `<div class="center mt12"><button type="button" class="btn small" id="bbMore">もっと見る（＋50）</button></div>` : ''}`;
  }
  function bindList(wrap, main, redrawList) {
    wrap.querySelectorAll('[data-bbsay]').forEach(b => b.addEventListener('click', () => speak(b.dataset.bbsay)));
    UI.bindFlagToggles(wrap, SUBJECT);
    wrap.querySelectorAll('[data-bbedit]').forEach(b => b.addEventListener('click', () => openCustomModal(main, b.dataset.bbedit)));
    wrap.querySelectorAll('[data-bbdel]').forEach(b => b.addEventListener('click', () => {
      const w = CMAP[String(b.dataset.bbdel)]; if (!w) return;
      if (!confirm('マイ単語「' + w.word + '」を削除しますか？（追加した単語だけ消えます）')) return;
      removeCustom(w.id);
      UI.toast('「' + w.word + '」を削除しました');
      render(main);
    }));
    const more = document.getElementById('bbMore');
    if (more) more.addEventListener('click', () => { state.listLimit += 50; redrawList(); });
  }
  function renderListTab(body, main) {
    const flagCount = allWords().filter(w => UI.isFlagged(SUBJECT, String(w.id))).length;
    const usageCount = allWords().filter(w => hasUsage(w)).length;
    const vtviCount = allWords().filter(w => hasVtvi(w)).length;
    const quizWordCount = allWords().filter(w => usageQuizList(w).length).length;
    const snap = masterySnapshot();
    body.innerHTML = `
      <div class="bb-plus-bar">
        <button type="button" class="bb-btn primary" id="bbAddWordList">＋ マイ単語を追加</button>
        <span>＋α マイ単語 <b>${CUSTOM.length}</b> 語 ・ 追加した単語はここで検索・編集・削除できるよ</span>
      </div>
      <section class="bb-panel">
        <div class="bb-panel-h"><h3>📖 単語帳・語源マップ</h3><small>全${allWords().length}語（＋α含む）を検索</small></div>
        <div class="bb-search-row">
          <input type="search" id="bbSearch" placeholder="単語・日本語訳・番号・語源・頻出表現で検索...（例：shine、輝く、347）" value="${esc(state.listQ)}" aria-label="単語を検索" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
          <select id="bbListStage" class="bb-select" aria-label="Stageで絞る">
            <option value="all">全Stage</option>
            ${STAGES.map(s => `<option value="${s.id}" ${state.listStage === String(s.id) ? 'selected' : ''}>${esc(s.label)}（${s.from}–${s.to}）</option>`).join('')}
            <option value="custom" ${state.listStage === 'custom' ? 'selected' : ''}>＋α マイ単語（${CUSTOM.length}語）</option>
          </select>
          <select id="bbListRange" class="bb-select bb-list-range" aria-label="100語ブロックで絞る">
            <option value="all" ${state.listRange === 'all' ? 'selected' : ''}>すべて（${allWords().length}語・区切り見出しつき）</option>
            ${BLOCKS.map(b => `<option value="${b.key}" ${state.listRange === b.key ? 'selected' : ''}>#${b.label} ・習得 ${snap.blocks[b.key].mastered}/${snap.blocks[b.key].total}</option>`).join('')}
            <option value="custom" ${state.listRange === 'custom' ? 'selected' : ''}>＋α マイ単語（${CUSTOM.length}語）</option>
          </select>
        </div>
        <div class="bb-typemap" role="group" aria-label="語源・Tipsタイプで絞る">
          <button type="button" class="bb-typecard ${state.listType === 'all' ? 'on' : ''}" data-bbtype="all"><b>すべて</b><small>${allWords().length}語</small></button>
          <button type="button" class="bb-typecard ${state.listType === '__mine' ? 'on' : ''}" data-bbtype="__mine"><b>＋α マイ単語</b><small>${CUSTOM.length}語</small></button>
          <button type="button" class="bb-typecard ${state.listType === '__flag' ? 'on' : ''}" data-bbtype="__flag"><b>★ 苦手</b><small>${flagCount}語</small></button>
          <button type="button" class="bb-typecard ${state.listType === '__usage' ? 'on' : ''}" data-bbtype="__usage"><b>📐 語法あり</b><small>${usageCount}語</small></button>
          <button type="button" class="bb-typecard ${state.listType === '__vtvi' ? 'on' : ''}" data-bbtype="__vtvi"><b>🔀 自/他注意</b><small>${vtviCount}語</small></button>
          <button type="button" class="bb-typecard ${state.listType === '__uquiz' ? 'on' : ''}" data-bbtype="__uquiz"><b>📐 語法4択あり</b><small>${quizWordCount}語</small></button>
          ${TIPS_TYPES.map(t => `<button type="button" class="bb-typecard ${state.listType === t.name ? 'on' : ''}" data-bbtype="${esc(t.name)}"><b>${esc(t.name)}</b><small>${t.count}語</small></button>`).join('')}
        </div>
      </section>
      <section class="bb-panel" id="bbListWrap"></section>`;
    const wrap = document.getElementById('bbListWrap');
    const redrawList = () => { wrap.innerHTML = listHtml(); bindList(wrap, main, redrawList); };
    redrawList();
    /* 一覧で★を押したら「★ 苦手」タイプカードの件数も即更新（絞り込み中なら行も反映） */
    wrap.addEventListener('flagtoggle', () => {
      const sc = body.querySelector('[data-bbtype="__flag"] small');
      if (sc) sc.textContent = allWords().filter(w => UI.isFlagged(SUBJECT, String(w.id))).length + '語';
      if (state.listType === '__flag') redrawList();
    });
    document.getElementById('bbAddWordList').addEventListener('click', () => openCustomModal(main));
    const inp = document.getElementById('bbSearch');
    // IME未確定中は描画スキップ・確定時に1回だけ描画（input自体は再生成しない）
    UI.bindSearchInput(inp, (v) => { state.listQ = v; state.listLimit = listDefaultLimit(); redrawList(); });
    document.getElementById('bbListStage').addEventListener('change', e => {
      state.listStage = e.target.value;
      if (state.listStage !== 'all') { state.listRange = 'all'; const lr = document.getElementById('bbListRange'); if (lr) lr.value = 'all'; }
      state.listLimit = 50;
      redrawList();
    });
    document.getElementById('bbListRange').addEventListener('change', e => {
      state.listRange = e.target.value;
      if (state.listRange !== 'all') {
        state.listStage = 'all'; const ls = document.getElementById('bbListStage'); if (ls) ls.value = 'all';
        state.listLimit = 100;   /* 100語ブロックは全100語を一気に表示 */
      } else {
        state.listLimit = 50;
      }
      redrawList();
      try {
        const w = document.getElementById('bbListWrap');
        if (w) w.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } catch (err) { }
    });
    body.querySelectorAll('[data-bbtype]').forEach(b => b.addEventListener('click', () => {
      state.listType = b.dataset.bbtype; state.listLimit = listDefaultLimit();
      body.querySelectorAll('[data-bbtype]').forEach(x => x.classList.toggle('on', x === b));
      redrawList();
    }));
  }

  /* ============================================================
     ⚔️ 対戦（AIライバルとHPサバイバル）
     ============================================================ */
  function renderBattleTab(body, main) {
    if (state.session && state.session.battle) { renderSession(body, main); return; }
    const levels = {
      '初級': { acc: 0.45, dmg: 14, desc: 'AIの正答率 45%・攻撃 14' },
      '中級': { acc: 0.65, dmg: 18, desc: 'AIの正答率 65%・攻撃 18' },
      '上級': { acc: 0.82, dmg: 22, desc: 'AIの正答率 82%・攻撃 22' }
    };
    body.innerHTML = `
      <div class="bb-setup-grid">
        <section class="bb-panel">
          <div class="bb-panel-h"><h3>⚔️ HPサバイバル対戦（1vs1）</h3><small>AIライバルと即対戦</small></div>
          <p class="small soft">お互いHP100。正解すると相手にダメージ、間違えるとAIに攻撃される。AIの正解率はレベルで変わる。</p>
          <div class="bb-field mt16">
            <div class="bb-field-k">AIライバルのレベル</div>
            <div class="bb-levels">
              ${Object.keys(levels).map(lv => `<button type="button" class="bb-level ${state.battleLevel === lv ? 'on' : ''}" data-bblevel="${lv}"><b>AI Rival（${lv}）</b><small>${levels[lv].desc}</small></button>`).join('')}
            </div>
          </div>
          <div class="bb-field mt16">
            <div class="bb-field-k">問題数</div>
            <div class="chips">
              ${[10, 20, 30].map(n => `<button type="button" class="chip ${state.battleCount === n ? 'active' : ''}" data-bbbcount="${n}">${n}問</button>`).join('')}
            </div>
          </div>
          <div class="bb-set-summary">
            <div>出題形式は「英→日 4択」・全${allWords().length}語（＋α含む）からランダム</div>
            <button type="button" class="bb-btn primary big" id="bbBattleStart">AIと即対戦 →</button>
          </div>
        </section>
        <section class="bb-panel">
          <div class="bb-panel-h"><h3>🌐 オンライン対戦アリーナ</h3><small>フレンド対戦・ランキング</small></div>
          <p class="small soft">フレンドとのリアルタイム対戦（6桁ルームコード）は、対戦用データベースの接続設定が入り次第ここに追加されます。いまはAI対戦と、Study Portal の「ランキング・みんな」が使えるよ。</p>
          <div class="btn-row mt12">
            <a class="bb-btn" href="#/ranking">🏆 ランキング・みんなへ</a>
            <button type="button" class="bb-btn ghost" id="bbBattleToStudy">⚡ ソロ学習へ</button>
          </div>
          <div class="bb-battle-preview" aria-hidden="true">
            <div class="bb-bb-side me"><div class="bb-bb-name">🧑 あなた</div><div class="bb-bb-bar"><i style="width:100%"></i></div></div>
            <div class="bb-bb-vs">VS</div>
            <div class="bb-bb-side ai"><div class="bb-bb-name">🤖 AI</div><div class="bb-bb-bar"><i style="width:100%"></i></div></div>
          </div>
        </section>
      </div>`;
    body.querySelectorAll('[data-bblevel]').forEach(b => b.addEventListener('click', () => { state.battleLevel = b.dataset.bblevel; renderBattleTab(body, main); }));
    body.querySelectorAll('[data-bbbcount]').forEach(b => b.addEventListener('click', () => { state.battleCount = Number(b.dataset.bbbcount); renderBattleTab(body, main); }));
    document.getElementById('bbBattleToStudy').addEventListener('click', () => { state.tab = 'quiz'; state.session = null; render(main); });
    document.getElementById('bbBattleStart').addEventListener('click', () => {
      const lv = state.battleLevel, cfg = levels[lv];
      state.session = null;
      startSession(body, main, {
        pool: allWords(), mode: 'en-ja', count: state.battleCount, title: `⚔️ AI対戦（${lv}）`,
        shuffle: true,
        battle: { level: lv, aiAcc: cfg.acc, aiDmg: cfg.dmg, hpPlayer: 100, hpAi: 100 }
      });
    });
  }

  /* ---------- 達成率プロバイダ（ホームの教科カード用）：3回合格で習得 ---------- */
  APP.registerProgress(SUBJECT, function () {
    loadB();
    const aw = allWords();
    const keys = aw.map(w => String(w.id));
    const sections = STAGES.map(st => ({ id: 'stage' + st.id, label: st.label + '（' + st.from + '–' + st.to + '）', keys: DATA.filter(w => w.stage === st.id).map(w => String(w.id)) }));
    if (CUSTOM.length) sections.push({ id: 'plus', label: '＋α マイ単語', keys: CUSTOM.map(w => String(w.id)) });
    return APP.buildProgress(SUBJECT, keys, sections, { unit: '語' });
  });

  /* ---------- 公開 ---------- */
  window.renderBonbon = render;
  window.BONBON = { state: () => B, reload: loadB, need: NEED };
  /* クラウド同期などで届いた変更を、今の画面（タブ・フィルタ・スクロール位置）を保ったまま反映 */
  function refreshInPlace() {
    loadB();
    loadCustom();
    if (state.session || state.cardDeck) return;
    if (document.body.classList.contains('bb-focus')) return;
    const main = document.getElementById('main');
    if (!main || !document.getElementById('bbBody') || !document.querySelector('.bb-hero')) return;
    const sy = (typeof window.scrollY === 'number') ? window.scrollY : 0;
    const openIds = Array.from(main.querySelectorAll('details.bb-word[open]')).map(d => {
      const id = d.querySelector('.bb-wid'); return id ? id.textContent.trim() : '';
    }).filter(Boolean);
    render(main);
    if (openIds.length) {
      main.querySelectorAll('details.bb-word').forEach(d => {
        const id = d.querySelector('.bb-wid');
        if (id && openIds.indexOf(id.textContent.trim()) >= 0) d.open = true;
      });
    }
    try { window.scrollTo({ top: sy, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, sy); }
  }
  window.BONBON_PLUS = {
    key: CKEY,
    reload: loadCustom,
    refresh: refreshInPlace,
    list: () => CUSTOM.slice(),
    add: addCustom, update: updateCustom, remove: removeCustom,
    open: (editId) => openCustomModal(document.getElementById('main'), editId)
  };
})();
