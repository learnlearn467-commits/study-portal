/* ============================================================
   cloud-sync.js — ☁️ 端末間クラウド同期（iPhone ⇄ iPad ⇄ PC）
   ------------------------------------------------------------
   ・同じ「合い言葉＋ニックネーム」でログインした端末同士が、
     Firestore の rooms/{roomId}/sync/{profileKey} を共有して
     学習進捗（esp_state_v1）・＋αマイ単語・＋αマイ熟語を自動で合体する。
     匿名認証の UID は端末ごとに別なので、UID ではなく
     roomId（合い言葉の SHA-256）＋ profileKey（合い言葉とニックネームの SHA-256）で
     1 つの同期ドキュメントを指す。
   ・絶対に上書き消去しない「非破壊マージ」：
       pass    … Math.max（3回合格カウントは減らない）
       seen    … 和集合
       wrong   … 和集合（miss/ts/ok は max、ok>=2 で自動クリア）
       flag    … 和集合
       daily   … 日付ごとに answered/correct/bySubject/byCorrect の max
       stats   … マージ済み daily の合計と各端末 stats の大きいほう
       streak  … マージ済み daily から再計算
       checklist … done は OR（和集合）
       設定     … 目標問数は更新が新しい端末のもの、テーマは端末ごと
       マイ単語・マイ熟語 … 和集合（ID 衝突は振り直し＋状態キーも付け替え、
                            削除は tombstone で伝播）
   ・同期のたびに「クラウドを読む → ローカルとマージ → 変化があれば書く」を
     1 つのトランザクションで行うので、同時に更新しても相手のデータを消さない。
   ・クラウドが使えない / ルール未適用 / オフラインでもローカル動作は継続し、
     エラーで落ちない（状態表示だけ ⚠️ / 📴 になる）。
   ============================================================ */
(function () {
  'use strict';

  const SKEY = 'esp_state_v1';
  const BKEY = 'esp_bonbon_custom_v1';
  const IKEY = 'esp_idioms_custom_v1';
  const TKEY = 'esp_sync_tomb_v1';
  const MKEY = 'esp_sync_v1';
  const PUSH_DEBOUNCE = 2500;
  const POLL_MS = 60000;

  let status = 'local';       // local | idle | syncing | ok | offline | error
  let lastError = '';
  let currentPromise = null;
  let pendingAgain = false;
  let pushTimer = null;
  let applyingRemote = false;
  let lastPaint = 0;

  /* ---------- 小物 ---------- */
  function num(v) { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function nfkc(s) { let x = String(s == null ? '' : s); try { x = x.normalize('NFKC'); } catch (e) { /* ignore */ } return x; }
  function normText(s) { return nfkc(s).trim().replace(/\s+/g, ' ').toLowerCase(); }
  function normKey(s) { return nfkc(s).trim().replace(/\s+/g, '').toLowerCase(); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function fmtTime(ts) { const d = new Date(ts); return [d.getHours(), d.getMinutes()].map(function (x) { return String(x).padStart(2, '0'); }).join(':'); }
  function fmtDateTime(ts) { const d = new Date(ts); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

  function stable(v) {
    if (Array.isArray(v)) return v.map(stable);
    if (v && typeof v === 'object') {
      const o = {};
      Object.keys(v).sort().forEach(function (k) {
        const sv = stable(v[k]);
        if (sv !== undefined) o[k] = sv;
      });
      return o;
    }
    if (typeof v === 'number' && !Number.isFinite(v)) return null;
    return v;
  }
  function stableStr(v) { return JSON.stringify(stable(v)); }

  /* ---------- localStorage 読み書き ---------- */
  function loadArr(key) {
    try {
      const a = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function loadTomb() {
    try {
      const o = JSON.parse(localStorage.getItem(TKEY) || '{}') || {};
      return { bonbon: (o.bonbon && typeof o.bonbon === 'object') ? o.bonbon : {}, idioms: (o.idioms && typeof o.idioms === 'object') ? o.idioms : {} };
    } catch (e) { return { bonbon: {}, idioms: {} }; }
  }
  function saveTomb(t) { try { localStorage.setItem(TKEY, JSON.stringify(t)); } catch (e) { /* ignore */ } }
  function loadMeta() {
    try {
      const o = JSON.parse(localStorage.getItem(MKEY) || '{}') || {};
      return { lastSync: num(o.lastSync), lastError: typeof o.lastError === 'string' ? o.lastError : '' };
    } catch (e) { return { lastSync: 0, lastError: '' }; }
  }
  function saveMeta(m) { try { localStorage.setItem(MKEY, JSON.stringify(m)); } catch (e) { /* ignore */ } }

  /* ---------- マイ単語・マイ熟語 ---------- */
  function bKey(x) { return normText(x && x.word) + '|' + normText(x && x.meaning); }
  function iKey(x) { return normText(x && x.en).replace(/\s+/g, ' ') + '|' + normText(x && x.ja); }
  function ckFn(kind) { return kind === 'bonbon' ? bKey : iKey; }
  function itemTs(x) { return Math.max(Number(x && x.updatedAt) || 0, Number(x && x.createdAt) || 0); }

  function sanitizeCustom(kind, arr) {
    const out = [];
    if (!Array.isArray(arr)) return out;
    const seen = Object.create(null);
    const isB = kind === 'bonbon';
    arr.forEach(function (raw) {
      if (!raw || typeof raw !== 'object') return;
      const x = clone(raw);
      if (isB) {
        x.word = String(x.word == null ? '' : x.word).trim();
        x.meaning = String(x.meaning == null ? '' : x.meaning).trim();
        if (!x.word || !x.meaning) return;
        const id = Number(x.id);
        x.id = Number.isFinite(id) && id > 2000 ? Math.floor(id) : null;
      } else {
        x.en = String(x.en == null ? '' : x.en).trim();
        x.ja = String(x.ja == null ? '' : x.ja).trim();
        if (!x.en || !x.ja) return;
        x.id = /^m\d+$/.test(String(x.id || '')) ? String(x.id) : null;
      }
      x.createdAt = num(x.createdAt) || Date.now();
      x.updatedAt = num(x.updatedAt) || x.createdAt;
      const ck = (isB ? bKey : iKey)(x);
      if (seen[ck]) return;
      seen[ck] = true;
      out.push(x);
    });
    return out;
  }

  /* 非破壊マージ：ローカルとリモートのマイ単語／マイ熟語を和集合にする。
     - 同じ内容は 1 つにまとめる（ローカルの ID を優先）
     - 同じ ID で内容が違う（別々の端末で同時に追加した等）はリモート側に新しい ID を振り、
       リモートの学習状態キーも新しい ID へ付け替える（remoteRemap）
     - 削除は tombstone（内容キー→時刻）。tombstone より新しい更新があれば残す */
  function mergeCustomList(kind, localArr, remoteArr, tomb) {
    const isB = kind === 'bonbon';
    const ckf = ckFn(kind);
    const tb = tomb || {};
    const local = sanitizeCustom(kind, localArr);
    const remote = sanitizeCustom(kind, remoteArr);

    let maxId = isB ? 2000 : 0;
    function bump(x) {
      if (isB) maxId = Math.max(maxId, Number(x.id) || 0);
      else { const m = /^m(\d+)$/.exec(String(x.id || '')); if (m) maxId = Math.max(maxId, Number(m[1])); }
    }
    local.forEach(function (x) { if (x.id != null) bump(x); });
    remote.forEach(function (x) { if (x.id != null) bump(x); });
    function newId() { maxId++; return isB ? maxId : ('m' + maxId); }
    local.forEach(function (x) { if (x.id == null) x.id = newId(); });
    remote.forEach(function (x) { if (x.id == null) x.id = newId(); });

    function alive(x) {
      const t = Number(tb[ckf(x)]);
      if (!t) return true;
      return itemTs(x) > t;
    }

    const L = Object.create(null), R = Object.create(null);
    local.forEach(function (x) { const k = String(x.id); if (alive(x) && !has(L, k)) L[k] = x; });
    remote.forEach(function (x) { const k = String(x.id); if (alive(x) && !has(R, k)) R[k] = x; });

    const used = Object.create(null);
    const consumedRemote = Object.create(null);
    const remoteRemap = {};
    const outByContent = Object.create(null);

    /* Pass 1: ローカルにある ID を優先して確定する */
    Object.keys(L).forEach(function (id) {
      const x = L[id];
      const ck = ckf(x);
      if (outByContent[ck]) return;
      used[String(x.id)] = true;
      const r = R[id];
      if (r && ckf(r) === ck) {
        consumedRemote[id] = true;
        const newer = itemTs(r) > itemTs(x) ? r : x;
        const m = Object.assign({}, x, newer, { id: x.id, createdAt: Math.min(itemTs(x), itemTs(r)) });
        m.updatedAt = Math.max(itemTs(x), itemTs(r));
        outByContent[ck] = m;
      } else if (r && ckf(r) !== ck) {
        /* 同じ項目が編集された場合：作成時刻が同じで、少なくとも一方が作成後に更新されている。
           別々の端末で同時に追加した場合（どちらも updatedAt == createdAt）は衝突として扱う。 */
        const sameLineage = Number(x.createdAt) > 0 && Number(x.createdAt) === Number(r.createdAt) &&
          (itemTs(x) > Number(x.createdAt) || itemTs(r) > Number(r.createdAt));
        if (sameLineage) {
          /* 同じ項目が片方の端末で編集された：新しいほうを同じ ID で採用 */
          consumedRemote[id] = true;
          const newer = itemTs(r) > itemTs(x) ? r : x;
          const m = Object.assign({}, x, newer, { id: x.id, createdAt: Math.min(itemTs(x), itemTs(r)) });
          m.updatedAt = Math.max(itemTs(x), itemTs(r));
          outByContent[ckf(m)] = m;
        } else {
          /* 別々に追加した ID 衝突：ローカルがこの ID を保持、リモートは Pass 2 で振り直し */
          outByContent[ck] = x;
        }
      } else {
        outByContent[ck] = x;
      }
    });

    /* Pass 2: リモートだけにある項目を追加（ID 衝突は振り直し＋状態キー付け替え） */
    Object.keys(R).forEach(function (id) {
      if (consumedRemote[id]) return;
      const r = R[id];
      const ck = ckf(r);
      if (outByContent[ck]) {
        const keepId = String(outByContent[ck].id);
        if (keepId !== String(r.id)) remoteRemap[String(r.id)] = keepId;
        return;
      }
      let id2 = String(r.id);
      if (used[id2]) {
        id2 = String(newId());
        remoteRemap[String(r.id)] = id2;
      }
      used[id2] = true;
      const m = Object.assign({}, r, { id: isB ? Number(id2) : id2 });
      outByContent[ck] = m;
    });

    const items = Object.keys(outByContent).map(function (k) { return outByContent[k]; });
    items.sort(function (a, b) {
      if (isB) return (Number(a.id) || 0) - (Number(b.id) || 0);
      return (parseInt(String(a.id).slice(1), 10) || 0) - (parseInt(String(b.id).slice(1), 10) || 0);
    });
    return { items: items, remoteRemap: remoteRemap };
  }

  function mergeTomb(l, r) {
    const out = { bonbon: {}, idioms: {} };
    ['bonbon', 'idioms'].forEach(function (k) {
      const a = (l && l[k]) || {}, b = (r && r[k]) || {};
      Object.keys(a).forEach(function (c) { out[k][c] = Math.max(out[k][c] || 0, num(a[c])); });
      Object.keys(b).forEach(function (c) { out[k][c] = Math.max(out[k][c] || 0, num(b[c])); });
    });
    return out;
  }

  /* ---------- 学習状態（esp_state_v1） ---------- */
  function emptyState() {
    return {
      v: 1,
      settings: { theme: 'auto', goal: 30 },
      stats: {},
      daily: {},
      wrong: {},
      flag: {},
      seen: {},
      pass: {},
      srs: {},
      streak: { last: null, count: 0 },
      checklist: [],
      updated: null
    };
  }
  function normState(s) {
    const o = Object.assign(emptyState(), (s && typeof s === 'object') ? s : {});
    o.settings = Object.assign({ theme: 'auto', goal: 30 }, (o.settings && typeof o.settings === 'object') ? o.settings : {});
    ['stats', 'daily', 'wrong', 'flag', 'seen', 'pass', 'srs'].forEach(function (k) {
      if (!o[k] || typeof o[k] !== 'object') o[k] = {};
    });
    if (!o.streak || typeof o.streak !== 'object') o.streak = { last: null, count: 0 };
    if (!Array.isArray(o.checklist)) o.checklist = [];
    return o;
  }

  function translate(remap, subj, k) {
    const r = remap && remap[subj];
    return (r && has(r, k)) ? r[k] : k;
  }
  function mergePass(l, r, remap) {
    const out = {};
    const subs = new Set([...Object.keys(l || {}), ...Object.keys(r || {})]);
    subs.forEach(function (subj) {
      const m = {};
      const lm = (l && l[subj]) || {};
      const rm = (r && r[subj]) || {};
      Object.keys(lm).forEach(function (k) {
        const v = num(lm[k]);
        if (v > 0) m[k] = Math.max(m[k] || 0, v);
      });
      Object.keys(rm).forEach(function (k) {
        const k2 = String(translate(remap, subj, k));
        const v = num(rm[k]);
        if (v > 0) m[k2] = Math.max(m[k2] || 0, v);
      });
      if (Object.keys(m).length) out[subj] = m;
    });
    return out;
  }
  function mergeBoolMap(l, r, remap) {
    const out = {};
    const subs = new Set([...Object.keys(l || {}), ...Object.keys(r || {})]);
    subs.forEach(function (subj) {
      const m = {};
      const lm = (l && l[subj]) || {};
      const rm = (r && r[subj]) || {};
      Object.keys(lm).forEach(function (k) { if (lm[k]) m[k] = true; });
      Object.keys(rm).forEach(function (k) { if (rm[k]) m[String(translate(remap, subj, k))] = true; });
      if (Object.keys(m).length) out[subj] = m;
    });
    return out;
  }
  function mergeWrong(l, r, remap) {
    const out = {};
    const subs = new Set([...Object.keys(l || {}), ...Object.keys(r || {})]);
    subs.forEach(function (subj) {
      const m = {};
      function add(k, w) {
        if (!w || typeof w !== 'object') return;
        const cur = m[k] || { miss: 0, ts: 0, ok: 0 };
        cur.miss = Math.max(cur.miss, num(w.miss));
        cur.ts = Math.max(cur.ts, num(w.ts));
        cur.ok = Math.max(cur.ok, num(w.ok));
        m[k] = cur;
      }
      const lm = (l && l[subj]) || {};
      Object.keys(lm).forEach(function (k) { add(k, lm[k]); });
      const rm = (r && r[subj]) || {};
      Object.keys(rm).forEach(function (k) { add(String(translate(remap, subj, k)), rm[k]); });
      const fin = {};
      Object.keys(m).forEach(function (k) {
        const w = m[k];
        if (w.ok >= 2) return; /* 正解2回で自動クリア（store.js と同じ） */
        const o = { miss: w.miss || 1, ts: w.ts || 0 };
        if (w.ok > 0) o.ok = w.ok;
        fin[k] = o;
      });
      if (Object.keys(fin).length) out[subj] = fin;
    });
    return out;
  }
  /* 忘却曲線SRS（esp_state_v1.srs）の非破壊マージ：
     - リモートのキーは remap（＋αマイ単語の振り直し）を適用してから突き合わせる。
     - 同じキーは「より新しい last」を採用。last が同じなら stage が大きい方（未学習でない方）を採用。 */
  function normSrsRecord(v) {
    if (!v || typeof v !== 'object') return null;
    const due = String(v.due || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return null;
    const stage = Math.max(0, Math.min(5, Math.floor(num(v.stage))));
    const last = /^\d{4}-\d{2}-\d{2}$/.test(String(v.last || '')) ? String(v.last) : '';
    return { stage: stage, due: due, last: last };
  }
  function pickSrs(a, b) {
    const la = a.last || '', lb = b.last || '';
    if (la !== lb) return la > lb ? a : b;
    if ((a.stage || 0) !== (b.stage || 0)) return (a.stage || 0) > (b.stage || 0) ? a : b;
    if (a.due !== b.due) return a.due > b.due ? a : b;
    return a;
  }
  function mergeSrs(l, r, remap) {
    const out = {};
    const subs = new Set([...Object.keys(l || {}), ...Object.keys(r || {})]);
    subs.forEach(function (subj) {
      const m = {};
      function add(k, v) {
        const rec = normSrsRecord(v);
        if (!rec) return;
        m[k] = m[k] ? pickSrs(m[k], rec) : rec;
      }
      const lm = (l && l[subj]) || {};
      Object.keys(lm).forEach(function (k) { add(String(k), lm[k]); });
      const rm = (r && r[subj]) || {};
      Object.keys(rm).forEach(function (k) { add(String(translate(remap, subj, k)), rm[k]); });
      if (Object.keys(m).length) out[subj] = m;
    });
    return out;
  }
  function mergeDaily(l, r) {
    const out = {};
    const dates = new Set([...Object.keys(l || {}), ...Object.keys(r || {})]);
    dates.forEach(function (d) {
      const a = (l && l[d]) || {};
      const b = (r && r[d]) || {};
      const ans = Math.max(num(a.answered), num(b.answered));
      const cor = Math.min(ans, Math.max(num(a.correct), num(b.correct)));
      const bySub = {};
      const abs = a.bySubject || {}, bbs = b.bySubject || {};
      new Set([...Object.keys(abs), ...Object.keys(bbs)]).forEach(function (s) {
        const v = Math.max(num(abs[s]), num(bbs[s]));
        if (v > 0) bySub[s] = v;
      });
      const byCor = {};
      const abc = a.byCorrect || {}, bbc = b.byCorrect || {};
      new Set([...Object.keys(abc), ...Object.keys(bbc)]).forEach(function (s) {
        const v = Math.max(num(abc[s]), num(bbc[s]));
        const cap = has(bySub, s) ? bySub[s] : ans;
        const c = Math.min(v, cap);
        if (c > 0) byCor[s] = c;
      });
      if (ans > 0 || cor > 0) out[d] = { answered: ans, correct: cor, bySubject: bySub, byCorrect: byCor };
    });
    return out;
  }
  function mergeStats(l, r, daily) {
    const out = {};
    const sumA = {}, sumC = {};
    Object.keys(daily || {}).forEach(function (d) {
      const dd = daily[d] || {};
      const bs = dd.bySubject || {}, bc = dd.byCorrect || {};
      Object.keys(bs).forEach(function (s) { sumA[s] = (sumA[s] || 0) + num(bs[s]); });
      Object.keys(bc).forEach(function (s) { sumC[s] = (sumC[s] || 0) + num(bc[s]); });
    });
    const subs = new Set([...Object.keys(l || {}), ...Object.keys(r || {}), ...Object.keys(sumA), ...Object.keys(sumC)]);
    subs.forEach(function (s) {
      const la = l && l[s] ? num(l[s].answered) : 0, lc = l && l[s] ? num(l[s].correct) : 0;
      const ra = r && r[s] ? num(r[s].answered) : 0, rc = r && r[s] ? num(r[s].correct) : 0;
      const a = Math.max(la, ra, sumA[s] || 0);
      let c = Math.max(lc, rc, sumC[s] || 0);
      if (c > a) c = a;
      if (a > 0) out[s] = { answered: a, correct: c };
    });
    return out;
  }
  function dateStrAfter(dstr, delta) {
    const p = String(dstr).split('-').map(Number);
    const dt = new Date(p[0], (p[1] || 1) - 1, (p[2] || 1) + delta);
    const y = dt.getFullYear(), m = String(dt.getMonth() + 1).padStart(2, '0'), d = String(dt.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }
  function computeStreak(daily) {
    const ds = Object.keys(daily || {}).filter(function (d) {
      return /^\d{4}-\d{2}-\d{2}$/.test(d) && num(daily[d] && daily[d].answered) > 0;
    }).sort();
    if (!ds.length) return { last: null, count: 0 };
    let count = 1, cur = ds[ds.length - 1];
    for (let i = ds.length - 2; i >= 0; i--) {
      if (dateStrAfter(ds[i], 1) === cur) { count++; cur = ds[i]; } else break;
    }
    return { last: ds[ds.length - 1], count: count };
  }
  function mergeChecklist(L, R) {
    const out = Object.create(null);
    const order = [];
    function add(it) {
      if (!it || typeof it !== 'object') return;
      const text = String(it.text == null ? '' : it.text);
      const cat = String(it.cat == null ? '学習' : it.cat);
      const key = it.builtin ? ('b:' + cat + '|' + text) : ('i:' + String(it.id || text));
      const cur = out[key];
      if (!cur) {
        out[key] = {
          id: it.id ? String(it.id) : ('c' + Date.now() + Math.floor(Math.random() * 999)),
          text: text, cat: cat, done: !!it.done, builtin: !!it.builtin
        };
        order.push(key);
      } else {
        cur.done = !!(cur.done || it.done);
        cur.builtin = !!(cur.builtin || it.builtin);
        if (!cur.text) cur.text = text;
        if (!cur.cat) cur.cat = cat;
      }
    }
    (Array.isArray(L) ? L : []).forEach(add);
    (Array.isArray(R) ? R : []).forEach(add);
    return order.map(function (k) { return out[k]; });
  }

  function mergeState(localState, remoteState, remoteUpdatedAt, remap, nowMs) {
    const L = normState(localState);
    const R = normState(remoteState);
    const daily = mergeDaily(L.daily, R.daily);
    const pass = mergePass(L.pass, R.pass, remap);
    const seen = mergeBoolMap(L.seen, R.seen, remap);
    const flag = mergeBoolMap(L.flag, R.flag, remap);
    const wrong = mergeWrong(L.wrong, R.wrong, remap);
    const srs = mergeSrs(L.srs, R.srs, remap);
    const stats = mergeStats(L.stats, R.stats, daily);
    const streak = computeStreak(daily);
    const checklist = mergeChecklist(L.checklist, R.checklist);
    const settings = Object.assign({}, L.settings);
    /* 目標問数は「最後にその設定を変えた端末」の値を採用する（goalAt で判定）。
       goalAt が無い旧データ同士は、端末の設定を勝手に上書きしないようローカルを残す。 */
    const lGoalAt = num(L.settings.goalAt), rGoalAt = num(R.settings.goalAt);
    const goalSrc = (rGoalAt || lGoalAt) ? (rGoalAt > lGoalAt ? R.settings : L.settings) : L.settings;
    let goal = parseInt(goalSrc.goal, 10);
    if (!Number.isFinite(goal)) goal = 30;
    goal = Math.max(5, Math.min(500, goal));
    settings.goal = goal;
    if (lGoalAt || rGoalAt) settings.goalAt = Math.max(lGoalAt, rGoalAt); else delete settings.goalAt;
    return Object.assign({}, L, {
      v: 1, settings: settings, stats: stats, daily: daily, wrong: wrong, flag: flag,
      seen: seen, pass: pass, srs: srs, streak: streak, checklist: checklist,
      updated: new Date(nowMs || Date.now()).toISOString()
    });
  }

  /* ---------- ペイロード ---------- */
  function emptyPayload() {
    return { v: 1, updatedAt: 0, state: emptyState(), custom: { bonbon: [], idioms: [] }, tomb: { bonbon: {}, idioms: {} } };
  }
  function buildLocalSnapshot() {
    let st = null;
    try { st = APP.state(); } catch (e) { st = null; }
    if (!st) { try { st = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e2) { st = null; } }
    return {
      v: 1,
      updatedAt: Date.now(),
      state: normState(clone(st)),
      custom: { bonbon: loadArr(BKEY), idioms: loadArr(IKEY) },
      tomb: loadTomb()
    };
  }
  function parseRemote(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { throw new Error('sync remote is not valid JSON'); }
    if (!o || typeof o !== 'object' || o.v !== 1 || !o.state || typeof o.state !== 'object') {
      throw new Error('sync remote format is unknown');
    }
    return {
      v: 1,
      updatedAt: num(o.updatedAt),
      state: o.state,
      custom: {
        bonbon: (o.custom && Array.isArray(o.custom.bonbon)) ? o.custom.bonbon : [],
        idioms: (o.custom && Array.isArray(o.custom.idioms)) ? o.custom.idioms : []
      },
      tomb: {
        bonbon: (o.tomb && o.tomb.bonbon && typeof o.tomb.bonbon === 'object') ? o.tomb.bonbon : {},
        idioms: (o.tomb && o.tomb.idioms && typeof o.tomb.idioms === 'object') ? o.tomb.idioms : {}
      }
    };
  }
  function mergePayloads(localP, remoteP, nowMs) {
    const L = localP && localP.state ? localP : buildLocalSnapshot();
    const R = (remoteP && remoteP.state) ? remoteP : emptyPayload();
    const tomb = mergeTomb(L.tomb, R.tomb);
    const bm = mergeCustomList('bonbon', (L.custom && L.custom.bonbon) || [], (R.custom && R.custom.bonbon) || [], tomb.bonbon);
    const im = mergeCustomList('idioms', (L.custom && L.custom.idioms) || [], (R.custom && R.custom.idioms) || [], tomb.idioms);
    const remap = { bonbon: bm.remoteRemap, idioms: im.remoteRemap };
    const state = mergeState(L.state, R.state, R.updatedAt, remap, nowMs);
    return {
      v: 1,
      updatedAt: nowMs || Date.now(),
      state: state,
      custom: { bonbon: bm.items, idioms: im.items },
      tomb: tomb
    };
  }
  function contentOf(p) {
    if (!p) return '';
    return stableStr({
      v: p.v || 1,
      state: Object.assign({}, normState(p.state), { updated: null }),
      custom: { bonbon: (p.custom && p.custom.bonbon) || [], idioms: (p.custom && p.custom.idioms) || [] },
      tomb: p.tomb || { bonbon: {}, idioms: {} }
    });
  }

  /* マージ結果をローカルへ反映。変わったら true。 */
  function applyPayload(p) {
    applyingRemote = true;
    let changed = false;
    try {
      const nextState = normState(clone(p.state));
      let curState = null;
      try { curState = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { curState = null; }
      const sameState = curState && stableStr(Object.assign({}, normState(curState), { updated: null })) === stableStr(Object.assign({}, nextState, { updated: null }));
      if (!sameState) {
        nextState.updated = new Date().toISOString();
        try { localStorage.setItem(SKEY, JSON.stringify(nextState)); changed = true; } catch (e) { /* ignore */ }
      }
      const curB = loadArr(BKEY), nextB = (p.custom && p.custom.bonbon) || [];
      if (stableStr(curB) !== stableStr(nextB)) {
        try { localStorage.setItem(BKEY, JSON.stringify(nextB)); changed = true; } catch (e) { /* ignore */ }
      }
      const curI = loadArr(IKEY), nextI = (p.custom && p.custom.idioms) || [];
      if (stableStr(curI) !== stableStr(nextI)) {
        try { localStorage.setItem(IKEY, JSON.stringify(nextI)); changed = true; } catch (e) { /* ignore */ }
      }
      const curT = loadTomb(), nextT = p.tomb || { bonbon: {}, idioms: {} };
      if (stableStr(curT) !== stableStr(nextT)) {
        try { localStorage.setItem(TKEY, JSON.stringify(nextT)); changed = true; } catch (e) { /* ignore */ }
      }
      if (changed) {
        try { if (window.APP && APP.load) APP.load(); } catch (e) { /* ignore */ }
        try { if (window.BONBON_PLUS && BONBON_PLUS.reload) BONBON_PLUS.reload(); } catch (e) { /* ignore */ }
        try { if (window.IDIOM_PLUS && IDIOM_PLUS.reload) IDIOM_PLUS.reload(); } catch (e) { /* ignore */ }
      }
    } finally {
      applyingRemote = false;
    }
    return changed;
  }

  /* ---------- ログイン情報（合い言葉＋ニックネーム） ---------- */
  function normNick(s) { return nfkc(s).trim().replace(/\s+/g, ' '); }
  function currentIdentity() {
    try {
      if (!(window.PortalAuth && PortalAuth.isLoggedIn && PortalAuth.isLoggedIn())) return null;
      const room = (window.RankingUI && RankingUI.activeRoom) ? RankingUI.activeRoom() : null;
      const R = (window.RankingUI && RankingUI.state) ? (RankingUI.state() || {}) : {};
      const a = (PortalAuth.get && PortalAuth.get()) || {};
      const roomId = (room && room.id) || a.roomId || '';
      const nickname = normNick(R.nickname || a.nickname || '');
      if (!/^[a-f0-9]{64}$/.test(roomId) || !nickname) return null;
      return { roomId: roomId, nickname: nickname, nickKey: normKey(nickname) };
    } catch (e) { return null; }
  }
  async function profileKeyFor(id) {
    return await RankingCloud.sha256Hex('esp-sync-v1|' + id.roomId + '|' + id.nickKey);
  }

  /* ---------- 状態表示 ---------- */
  function cloudUsable() {
    try { return !!(window.RankingCloud && RankingCloud.available && RankingCloud.available()); } catch (e) { return false; }
  }
  function statusView() {
    const meta = loadMeta();
    const id = currentIdentity();
    const online = (typeof navigator === 'undefined' || navigator.onLine !== false);
    let key, short, text, last, msg = '';
    last = meta.lastSync ? fmtDateTime(meta.lastSync) : '—';
    if (!id) {
      key = 'local'; short = '未ログイン'; text = '☁️ ログインすると同期'; msg = 'ログインすると、同じ合い言葉＋ニックネームの端末と自動で同期します。';
    } else if (!online) {
      key = 'offline'; short = 'オフライン'; text = '📴 オフライン（ローカルに保存中）'; msg = 'オフラインです。この端末には保存され、つながったときに自動で同期します。';
    } else if (!cloudUsable()) {
      key = 'local'; short = 'ローカル'; text = '📴 ローカル専用（クラウド未接続）'; msg = 'いまはクラウドに接続できない環境です（file://など）。この端末には保存され、公開URL（https）で開くと同期します。';
    } else if (status === 'offline') {
      key = 'offline'; short = 'オフライン'; text = '📴 オフライン（ローカルに保存中）'; msg = 'クラウドに接続できません。この端末には保存され、つながったときに自動で同期します。';
    } else if (status === 'syncing') {
      key = 'syncing'; short = '同期中…'; text = '☁️ 同期中…'; msg = '同期しています…';
    } else if (status === 'error') {
      key = 'error'; short = 'エラー'; text = '⚠️ 同期エラー'; msg = lastError || 'クラウドに同期できませんでした。ローカルの学習はそのまま続けられます。';
    } else if (status === 'ok' && meta.lastSync) {
      key = 'ok'; short = '同期済み'; text = '☁️ 同期済み ' + fmtTime(meta.lastSync); msg = '同じ合い言葉＋ニックネームの端末と自動で合体しています（上書きしません）。';
    } else {
      key = 'idle'; short = '未同期'; text = '☁️ 未同期'; msg = '自動同期を待っています。';
    }
    return { key: key, short: short, text: text, last: last, msg: msg, lastSync: meta.lastSync || 0 };
  }
  function paintStatus() {
    const v = statusView();
    lastPaint = Date.now();
    try {
      const btn = document.getElementById('tbSyncBtn');
      if (btn) {
        btn.setAttribute('data-sync', v.key);
        btn.setAttribute('aria-label', v.text + '。クリックで今すぐ同期');
        btn.title = v.text + (v.last && v.last !== '—' ? '（最終 ' + v.last + '）' : '');
        const tx = document.getElementById('tbSyncTx');
        if (tx) tx.textContent = v.short;
      }
      document.querySelectorAll('[data-sync-status]').forEach(function (el) { el.textContent = v.text; });
      document.querySelectorAll('[data-sync-last]').forEach(function (el) { el.textContent = v.last || '—'; });
      document.querySelectorAll('[data-sync-msg]').forEach(function (el) { el.textContent = v.msg || ''; });
      document.querySelectorAll('[data-sync-detail]').forEach(function (el) {
        let detail = '—';
        try {
          const b = loadArr(BKEY).length, i = loadArr(IKEY).length;
          detail = '今日 ' + APP.todayAnswered() + '問 ／ 累計 ' + APP.totalAnswered() + '問 ／ ＋α マイ単語 ' + b + '語・マイ熟語 ' + i + '件';
        } catch (e) { /* ignore */ }
        el.textContent = detail;
      });
    } catch (e) { /* ignore */ }
    try { window.dispatchEvent(new CustomEvent('esp:sync-status', { detail: v })); } catch (e) { /* ignore */ }
  }
  function refreshTopbarCounts() {
    try {
      const tEl = document.getElementById('tbToday');
      if (tEl) tEl.innerHTML = '今日 <b>' + APP.todayAnswered() + '</b>問';
      const sEl = document.getElementById('tbStreak');
      if (sEl) {
        const st = APP.state().streak || {};
        const today = APP.todayStr(), yest = APP.todayStr(new Date(Date.now() - 86400000));
        const alive = st.last === today || st.last === yest;
        sEl.innerHTML = '🔥 <b>' + (alive ? (st.count || 0) : 0) + '</b>日';
      }
    } catch (e) { /* ignore */ }
  }
  let modalRefreshTimer = null;
  function currentSeg() {
    try {
      const h = location.hash || '#/home';
      const path = h.slice(1).split('?')[0];
      return path.split('/').filter(Boolean)[0] || 'home';
    } catch (e) { return 'home'; }
  }
  /* 現在の画面状態（タブ・フィルタ・スクロール位置）を保ったまま、同期で届いたデータを反映する。
     ※ 以前は PortalRoute() を丸ごと実行していたため、単語追加直後のバックグラウンド同期で
       ぼんたんがホームタブ＋先頭スクロールに戻ってしまっていた（「時々初期画面に戻る」原因）。 */
  function refreshUI(changed) {
    if (!changed) return;
    const active = document.activeElement;
    const typing = active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName || '');
    const busy = document.body.classList.contains('login-locked') ||
      document.body.classList.contains('quiz-focus') ||
      document.body.classList.contains('bb-focus');
    /* ＋α 追加・編集モーダルを開いている間は画面を作り直さない（入力中のフォームを守る） */
    const modalOpen = !!document.querySelector('.plus-modal');
    if (!typing && !busy && !modalOpen) {
      const seg = currentSeg();
      const sy = (typeof window.scrollY === 'number') ? window.scrollY : 0;
      let did = false;
      try {
        if ((seg === 'bonbon' || seg === 'leap') && window.BONBON_PLUS && typeof window.BONBON_PLUS.refresh === 'function') {
          window.BONBON_PLUS.refresh(); did = true;
        } else if (seg === 'idioms' && window.IDIOM_PLUS && typeof window.IDIOM_PLUS.refresh === 'function') {
          window.IDIOM_PLUS.refresh(); did = true;
        }
      } catch (e) { did = false; }
      if (!did && typeof window.PortalRoute === 'function') {
        try { window.PortalRoute(); } catch (e) { /* ignore */ }
        try { window.scrollTo({ top: sy, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, sy); }
      }
    } else {
      refreshTopbarCounts();
      /* モーダルを閉じたあとに、開いていた画面のまま中身だけ更新する */
      if (modalOpen && !busy) {
        clearTimeout(modalRefreshTimer);
        let tries = 0;
        const retry = function () {
          if (!document.querySelector('.plus-modal')) { refreshUI(true); return; }
          if (++tries < 45) modalRefreshTimer = setTimeout(retry, 800);
        };
        modalRefreshTimer = setTimeout(retry, 800);
      }
    }
    paintStatus();
  }
  function kickRankingSync() {
    setTimeout(function () {
      try {
        if (window.RankingUI && RankingUI._syncNow) {
          const p = RankingUI._syncNow();
          if (p && p.catch) p.catch(function () { });
        }
      } catch (e) { /* ignore */ }
    }, 800);
  }

  /* ---------- 同期本体 ---------- */
  async function doSync(opts) {
    const id = currentIdentity();
    if (!id) { status = 'local'; paintStatus(); return { ok: false, reason: 'not-logged-in' }; }
    if (!cloudUsable()) { status = 'offline'; paintStatus(); return { ok: false, reason: 'offline' }; }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { status = 'offline'; paintStatus(); return { ok: false, reason: 'offline' }; }
    status = 'syncing'; lastError = ''; paintStatus();
    try {
      const profileKey = await profileKeyFor(id);
      let mergedForApply = null;
      let remoteSeen = false;
      const txRes = await RankingCloud.syncTransaction(id.roomId, profileKey, async function (remote) {
        const remoteP = remote ? parseRemote(remote.text) : null;
        remoteSeen = !!remoteP;
        const localP = buildLocalSnapshot();
        const merged = mergePayloads(localP, remoteP, Date.now());
        const same = remoteP && contentOf(merged) === contentOf(remoteP);
        if (same) { mergedForApply = remoteP; return { action: 'none' }; }
        mergedForApply = merged;
        return { action: 'write', text: JSON.stringify(merged), updatedAt: Date.now() };
      });
      const localNow = buildLocalSnapshot();
      const finalMerged = mergePayloads(localNow, mergedForApply || emptyPayload(), Date.now());
      const changed = applyPayload(finalMerged);
      const meta = loadMeta(); meta.lastSync = Date.now(); meta.lastError = ''; saveMeta(meta);
      status = 'ok'; lastError = '';
      refreshUI(changed);
      paintStatus();
      if (changed) kickRankingSync();
      return { ok: true, changed: changed, wrote: !!(txRes && txRes.wrote), remote: remoteSeen };
    } catch (e) {
      const msg = String((e && e.message) || e || '');
      lastError = msg;
      const meta = loadMeta(); meta.lastError = msg; saveMeta(meta);
      const low = msg.toLowerCase();
      const online = (typeof navigator === 'undefined' || navigator.onLine !== false);
      if (!online || /offline|timeout|unavailable|network|failed to get document|failed to fetch|client is offline/.test(low)) status = 'offline';
      else status = 'error';
      paintStatus();
      return { ok: false, reason: status, error: msg };
    }
  }

  function syncNow(opts) {
    if (currentPromise) { pendingAgain = true; return currentPromise; }
    currentPromise = doSync(opts || {}).catch(function (e) {
      return { ok: false, reason: 'error', error: String((e && e.message) || e) };
    }).then(function (r) {
      return r;
    });
    const p = currentPromise;
    p.then(function () {
      if (currentPromise === p) currentPromise = null;
      if (pendingAgain) {
        pendingAgain = false;
        setTimeout(function () { if (currentIdentity()) syncNow({ reason: 'queued' }); }, 150);
      }
    });
    return p;
  }

  async function manualSyncToast() {
    const r = await syncNow({ manual: true });
    try {
      if (window.UI && UI.toast) {
        if (r && r.ok) UI.toast('☁️ 同期しました' + (r.changed ? '（他の端末の進捗を合体）' : '（最新です）'));
        else if (r && r.reason === 'not-logged-in') UI.toast('ログインするとクラウド同期できます');
        else if (r && r.reason === 'offline') UI.toast('オフラインです。つながったら自動で同期します');
        else UI.toast('同期できませんでした' + (r && r.error ? '：' + r.error : ''));
      }
    } catch (e) { /* ignore */ }
    return r;
  }

  function schedulePush(delay) {
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
    const id = currentIdentity();
    if (!id) return;
    pushTimer = setTimeout(function () {
      pushTimer = null;
      syncNow({ reason: 'push' });
    }, delay == null ? PUSH_DEBOUNCE : delay);
  }

  /* store.js / bonbon.js / idioms.js の保存から呼ばれる */
  function onLocalChange(kind) {
    if (applyingRemote) return;
    if (kind === 'reset') return;
    if (!currentIdentity()) return;
    schedulePush(PUSH_DEBOUNCE);
  }
  function onCustomDelete(kind, item) {
    if (applyingRemote) return;
    if (!item) return;
    const ck = (kind === 'bonbon' ? bKey : iKey)(item);
    if (!ck || ck === '|') return;
    const t = loadTomb();
    if (!t[kind]) t[kind] = {};
    t[kind][ck] = Math.max(num(t[kind][ck]), Date.now());
    saveTomb(t);
    onLocalChange('custom-delete');
  }
  function onAuthChanged() {
    const id = currentIdentity();
    if (!id) {
      status = 'local'; lastError = '';
      if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
      paintStatus();
      return;
    }
    status = 'idle';
    paintStatus();
    schedulePush(30);
  }
  function onLocalReset() { /* リセットは同期しない（クラウドの進捗は消さない） */ }

  /* ---------- 入出力デバッグ用 ---------- */
  async function deleteRemote() {
    const id = currentIdentity();
    if (!id) return false;
    const k = await profileKeyFor(id);
    return await RankingCloud.deleteSyncData(id.roomId, k);
  }
  async function readRemote() {
    const id = currentIdentity();
    if (!id) return null;
    const k = await profileKeyFor(id);
    return await RankingCloud.readSyncData(id.roomId, k);
  }

  /* ---------- 起動 ---------- */
  function init() {
    paintStatus();
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && currentIdentity()) syncNow({ reason: 'visible' });
    });
    window.addEventListener('online', function () { if (currentIdentity()) syncNow({ reason: 'online' }); });
    window.addEventListener('offline', function () { if (currentIdentity()) { status = 'offline'; paintStatus(); } });
    window.addEventListener('focus', function () {
      if (!currentIdentity()) return;
      const m = loadMeta();
      if (Date.now() - (m.lastSync || 0) > 8000) syncNow({ reason: 'focus' });
    });
    document.addEventListener('click', function (e) {
      const b = e.target && e.target.closest ? e.target.closest('#tbSyncBtn') : null;
      if (!b) return;
      e.preventDefault();
      manualSyncToast();
    });
    setInterval(function () {
      if (document.visibilityState !== 'visible') return;
      if (!currentIdentity() || status === 'syncing') return;
      const m = loadMeta();
      if (Date.now() - (m.lastSync || 0) < POLL_MS - 15000) return;
      syncNow({ reason: 'poll' });
    }, POLL_MS);
    if (currentIdentity()) setTimeout(function () { syncNow({ reason: 'boot' }); }, 120);
    else { status = 'local'; paintStatus(); }
  }

  window.CloudSync = {
    syncNow: syncNow,
    manualSync: manualSyncToast,
    schedulePush: schedulePush,
    onLocalChange: onLocalChange,
    onCustomDelete: onCustomDelete,
    onAuthChanged: onAuthChanged,
    onLocalReset: onLocalReset,
    paintStatus: paintStatus,
    status: statusView,
    meta: loadMeta,
    keys: async function () {
      const id = currentIdentity();
      if (!id) return null;
      return { roomId: id.roomId, profileKey: await profileKeyFor(id), nickname: id.nickname };
    },
    _deleteRemote: deleteRemote,
    _readRemote: readRemote,
    _mergePayloads: mergePayloads,
    _mergeState: mergeState,
    _mergeSrs: mergeSrs,
    _mergeCustomList: mergeCustomList,
    _contentOf: contentOf,
    _parseRemote: parseRemote,
    _buildLocalSnapshot: buildLocalSnapshot,
    _applyPayload: applyPayload,
    _normKey: normKey,
    _profileKeyFor: profileKeyFor,
    _currentIdentity: currentIdentity
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
