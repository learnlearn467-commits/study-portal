/* ============================================================
   app.js — ルーター・タブバー・起動
   ============================================================ */
(function () {
  'use strict';

  function parseHash() {
    let h = location.hash || '#/home';
    if (!h.startsWith('#')) h = '#' + h;
    const [pathPart, queryPart] = h.slice(1).split('?');
    const parts = pathPart.split('/').filter(Boolean);
    const query = {};
    if (queryPart) queryPart.split('&').forEach(kv => { const [k, v] = kv.split('='); if (k) query[decodeURIComponent(k)] = decodeURIComponent(v || ''); });
    return { path: '/' + parts.join('/'), parts, query };
  }

  /* ポルンガ風・ダークネイビー1行トップバー：←ホーム / 教科切替ドロップダウン / 今日・連続・🏆・ユーザー・テーマ・設定・ログアウト */
  function renderTopbar(activePath) {
    const home = document.getElementById('tbHome');
    if (home) {
      home.innerHTML = activePath === 'home'
        ? '<span class="tb-logo" aria-hidden="true">S</span><span class="tb-home-tx">Study Portal</span>'
        : '<span aria-hidden="true">←</span><span class="tb-home-tx">ホーム</span>';
    }
    const subj = APP.getSubject(activePath);
    const fixed = { home: ['🏠', 'ホーム', 'ホーム'], ranking: ['🏆', 'ランキング・みんな', 'ランキング'], checklist: ['✅', 'チェックリスト', 'リスト'], data: ['⚙', '学習データ・設定', '設定'] }[activePath];
    const ic = document.getElementById('tbSubjIcon'), nm = document.getElementById('tbSubjName');
    if (ic) ic.textContent = subj ? (subj.icon || '📚') : (fixed ? fixed[0] : '🏠');
    if (nm) {
      const longN = subj ? subj.name : (fixed ? fixed[1] : 'ホーム');
      const shortN = subj ? (subj.short || subj.name) : (fixed ? fixed[2] : 'ホーム');
      nm.innerHTML = `<span class="tb-subj-long">${UI.esc(longN)}</span><span class="tb-subj-short">${UI.esc(shortN)}</span>`;
    }
    const btn = document.getElementById('tbSubjBtn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    const menu = document.getElementById('tbMenu');
    if (menu) {
      const items = [
        { id: 'home', icon: '🏠', label: 'ホーム', route: '#/home' },
        ...APP.SUBJECTS.map(s => ({ id: s.id, icon: s.icon, label: s.name, short: s.short, route: s.route, soon: s.status !== 'active' })),
        { sep: true },
        { id: 'checklist', icon: '✅', label: 'チェックリスト', route: '#/checklist' },
        { id: 'ranking', icon: '🏆', label: 'ランキング', route: '#/ranking' },
        { id: 'data', icon: '⚙', label: 'データ・設定', route: '#/data' }
      ];
      menu.innerHTML = items.map(it => it.sep
        ? '<div class="tb-menu-sep" role="separator"></div>'
        : `<a class="tb-menu-item ${it.id === activePath ? 'on' : ''} ${it.soon ? 'soon' : ''}" role="menuitem" href="${it.route}"><span class="tb-mi-ic" aria-hidden="true">${it.icon || '📚'}</span><span class="tb-menu-lb">${UI.esc(it.label)}</span>${it.soon ? '<span class="tb-menu-soon">準備中</span>' : ''}</a>`).join('');
      menu.hidden = true;
    }
    const tEl = document.getElementById('tbToday');
    if (tEl) tEl.innerHTML = `今日 <b>${APP.todayAnswered()}</b>問`;
    const sEl = document.getElementById('tbStreak');
    if (sEl) {
      const st = APP.state().streak || {};
      const today = APP.todayStr(), yest = APP.todayStr(new Date(Date.now() - 86400000));
      const alive = st.last === today || st.last === yest;
      sEl.innerHTML = `🔥 <b>${alive ? (st.count || 0) : 0}</b>日`;
    }
    const uEl = document.getElementById('tbUser');
    if (uEl) {
      let nick = '';
      try {
        const a = (window.PortalAuth && PortalAuth.get) ? PortalAuth.get() : null;
        const r = (window.RankingUI && RankingUI.state) ? (RankingUI.state() || {}) : {};
        nick = (a && a.nickname) || r.nickname || '';
      } catch (e) { }
      uEl.innerHTML = `<span aria-hidden="true">${nick ? '🙂' : '👤'}</span><span class="tb-user-name">${UI.esc(nick || 'ゲスト')}</span>`;
      uEl.title = nick || 'ゲスト';
    }
  }

  function renderSoon(main, id) {
    const s = APP.getSubject(id) || { name: id, icon: '🧩', desc: '準備中' };
    main.innerHTML = `
      <div class="page-head"><div><div class="kicker">COMING SOON</div><h1>${s.icon || '🧩'} ${UI.esc(s.name)}</h1><p>${UI.esc(s.desc || '素材が届き次第追加します')}</p></div></div>
      <div class="card center" style="padding:var(--sp-8) var(--sp-5)">
        <div style="font-size:44px">${s.icon || '🧩'}</div>
        <h2 class="mt8">準備中です</h2>
        <p class="soft mt8">この教科の素材（用語データ・問題）が届いたら、ここに演習とリファレンスが入ります。<br>ダミー問題は入れていません。</p>
        <div class="btn-row mt16" style="justify-content:center">
          <a class="btn primary" href="#/home">ホームへ戻る</a>
          <a class="btn" href="#/data">科目レジストリを見る</a>
        </div>
      </div>`;
  }

  function route() {
    if (!APP.state || !APP.state()) APP.load();
    UI.applyTheme();
    const { path, parts, query } = parseHash();
    const main = document.getElementById('main');
    const seg = parts[0] || 'home';
    let active = seg;

    document.body.classList.remove('quiz-focus');
    document.body.classList.remove('bb-focus');
    document.body.classList.remove('bb-route');
    main.classList.remove('in-quiz');
    try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    if (seg === 'home' || seg === '') { renderTopbar('home'); renderDashboard(main); active = 'home'; }
    else if (seg === 'idioms') { renderTopbar('idioms'); renderIdioms(main, query); }
    else if (seg === 'grammar') { renderTopbar('grammar'); renderGrammar(main, query); }
    else if (seg === 'bonbon') { renderTopbar('bonbon'); renderBonbon(main, Object.assign({}, query, { __route: 1 })); }
    else if (seg === 'leap') { renderTopbar('bonbon'); renderBonbon(main, Object.assign({}, query, { __route: 1 })); active = 'bonbon'; }
    else if (seg === 'syntax') { renderTopbar('syntax'); renderSyntax(main, query); }
    else if (seg === 'kobun') { renderTopbar('kobun'); renderKobun(main, query); }
    else if (seg === 'world') { renderTopbar('world'); renderWorld(main, query); }
    else if (seg === 'physics') { renderTopbar('physics'); renderPhysics(main, query); }
    else if (seg === 'civics') { renderTopbar('civics'); renderCivics(main, query); }
    else if (seg === 'checklist') { renderTopbar('checklist'); renderChecklist(main); }
    else if (seg === 'ranking') { renderTopbar('ranking'); if (typeof renderRanking === 'function') renderRanking(main, query); active = 'ranking'; }
    else if (seg === 'data') { renderTopbar('data'); renderData(main); }
    else if (seg === 'soon') { const id = parts[1] || ''; renderTopbar(id); renderSoon(main, id); }
    else { renderTopbar('home'); renderDashboard(main); active = 'home'; }
    if (active === 'ranking') { document.title = '🏆 ランキング・みんな｜Study Portal'; }
    else {
      const sub = APP.getSubject(active);
      document.title = (active === 'home' ? 'Study Portal' : (sub ? sub.name : active) + '｜Study Portal');
    }
    if (window.PortalAuth && typeof PortalAuth.gateOpen === 'function' && PortalAuth.gateOpen()) {
      document.title = 'ログイン｜Study Portal';
    }
  }

  window.PortalRoute = route;

  function boot() {
    APP.load();
    UI.applyTheme();
    const tb = document.getElementById('themeBtn');
    tb.addEventListener('click', () => {
      const order = ['auto', 'light', 'dark'];
      const cur = APP.state().settings.theme || 'auto';
      const next = order[(order.indexOf(cur) + 1) % order.length];
      APP.state().settings.theme = next; APP.save(); UI.applyTheme();
      UI.toast('テーマ：' + ({ auto: '自動', light: 'ライト', dark: 'ダーク' })[next]);
    });
    window.addEventListener('hashchange', route);
    // 教科切替ドロップダウン
    const subjBtn = document.getElementById('tbSubjBtn');
    const menu = document.getElementById('tbMenu');
    if (subjBtn && menu) {
      subjBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = menu.hidden;
        menu.hidden = !open;
        subjBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      menu.addEventListener('click', (e) => {
        if (e.target && e.target.closest && e.target.closest('.tb-menu-item')) { menu.hidden = true; subjBtn.setAttribute('aria-expanded', 'false'); }
      });
      document.addEventListener('click', (e) => {
        if (menu.hidden) return;
        if (e.target && e.target.closest && (e.target.closest('#tbMenu') || e.target.closest('#tbSubjBtn'))) return;
        menu.hidden = true; subjBtn.setAttribute('aria-expanded', 'false');
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !menu.hidden) { menu.hidden = true; subjBtn.setAttribute('aria-expanded', 'false'); subjBtn.focus(); }
      });
    }
    if (!location.hash) location.hash = '#/home';
    route();
  }

  // 将来教科を追加するための公開 API
  /* 忘却曲線SRS「今日の復習」へ直行できる教科のディープリンク（ホーム・教科ヘッダーの即開始ボタン用） */
  window.PORTAL_DUE_HREF = {
    idioms: '#/idioms?mode=due',
    bonbon: '#/bonbon?mode=due'
  };
  window.EnglishPortal = {
    registerSubject: APP.registerSubject,
    route: route,
    go: (hash) => { location.hash = hash; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
