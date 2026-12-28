/* ============================================================
   store.js — 学習状態（localStorage）と科目レジストリ
   将来教科（古文単語・公共倫理・世界史・物理基礎・化学基礎）は
   このレジストリに 1 件足すだけでホームのバランス・ナビに反映される。
   ============================================================ */
(function () {
  'use strict';

  const KEY = 'esp_state_v1';

  const todayStr = (d) => {
    const t = d ? new Date(d) : new Date();
    const y = t.getFullYear(), m = String(t.getMonth() + 1).padStart(2, '0'), dd = String(t.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  };

  function defaultState() {
    return {
      v: 1,
      settings: { theme: 'auto', goal: 30 },
      stats: {},        // { subjectId: { answered, correct } }
      daily: {},        // { 'YYYY-MM-DD': { answered, correct, bySubject: { subj: n } } }
      wrong: {},        // { subjectId: { itemKey: { miss, ts } } }
      flag: {},         // { subjectId: { itemKey: true } }  ← 「苦手」手動マーク
      seen: {},         // { subjectId: { itemKey: true } }
      pass: {},         // { subjectId: { itemKey: 合格回数(1〜need) } } ← 3回合格で習得（単語・熟語）
      streak: { last: null, count: 0 },
      checklist: null,
      updated: null
    };
  }

  let state = defaultState();
  let cloudSuppress = false; /* リセット時はクラウドへ push しない（クラウドの記録は消さない） */

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        state = Object.assign(defaultState(), s);
        state.settings = Object.assign({ theme: 'auto', goal: 30 }, s.settings || {});
        state.streak = Object.assign({ last: null, count: 0 }, s.streak || {});
        state.stats = (s.stats && typeof s.stats === 'object') ? s.stats : {};
        state.pass = (s.pass && typeof s.pass === 'object') ? s.pass : {};
        state.wrong = (s.wrong && typeof s.wrong === 'object') ? s.wrong : {};
        state.flag = (s.flag && typeof s.flag === 'object') ? s.flag : {};
        state.seen = (s.seen && typeof s.seen === 'object') ? s.seen : {};
        state.daily = (s.daily && typeof s.daily === 'object') ? s.daily : {};
      }
    } catch (e) { state = defaultState(); }
    if (!state.checklist) state.checklist = seedChecklist();
    return state;
  }

  function save() {
    state.updated = new Date().toISOString();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ }
    if (!cloudSuppress) {
      try { if (window.CloudSync && CloudSync.onLocalChange) CloudSync.onLocalChange('state'); } catch (e) { /* ignore */ }
    }
  }

  function seedChecklist() {
    return [
      { id: 'c' + Date.now() + '1', text: 'ビジュアル英文解釈 Part I 残り10章', cat: '英語', done: false, builtin: true },
      { id: 'c' + Date.now() + '2', text: 'ぼんぼんでてくる英単語 Stage 1 を回す（1日1セクション）', cat: '英語', done: false, builtin: true },
      { id: 'c' + Date.now() + '3', text: '厳選イディオム500（001〜500）を一周', cat: '英語', done: false, builtin: true },
      { id: 'c' + Date.now() + '4', text: '英文法 第6〜9・11〜12章の基本例文を音読', cat: '英語', done: false, builtin: true },
      { id: 'c' + Date.now() + '5', text: '共通テスト英語 過去問1回分', cat: '試験', done: false, builtin: true },
      { id: 'c' + Date.now() + '6', text: '和文英訳 週3本（阪大レベル・10点採点）', cat: '英語', done: false, builtin: true },
      { id: 'c' + Date.now() + '7', text: '高校数学原論 次の章のノート', cat: '数学', done: false, builtin: true }
    ];
  }

  /* ---------- 記録 ---------- */
  /* ---------- 合格カウント・達成率（単語・熟語は3回合格で習得） ---------- */
  const PASS_NEED = { bonbon: 3, idioms: 3 };
  function passNeed(subjectId) { return PASS_NEED[subjectId] || 1; }
  function passMap(subjectId) {
    if (!state.pass || typeof state.pass !== 'object') state.pass = {};
    return state.pass[subjectId] || (state.pass[subjectId] = {});
  }
  function passCount(subjectId, key) {
    if (subjectId == null || key === undefined || key === null) return 0;
    const m = state.pass && state.pass[subjectId];
    const c = m ? (Number(m[String(key)]) || 0) : 0;
    return Math.min(passNeed(subjectId), c);
  }
  function pctOf(done, total) {
    if (!total) return { pct: 0, text: '0%', bar: 0 };
    const raw = done / total * 100;
    const pct = (raw > 0 && raw < 10) ? Math.max(0.1, Math.round(raw * 10) / 10) : Math.round(raw);
    const bar = done > 0 ? Math.min(100, Math.max(raw, 1.5)) : 0;
    return { pct: pct, text: pct + '%', bar: bar };
  }
  const PROGRESS = {};
  function registerProgress(id, fn) { PROGRESS[id] = fn; }
  function buildProgress(subjectId, keys, sections, opts) {
    const o = opts || {};
    const need = passNeed(subjectId);
    const unit = o.unit || '項目';
    const uniq = Array.from(new Set((keys || []).map(String)));
    const m = state.pass && state.pass[subjectId];
    const cnt = (k) => { const c = m ? (Number(m[String(k)]) || 0) : 0; return Math.min(need, c); };
    let done = 0, learning = 0;
    uniq.forEach(k => { const c = cnt(k); if (c >= need) done++; else if (c > 0) learning++; });
    const pi = pctOf(done, uniq.length);
    const secs = (sections || []).map((s, i) => {
      const ks = Array.from(new Set((s.keys || []).map(String)));
      let d = 0, l = 0;
      ks.forEach(k => { const c = cnt(k); if (c >= need) d++; else if (c > 0) l++; });
      const spi = pctOf(d, ks.length);
      return { id: s.id || ('sec' + i), label: s.label || '', done: d, total: ks.length, learning: l, pct: spi.pct, pctText: spi.text, barPct: spi.bar };
    });
    return { subjectId: subjectId, need: need, unit: unit, total: uniq.length, done: done, learning: learning, pct: pi.pct, pctText: pi.text, barPct: pi.bar, sections: secs };
  }
  function progressOf(id) {
    try { if (PROGRESS[id]) return PROGRESS[id](); } catch (e) { /* ignore */ }
    return buildProgress(id, [], [], {});
  }

  function recordAnswer(subjectId, itemKey, correct) {
    const t = todayStr();
    const s = state.stats[subjectId] || (state.stats[subjectId] = { answered: 0, correct: 0 });
    s.answered++; if (correct) s.correct++;
    const d = state.daily[t] || (state.daily[t] = { answered: 0, correct: 0, bySubject: {}, byCorrect: {} });
    d.answered++; if (correct) d.correct++;
    d.bySubject[subjectId] = (d.bySubject[subjectId] || 0) + 1;
    d.byCorrect = d.byCorrect || {};
    if (correct) d.byCorrect[subjectId] = (d.byCorrect[subjectId] || 0) + 1;
    if (itemKey !== undefined && itemKey !== null) {
      state.seen[subjectId] = state.seen[subjectId] || {};
      state.seen[subjectId][String(itemKey)] = true;
      state.wrong[subjectId] = state.wrong[subjectId] || {};
      const k = String(itemKey);
      if (correct) {
        /* 合格カウント：正解するたびに +1（need で頭打ち）。間違えても合格回数は減らさない。 */
        if (subjectId != null) {
          const pm = passMap(subjectId);
          const need = passNeed(subjectId);
          const cur = Number(pm[k]) || 0;
          if (cur < need) pm[k] = cur + 1;
        }
        if (state.wrong[subjectId][k]) {
          state.wrong[subjectId][k].ok = (state.wrong[subjectId][k].ok || 0) + 1;
          if (state.wrong[subjectId][k].ok >= 2) delete state.wrong[subjectId][k];
        }
      } else {
        const w = state.wrong[subjectId][k] || { miss: 0, ts: 0 };
        w.miss++; w.ts = Date.now();
        state.wrong[subjectId][k] = w;
      }
    }
    // streak
    const yest = todayStr(new Date(Date.now() - 86400000));
    if (state.streak.last !== t) {
      if (state.streak.last === yest) state.streak.count++;
      else state.streak.count = 1;
      state.streak.last = t;
    }
    save();
  }

  function addWrongItem(subjectId, itemKey) {
    state.wrong[subjectId] = state.wrong[subjectId] || {};
    const k = String(itemKey);
    if (!state.wrong[subjectId][k]) state.wrong[subjectId][k] = { miss: 1, ts: Date.now() };
    save();
  }

  function toggleFlag(subjectId, itemKey) {
    state.flag[subjectId] = state.flag[subjectId] || {};
    const k = String(itemKey);
    if (state.flag[subjectId][k]) delete state.flag[subjectId][k]; else state.flag[subjectId][k] = true;
    save();
    return !!state.flag[subjectId][k];
  }

  function wrongList(subjectId) {
    const w = state.wrong[subjectId] || {};
    const f = state.flag[subjectId] || {};
    const keys = new Set([...Object.keys(w), ...Object.keys(f)]);
    return [...keys].map(k => ({ key: k, miss: (w[k] && w[k].miss) || 0, flagged: !!f[k] }));
  }

  function todayData() { return state.daily[todayStr()] || { answered: 0, correct: 0, bySubject: {} }; }
  function todayAnswered() { return todayData().answered; }
  function totalAnswered() { return Object.values(state.stats).reduce((a, s) => a + s.answered, 0); }
  function totalCorrect() { return Object.values(state.stats).reduce((a, s) => a + s.correct, 0); }
  function accuracy() { const a = totalAnswered(); return a ? Math.round(totalCorrect() / a * 100) : null; }
  function subjectStats(id) { return state.stats[id] || { answered: 0, correct: 0 }; }

  /* ---------- チェックリスト ---------- */
  function addCheck(text, cat) {
    state.checklist.push({ id: 'c' + Date.now() + Math.floor(Math.random() * 99), text, cat: cat || '学習', done: false });
    save();
  }
  function toggleCheck(id) { const it = state.checklist.find(x => x.id === id); if (it) { it.done = !it.done; save(); } }
  function removeCheck(id) { state.checklist = state.checklist.filter(x => x.id !== id); save(); }
  function editCheck(id, text) { const it = state.checklist.find(x => x.id === id); if (it) { it.text = text; save(); } }

  /* ---------- エクスポート / インポート / リセット ---------- */
  function exportJSON() { return JSON.stringify(state, null, 1); }
  function importJSON(txt) {
    const s = JSON.parse(txt);
    if (!s || typeof s !== 'object' || !s.stats) throw new Error('形式が違います');
    state = Object.assign(defaultState(), s);
    state.settings = Object.assign({ theme: 'auto', goal: 30 }, s.settings || {});
    state.streak = Object.assign({ last: null, count: 0 }, s.streak || {});
    if (!state.checklist) state.checklist = seedChecklist();
    save();
  }
  function resetStats() {
    const keepCheck = state.checklist, keepSettings = state.settings;
    state = defaultState(); state.checklist = keepCheck; state.settings = keepSettings;
    cloudSuppress = true;
    try { save(); } finally { cloudSuppress = false; }
    try { if (window.CloudSync && CloudSync.onLocalReset) CloudSync.onLocalReset(); } catch (e) { /* ignore */ }
  }
  function resetAll() {
    state = defaultState(); state.checklist = seedChecklist();
    cloudSuppress = true;
    try { save(); } finally { cloudSuppress = false; }
    try { if (window.CloudSync && CloudSync.onLocalReset) CloudSync.onLocalReset(); } catch (e) { /* ignore */ }
  }

  /* ---------- 科目レジストリ ----------
     新しい教科を足すときは SUBJECTS に 1 件追加するだけ。
     - status:'active'  … ページあり（route をクリックで移動）
     - status:'planned' … 準備中カード（ダミー問題は入れない）
     - optional: beforeSubjects などで順序を制御。
  */
  const SUBJECTS = [
    { id: 'idioms',  name: '厳選イディオム500', short: '熟語',  icon: '📘', color: '#4f46e5', status: 'active',  route: '#/idioms',  desc: 'マジ講義（前置詞・動詞）＋クイズ＋カード', group: 'english' },
    { id: 'grammar', name: '英文法',           short: '文法',  icon: '🧩', color: '#0ea5a4', status: 'active',  route: '#/grammar', desc: 'マジ講義6章・ルール237／例文409＋クイズ', group: 'english' },
    { id: 'bonbon',  name: 'ぼんぼんでてくる英単語', short: 'ぼんぼん', icon: '🎈', color: '#0d9488', status: 'active', route: '#/bonbon', desc: '全2,000語（Stage1〜3）｜ホーム・ソロ学習・カード・単語帳・AI対戦', group: 'english' },
    { id: 'syntax',  name: '統語論・生成文法ラボ', short: 'ラボ', icon: '🌳', color: '#d97706', status: 'active', route: '#/syntax', desc: '超入門ミニ講義・用語集・樹形図・クイズ', group: 'english' },
    { id: 'kobun',   name: '古文単語300・常識・文学史', short: '古文', icon: '📜', color: '#b45309', status: 'active', route: '#/kobun', desc: '古文単語300＋古文常識78＋文学史109｜マジ講義・クイズ・カード', group: 'japanese' },
    { id: 'civics',  name: '公共',             short: '公共',  icon: '🏛️', color: '#2563eb', status: 'active',  route: '#/civics', desc: 'マジ講義16単元・1,019語・比較表160・判例17・チェック23・クイズ482＋SVG図解6点', group: 'social' },
    { id: 'world',   name: '世界史・歴史総合', short: '世界史', icon: '🌍', color: '#0891b2', status: 'active',  route: '#/world',   desc: 'マジ講義4章・1,775語句・609問＋カード・一覧', group: 'social' },
    { id: 'physics', name: '物理基礎',         short: '物理基礎', icon: '🧲', color: '#dc2626', status: 'active',  route: '#/physics', desc: 'マジ講義7章・公式73・演習107・クイズ252＋公式カード・検索', group: 'science' },
    { id: 'chemistry', name: '化学基礎',       short: '化学基礎', icon: '⚗️', color: '#16a34a', status: 'planned', route: '#/soon/chemistry', desc: '近日追加予定', group: 'science' }
  ];

  function registerSubject(def) {
    const i = SUBJECTS.findIndex(s => s.id === def.id);
    if (i >= 0) SUBJECTS[i] = Object.assign({}, SUBJECTS[i], def); else SUBJECTS.push(def);
  }
  function getSubject(id) { return SUBJECTS.find(s => s.id === id); }
  function activeSubjects() { return SUBJECTS.filter(s => s.status === 'active'); }
  function plannedSubjects() { return SUBJECTS.filter(s => s.status !== 'active'); }

  window.APP = {
    KEY, state: () => state, load, save, todayStr,
    recordAnswer, addWrongItem, toggleFlag, wrongList,
    todayAnswered, todayData, totalAnswered, totalCorrect, accuracy, subjectStats,
    passNeed, passCount, pctOf, buildProgress, registerProgress, progressOf,
    addCheck, toggleCheck, removeCheck, editCheck,
    exportJSON, importJSON, resetStats, resetAll,
    SUBJECTS, registerSubject, getSubject, activeSubjects, plannedSubjects
  };
})();
