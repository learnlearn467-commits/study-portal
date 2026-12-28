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
  const STAGES = META.stages || [
    { id: 1, label: 'Stage 1', from: 1, to: 750 },
    { id: 2, label: 'Stage 2', from: 751, to: 1500 },
    { id: 3, label: 'Stage 3', from: 1501, to: 2000 }
  ];
  const SUBJECT = 'bonbon';
  const BKEY = 'esp_bonbon_v1';
  const BY_ID = {};
  DATA.forEach(w => { BY_ID[w.id] = w; });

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
  function detailHtml(w) {
    const parts = [];
    parts.push(`<div class="bb-d-word">${esc(w.word)} <span class="bb-d-pron">${esc(w.pron)}</span></div>`);
    parts.push(`<div class="bb-d-mean"><b>${esc(w.meaning)}</b>${(w.sub && w.sub.length) ? ' / ' + esc(w.sub.join(' / ')) : ''}</div>`);
    parts.push(`<div class="bb-chips"><span class="bb-tag">${esc(w.pos)}</span>${w.pattern ? `<span class="bb-tag">${esc(w.pattern)}</span>` : ''}${w.tipsType ? `<span class="bb-tag brand">${esc(w.tipsType)}</span>` : ''}<span class="bb-tag">#${w.id}</span></div>`);
    if (w.deriv && w.deriv.length) {
      parts.push(`<div class="bb-d-block"><div class="bb-d-k">派生語・関連</div>${w.deriv.map(d => `<div class="bb-d-line"><b>${esc(d[1] || d[0])}</b>${d[0] ? ` <small>${esc(d[0])}</small>` : ''} — ${esc(d[2] || '')}${d[3] ? ` <span class="bb-star">${esc(d[3])}</span>` : ''}</div>`).join('')}</div>`);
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
    onlyUnmastered: false, onlyReview: false,
    quizMode: 'en-ja', quizCount: 10, shuffle: true, meaningMode: 'first',
    // カード
    cBack: { pron: true, pos: true, meaning: true, deriv: true, ex: true, tips: true },
    // 単語帳
    listQ: '', listStage: 'all', listType: 'all', listLimit: 50,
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
  function filterPool(st) {
    let list = DATA;
    if (st.stage !== 'all') list = list.filter(w => w.stage === Number(st.stage));
    if (st.from !== '' && !isNaN(Number(st.from))) { const a = Number(st.from); list = list.filter(w => w.id >= a); }
    if (st.to !== '' && !isNaN(Number(st.to))) { const b = Number(st.to); list = list.filter(w => w.id <= b); }
    if (st.pos !== 'all') list = list.filter(w => w.pos === st.pos);
    if (st.tipsType !== 'all') list = list.filter(w => w.tipsType === st.tipsType);
    if (st.onlyReview) { const rv = reviewSet(); list = list.filter(w => rv.has(String(w.id))); }
    if (st.onlyUnmastered) list = list.filter(w => !isMastered(w));
    return list;
  }
  function quizPool() { return filterPool(state); }
  function cardPool() { return filterPool(state); }

  function sampleChoices(correct, distPool, n) {
    const uniq = [];
    const seen = new Set([String(correct)]);
    const shuffled = UI.shuffle(distPool);
    for (const x of shuffled) {
      if (uniq.length >= n) break;
      const k = String(x);
      if (seen.has(k)) continue;
      seen.add(k); uniq.push(x);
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

  function buildQuestion(w, mode) {
    const q = { key: w.id, w: w, mode: mode };
    if (mode === 'en-ja') {
      const ans = meaningText(w);
      const pool = DATA.filter(x => meaningText(x) !== ans).map(meaningText);
      const sc = sampleChoices(ans, pool, 3);
      q.promptHtml = `<div class="bb-qword">${esc(w.word)}</div><div class="bb-qpron">${esc(w.pron)}</div>`;
      q.sub = `${esc(w.pos)} ・ ${esc(w.pattern)} — 意味は？`;
      q.choices = sc.choices.map(esc); q.answer = sc.answer;
      q.type = 'choice';
    } else if (mode === 'ja-en') {
      let ansJa = w.meaning;
      if (state.meaningMode === 'sub' && w.sub && w.sub.length) ansJa = w.sub[0];
      else if (state.meaningMode === 'random' && w.sub && w.sub.length && Math.random() < 0.5) ansJa = w.sub[Math.floor(Math.random() * w.sub.length)];
      const ans = w.word;
      const pool = DATA.filter(x => x.word.toLowerCase() !== ans.toLowerCase()).map(x => x.word);
      const sc = sampleChoices(ans, pool, 3);
      q.promptHtml = `<div class="bb-qmeaning">${esc(ansJa)}</div><div class="bb-qpron">${esc(w.pos)} ・ ${esc(w.pattern)}</div>`;
      q.sub = 'この意味の英単語は？';
      q.choices = sc.choices.map(esc); q.answer = sc.answer;
      q.type = 'choice'; q.promptJa = ansJa;
    } else if (mode === 'cloze') {
      const blank = blankExample(w);
      const pool = DATA.filter(x => x.word.toLowerCase() !== w.word.toLowerCase()).map(x => x.word);
      if (blank) {
        const sc = sampleChoices(w.word, pool, 3);
        q.promptHtml = `<div class="bb-qex">${blank}</div>`;
        q.sub = `空欄に当てはまる語は？（${esc(w.pos)}）`;
        q.choices = sc.choices.map(esc); q.answer = sc.answer; q.type = 'choice';
      } else {
        // 例文にその語形が出てこない語は「例文に合う意味」4択に切り替え
        const ans = meaningText(w);
        const mp = DATA.filter(x => meaningText(x) !== ans).map(meaningText);
        const sc = sampleChoices(ans, mp, 3);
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
  function buildQuestions(pool, mode, count) {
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
    if (query && query.mode === 'review') { state.tab = 'quiz'; state.onlyReview = true; state.autoStartReview = true; }
    if (query && query.range) {
      const mm = String(query.range).match(/^(\d+)-(\d+)$/);
      if (mm) { state.from = mm[1]; state.to = mm[2]; state.stage = 'all'; state.tab = 'quiz'; }
    }
    if (query && query.stage && /^[123]$/.test(String(query.stage))) { state.stage = String(query.stage); state.tab = 'quiz'; }
    sanitizeRanges();

    const mastered = DATA.filter(isMastered).length;
    const heroPct = pctPair(mastered, DATA.length);
    main.innerHTML = `
      <section class="bb-hero">
        <div class="bb-hero-orb a" aria-hidden="true"></div>
        <div class="bb-hero-orb b" aria-hidden="true"></div>
        <div class="bb-hero-main">
          <div class="bb-hero-kicker">🎈 BONBON VOCAB ARENA ・ 全2,000語</div>
          <h1>ぼんぼんでてくる英単語</h1>
          <p class="bb-hero-desc">Stage 1〜3・全2,000語。ホームで達成率を見ながら、ソロ学習・カード・単語帳で回す。<b>3回合格で「習得」</b>。</p>
          <div class="bb-hero-pills">
            <span class="bb-hpill">📚 2,000語</span>
            <span class="bb-hpill">📊 達成率 ${heroPct.text}</span>
            <span class="bb-hpill">🎯 習得 ${mastered} / ${DATA.length}</span>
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
    const body = document.getElementById('bbBody');
    if (state.tab === 'home') renderHome(body, main);
    else if (state.tab === 'quiz') renderQuizTab(body, main);
    else if (state.tab === 'card') renderCardTab(body, main);
    else if (state.tab === 'list') renderListTab(body, main);
    else renderBattleTab(body, main);
    applyFx();
  }

  function sanitizeRanges() {
    ['from', 'to'].forEach(k => {
      const v = String(state[k] || '').replace(/[^0-9]/g, '');
      if (v === '' || Number(v) < 1) state[k] = '';
      else if (Number(v) > 2000) state[k] = '2000';
      else state[k] = String(Number(v));
    });
    if (state.from !== '' && state.to !== '' && Number(state.from) > Number(state.to)) {
      const t = state.from; state.from = state.to; state.to = t;
    }
  }

  /* ============================================================
     🏠 ホーム（ポルンガ LEAP ホーム風）
     ============================================================ */
  function renderHome(body, main) {
    const total = DATA.length;
    const mastered = DATA.filter(isMastered).length;
    const pctInfo = pctPair(mastered, total);
    const pctText = pctInfo.text;
    const rv = reviewSet();
    let review = 0, learning = 0;
    DATA.forEach(w => {
      if (rv.has(String(w.id))) review++;
      else if (mstreak(w.id) > 0 && !isMastered(w)) learning++;
    });
    const unlearned = Math.max(0, total - mastered - review - learning);
    const ss = APP.subjectStats(SUBJECT);
    const acc = ss.answered ? Math.round(ss.correct / ss.answered * 100) : null;
    const today = bonbonDaily(APP.todayStr());

    // リング（達成率：3回合格で習得した語の割合）
    const R = 42, C = 2 * Math.PI * R;
    const off = C * (1 - Math.min(100, pctInfo.bar) / 100);

    // 14日推移
    const days14 = lastNDates(14);
    const series = days14.map(d => ({ d: d, n: (APP.state().daily[d] && Number((APP.state().daily[d].bySubject || {})[SUBJECT])) || 0 }));
    const maxN = Math.max(1, ...series.map(x => x.n));

    // 100語ヒートマップ（3回合格で習得した語の割合）
    const blocks = [];
    for (let b = 0; b < 20; b++) {
      const a = b * 100 + 1, z = b * 100 + 100;
      const ws = DATA.slice(a - 1, z);
      const m = ws.filter(isMastered).length;
      const l = ws.filter(w => mstreak(w.id) > 0 && !isMastered(w)).length;
      const pi = pctPair(m, ws.length);
      const rawP = ws.length ? m / ws.length * 100 : 0;
      const cls = rawP <= 0 ? 'lv0' : rawP < 25 ? 'lv1' : rawP < 70 ? 'lv2' : rawP < 100 ? 'lv3' : 'lv4';
      blocks.push(`<button type="button" class="bb-hm ${cls}" data-bbblock="${a}-${z}" title="#${a}–#${z} 達成率 ${pi.text}（習得 ${m} / 習得中 ${l} / 全${ws.length}語）"><span>${a}</span><small>${pi.text}</small></button>`);
    }

    // Stage 別
    const stageRows = STAGES.map(st => {
      const ws = DATA.filter(w => w.stage === st.id);
      const m = ws.filter(isMastered).length;
      const l = ws.filter(w => mstreak(w.id) > 0 && !isMastered(w)).length;
      const pi = pctPair(m, ws.length);
      return `<div class="bb-bar-row"><div class="bb-bar-head"><span><b>${esc(st.label)}</b> <small>#${st.from}–#${st.to}</small></span><span>${m} / ${ws.length} 語（${pi.text}）${l ? ` <small class="bb-bar-sub">習得中 ${l}</small>` : ''}</span></div><div class="bb-bar"><i style="width:${pi.bar}%"></i></div></div>`;
    }).join('');

    // 品詞別
    const posRows = POS_LIST.map(p => {
      const ws = DATA.filter(w => w.pos === p);
      if (!ws.length) return '';
      const m = ws.filter(isMastered).length;
      const l = ws.filter(w => mstreak(w.id) > 0 && !isMastered(w)).length;
      const pi = pctPair(m, ws.length);
      return `<div class="bb-bar-row"><div class="bb-bar-head"><span><b>${esc(p)}</b></span><span>${m} / ${ws.length} 語（${pi.text}）${l ? ` <small class="bb-bar-sub">習得中 ${l}</small>` : ''}</span></div><div class="bb-bar"><i class="teal" style="width:${pi.bar}%"></i></div></div>`;
    }).join('');

    // 90日カレンダー
    const days90 = lastNDates(90);
    const cal = days90.map(d => {
      const n = (APP.state().daily[d] && Number((APP.state().daily[d].bySubject || {})[SUBJECT])) || 0;
      const lv = n === 0 ? 0 : n < 5 ? 1 : n < 15 ? 2 : n < 30 ? 3 : 4;
      return `<i class="bb-cal lv${lv}" title="${d}: ${n}問"></i>`;
    }).join('');

    body.innerHTML = `
      <div class="bb-home-grid">
        <section class="bb-panel bb-status">
          <div class="bb-status-top">
            <div class="bb-ring-wrap">
              <svg viewBox="0 0 100 100" class="bb-ring" aria-hidden="true">
                <defs><linearGradient id="bbRingGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#14b8a6"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient></defs>
                <circle cx="50" cy="50" r="${R}" class="bb-ring-track"/>
                <circle cx="50" cy="50" r="${R}" class="bb-ring-fill" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
              </svg>
              <div class="bb-ring-center"><b>${pctText}</b><small>達成率</small></div>
            </div>
            <div class="bb-status-info">
              <div class="bb-status-kicker">あなたの学習ステータス</div>
              <div class="bb-status-big"><b>${mastered}</b> / ${total} 語 習得</div>
              <div class="bb-status-mini">
                <span>達成率: <b>${pctText}</b></span>
                <span>今日: <b>${today.answered}</b> 問</span>
                <span>正答率: <b>${acc === null ? '—' : acc + '%'}</b></span>
                <span>連続: <b>${streakDays()}</b> 日</span>
              </div>
            </div>
          </div>
          <div class="bb-cta-row">
            <button type="button" class="bb-btn primary" id="bbGoStudy">⚡ ソロ学習へ</button>
            <button type="button" class="bb-btn ghost" id="bbQuickReview" ${review ? '' : 'disabled'}>要復習だけ即復習（${review}）</button>
            <button type="button" class="bb-btn ghost" id="bbGoCards">🃏 カード</button>
          </div>
          <div class="bb-kpis">
            <div class="bb-kpi good"><div class="k">習得済み</div><div class="v">${mastered}<small>語</small></div><div class="s">3回合格で達成</div></div>
            <div class="bb-kpi"><div class="k">習得中</div><div class="v">${learning}<small>語</small></div><div class="s">合格1〜2回（あと1〜2回で習得）</div></div>
            <div class="bb-kpi bad"><div class="k">要復習</div><div class="v">${review}<small>語</small></div><div class="s">${review ? '間違えた語・苦手マーク' : '要復習なし'}</div></div>
            <div class="bb-kpi mute"><div class="k">未学習</div><div class="v">${unlearned}<small>語</small></div><div class="s">残りの未着手単語</div></div>
          </div>
        </section>

        <section class="bb-panel bb-trend">
          <div class="bb-panel-h"><h3>📈 直近14日間の学習推移</h3><small>日別の解答数</small></div>
          <div class="bb-chart" role="img" aria-label="直近14日間の解答数">
            ${series.map(s => `<div class="bb-chart-col" title="${s.d}: ${s.n}問"><div class="bb-chart-bar" style="height:${Math.round(s.n / maxN * 100)}%"><span>${s.n || ''}</span></div><small>${s.d.slice(5)}</small></div>`).join('')}
          </div>
          <div class="bb-chart-foot">累計 <b>${ss.answered}</b> 問解答 ／ <b>${ss.correct}</b> 問正解</div>
        </section>
      </div>

      <section class="bb-panel">
        <div class="bb-panel-h"><h3>🧩 100語ブロック別 達成率ヒートマップ</h3><small>3回合格で習得 ・ ブロックをクリックでその範囲を出題</small></div>
        <div class="bb-hm-grid">${blocks.join('')}</div>
        <div class="bb-hm-legend"><span><i class="bb-hm lv0"></i>0%</span><span><i class="bb-hm lv1"></i>25%</span><span><i class="bb-hm lv2"></i>70%</span><span><i class="bb-hm lv3"></i>99%</span><span><i class="bb-hm lv4"></i>100%</span></div>
      </section>

      <div class="bb-two-col">
        <section class="bb-panel">
          <div class="bb-panel-h"><h3>🎓 Stage別 達成率</h3><small>Stage 1 → 2 → 3</small></div>
          ${stageRows}
        </section>
        <section class="bb-panel">
          <div class="bb-panel-h"><h3>🏷 品詞別 達成率</h3><small>名詞・動詞・形容詞…</small></div>
          ${posRows}
        </section>
      </div>

      <section class="bb-panel">
        <div class="bb-panel-h"><h3>🗓 日別学習カレンダー（直近90日）</h3><small>1マス = 1日</small></div>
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
    document.getElementById('bbGoCards').addEventListener('click', () => { state.tab = 'card'; state.cardDeck = null; render(main); });
    const qr = document.getElementById('bbQuickReview');
    if (qr) qr.addEventListener('click', () => { state.onlyReview = true; state.onlyUnmastered = false; state.stage = 'all'; state.from = ''; state.to = ''; state.pos = 'all'; state.tipsType = 'all'; state.tab = 'quiz'; state.autoStartReview = true; render(main); });
    body.querySelectorAll('[data-bbblock]').forEach(b => b.addEventListener('click', () => {
      const [a, z] = b.dataset.bbblock.split('-');
      state.stage = 'all'; state.from = a; state.to = z; state.pos = 'all'; state.tipsType = 'all';
      state.onlyReview = false; state.onlyUnmastered = false; state.tab = 'quiz'; state.autoStartReview = true;
      render(main);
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
      if (!confirm('ぼんぼんの合格カウント・設定・正誤/苦手の記録をリセットします。よろしいですか？')) return;
      B = defaultB(); saveB();
      const st = APP.state();
      ['stats', 'wrong', 'seen', 'flag', 'pass'].forEach(k => { if (st[k] && st[k][SUBJECT]) delete st[k][SUBJECT]; });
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
    return `
      <div class="bb-filter-grid">
        <div class="bb-field">
          <div class="bb-field-k">Stage</div>
          <div class="chips" data-bbstage-group>
            <button type="button" class="chip ${st.stage === 'all' ? 'active' : ''}" data-bbstage="all">すべて</button>
            ${STAGES.map(s => `<button type="button" class="chip ${st.stage === String(s.id) ? 'active' : ''}" data-bbstage="${s.id}">${esc(s.label)} <b>${s.from}–${s.to}</b></button>`).join('')}
          </div>
        </div>
        <div class="bb-field">
          <div class="bb-field-k">番号範囲（1〜2000）</div>
          <div class="bb-range-row">
            <input type="number" inputmode="numeric" id="${prefix}From" min="1" max="2000" placeholder="1" value="${esc(st.from)}" aria-label="開始番号">
            <span>〜</span>
            <input type="number" inputmode="numeric" id="${prefix}To" min="1" max="2000" placeholder="2000" value="${esc(st.to)}" aria-label="終了番号">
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
      <div class="bb-toggle-row">
        <label class="bb-check"><input type="checkbox" id="${prefix}Unmastered" ${st.onlyUnmastered ? 'checked' : ''}> 未習得のみ</label>
        <label class="bb-check"><input type="checkbox" id="${prefix}Review" ${st.onlyReview ? 'checked' : ''}> 要復習のみ</label>
        <span class="bb-pool-count" id="${prefix}PoolCount"></span>
      </div>`;
  }
  function bindFilterControls(body, prefix, st, redraw, main) {
    body.querySelectorAll('[data-bbstage]').forEach(b => b.addEventListener('click', () => { st.stage = b.dataset.bbstage; redraw(); }));
    const from = document.getElementById(prefix + 'From'), to = document.getElementById(prefix + 'To');
    const onRange = () => { st.from = from.value; st.to = to.value; sanitizeRanges(); redraw(); };
    if (from) from.addEventListener('change', onRange);
    if (to) to.addEventListener('change', onRange);
    const rc = document.getElementById(prefix + 'RangeClear');
    if (rc) rc.addEventListener('click', () => { st.from = ''; st.to = ''; redraw(); });
    const pos = document.getElementById(prefix + 'Pos'); if (pos) pos.addEventListener('change', () => { st.pos = pos.value; redraw(); });
    const tips = document.getElementById(prefix + 'Tips'); if (tips) tips.addEventListener('change', () => { st.tipsType = tips.value; redraw(); });
    const um = document.getElementById(prefix + 'Unmastered'); if (um) um.addEventListener('change', () => { st.onlyUnmastered = um.checked; redraw(); });
    const rv = document.getElementById(prefix + 'Review'); if (rv) rv.addEventListener('change', () => { st.onlyReview = rv.checked; redraw(); });
  }

  function renderQuizTab(body, main) {
    if (state.session) { renderSession(body, main); return; }
    const pool = quizPool();
    const cnt = Math.min(pool.length, state.quizCount);
    const modes = [
      ['en-ja', '英 → 日', '英語 → 日本語（4択）'],
      ['ja-en', '日 → 英', '日本語 → 英語（4択）'],
      ['cloze', '例文穴埋め', '例文の空欄に当てはまる語（4択）'],
      ['typing', '英語タイピング', '意味を見て英単語を入力']
    ];
    body.innerHTML = `<div class="bb-setup-grid">
      <section class="bb-panel">
        <div class="bb-panel-h"><h3>🎯 対象フィルタ</h3><small>全2,000語から絞り込み</small></div>
        ${filterControlsHtml('bbq', state)}
      </section>
      <section class="bb-panel">
        <div class="bb-panel-h"><h3>✍️ 出題形式</h3><small>4つから選択</small></div>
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
        <div class="chips">
          ${[10, 20, 50, 100].map(n => `<button type="button" class="chip ${state.quizCount === n ? 'active' : ''}" data-bbcount="${n}">${n}問</button>`).join('')}
        </div>
        <div class="bb-toggle-row">
          <label class="bb-check"><input type="checkbox" id="bbShuffle" ${state.shuffle ? 'checked' : ''}> 出題をシャッフル</label>
        </div>
        <div class="bb-set-summary">
          <div>対象 <b>${pool.length}</b> 語 ・ 出題 <b>${cnt}</b> 問</div>
          <button type="button" class="bb-btn primary big" id="bbStart" ${pool.length ? '' : 'disabled'}>クイズを開始する（${cnt}問）→</button>
        </div>
      </section>
    </div>`;
    const redraw = () => { try { const ae = document.activeElement; if (ae && ae !== document.body && ae.blur) ae.blur(); } catch (e) { } renderQuizTab(body, main); };
    bindFilterControls(body, 'bbq', state, redraw, main);
    body.querySelectorAll('[data-bbqmode]').forEach(b => b.addEventListener('click', () => { state.quizMode = b.dataset.bbqmode; redraw(); }));
    body.querySelectorAll('[data-bbmeaning]').forEach(b => b.addEventListener('click', () => { state.meaningMode = b.dataset.bbmeaning; redraw(); }));
    body.querySelectorAll('[data-bbcount]').forEach(b => b.addEventListener('click', () => { state.quizCount = Number(b.dataset.bbcount); redraw(); }));
    document.getElementById('bbShuffle').addEventListener('change', e => { state.shuffle = e.target.checked; });
    document.getElementById('bbqPoolCount').textContent = `対象 ${pool.length} 語`;
    document.getElementById('bbStart').addEventListener('click', () => {
      const p = quizPool(); if (!p.length) { UI.toast('この条件に単語がありません'); return; }
      startSession(body, main, { pool: p, mode: state.quizMode, count: Math.min(p.length, state.quizCount), title: 'ぼんぼん ソロ学習' });
    });
    if (state.autoStartReview) {
      state.autoStartReview = false;
      if (pool.length) startSession(body, main, { pool: pool, mode: state.quizMode === 'typing' ? 'en-ja' : state.quizMode, count: Math.min(pool.length, state.quizCount), title: 'ぼんぼん ・ 要復習' });
      else UI.toast('要復習の単語はありません');
    }
  }

  /* ---------- セッション（クイズ / AI対戦 共通エンジン） ---------- */
  const MODE_LABEL = {
    'en-ja': '英語 → 日本語 (4択)',
    'ja-en': '日本語 → 英語 (4択)',
    'cloze': '例文穴埋め (4択)',
    'typing': '英語タイピング'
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
        </div>
        ${promptZone}
        <div class="bb-keyhint">1–4: 選択 ／ 0: 分からない ／ R: 音声 ／ Enter: 次へ</div>
      </div>`;

    activeKeyHandler = nextHandlerFor(s, body, main);
    document.addEventListener('keydown', activeKeyHandler);
    activeKeyHandler = (function (base) {
      return function (e) {
        if (document.activeElement && document.activeElement.id === 'bbTypeInput' && e.key !== 'Enter') return;
        base(e);
      };
    })(activeKeyHandler);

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
    const correctLine = correct ? '' : `<div class="bb-correct-line">正解：<b>${esc(w.word)}</b>（${esc(meaningText(w))}）</div>`;
    const typedLine = (q.type === 'typing' && verdict === 'wrong' && s.typedValue) ? `<div class="bb-correct-line">あなたの解答：<span class="bb-typed-wrong">${esc(s.typedValue)}</span></div>` : '';
    const passLine = `<div class="bb-pass-line ${passAfter >= NEED ? 'good' : ''}">${passAfter >= NEED ? (isNewMastered ? '🎉 合格 3/3 ・ 習得済みになりました！' : '✅ 習得済み（3/3）') : `📌 合格 ${passAfter}/3 ・ あと${NEED - passAfter}回で習得`}</div>`;
    const fb = document.getElementById('bbFeedback');
    const isLast = s.idx + 1 >= s.questions.length;
    const battleEnd = s.battle && (s.battle.hpAi <= 0 || s.battle.hpPlayer <= 0);
    if (fb) fb.innerHTML = `
      <div class="bb-feedback ${correct ? 'good' : 'bad'}">
        <div class="bb-fb-head">${head}${correct && s.combo >= 3 ? ` <span class="bb-fb-combo">${s.combo} COMBO!</span>` : ''}</div>
        ${correctLine}${typedLine}
        ${passLine}
        ${s.battle ? `<div class="bb-battle-line">⚔️ ${esc(battleLine)}</div>` : ''}
        <div class="bb-fb-detail">${detailHtml(w)}</div>
        ${s.battle ? battleBarHtml(s) : ''}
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
    const wrongWords = Array.from(new Set(s.wrongKeys)).map(id => BY_ID[id]).filter(Boolean);
    const listRows = s.questions.map(q => {
      const w = q.w;
      const ok = q._result === 'ok', ng = q._result === 'ng';
      const pc = APP.passCount(SUBJECT, String(q.key));
      return `<div class="bb-rl-row ${ok ? 'ok' : (ng ? 'ng' : '')}">
        <span class="bb-rl-mark" aria-label="${ok ? '正解' : (ng ? '不正解' : '未回答')}">${ok ? '✓' : (ng ? '✗' : '—')}</span>
        <span class="bb-rl-id">${String(w.id).padStart(4, '0')}</span>
        <span class="bb-rl-main"><b class="bb-rl-word">${esc(w.word)}</b><span class="bb-rl-pron">${esc(w.pron || '')}</span><span class="bb-rl-mean">${esc(meaningText(w))}</span></span>
        <span class="bb-rl-pass ${pc >= NEED ? 'good' : ''}">${pc >= NEED ? '✓ 習得' : `${pc}/3`}</span>
        <button type="button" class="bb-rl-say" data-bbsay="${esc(w.word)}" aria-label="${esc(w.word)}の音声を再生">🔊</button>
        <details class="bb-rl-det"><summary>詳細</summary><div class="bb-rl-detbody">${detailHtml(w)}</div></details>
      </div>`;
    }).join('');
    body.innerHTML = `
      <div class="bb-result bb-panel">
        <div class="bb-result-kicker">${s.battle ? 'BATTLE RESULT' : 'SESSION COMPLETE'}</div>
        <h2 class="bb-result-title">${s.battle ? '対戦結果' : 'セッション完了'}</h2>
        <div class="bb-result-stats">
          <div class="bb-rs"><span>正解数</span><b>${s.correct}<small> / ${total}</small></b></div>
          <div class="bb-rs"><span>正答率</span><b>${pct}<small>%</small></b></div>
          <div class="bb-rs gold"><span>新規MASTERED</span><b>+${s.newlyMastered || 0}<small> 語</small></b></div>
        </div>
        <p class="bb-result-msg">${secs}秒 ・ ${esc(msg)}</p>
        ${s.battle ? `<div class="bb-result-battle">あなた HP ${Math.max(0, s.battle.hpPlayer)} ／ AI HP ${Math.max(0, s.battle.hpAi)}</div>` : ''}
        <div class="bb-result-bar"><i style="width:${pct}%"></i></div>
        ${s.maxCombo >= 2 ? `<div class="bb-result-combo">🔥 最大 ${s.maxCombo} 連続正解</div>` : ''}
        <div class="bb-result-rule">🏅 単語は3回合格で習得 ・ 今回の新規習得 <b>+${s.newlyMastered || 0}</b> 語</div>
        ${wrongWords.length ? `<div class="bb-wrong-list"><div class="bb-d-k">間違えた単語（${wrongWords.length}）— 要復習に入りました</div>
          ${wrongWords.map(w => `<div class="bb-wrong-item"><b>${esc(w.word)}</b> <span class="bb-d-pron">${esc(w.pron)}</span> — ${esc(meaningText(w))}</div>`).join('')}</div>` : ''}
        <div class="bb-result-actions">
          <button type="button" class="bb-btn primary big" id="bbAgain">▷ 同じ設定でもう一度</button>
          ${wrongWords.length ? '<button type="button" class="bb-btn big" id="bbRetryWrong">間違えた語をもう一度</button>' : ''}
          <button type="button" class="bb-btn" id="bbToSetup">設定に戻る</button>
          <button type="button" class="bb-btn ghost" id="bbToHome">ホームへ</button>
        </div>
        <div class="bb-result-list">
          <div class="bb-result-list-h">出題単語一覧（${s.questions.length}語）</div>
          ${listRows}
        </div>
      </div>`;
    const again = (pool) => {
      const opts = Object.assign({}, s.opts, { pool: pool || s.opts.pool, count: pool ? pool.length : s.opts.count });
      if (s.battle) opts.battle = { level: s.battle.level, aiAcc: s.battle.aiAcc, aiDmg: s.battle.aiDmg, hpPlayer: 100, hpAi: 100 };
      startSession(body, main, opts);
    };
    body.querySelectorAll('[data-bbsay]').forEach(b => b.addEventListener('click', () => speak(b.dataset.bbsay)));
    const rw = document.getElementById('bbRetryWrong');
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
    body.innerHTML = `<div class="bb-setup-grid">
      <section class="bb-panel">
        <div class="bb-panel-h"><h3>🃏 カードの対象</h3><small>めくって覚える</small></div>
        ${filterControlsHtml('bbc', state)}
      </section>
      <section class="bb-panel">
        <div class="bb-panel-h"><h3>👁 裏面（うら）に表示する要素</h3><small>チェックしたものを表示</small></div>
        <div class="bb-back-opts">
          ${[['pron', '発音'], ['pos', '品詞・パターン'], ['meaning', '意味'], ['deriv', '派生語・関連語'], ['ex', '例文'], ['tips', 'Tips（語源・コア）']].map(([k, l]) => `<label class="bb-check"><input type="checkbox" data-bbback="${k}" ${state.cBack[k] ? 'checked' : ''}> ${l}</label>`).join('')}
        </div>
        <div class="bb-set-summary">
          <div>対象 <b>${pool.length}</b> 語 ・ タップ / Space で裏返す</div>
          <button type="button" class="bb-btn primary big" id="bbcStart" ${pool.length ? '' : 'disabled'}>カードを始める →</button>
        </div>
      </section>
    </div>`;
    const redraw = () => { try { const ae = document.activeElement; if (ae && ae !== document.body && ae.blur) ae.blur(); } catch (e) { } renderCardTab(body, main); };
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
      <div class="bb-keyhint">Space: めくる ／ 1: 覚えた ／ 2: 要復習 ／ ←→: 移動 ／ R: 音声</div>
    </div>`;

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
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); speak(w.word); }
    };
    document.addEventListener('keydown', activeKeyHandler);
    if (B.settings.autoPron) speak(w.word);
  }

  /* ============================================================
     📖 単語帳・語源
     ============================================================ */
  function listFiltered() {
    let list = DATA;
    if (state.listStage !== 'all') list = list.filter(w => w.stage === Number(state.listStage));
    if (state.listType !== 'all') list = list.filter(w => w.tipsType === state.listType);
    const q = state.listQ.trim().toLowerCase();
    if (q) {
      list = list.filter(w => {
        const hay = (w.word + ' ' + w.pron + ' ' + w.pos + ' ' + w.pattern + ' ' + w.meaning + ' ' + (w.sub || []).join(' ') + ' ' + w.en + ' ' + w.ja + ' ' + w.tips + ' ' + w.tipsType + ' #' + w.id).toLowerCase();
        return hay.includes(q);
      });
    }
    return list;
  }
  function listHtml() {
    const list = listFiltered();
    const shown = list.slice(0, state.listLimit);
    const q = state.listQ.trim().toLowerCase();
    return `
      <div class="bb-list-meta">${list.length} 語ヒット${list.length > shown.length ? `（上位 ${shown.length} 語を表示）` : ''}</div>
      <div class="bb-word-list">
        ${shown.map(w => {
          const flagOn = !!(APP.state().flag[SUBJECT] && APP.state().flag[SUBJECT][String(w.id)]);
          const mastered = isMastered(w);
          const pcnt = mstreak(w.id);
          return `<details class="bb-word">
            <summary>
              <span class="bb-wid">${w.id}</span>
              <span class="bb-wmain">
                <span class="bb-ww">${q ? UI.hl(w.word, q) : esc(w.word)} <span class="bb-d-pron">${esc(w.pron)}</span></span>
                <span class="bb-wm">${q ? UI.hl(meaningText(w), q) : esc(meaningText(w))}</span>
              </span>
              <span class="bb-wtags"><span class="bb-tag">${esc(w.pos)}</span>${w.tipsType ? `<span class="bb-tag brand">${esc(w.tipsType)}</span>` : ''}${mastered ? '<span class="bb-tag good">習得 3/3</span>' : (pcnt > 0 ? `<span class="bb-tag brand">習得中 ${pcnt}/3</span>` : '')}</span>
            </summary>
            <div class="bb-wbody">
              ${detailHtml(w)}
              <div class="bb-wbody-acts">
                <button type="button" class="bb-btn ghost small" data-bbsay="${esc(w.word)}">🔊 発音を再生</button>
                <button type="button" class="star ${flagOn ? 'on' : ''}" data-bbstar="${w.id}">${flagOn ? '★ 苦手' : '☆ 苦手'}</button>
              </div>
            </div>
          </details>`;
        }).join('') || '<div class="empty">見つかりませんでした</div>'}
      </div>
      ${list.length > shown.length ? `<div class="center mt12"><button type="button" class="btn small" id="bbMore">もっと見る（＋50）</button></div>` : ''}`;
  }
  function bindList(wrap) {
    wrap.querySelectorAll('[data-bbsay]').forEach(b => b.addEventListener('click', () => speak(b.dataset.bbsay)));
    wrap.querySelectorAll('[data-bbstar]').forEach(b => b.addEventListener('click', () => {
      const on = APP.toggleFlag(SUBJECT, b.dataset.bbstar);
      b.classList.toggle('on', on); b.textContent = on ? '★ 苦手' : '☆ 苦手';
    }));
    const more = document.getElementById('bbMore');
    if (more) more.addEventListener('click', () => { state.listLimit += 50; redrawList(); });
  }
  function renderListTab(body, main) {
    body.innerHTML = `
      <section class="bb-panel">
        <div class="bb-panel-h"><h3>📖 単語帳・語源マップ</h3><small>全2,000語を検索</small></div>
        <div class="bb-search-row">
          <input type="search" id="bbSearch" placeholder="単語・日本語訳・番号・語源・頻出表現で検索...（例：shine、輝く、347）" value="${esc(state.listQ)}" aria-label="単語を検索">
          <select id="bbListStage" class="bb-select" aria-label="Stageで絞る">
            <option value="all">全Stage</option>
            ${STAGES.map(s => `<option value="${s.id}" ${state.listStage === String(s.id) ? 'selected' : ''}>${esc(s.label)}（${s.from}–${s.to}）</option>`).join('')}
          </select>
        </div>
        <div class="bb-typemap" role="group" aria-label="語源・Tipsタイプで絞る">
          <button type="button" class="bb-typecard ${state.listType === 'all' ? 'on' : ''}" data-bbtype="all"><b>すべて</b><small>${DATA.length}語</small></button>
          ${TIPS_TYPES.map(t => `<button type="button" class="bb-typecard ${state.listType === t.name ? 'on' : ''}" data-bbtype="${esc(t.name)}"><b>${esc(t.name)}</b><small>${t.count}語</small></button>`).join('')}
        </div>
      </section>
      <section class="bb-panel" id="bbListWrap"></section>`;
    const wrap = document.getElementById('bbListWrap');
    const redrawList = () => { wrap.innerHTML = listHtml(); bindList(wrap); };
    redrawList();
    const inp = document.getElementById('bbSearch');
    inp.addEventListener('input', () => {
      state.listQ = inp.value; state.listLimit = 50; redrawList();
      try { inp.focus(); const p = inp.value.length; inp.setSelectionRange(p, p); } catch (e) { }
    });
    document.getElementById('bbListStage').addEventListener('change', e => { state.listStage = e.target.value; state.listLimit = 50; redrawList(); });
    body.querySelectorAll('[data-bbtype]').forEach(b => b.addEventListener('click', () => {
      state.listType = b.dataset.bbtype; state.listLimit = 50;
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
            <div>出題形式は「英→日 4択」・全2,000語からランダム</div>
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
        pool: DATA, mode: 'en-ja', count: state.battleCount, title: `⚔️ AI対戦（${lv}）`,
        shuffle: true,
        battle: { level: lv, aiAcc: cfg.acc, aiDmg: cfg.dmg, hpPlayer: 100, hpAi: 100 }
      });
    });
  }

  /* ---------- 達成率プロバイダ（ホームの教科カード用）：3回合格で習得 ---------- */
  APP.registerProgress(SUBJECT, function () {
    loadB();
    const keys = DATA.map(w => String(w.id));
    const sections = STAGES.map(st => ({ id: 'stage' + st.id, label: st.label + '（' + st.from + '–' + st.to + '）', keys: DATA.filter(w => w.stage === st.id).map(w => String(w.id)) }));
    return APP.buildProgress(SUBJECT, keys, sections, { unit: '語' });
  });

  /* ---------- 公開 ---------- */
  window.renderBonbon = render;
  window.BONBON = { state: () => B, reload: loadB, need: NEED };
})();
