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
      streak: { last: null, count: 0 },
      checklist: null,
      updated: null
    };
  }

  let state = defaultState();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        state = Object.assign(defaultState(), s);
        state.settings = Object.assign({ theme: 'auto', goal: 30 }, s.settings || {});
        state.streak = Object.assign({ last: null, count: 0 }, s.streak || {});
      }
    } catch (e) { state = defaultState(); }
    if (!state.checklist) state.checklist = seedChecklist();
    return state;
  }

  function save() {
    state.updated = new Date().toISOString();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ }
  }

  function seedChecklist() {
    return [
      { id: 'c' + Date.now() + '1', text: 'ビジュアル英文解釈 Part I 残り10章', cat: '英語', done: false, builtin: true },
      { id: 'c' + Date.now() + '2', text: '必携英単語 LEAP Part 1〜3 を回す（1日1セクション）', cat: '英語', done: false, builtin: true },
      { id: 'c' + Date.now() + '3', text: '厳選イディオム500（001〜500）を一周', cat: '英語', done: false, builtin: true },
      { id: 'c' + Date.now() + '4', text: '英文法 第6〜9・11〜12章の基本例文を音読', cat: '英語', done: false, builtin: true },
      { id: 'c' + Date.now() + '5', text: '共通テスト英語 過去問1回分', cat: '試験', done: false, builtin: true },
      { id: 'c' + Date.now() + '6', text: '和文英訳 週3本（阪大レベル・10点採点）', cat: '英語', done: false, builtin: true },
      { id: 'c' + Date.now() + '7', text: '高校数学原論 次の章のノート', cat: '数学', done: false, builtin: true }
    ];
  }

  /* ---------- 記録 ---------- */
  function recordAnswer(subjectId, itemKey, correct) {
    const t = todayStr();
    const s = state.stats[subjectId] || (state.stats[subjectId] = { answered: 0, correct: 0 });
    s.answered++; if (correct) s.correct++;
    const d = state.daily[t] || (state.daily[t] = { answered: 0, correct: 0, bySubject: {} });
    d.answered++; if (correct) d.correct++;
    d.bySubject[subjectId] = (d.bySubject[subjectId] || 0) + 1;
    if (itemKey !== undefined && itemKey !== null) {
      state.seen[subjectId] = state.seen[subjectId] || {};
      state.seen[subjectId][String(itemKey)] = true;
      state.wrong[subjectId] = state.wrong[subjectId] || {};
      const k = String(itemKey);
      if (correct) {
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
    save();
  }
  function resetAll() { state = defaultState(); state.checklist = seedChecklist(); save(); }

  /* ---------- 科目レジストリ ----------
     新しい教科を足すときは SUBJECTS に 1 件追加するだけ。
     - status:'active'  … ページあり（route をクリックで移動）
     - status:'planned' … 準備中カード（ダミー問題は入れない）
     - optional: beforeSubjects などで順序を制御。
  */
  const SUBJECTS = [
    { id: 'idioms',  name: '厳選イディオム500', short: '熟語',  icon: '📘', color: '#4f46e5', status: 'active',  route: '#/idioms',  desc: 'マジ講義（前置詞・動詞）＋クイズ＋カード', group: 'english' },
    { id: 'grammar', name: '英文法',           short: '文法',  icon: '🧩', color: '#0ea5a4', status: 'active',  route: '#/grammar', desc: 'マジ講義6章・ルール237／例文409＋クイズ', group: 'english' },
    { id: 'leap',    name: 'LEAP英単語 2,300', short: 'LEAP',  icon: '🔤', color: '#7c3aed', status: 'active',  route: '#/leap',    desc: 'Part1〜4＋α・例文3,850', group: 'english' },
    { id: 'syntax',  name: '統語論・生成文法ラボ', short: 'ラボ', icon: '🌳', color: '#d97706', status: 'active', route: '#/syntax', desc: '超入門ミニ講義・用語集・樹形図・クイズ', group: 'english' },
    { id: 'bonbon',  name: 'ぼんぼんでてくる英単語', short: 'ぼんぼん', icon: '🎈', color: '#db2777', status: 'planned', route: '#/soon/bonbon', desc: '研伸館 英単語（素材が届き次第追加）', group: 'english' },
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
    addCheck, toggleCheck, removeCheck, editCheck,
    exportJSON, importJSON, resetStats, resetAll,
    SUBJECTS, registerSubject, getSubject, activeSubjects, plannedSubjects
  };
})();
