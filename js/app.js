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

  function renderTabbar(activePath) {
    const tb = document.getElementById('tabbar');
    const items = [
      { id: 'home', label: 'ホーム', icon: '🏠', route: '#/home' },
      ...APP.SUBJECTS.map(s => ({ id: s.id, label: s.short || s.name, icon: s.icon, route: s.route, soon: s.status !== 'active' })),
      { id: 'checklist', label: 'チェックリスト', icon: '✅', route: '#/checklist' },
      { id: 'data', label: 'データ', icon: '⚙', route: '#/data' }
    ];
    tb.innerHTML = items.map(it => `<a class="tab ${it.id === activePath ? 'active' : ''} ${it.soon ? 'soon' : ''}" href="${it.route}">${it.icon ? `<span aria-hidden="true">${it.icon}</span>` : ''}${UI.esc(it.label)}${it.soon ? '<span class="dot" aria-hidden="true">●</span>' : ''}</a>`).join('');
    const act = tb.querySelector('.tab.active');
    if (act && act.scrollIntoView) { try { act.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) { } }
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
    if (seg === 'home' || seg === '') { renderTabbar('home'); renderDashboard(main); active = 'home'; }
    else if (seg === 'idioms') { renderTabbar('idioms'); renderIdioms(main, query); }
    else if (seg === 'grammar') { renderTabbar('grammar'); renderGrammar(main, query); }
    else if (seg === 'bonbon') { renderTabbar('bonbon'); renderBonbon(main, Object.assign({}, query, { __route: 1 })); }
    else if (seg === 'leap') { renderTabbar('bonbon'); renderBonbon(main, Object.assign({}, query, { __route: 1 })); active = 'bonbon'; }
    else if (seg === 'syntax') { renderTabbar('syntax'); renderSyntax(main, query); }
    else if (seg === 'kobun') { renderTabbar('kobun'); renderKobun(main, query); }
    else if (seg === 'world') { renderTabbar('world'); renderWorld(main, query); }
    else if (seg === 'physics') { renderTabbar('physics'); renderPhysics(main, query); }
    else if (seg === 'civics') { renderTabbar('civics'); renderCivics(main, query); }
    else if (seg === 'checklist') { renderTabbar('checklist'); renderChecklist(main); }
    else if (seg === 'ranking') { renderTabbar('home'); if (typeof renderRanking === 'function') renderRanking(main, query); active = 'ranking'; }
    else if (seg === 'data') { renderTabbar('data'); renderData(main); }
    else if (seg === 'soon') { const id = parts[1] || ''; renderTabbar(id); renderSoon(main, id); }
    else { renderTabbar('home'); renderDashboard(main); active = 'home'; }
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
    if (!location.hash) location.hash = '#/home';
    route();
  }

  // 将来教科を追加するための公開 API
  window.EnglishPortal = {
    registerSubject: APP.registerSubject,
    route: route,
    go: (hash) => { location.hash = hash; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
