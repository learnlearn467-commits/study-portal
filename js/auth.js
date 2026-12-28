/* ============================================================
   auth.js — 起動時のログイン画面（合い言葉＋ニックネーム・登録不要）
   ------------------------------------------------------------
   ・未ログインならフルスクリーンのゲートを表示（ダークネイビー×ティール）
   ・合い言葉は ranking.js と同じ正規化＋SHA-256 でルームIDになる。
     コードに固定の合い言葉は持たず、同じ合い言葉を入れた人同士が同じ部屋に入る。
   ・ログイン状態は esp_auth_v1 に保存し、esp_ranking_v1 のルーム・ニックネームと連携。
   ・既存の esp_ranking_v1 にルーム＋ニックネームがある人は自動ログイン（記録は壊さない）。
   ・Firebase に接続できないときもローカル利用は可能（enterRoom は同期を裏で行う）。
   ・ログアウトしても学習記録（esp_state_v1）は消さない。同じ端末で再開できる。
   ============================================================ */
(function () {
  'use strict';

  const AKEY = 'esp_auth_v1';
  const RKEY = 'esp_ranking_v1';
  let loggedIn = false;
  let gateEl = null;
  let pending = false;
  let prevTitle = '';

  function esc(s) { return (window.UI && UI.esc) ? UI.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  function loadAuth() {
    try {
      const raw = localStorage.getItem(AKEY);
      if (!raw) return null;
      const o = JSON.parse(raw);
      return (o && typeof o === 'object') ? o : null;
    } catch (e) { return null; }
  }
  function saveAuth(o) { try { localStorage.setItem(AKEY, JSON.stringify(o)); } catch (e) { /* ignore */ } }
  function loadRankingRaw() {
    try {
      const raw = localStorage.getItem(RKEY);
      if (!raw) return null;
      const o = JSON.parse(raw);
      return (o && typeof o === 'object') ? o : null;
    } catch (e) { return null; }
  }

  function rankingState() {
    try { return (window.RankingUI && typeof RankingUI.state === 'function') ? RankingUI.state() : null; }
    catch (e) { return null; }
  }
  function currentRoom() {
    try { return (window.RankingUI && typeof RankingUI.activeRoom === 'function') ? RankingUI.activeRoom() : null; }
    catch (e) { return null; }
  }
  function normCode(c) {
    try { if (window.RankingUI && RankingUI.normalizeCode) return RankingUI.normalizeCode(c); } catch (e) { /* ignore */ }
    return String(c == null ? '' : c).trim().toLowerCase().replace(/\s+/g, '');
  }
  function validCode(c) {
    try { if (window.RankingUI && RankingUI.isValidCode) return RankingUI.isValidCode(c); } catch (e) { /* ignore */ }
    return !!c;
  }

  function prefillFromStore() {
    const auth = loadAuth() || {};
    const R = rankingState() || {};
    const room = currentRoom();
    const raw = loadRankingRaw() || {};
    let pass = auth.passphrase || auth.pass || auth.lastPassphrase || '';
    let nick = auth.nickname || auth.lastNickname || R.nickname || raw.nickname || '';
    if (!pass && room && room.code) pass = room.code;
    if (!pass && raw.passphrase) pass = raw.passphrase;
    if (!pass && raw.code && typeof raw.code === 'string') pass = raw.code;
    return { passphrase: String(pass || '').trim(), nickname: String(nick || '').trim() };
  }

  function setBackgroundInert(on) {
    ['.topbar', '#main', '.footer'].forEach(function (sel) {
      const el = document.querySelector(sel);
      if (!el) return;
      try {
        if (on) { el.setAttribute('inert', ''); el.setAttribute('aria-hidden', 'true'); }
        else { el.removeAttribute('inert'); el.removeAttribute('aria-hidden'); }
      } catch (e) { /* ignore */ }
    });
  }

  function gateHtml(pre) {
    const pv = esc(pre.passphrase || '');
    const nv = esc(pre.nickname || '');
    return `
    <div id="loginGate" class="login-gate" role="dialog" aria-modal="true" aria-labelledby="lgTitle">
      <div class="lg-bg" aria-hidden="true">
        <span class="lg-orb a"></span>
        <span class="lg-orb b"></span>
        <span class="lg-orb c"></span>
        <span class="lg-grid"></span>
      </div>
      <div class="lg-card">
        <div class="lg-brand">
          <span class="lg-logo" aria-hidden="true">S</span>
          <span class="lg-brand-tx"><strong>Study Portal</strong><small>涼太の学習ポータル</small></span>
        </div>
        <div class="lg-kicker">WELCOME</div>
        <h1 id="lgTitle" class="lg-title">合い言葉とニックネームで<br><span>学習をはじめよう</span></h1>
        <p class="lg-desc">同じ合い言葉を入れた人同士が、同じランキングの部屋に集まります。登録は不要。この端末の学習記録もそのまま引き継がれます。</p>
        <form id="lgForm" class="lg-form" novalidate autocomplete="off">
          <label class="lg-field" for="lgPass">
            <span class="lg-label"><span class="lg-ic" aria-hidden="true">🔑</span>合い言葉<small>4〜24文字</small></span>
            <input id="lgPass" name="passphrase" type="text" maxlength="24" placeholder="例：ryota2027" value="${pv}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" required>
          </label>
          <label class="lg-field" for="lgNick">
            <span class="lg-label"><span class="lg-ic" aria-hidden="true">👤</span>ニックネーム<small>1〜20文字</small></span>
            <input id="lgNick" name="nickname" type="text" maxlength="20" placeholder="例：りょうた" value="${nv}" autocomplete="off" required>
          </label>
          <div id="lgErr" class="lg-err" role="alert" hidden></div>
          <button id="lgSubmit" class="lg-submit" type="submit">
            <span class="lg-submit-tx">学習をはじめる</span><span class="lg-submit-arrow" aria-hidden="true">→</span>
          </button>
        </form>
        <p class="lg-foot">🔒 合い言葉はこの端末にだけ保存されます。クラウドには合い言葉から作ったルームIDだけが送られ、学習の進捗はこの端末（localStorage）に残ります。</p>
      </div>
    </div>`;
  }

  function showGate(pre) {
    if (gateEl && document.body.contains(gateEl)) return;
    if (!document.body.classList.contains('login-locked')) prevTitle = document.title;
    document.body.classList.add('login-locked');
    setBackgroundInert(true);
    document.body.insertAdjacentHTML('beforeend', gateHtml(pre || {}));
    gateEl = document.getElementById('loginGate');
    const lb = document.getElementById('logoutBtn');
    if (lb) lb.hidden = true;
    document.title = 'ログイン｜Study Portal';

    const form = document.getElementById('lgForm');
    const passInput = document.getElementById('lgPass');
    const nickInput = document.getElementById('lgNick');
    const errBox = document.getElementById('lgErr');
    const btn = document.getElementById('lgSubmit');
    const tx = btn ? btn.querySelector('.lg-submit-tx') : null;

    function showErr(msg, focusEl) {
      if (errBox) { errBox.textContent = msg; errBox.hidden = false; }
      if (gateEl) { gateEl.classList.remove('lg-shake'); void gateEl.offsetWidth; gateEl.classList.add('lg-shake'); }
      if (focusEl && focusEl.focus) { try { focusEl.focus({ preventScroll: true }); } catch (e) { try { focusEl.focus(); } catch (e2) { } } }
    }
    function hideErr() { if (errBox) { errBox.hidden = true; errBox.textContent = ''; } }
    function setBusy(b) {
      pending = b;
      if (btn) btn.disabled = b;
      if (tx) tx.textContent = b ? '入室しています…' : '学習をはじめる';
      if (passInput) passInput.disabled = b;
      if (nickInput) nickInput.disabled = b;
    }

    if (passInput) passInput.addEventListener('input', hideErr);
    if (nickInput) nickInput.addEventListener('input', hideErr);

    async function submit(ev) {
      if (ev) ev.preventDefault();
      if (pending) return;
      const pRaw = String((passInput && passInput.value) || '').trim();
      const nRaw = String((nickInput && nickInput.value) || '').trim();
      if (!pRaw) return showErr('合い言葉を入れてね', passInput);
      if (!validCode(normCode(pRaw))) return showErr('合い言葉は4〜24文字で入力してください（英数字・ひらがな・漢字OK）', passInput);
      if (!nRaw) return showErr('ニックネームを入れてね', nickInput);
      if (Array.from(nRaw).length > 20) return showErr('ニックネームは20文字まで', nickInput);
      hideErr();
      setBusy(true);
      try {
        let res = null;
        if (window.RankingUI && typeof RankingUI.enterRoom === 'function') {
          res = await RankingUI.enterRoom(pRaw, nRaw);
        } else {
          res = { ok: false, error: '入室機能が読み込まれていません' };
        }
        if (!res || !res.ok) {
          setBusy(false);
          return showErr((res && res.error) || '入室に失敗しました。もう一度試してね', null);
        }
        const room = res.room || {};
        const R = rankingState() || {};
        const authObj = {
          v: 1,
          loggedIn: true,
          passphrase: room.code || pRaw,
          roomId: room.id || '',
          nickname: R.nickname || nRaw,
          emoji: R.emoji || '',
          at: Date.now()
        };
        saveAuth(authObj);
        loggedIn = true;
        pending = false;
        hideGate();
        notifyCloudAuth();
        try { if (window.UI && UI.toast) UI.toast('ようこそ、' + authObj.nickname + 'さん！'); } catch (e) { /* ignore */ }
        /* ログイン後はホーム（全教科の達成率）へ */
        if (location.hash && location.hash !== '#/home' && location.hash !== '#/') {
          location.hash = '#/home';
        } else if (typeof window.PortalRoute === 'function') {
          try { window.PortalRoute(); } catch (e) { /* ignore */ }
        } else {
          location.hash = '#/home';
        }
      } catch (err) {
        setBusy(false);
        showErr('入室に失敗しました。通信環境などを確認してもう一度試してね', null);
      }
    }

    if (form) form.addEventListener('submit', submit);

    setTimeout(function () {
      if (!gateEl) return;
      const target = (!passInput || passInput.value) ? nickInput : passInput;
      if (target && target.focus) { try { target.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    }, 80);
  }

  function hideGate() {
    if (gateEl && gateEl.parentNode) gateEl.parentNode.removeChild(gateEl);
    gateEl = null;
    pending = false;
    document.body.classList.remove('login-locked');
    setBackgroundInert(false);
    const lb = document.getElementById('logoutBtn');
    if (lb) lb.hidden = false;
  }

  function notifyCloudAuth() {
    try { if (window.CloudSync && CloudSync.onAuthChanged) CloudSync.onAuthChanged(); } catch (e) { /* ignore */ }
  }

  function logout(force) {
    if (!loggedIn) return false;
    if (force !== true) {
      let ok = false;
      try {
        ok = window.confirm('ログアウトして、合い言葉・ニックネームを変更しますか？\n\nこの端末の学習記録（進捗・チェックリスト）は消えません。');
      } catch (e) { ok = false; }
      if (!ok) return false;
    }
    const auth = loadAuth() || {};
    const pre = prefillFromStore();
    const next = {
      v: 1,
      loggedIn: false,
      passphrase: pre.passphrase || auth.passphrase || '',
      nickname: pre.nickname || auth.nickname || '',
      roomId: auth.roomId || '',
      at: Date.now()
    };
    saveAuth(next);
    loggedIn = false;
    showGate({ passphrase: next.passphrase, nickname: next.nickname });
    notifyCloudAuth();
    try { if (window.UI && UI.toast) UI.toast('ログアウトしました（学習記録はそのまま）'); } catch (e) { /* ignore */ }
    return true;
  }

  function resolveInitial() {
    const auth = loadAuth();
    const R = rankingState();
    const room = currentRoom();

    /* 1) すでにログイン済み（esp_auth_v1） */
    if (auth && auth.loggedIn === true && auth.nickname && auth.passphrase) {
      loggedIn = true;
      hideGate();
      const codeOk = room && normCode(room.code) === normCode(auth.passphrase);
      const nickOk = R && R.nickname === auth.nickname;
      if ((!codeOk || !nickOk) && window.RankingUI && typeof RankingUI.enterRoom === 'function') {
        try {
          RankingUI.enterRoom(auth.passphrase, auth.nickname).then(function (res) {
            if (res && res.ok && res.room) {
              const a = loadAuth() || auth;
              a.passphrase = res.room.code || a.passphrase;
              a.roomId = res.room.id || a.roomId;
              a.nickname = (rankingState() || {}).nickname || a.nickname;
              saveAuth(a);
              notifyCloudAuth();
            }
          }).catch(function () { });
        } catch (e) { /* ignore */ }
      }
      notifyCloudAuth();
      return;
    }

    /* 2) 明示的にログアウト済み → ログイン画面 */
    if (auth && auth.loggedIn === false) {
      loggedIn = false;
      showGate(prefillFromStore());
      return;
    }

    /* 3) esp_auth_v1 がまだ無い既存ユーザー：esp_ranking_v1 から自動ログイン */
    if (R && R.nickname) {
      const code = (room && room.code) || R.passphrase || R.code || '';
      if (code) {
        loggedIn = true;
        hideGate();
        saveAuth({
          v: 1, loggedIn: true,
          passphrase: String(code),
          roomId: room && room.id ? room.id : (R.roomId || ''),
          nickname: String(R.nickname),
          emoji: R.emoji || '',
          at: Date.now()
        });
        const codeOk = room && normCode(room.code) === normCode(code);
        if (!codeOk && window.RankingUI && typeof RankingUI.enterRoom === 'function') {
          try {
            RankingUI.enterRoom(code, R.nickname).then(function (res) {
              if (res && res.ok && res.room) {
                const a = loadAuth();
                if (a) { a.passphrase = res.room.code || a.passphrase; a.roomId = res.room.id || a.roomId; saveAuth(a); }
              }
            }).catch(function () { });
          } catch (e) { /* ignore */ }
        }
        notifyCloudAuth();
        return;
      }
      loggedIn = false;
      showGate(prefillFromStore());
      return;
    }

    /* 4) 初回（空 localStorage など）→ ログイン画面 */
    loggedIn = false;
    showGate(prefillFromStore());
  }

  function init() {
    try { if (window.APP && APP.load) APP.load(); } catch (e) { /* ignore */ }
    try { if (window.UI && UI.applyTheme) UI.applyTheme(); } catch (e) { /* ignore */ }
    resolveInitial();
  }

  /* ヘッダー／設定の「ログアウト」ボタン（動的DOMも含め委譲で処理） */
  try {
    document.addEventListener('click', function (e) {
      const t = e.target && e.target.closest ? e.target.closest('[data-logout]') : null;
      if (!t) return;
      e.preventDefault();
      logout();
    });
  } catch (e) { /* ignore */ }

  window.PortalAuth = {
    isLoggedIn: function () { return loggedIn; },
    gateOpen: function () { return !!gateEl; },
    get: loadAuth,
    logout: logout,
    openGate: function () { showGate(prefillFromStore()); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
