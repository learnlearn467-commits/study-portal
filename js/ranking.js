/* ============================================================
   ranking.js — 🏆 ランキング・みんな（合い言葉制・ニックネーム）
   ------------------------------------------------------------
   ・合い言葉（4〜24文字）を正規化 → SHA-256 → roomId にして、
     rooms/{roomId}/members/{匿名uid} に「ニックネーム・絵文字・
     学習の集計数字・最終学習日時」だけを保存する。
   ・送るのは学習の集計だけ。メールアドレス・端末情報・個人情報は送らない。
   ・クラウドにつながらないとき（オフライン / file://）は
     ローカル専用モードで自分の記録だけ表示し、エラーで落ちない。
   ・既存の localStorage（esp_state_v1）やクイズ機能は変更しない。
     ランキング設定は別キー（esp_ranking_v1）に保存する。
   ============================================================ */
(function () {
  'use strict';

  const KEY = 'esp_ranking_v1';
  const EMOJIS = ['🐣', '🦉', '🐱', '🐶', '🐼', '🦊', '🐙', '🌟', '🍙', '📚'];
  /* Firestore の subjects マップは既存5教科のみ許可されている（firestore.rules）。
     world（世界史・歴史総合）などの新教科は total / correct / streak / accuracy には APP 側で自動合算されるが、
     ここに追加すると permission-denied でランキング同期が壊れるので追加しないこと。 */
  const SUBJECTS = [
    { id: 'idioms', label: 'イディオム', icon: '📘' },
    { id: 'grammar', label: '文法', icon: '🧩' },
    { id: 'leap', statId: 'bonbon', label: 'ぼんぼん', icon: '🎈' },
    { id: 'syntax', label: '統語論', icon: '🌳' },
    { id: 'kobun', label: '古文', icon: '📜' }
  ];
  const TABS = [
    { id: 'total', label: '総回答数', icon: '📚' },
    { id: 'weekly', label: '今週', icon: '📅' },
    { id: 'streak', label: '連続日数', icon: '🔥' },
    { id: 'accuracy', label: '正答率', icon: '🎯' },
    { id: 'subjects', label: '教科別', icon: '🧩' }
  ];
  const ACCURACY_MIN = 10;

  /* ---------- ランキング設定（別キー） ---------- */
  function defaultR() {
    return { v: 1, nickname: '', emoji: EMOJIS[0], rooms: [], activeRoom: null, lastSync: 0, lastError: '' };
  }
  let R = defaultR();

  function loadR() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        R = Object.assign(defaultR(), s);
        R.rooms = Array.isArray(s.rooms) ? s.rooms.filter(r => r && typeof r.id === 'string' && /^[a-f0-9]{64}$/.test(r.id) && typeof r.code === 'string') : [];
        if (!R.activeRoom || !R.rooms.some(r => r.id === R.activeRoom)) R.activeRoom = R.rooms.length ? R.rooms[0].id : null;
        if (!R.emoji || EMOJIS.indexOf(R.emoji) < 0) R.emoji = EMOJIS[0];
        if (typeof R.nickname !== 'string') R.nickname = '';
        if (typeof R.lastSync !== 'number') R.lastSync = 0;
        if (typeof R.lastError !== 'string') R.lastError = '';
      }
    } catch (e) { R = defaultR(); }
    return R;
  }
  function saveR() {
    try { localStorage.setItem(KEY, JSON.stringify(R)); } catch (e) { /* storage full or blocked */ }
  }

  /* ---------- ビュー状態・同期状態 ---------- */
  const view = {
    tab: 'total', subject: 'idioms', panel: null,
    jNick: '', jEmoji: null, jCode: '',
    nick: null, emoji: null, nCode: ''
  };
  let syncState = { status: 'idle', msg: '' };
  function setSync(status, msg) { syncState.status = status; syncState.msg = msg || ''; }

  let members = [];       // クラウドから取得したメンバー配列（最新）
  let fetching = false;
  let syncing = false;
  let autoRefresh = false;
  let lastMain = null;
  let syncTimer = null;

  /* ---------- 合い言葉の正規化・検証 ---------- */
  function normalizeCode(raw) {
    let s = String(raw == null ? '' : raw);
    try { s = s.normalize('NFKC'); } catch (e) { /* ignore */ }
    return s.trim().toLowerCase().replace(/\s+/g, '');
  }
  function isValidCode(n) {
    if (!n) return false;
    const len = Array.from(n).length;
    if (len < 4 || len > 24) return false;
    try { return /^[\p{L}\p{N}_-]+$/u.test(n); }
    catch (e) { return /^[0-9a-zぁ-んァ-ヶー一-龥_-]+$/.test(n); }
  }
  function activeRoom() {
    if (!R.rooms.length) return null;
    return R.rooms.find(r => r.id === R.activeRoom) || R.rooms[0];
  }

  /* ---------- 学習状態（esp_state_v1）から集計だけを読む ---------- */
  function num(v) { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; }
  function weekStartStr() {
    const d = new Date();
    const day = (d.getDay() + 6) % 7; // 月曜=0
    const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
    return APP.todayStr(m);
  }
  function weeklyCount() {
    try {
      const st = APP.state(); const ws = weekStartStr(); let n = 0;
      Object.keys(st.daily || {}).forEach(k => { if (k >= ws) n += num(st.daily[k] && st.daily[k].answered); });
      return n;
    } catch (e) { return 0; }
  }
  function currentStreak() {
    try {
      const st = APP.state();
      const today = APP.todayStr();
      const yest = APP.todayStr(new Date(Date.now() - 86400000));
      if (st.streak && (st.streak.last === today || st.streak.last === yest)) return num(st.streak.count);
      return 0;
    } catch (e) { return 0; }
  }
  function buildPayload() {
    const now = Date.now();
    let total = 0, correct = 0;
    try { total = num(APP.totalAnswered()); correct = num(APP.totalCorrect()); } catch (e) { }
    if (correct > total) correct = total;
    const subjects = {};
    SUBJECTS.forEach(s => {
      let a = 0, c = 0;
      try { const ss = APP.subjectStats(s.statId || s.id) || {}; a = num(ss.answered); c = num(ss.correct); } catch (e) { }
      if (c > a) c = a;
      subjects[s.id] = { answered: a, correct: c };
    });
    const nickArr = Array.from(String(R.nickname || '').trim()).slice(0, 20);
    const nick = nickArr.join('') || '名無し';
    const emoji = String(R.emoji || EMOJIS[0]).slice(0, 8) || EMOJIS[0];
    return {
      nickname: nick,
      emoji: emoji,
      total: total,
      correct: correct,
      weekly: num(weeklyCount()),
      weekKey: weekStartStr(),
      streak: num(currentStreak()),
      lastActive: now,
      updatedAt: now,
      subjects: subjects
    };
  }

  /* ---------- クラウド同期 ---------- */
  function cloudAvailable() {
    try { return !!(window.RankingCloud && RankingCloud.available()); } catch (e) { return false; }
  }
  function myCloudId() {
    try { return (window.RankingCloud && RankingCloud.currentUid && RankingCloud.currentUid()) || null; } catch (e) { return null; }
  }

  function scheduleSync(delay) {
    if (!activeRoom()) return;
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      syncNow().then(() => { renderIfRanking(); }).catch(() => { });
    }, delay == null ? 2500 : delay);
  }

  async function syncNow() {
    const room = activeRoom();
    if (!room) return false;
    if (syncing) return false;
    syncing = true;
    setSync('syncing', '同期中…'); renderIfRanking();
    let ok = false;
    try {
      await RankingCloud.saveMember(room.id, buildPayload());
      R.lastSync = Date.now(); R.lastError = ''; saveR();
      try { members = await RankingCloud.listMembers(room.id); } catch (e2) { /* 一覧は前回のままでもOK */ }
      setSync('ok', ''); ok = true;
    } catch (e) {
      R.lastError = String((e && e.message) || e); saveR();
      setSync('error', '');
    }
    syncing = false;
    return ok;
  }

  async function reloadActiveRoom() {
    const room = activeRoom();
    if (!room) { members = []; setSync('idle', ''); return; }
    if (fetching) return;
    fetching = true;
    setSync('syncing', '読み込み中…'); renderIfRanking();
    try {
      await RankingCloud.saveMember(room.id, buildPayload());
      R.lastSync = Date.now(); R.lastError = '';
      members = await RankingCloud.listMembers(room.id);
      setSync('ok', '');
    } catch (e) {
      R.lastError = String((e && e.message) || e); saveR();
      setSync('error', '');
    }
    fetching = false;
    renderIfRanking();
  }

  /* ---------- 参加・切替・退室・コピー ---------- */
  async function joinRoom(rawCode) {
    const trimmed = String(rawCode == null ? '' : rawCode).trim();
    const norm = normalizeCode(trimmed);
    if (!isValidCode(norm)) return { ok: false, error: '合い言葉は4〜24文字で入力してください（英数字・ひらがな・漢字OK）' };
    let id;
    try { id = await RankingCloud.sha256Hex(norm); }
    catch (e) { return { ok: false, error: '合い言葉の処理に失敗しました' }; }
    let room = R.rooms.find(r => r.id === id);
    const isNew = !room;
    if (!room) { room = { code: trimmed, id: id, joinedAt: Date.now() }; R.rooms.push(room); }
    else { room.code = trimmed; }
    R.activeRoom = id;
    saveR();
    return { ok: true, room: room, isNew: isNew };
  }

  /* ログイン画面（合い言葉＋ニックネーム）から呼ぶ用：ルーム参加＋プロフィール設定を一括で。
     クラウド同期はバックグラウンドで行い、オフラインでもログイン自体は成功させる。 */
  async function enterRoom(rawCode, rawNickname) {
    const nickVal = String(rawNickname == null ? '' : rawNickname).trim();
    if (!nickVal) return { ok: false, error: 'ニックネームを入れてね' };
    if (Array.from(nickVal).length > 20) return { ok: false, error: 'ニックネームは20文字まで' };
    const res = await joinRoom(rawCode);
    if (!res.ok) return res;
    R.nickname = nickVal;
    if (!R.emoji || EMOJIS.indexOf(R.emoji) < 0) R.emoji = EMOJIS[0];
    saveR();
    try {
      if (cloudAvailable()) {
        syncNow().then(() => { renderIfRanking(); }).catch(() => { });
      }
    } catch (e) { /* オフラインでもログインは成功させる */ }
    return res;
  }

  async function leaveActiveRoom() {
    const room = activeRoom();
    if (!room) return;
    const err = document.getElementById('rkLeaveErr');
    const showErr = (m) => { if (err) { err.textContent = m; err.hidden = false; } UI.toast(m); };
    if (cloudAvailable() || (window.RankingCloud && RankingCloud.init)) {
      if (window.RankingCloud && RankingCloud.available()) {
        try { await RankingCloud.deleteMe(room.id); }
        catch (e) { showErr('クラウドのデータを削除できませんでした。通信環境を確認してもう一度試してね'); return; }
      }
    }
    R.rooms = R.rooms.filter(r => r.id !== room.id);
    R.activeRoom = R.rooms.length ? R.rooms[0].id : null;
    members = []; view.panel = null; saveR();
    UI.toast('退室して、クラウドのデータを削除しました');
    renderIfRanking();
    if (activeRoom()) reloadActiveRoom().catch(() => { });
  }

  function shareText(room) {
    let url = '';
    try {
      if (location.origin && location.origin !== 'null') url = location.origin + location.pathname + '#/ranking';
    } catch (e) { }
    if (!url) url = 'https://learnlearn467-commits.github.io/study-portal/#/ranking';
    return '🏆 Study Portal の「ランキング・みんな」に参加しよう！\n合い言葉（ルームコード）：「' + room.code + '」\n' + url + '\n（ニックネームと絵文字だけで参加できます）';
  }
  async function copyShare(room) {
    const text = shareText(room);
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); ok = true; }
    } catch (e) { ok = false; }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.left = '0'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.focus(); ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) { ok = false; }
    }
    UI.toast(ok ? '合い言葉をコピーしました（共有文つき）' : 'コピーできませんでした。合い言葉「' + room.code + '」を手動で共有してね');
  }

  /* ---------- 時刻表示・同期ステータス表示 ---------- */
  function fmtTime(ts) { const d = new Date(ts); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(x => String(x).padStart(2, '0')).join(':'); }
  function fmtDateTime(ts) { const d = new Date(ts); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function syncView() {
    const cloud = cloudAvailable();
    if (!cloud) return { cls: 'local', icon: '📴', text: 'ローカル専用モード', lastLine: 'クラウド未接続（この開き方では同期しません）' };
    if (syncState.status === 'syncing') return { cls: 'syncing', icon: '⏳', text: syncState.msg || '同期中…', lastLine: R.lastSync ? '最終同期 ' + fmtDateTime(R.lastSync) : '同期しています…' };
    if (syncState.status === 'ok') {
      if (R.lastError) return { cls: 'err', icon: '⚠️', text: 'オフライン（ローカル専用モード）', lastLine: 'クラウドに接続できません。自分の記録だけ表示中' };
      return { cls: 'ok', icon: '✅', text: '同期ずみ' + (R.lastSync ? ' ' + fmtTime(R.lastSync) : ''), lastLine: R.lastSync ? '最終同期 ' + fmtDateTime(R.lastSync) : '' };
    }
    if (syncState.status === 'error') return { cls: 'err', icon: '⚠️', text: 'オフライン（ローカル専用モード）', lastLine: 'クラウドに接続できません。自分の記録だけ表示中' };
    return { cls: '', icon: '💤', text: '未同期', lastLine: R.lastSync ? '最終同期 ' + fmtDateTime(R.lastSync) : 'まだ同期していません' };
  }

  /* ---------- ランキング計算 ---------- */
  function allDocs() {
    const my = buildPayload();
    const myId = myCloudId();
    const list = members.map(m => Object.assign({}, m));
    let selfId = myId || 'local-self';
    let hasSelf = list.some(d => d.id === selfId);
    if (!hasSelf) {
      list.push(Object.assign({ id: selfId, _local: true }, my));
    }
    return { list: list, selfId: selfId };
  }

  function metricOf(doc) {
    switch (view.tab) {
      case 'weekly': return num(doc.weekly);
      case 'streak': return num(doc.streak);
      case 'accuracy': {
        const t = num(doc.total);
        return t >= ACCURACY_MIN ? Math.round(num(doc.correct) / t * 100) : null;
      }
      case 'subjects': {
        const s = doc.subjects && doc.subjects[view.subject];
        return s ? num(s.answered) : 0;
      }
      default: return num(doc.total);
    }
  }

  function tabTitle() {
    if (view.tab === 'total') return '📚 総回答数ランキング';
    if (view.tab === 'weekly') return '📅 今週の回答数ランキング';
    if (view.tab === 'streak') return '🔥 連続学習日数ランキング';
    if (view.tab === 'accuracy') return '🎯 正答率ランキング（' + ACCURACY_MIN + '問以上が対象）';
    const s = SUBJECTS.find(x => x.id === view.subject) || SUBJECTS[0];
    return s.icon + ' 教科別：' + s.label + 'の回答数';
  }

  function valueHtml(item) {
    const d = item.doc, m = item.m;
    if (view.tab === 'accuracy') {
      if (m === null) {
        const t = num(d.total);
        return '<b>' + t + '</b><small>問</small><span class="rk-row-sub">あと' + Math.max(0, ACCURACY_MIN - t) + '問で順位対象</span>';
      }
      return '<b>' + m + '</b><small>%</small><span class="rk-row-sub">正解 ' + num(d.correct) + ' / ' + num(d.total) + '</span>';
    }
    if (view.tab === 'streak') return '<b>' + m + '</b><small>日</small>';
    if (view.tab === 'subjects') {
      const s = d.subjects && d.subjects[view.subject];
      const a = s ? num(s.answered) : 0, c = s ? num(s.correct) : 0;
      return '<b>' + m + '</b><small>問</small>' + (a ? '<span class="rk-row-sub">正答率 ' + Math.round(c / a * 100) + '%</span>' : '');
    }
    return '<b>' + m + '</b><small>問</small>';
  }

  function rowHtml(item, selfId) {
    const d = item.doc;
    const medal = item.rank === null ? '—' : item.rank === 1 ? '🥇' : item.rank === 2 ? '🥈' : item.rank === 3 ? '🥉' : String(item.rank);
    const isSelf = d.id === selfId;
    const cls = ['rk-row', isSelf ? 'self' : '', item.rank <= 3 ? 'top top-' + item.rank : '', item.rank === null ? 'dim' : ''].filter(Boolean).join(' ');
    return '<div class="' + cls + '">' +
      '<span class="rk-rank" aria-label="' + (item.rank === null ? '順位対象外' : item.rank + '位') + '">' + medal + '</span>' +
      '<span class="rk-row-emoji" aria-hidden="true">' + UI.esc(d.emoji || '🙂') + '</span>' +
      '<span class="rk-row-name">' + UI.esc(d.nickname || '名無し') +
      (isSelf ? '<span class="rk-you">あなた</span>' : '') +
      (d._local && isSelf ? '<span class="rk-local-tag">端末内</span>' : '') +
      '</span>' +
      '<span class="rk-row-val">' + valueHtml(item) + '</span>' +
      '</div>';
  }

  function boardRowsHtml(selfId) {
    const docs = allDocs().list;
    const scored = docs.map(d => ({ doc: d, m: metricOf(d) }));
    const ranked = scored.filter(x => x.m !== null).sort((a, b) => b.m - a.m || num(b.doc.total) - num(a.doc.total) || String(a.doc.nickname || '').localeCompare(String(b.doc.nickname || ''), 'ja'));
    const unranked = scored.filter(x => x.m === null).sort((a, b) => num(b.doc.total) - num(a.doc.total));
    let prevM = null, prevRank = 0;
    ranked.forEach((item, i) => {
      if (prevM !== null && item.m === prevM) item.rank = prevRank;
      else { item.rank = i + 1; prevRank = item.rank; prevM = item.m; }
    });
    let html = '';
    if (ranked.length) html += ranked.map(it => rowHtml(it, selfId)).join('');
    if (unranked.length) {
      html += '<div class="rk-unranked-title">まだ順位対象外（' + ACCURACY_MIN + '問未満）</div>';
      html += unranked.map(it => rowHtml({ doc: it.doc, m: it.m, rank: null }, selfId)).join('');
    }
    if (!ranked.length && !unranked.length) html = '<div class="empty">まだ参加者がいません。合い言葉を友だちに共有しよう。</div>';
    if (ranked.length <= 1 && unranked.length === 0) {
      html += '<p class="small muted rk-alone">まだあなたひとりです。下の「合い言葉をコピー」で友だちを招待しよう。</p>';
    }
    return html;
  }

  /* ---------- 画面 HTML ---------- */
  function localNote() {
    if (cloudAvailable()) return '';
    return '<p class="small muted rk-local-note">📴 いまはクラウドに接続できない環境（オフライン / ローカルファイル）のため、<b>ローカル専用モード</b>で動きます。自分の記録は表示されますが、友人との共有は公開URL（https）で開いたときに使えます。</p>';
  }

  function joinHtml() {
    return '' +
      '<div class="page-head"><div>' +
      '<div class="kicker">RANKING</div>' +
      '<h1>🏆 ランキング・みんな</h1>' +
      '<p>合い言葉を共有した仲間と、学習の記録をゆるくくらべます。</p>' +
      '</div></div>' +
      '<div class="card rk-join">' +
      '<div class="rk-join-hero">' +
      '<div class="rk-join-ic" aria-hidden="true">🏆</div>' +
      '<div><b>ニックネームと合い言葉だけで参加</b>' +
      '<p class="small muted">送るのはニックネーム・絵文字・学習の集計数字（回答数・正答率・連続日数）だけ。メールアドレスや端末情報は送りません。</p></div>' +
      '</div>' +
      '<label class="field">ニックネーム（1〜20文字）' +
      '<input type="text" id="rkJoinNick" maxlength="20" placeholder="例：りょうた" value="' + UI.esc(view.jNick) + '" autocomplete="off">' +
      '</label>' +
      '<div class="field rk-emoji-field"><span>アイコン絵文字（1つ選択）</span>' +
      '<div class="chips rk-emoji-chips" id="rkJoinEmoji">' +
      EMOJIS.map(e => '<button type="button" class="chip rk-emoji-chip' + (view.jEmoji === e ? ' active' : '') + '" data-emoji="' + e + '" aria-pressed="' + (view.jEmoji === e) + '">' + e + '</button>').join('') +
      '</div></div>' +
      '<label class="field">合い言葉（ルームコード）' +
      '<input type="text" id="rkJoinCode" maxlength="24" placeholder="例：べんきょう2027" value="' + UI.esc(view.jCode) + '" autocomplete="off" autocapitalize="off" spellcheck="false">' +
      '</label>' +
      '<p class="small muted rk-hint">4〜24文字。英数字・ひらがな・漢字OK（大文字・小文字、スペースは区別しません）。合い言葉は SHA-256 でハッシュ化してルームIDにするので、合い言葉を知っている人だけが参加できます。</p>' +
      '<div id="rkJoinErr" class="rk-err" role="alert" hidden></div>' +
      '<div class="btn-row mt12"><button class="btn primary big" id="rkJoinBtn" type="button">参加する</button></div>' +
      localNote() +
      '</div>';
  }

  function panelHtml(room) {
    if (view.panel === 'profile') {
      const curEmoji = view.emoji || R.emoji;
      return '<div class="rk-panel">' +
        '<div class="rk-panel-title">✏️ プロフィール編集</div>' +
        '<label class="field">ニックネーム（1〜20文字）' +
        '<input type="text" id="rkEditNick" maxlength="20" value="' + UI.esc(view.nick != null ? view.nick : R.nickname) + '" autocomplete="off">' +
        '</label>' +
        '<div class="field rk-emoji-field"><span>アイコン絵文字</span>' +
        '<div class="chips rk-emoji-chips" id="rkEditEmoji">' +
        EMOJIS.map(e => '<button type="button" class="chip rk-emoji-chip' + (curEmoji === e ? ' active' : '') + '" data-emoji="' + e + '" aria-pressed="' + (curEmoji === e) + '">' + e + '</button>').join('') +
        '</div></div>' +
        '<div class="btn-row mt8"><button class="btn primary small" id="rkProfileSave" type="button">保存して同期</button>' +
        '<button class="btn small" id="rkPanelClose" type="button">キャンセル</button></div>' +
        '</div>';
    }
    if (view.panel === 'rooms') {
      return '<div class="rk-panel">' +
        '<div class="rk-panel-title">🔁 ルーム切替（参加中の合い言葉）</div>' +
        (R.rooms.length > 1
          ? '<div class="chips">' + R.rooms.map(r => '<button type="button" class="chip rk-room-chip' + (r.id === room.id ? ' active' : '') + '" data-room="' + r.id + '">' + (r.id === room.id ? '✅ ' : '') + '「' + UI.esc(r.code) + '」</button>').join('') + '</div>'
          : '<p class="small muted">参加中のルームはこの1つだけです。</p>') +
        '<label class="field" style="margin-top:var(--sp-3)">別の合い言葉で参加' +
        '<input type="text" id="rkNewCode" maxlength="24" placeholder="合い言葉を入力" value="' + UI.esc(view.nCode) + '" autocomplete="off" autocapitalize="off" spellcheck="false">' +
        '</label>' +
        '<div class="btn-row mt8"><button class="btn primary small" id="rkAddRoomBtn" type="button">この合い言葉に参加</button>' +
        '<button class="btn small" id="rkPanelClose" type="button">閉じる</button></div>' +
        '<div class="rk-err" id="rkRoomErr" role="alert" hidden></div>' +
        '<p class="small muted mt8">※ ルームを切り替えても、それぞれのルームでのあなたの記録は残ります。</p>' +
        '</div>';
    }
    if (view.panel === 'leave') {
      return '<div class="rk-panel rk-panel-danger">' +
        '<div class="rk-panel-title">🚪 退室してデータを削除</div>' +
        '<p class="small">合い言葉「' + UI.esc(room.code) + '」から退室すると、クラウド上のあなたの記録（ニックネーム・絵文字・集計数字）を削除します。この端末の学習記録（localStorage）は消えません。</p>' +
        '<div class="btn-row mt8"><button class="btn danger small" id="rkLeaveConfirm" type="button">退室してクラウドのデータを削除</button>' +
        '<button class="btn small" id="rkPanelClose" type="button">キャンセル</button></div>' +
        '<div class="rk-err" id="rkLeaveErr" role="alert" hidden></div>' +
        '</div>';
    }
    return '';
  }

  function boardHtml(room) {
    const my = buildPayload();
    const sv = syncView();
    const docs = allDocs();
    return '' +
      '<div class="page-head"><div>' +
      '<div class="kicker">RANKING</div>' +
      '<h1>🏆 ランキング・みんな</h1>' +
      '<p>合い言葉「' + UI.esc(room.code) + '」のメンバーと学習の記録をくらべています。</p>' +
      '</div></div>' +

      '<div class="card rk-room">' +
      '<div class="rk-room-top">' +
      '<div><span class="rk-room-kicker">参加中の合い言葉</span>' +
      '<div class="rk-room-code">「' + UI.esc(room.code) + '」</div></div>' +
      '<span class="rk-sync ' + sv.cls + '" id="rkSyncState">' + sv.icon + ' ' + UI.esc(sv.text) + '</span>' +
      '</div>' +
      '<div class="rk-room-actions">' +
      '<button class="btn small primary" id="rkCopyBtn" type="button">📋 合い言葉をコピー</button>' +
      '<button class="btn small" id="rkSyncBtn" type="button">🔄 今すぐ同期</button>' +
      '<button class="btn small" id="rkProfileBtn" type="button">✏️ プロフィール</button>' +
      '<button class="btn small" id="rkRoomsBtn" type="button">🔁 ルーム切替</button>' +
      '<button class="btn small danger" id="rkLeaveBtn" type="button">🚪 退室</button>' +
      '</div>' +
      panelHtml(room) +
      localNote() +
      '</div>' +

      '<div class="rk-me">' +
      '<div class="rk-me-head">' +
      '<span class="rk-emoji-lg" aria-hidden="true">' + UI.esc(R.emoji) + '</span>' +
      '<b>' + UI.esc(R.nickname || '名無し') + '</b>' +
      '<span class="rk-me-tag">あなた</span>' +
      '<span class="small muted rk-me-sub">' + UI.esc(sv.lastLine) + '</span>' +
      '</div>' +
      '<div class="rk-me-grid">' +
      '<span class="rk-me-cell"><b>' + my.total + '</b><small>総回答数</small></span>' +
      '<span class="rk-me-cell"><b>' + my.weekly + '</b><small>今週の回答</small></span>' +
      '<span class="rk-me-cell"><b>🔥 ' + my.streak + '</b><small>連続日数</small></span>' +
      '<span class="rk-me-cell"><b>' + (my.total ? Math.round(my.correct / my.total * 100) + '%' : '—') + '</b><small>正答率</small></span>' +
      '</div>' +
      '</div>' +

      '<div class="rk-tabs seg" role="tablist" aria-label="ランキングの種類">' +
      TABS.map(t => '<button type="button" class="' + (view.tab === t.id ? 'active' : '') + '" data-tab="' + t.id + '" role="tab" aria-selected="' + (view.tab === t.id) + '">' + t.icon + ' ' + t.label + '</button>').join('') +
      '</div>' +
      (view.tab === 'subjects'
        ? '<div class="chips rk-subj-chips">' + SUBJECTS.map(s => '<button type="button" class="chip' + (view.subject === s.id ? ' active' : '') + '" data-subject="' + s.id + '">' + s.icon + ' ' + s.label + '</button>').join('') + '</div>'
        : '') +

      '<div class="card rk-board">' +
      '<div class="rk-board-head">' +
      '<b>' + UI.esc(tabTitle()) + '</b>' +
      '<span class="small muted">参加者 ' + docs.list.length + ' 人' + (view.tab === 'accuracy' ? ' ・ ' + ACCURACY_MIN + '問以上が順位対象' : '') + '</span>' +
      '</div>' +
      boardRowsHtml(docs.selfId) +
      '</div>' +
      '<p class="small muted rk-note">※ 順位はこのページを開いた時点のデータです。「今すぐ同期」やクイズ回答後の自動同期で更新されます。合い言葉とニックネーム・学習の集計だけをクラウドに送り、メールアドレスや端末情報は送りません。</p>';
  }

  /* ---------- イベント ---------- */
  function toggleEmojiChips(root, selected) {
    UI.qsa('.rk-emoji-chip', root).forEach(x => {
      const on = x.dataset.emoji === selected;
      x.classList.toggle('active', on);
      x.setAttribute('aria-pressed', String(on));
    });
  }

  function bindJoin(main) {
    const nick = UI.qs('#rkJoinNick', main), code = UI.qs('#rkJoinCode', main), err = UI.qs('#rkJoinErr', main), btn = UI.qs('#rkJoinBtn', main);
    if (nick) nick.addEventListener('input', () => { view.jNick = nick.value; });
    if (code) code.addEventListener('input', () => { view.jCode = code.value; });
    const emojiWrap = UI.qs('#rkJoinEmoji', main);
    if (emojiWrap) emojiWrap.addEventListener('click', (e) => {
      const chip = e.target.closest ? e.target.closest('.rk-emoji-chip') : null;
      if (!chip) return;
      view.jEmoji = chip.dataset.emoji;
      toggleEmojiChips(emojiWrap, view.jEmoji);
    });
    const submit = async () => {
      const nickVal = String((nick && nick.value) || '').trim();
      const codeVal = String((code && code.value) || '').trim();
      const showErr = (m) => { if (err) { err.textContent = m; err.hidden = false; } UI.toast(m); };
      if (!nickVal) return showErr('ニックネームを入れてね');
      if (Array.from(nickVal).length > 20) return showErr('ニックネームは20文字まで');
      if (btn) { btn.disabled = true; btn.textContent = '参加しています…'; }
      const r = await joinRoom(codeVal);
      if (!r.ok) {
        if (btn) { btn.disabled = false; btn.textContent = '参加する'; }
        return showErr(r.error);
      }
      R.nickname = nickVal;
      R.emoji = view.jEmoji || EMOJIS[0];
      saveR();
      view.jNick = ''; view.jCode = ''; view.jEmoji = null; view.panel = null;
      UI.toast('参加しました！同期しています…');
      view.tab = view.tab || 'total';
      renderIfRanking();
      await syncNow();
      renderIfRanking();
    };
    if (btn) btn.addEventListener('click', submit);
    if (nick) nick.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    if (code) code.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  }

  function bindBoard(main, room) {
    // タブ切替
    UI.qsa('.rk-tabs [data-tab]', main).forEach(b => b.addEventListener('click', () => { view.tab = b.dataset.tab; paint(main); }));
    // 教科別チップ
    UI.qsa('.rk-subj-chips [data-subject]', main).forEach(b => b.addEventListener('click', () => { view.subject = b.dataset.subject; paint(main); }));

    const copyBtn = UI.qs('#rkCopyBtn', main);
    if (copyBtn) copyBtn.addEventListener('click', () => { copyShare(room); });

    const syncBtn = UI.qs('#rkSyncBtn', main);
    if (syncBtn) syncBtn.addEventListener('click', async () => {
      syncBtn.disabled = true;
      const ok = await syncNow();
      paint(main);
      UI.toast(ok ? '同期しました' : 'クラウドに接続できませんでした（ローカル専用モード）');
    });

    const profileBtn = UI.qs('#rkProfileBtn', main);
    if (profileBtn) profileBtn.addEventListener('click', () => {
      view.panel = view.panel === 'profile' ? null : 'profile';
      view.nick = R.nickname; view.emoji = R.emoji;
      paint(main);
    });
    const roomsBtn = UI.qs('#rkRoomsBtn', main);
    if (roomsBtn) roomsBtn.addEventListener('click', () => {
      view.panel = view.panel === 'rooms' ? null : 'rooms';
      view.nCode = '';
      paint(main);
    });
    const leaveBtn = UI.qs('#rkLeaveBtn', main);
    if (leaveBtn) leaveBtn.addEventListener('click', () => { view.panel = view.panel === 'leave' ? null : 'leave'; paint(main); });
    UI.qsa('#rkPanelClose', main).forEach(b => b.addEventListener('click', () => { view.panel = null; paint(main); }));

    // プロフィール編集
    const editNick = UI.qs('#rkEditNick', main);
    if (editNick) editNick.addEventListener('input', () => { view.nick = editNick.value; });
    const editEmojiWrap = UI.qs('#rkEditEmoji', main);
    if (editEmojiWrap) editEmojiWrap.addEventListener('click', (e) => {
      const chip = e.target.closest ? e.target.closest('.rk-emoji-chip') : null;
      if (!chip) return;
      view.emoji = chip.dataset.emoji;
      toggleEmojiChips(editEmojiWrap, view.emoji);
    });
    const saveBtn = UI.qs('#rkProfileSave', main);
    if (saveBtn) saveBtn.addEventListener('click', async () => {
      const nickRaw = String((editNick && editNick.value) || '').trim();
      if (!nickRaw) { UI.toast('ニックネームを入れてね'); return; }
      if (Array.from(nickRaw).length > 20) { UI.toast('ニックネームは20文字まで'); return; }
      R.nickname = nickRaw;
      R.emoji = view.emoji || R.emoji;
      view.panel = null; view.nick = null; view.emoji = null;
      saveR(); paint(main);
      const ok = await syncNow();
      paint(main);
      UI.toast(ok ? 'プロフィールを保存して同期しました' : '保存しました（クラウド未接続：ローカル専用モード）');
    });

    // ルーム切替
    UI.qsa('.rk-room-chip[data-room]', main).forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.room;
      if (id === room.id) return;
      R.activeRoom = id; saveR();
      members = []; view.panel = null;
      UI.toast('ルームを切り替えました');
      paint(main);
      await reloadActiveRoom();
    }));
    const newCode = UI.qs('#rkNewCode', main);
    if (newCode) newCode.addEventListener('input', () => { view.nCode = newCode.value; });
    const addRoomBtn = UI.qs('#rkAddRoomBtn', main);
    if (addRoomBtn) addRoomBtn.addEventListener('click', async () => {
      const errBox = UI.qs('#rkRoomErr', main);
      const r = await joinRoom((newCode && newCode.value) || '');
      if (!r.ok) { if (errBox) { errBox.textContent = r.error; errBox.hidden = false; } UI.toast(r.error); return; }
      view.nCode = ''; view.panel = null;
      UI.toast('「' + r.room.code + '」に参加しました');
      paint(main);
      await syncNow();
      paint(main);
    });

    // 退室
    const leaveConfirm = UI.qs('#rkLeaveConfirm', main);
    if (leaveConfirm) leaveConfirm.addEventListener('click', async () => {
      leaveConfirm.disabled = true;
      await leaveActiveRoom();
    });
  }

  function paint(main) {
    if (!main) return;
    const room = activeRoom();
    if (!room) { main.innerHTML = joinHtml(); bindJoin(main); return; }
    main.innerHTML = boardHtml(room);
    bindBoard(main, room);
  }

  function isOnRanking() { return /^#\/ranking(?:[?/]|$)/.test(location.hash || ''); }
  function renderIfRanking() {
    if (!isOnRanking()) return;
    const main = lastMain || document.getElementById('main');
    if (main) paint(main);
  }

  /* ---------- ルーターから呼ばれるエントリ ---------- */
  function renderRanking(main, query) {
    lastMain = main || document.getElementById('main');
    autoRefresh = true;
    paint(lastMain);
    if (activeRoom() && autoRefresh && !fetching) {
      autoRefresh = false;
      reloadActiveRoom().catch(() => { });
    }
  }

  /* ---------- クイズ等の回答ごとに自動同期（デバウンス） ---------- */
  function hookRecordAnswer() {
    if (!window.APP || typeof APP.recordAnswer !== 'function' || APP.recordAnswer._rkHooked) return;
    const orig = APP.recordAnswer;
    const wrapped = function () {
      const res = orig.apply(this, arguments);
      try { scheduleSync(2500); } catch (e) { /* ignore */ }
      return res;
    };
    wrapped._rkHooked = true;
    APP.recordAnswer = wrapped;
  }

  loadR();
  hookRecordAnswer();
  if (!(window.APP && APP.recordAnswer && APP.recordAnswer._rkHooked)) {
    document.addEventListener('DOMContentLoaded', hookRecordAnswer);
  }

  window.renderRanking = renderRanking;
  window.RankingUI = {
    activeRoom: activeRoom,
    state: () => R,
    resetView: () => { view.panel = null; },
    normalizeCode: normalizeCode,
    isValidCode: isValidCode,
    enterRoom: enterRoom,
    shareText: shareText,
    _syncNow: syncNow,
    _reload: reloadActiveRoom,
    _buildPayload: buildPayload,
    _view: view
  };
})();
