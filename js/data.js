/* ============================================================
   data.js — 学習データ（エクスポート/インポート/リセット）と設定
   ============================================================ */
(function () {
  'use strict';

  function render(main) {
    const st = APP.state();
    const total = APP.totalAnswered();
    const auth = (window.PortalAuth && PortalAuth.get) ? (PortalAuth.get() || {}) : {};
    const room = (window.RankingUI && RankingUI.activeRoom) ? RankingUI.activeRoom() : null;
    const rState = (window.RankingUI && RankingUI.state) ? (RankingUI.state() || {}) : {};
    const acctPass = auth.passphrase || (room && room.code) || '';
    const acctNick = auth.nickname || rState.nickname || '未設定';
    const sfxOn = (window.FX && FX.sfxEnabled) ? FX.sfxEnabled() : true;

    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">DATA & SETTINGS</div><h1>⚙ 学習データ・設定</h1><p>進捗のバックアップ、目標の変更、テーマ切替。</p></div>
      </div>

      <div class="grid g2">
        <div class="card" id="accountCard">
          <h2 style="font-size:16px">👤 ログイン情報（合い言葉・ニックネーム）</h2>
          <p class="small soft mt8">同じ合い言葉を共有した仲間と、ランキングの部屋でつながります。</p>
          <div class="acc-rows mt12">
            <div class="acc-row"><span>🔑 合い言葉</span><b>${UI.esc(acctPass || '—')}</b></div>
            <div class="acc-row"><span>👤 ニックネーム</span><b>${UI.esc(acctNick)}</b></div>
          </div>
          <div class="btn-row mt12">
            <button class="btn danger small" id="btnLogout" type="button" data-logout>🚪 ログアウト（合い言葉・ニックネーム変更）</button>
          </div>
          <p class="small muted mt8">ログアウトしても学習記録（進捗・チェックリスト）は消えません。クラウド上の記録を削除するときはランキング画面の「🚪 退室」から。</p>
        </div>
        <div class="card sync-card" id="cloudSyncCard">
          <h2 style="font-size:16px">☁️ クラウド同期（iPhone ⇄ iPad ⇄ PC）</h2>
          <p class="small soft mt8">同じ「合い言葉＋ニックネーム」でログインした端末同士が、学習の進捗・＋αマイ単語・＋αマイ熟語を自動で合体します。どちらかの端末の記録を消すことはありません（和集合・最大値の非破壊マージ）。</p>
          <div class="acc-rows mt12">
            <div class="acc-row"><span>同期状態</span><b data-sync-status>—</b></div>
            <div class="acc-row"><span>最終同期</span><b data-sync-last>—</b></div>
            <div class="acc-row"><span>同期内容</span><b data-sync-detail>—</b></div>
          </div>
          <div class="btn-row mt12">
            <button class="btn primary small" id="btnSyncNow" type="button">🔄 今すぐ同期</button>
          </div>
          <p class="small muted sync-msg" data-sync-msg></p>
        </div>
        <div class="card">
          <h2 style="font-size:16px">🎯 今日の学習目標</h2>
          <p class="small soft mt8">1日の目標問題数。ホームのプログレスバーに反映されます。</p>
          <div class="controls mt12" style="margin-bottom:0">
            <label class="field grow">目標（問）
              <input type="number" id="setGoal" min="5" max="500" step="5" value="${st.settings.goal || 30}">
            </label>
            <button class="btn primary" id="saveGoal" type="button">保存</button>
          </div>
        </div>
        <div class="card">
          <h2 style="font-size:16px">🎨 テーマ</h2>
          <p class="small soft mt8">自動は端末のダークモードに追従します。</p>
          <div class="seg mt12" id="themeSeg">
            ${[['auto', '自動'], ['light', 'ライト'], ['dark', 'ダーク']].map(([k, l]) => `<button data-th="${k}" class="${st.settings.theme === k ? 'active' : ''}" type="button">${l}</button>`).join('')}
          </div>
        </div>
        <div class="card" id="seCard">
          <h2 style="font-size:16px">🔊 効果音・演出</h2>
          <p class="small soft mt8">クイズの正解音・コンボ音・ファンファーレを切り替えます。演出モード（荘厳／通常／オフ）とも連動します。</p>
          <div class="btn-row mt12">
            ${window.FX ? FX.toggleHtml() : ''}
            <button class="btn small" id="btnSfxToggle" type="button" data-sfx-toggle>${sfxOn ? '🔊 効果音 ON' : '🔇 効果音 OFF'}</button>
          </div>
        </div>
      </div>

      <div class="card mt16">
        <h2 style="font-size:16px">💾 バックアップ（エクスポート / インポート）</h2>
        <p class="small soft mt8">学習履歴はこのブラウザの localStorage に入っています。JSON で保存・復元できます。</p>
        <div class="btn-row mt12">
          <button class="btn primary" id="btnExport" type="button">⬇ JSONでエクスポート</button>
          <label class="btn" style="cursor:pointer">⬆ JSONをインポート<input type="file" id="fileImport" accept="application/json,.json" hidden></label>
        </div>
        <details class="acc mt12">
          <summary>現在のデータ概要</summary>
          <div class="acc-body">
            総学習数：${total} 問 ／ 総合正答率：${APP.accuracy() === null ? '—' : APP.accuracy() + '%'}<br>
            ${APP.SUBJECTS.map(s => { const x = APP.subjectStats(s.id); return `${s.icon} ${UI.esc(s.name)}：${x.answered}問（${UI.fmtPct(x.correct, x.answered)}）`; }).join('<br>')}<br>
            チェックリスト：${st.checklist.length} 件（完了 ${st.checklist.filter(c => c.done).length}）
          </div>
        </details>
      </div>

      <div class="card mt16">
        <h2 style="font-size:16px">🧩 科目レジストリ</h2>
        <p class="small soft mt8">このポータルは「1教科＝1モジュール」を登録する方式です。素材が届いた教科は、空のまま準備中カードとして並んでいます（ダミー問題は入れていません）。</p>
        <div class="list mt12">
          ${APP.SUBJECTS.map(s => `<div class="row-item" style="align-items:center">
            <span class="idx" style="font-size:16px;background:transparent;color:inherit">${s.icon}</span>
            <div class="body"><div class="en">${UI.esc(s.name)} ${s.status === 'active' ? '<span class="badge good">稼働中</span>' : '<span class="badge warn">準備中</span>'}</div><div class="ja">${UI.esc(s.desc || '')}</div></div>
          </div>`).join('')}
        </div>
      </div>

      <div class="card mt16">
        <h2 style="font-size:16px">♻ リセット</h2>
        <p class="small soft mt8">「進捗リセット」は学習記録・苦手キュー・連続日数を消します（チェックリストと設定は残します）。「すべて初期化」でも、自分で追加した「＋α マイ単語・マイ熟語」は残ります。<br>※ クラウド同期中、リセットはこの端末だけに反映されます。クラウドの記録は消さず、次の同期で復元されます（他の端末の記録を消さないため）。</p>
        <div class="btn-row mt12">
          <button class="btn danger" id="btnResetStats" type="button">学習進捗だけリセット</button>
          <button class="btn danger" id="btnResetAll" type="button">すべて初期化</button>
        </div>
      </div>

      <div class="card mt16">
        <h2 style="font-size:16px">📘 収録データ</h2>
        <div class="small soft mt8" style="line-height:1.9">
          ・厳選イディオム500：${window.IDIOM_DATA ? window.IDIOM_DATA.items.length : 0} 項目＋手書きメモ ${window.IDIOM_DATA ? window.IDIOM_DATA.handwritten.length : 0} 項目<br>
          ・イディオム マジ講義：前置詞 ${window.IDIOM_GUIDES ? window.IDIOM_GUIDES.prepositions.length : 0} ／基本動詞 ${window.IDIOM_GUIDES ? window.IDIOM_GUIDES.verbs.length : 0} ／ペア比較 ${window.IDIOM_GUIDES ? window.IDIOM_GUIDES.pairs.length : 0}<br>
          ・英文法：章 ${window.GRAMMAR_DATA ? window.GRAMMAR_DATA.chapters.length : 0} ／ルール ${window.GRAMMAR_DATA ? window.GRAMMAR_DATA.rules.length : 0} ／基本例文 ${window.GRAMMAR_DATA ? window.GRAMMAR_DATA.examples.length : 0} ／正誤バンク ${window.GRAMMAR_JUDGE ? window.GRAMMAR_JUDGE.length : 0}<br>
          ・英文法 マジ講義：章ガイド ${window.GRAMMAR_GUIDES ? Object.keys(window.GRAMMAR_GUIDES.chapters).length : 0} 章<br>
          ・ぼんぼんでてくる英単語：${window.BONBON_DATA ? window.BONBON_DATA.words.length : 0} 語（Stage 1 #1–750 ／ Stage 2 #751–1500 ／ Stage 3 #1501–2000）<br>
          ・統語論ラボ：樹形図 ${window.SYNTAX_DATA ? window.SYNTAX_DATA.trees.length : 0} セット ／概念ミニ講義 ${window.SYNTAX_DATA ? window.SYNTAX_DATA.cards.length : 0} ／クイズ ${window.SYNTAX_DATA ? window.SYNTAX_DATA.quiz.length : 0} 問 ／用語集 ${window.SYNTAX_GUIDES ? window.SYNTAX_GUIDES.glossary.length : 0} 語<br>
          ・古文単語300：${window.KOBUN_WORDS ? window.KOBUN_WORDS.length : 0} 語 ／古文常識：${window.KOBUN_JOSHIKI ? window.KOBUN_JOSHIKI.sections.reduce((n, s) => n + s.items.length, 0) : 0} 項目・一問一答 ${window.KOBUN_JOSHIKI ? window.KOBUN_JOSHIKI.quizPairs.length : 0} ペア ／日本文学史：${window.KOBUN_BUNGAKUSHI ? window.KOBUN_BUNGAKUSHI.length : 0} 作品<br>
          ・世界史・歴史総合：${window.SEKAISHI_DATA ? window.SEKAISHI_DATA.counts.terms.toLocaleString() : 0} 語句（世界史 第1〜3章＋世界史の中の日本・歴史総合 日本史編）／クイズ ${window.SEKAISHI_DATA ? window.SEKAISHI_DATA.counts.quiz : 0} 問（4択 ${window.SEKAISHI_DATA ? window.SEKAISHI_DATA.counts.choice : 0}・一問一答 ${window.SEKAISHI_DATA ? window.SEKAISHI_DATA.counts.flash : 0}）／${window.SEKAISHI_DATA ? window.SEKAISHI_DATA.counts.themes : 0} テーマ<br>
          ・物理基礎：第06〜12章（全${window.BUTSURI_DATA ? window.BUTSURI_DATA.counts.chapters : 0}章・p.64〜171 ※p.130–131・140–143は写真未添付）／公式 ${window.BUTSURI_DATA ? window.BUTSURI_DATA.counts.formulas : 0} ／演習 ${window.BUTSURI_DATA ? window.BUTSURI_DATA.counts.problems : 0} 問 ／クイズ ${window.BUTSURI_DATA ? window.BUTSURI_DATA.counts.quiz : 0} 問（4択 ${window.BUTSURI_DATA ? window.BUTSURI_DATA.counts.choice : 0}・一問一答 ${window.BUTSURI_DATA ? window.BUTSURI_DATA.counts.flash : 0}・正誤 ${window.BUTSURI_DATA ? window.BUTSURI_DATA.counts.tf : 0}）<br>
          ・公共：単元①〜⑮＋補講（p.16〜203・全${window.KOKYO_DATA ? window.KOKYO_DATA.counts.units : 0}単元）／用語 ${window.KOKYO_DATA ? window.KOKYO_DATA.counts.terms.toLocaleString() : 0} 語 ／比較表 ${window.KOKYO_DATA ? window.KOKYO_DATA.counts.tables : 0} ／判例 ${window.KOKYO_DATA ? window.KOKYO_DATA.counts.cases : 0} ／チェック問題 ${window.KOKYO_DATA ? window.KOKYO_DATA.counts.check : 0} 問 ／クイズ ${window.KOKYO_DATA ? window.KOKYO_DATA.counts.quiz : 0} 問（4択 ${window.KOKYO_DATA ? window.KOKYO_DATA.counts.choice : 0}・一問一答 ${window.KOKYO_DATA ? window.KOKYO_DATA.counts.flash : 0}・正誤 ${window.KOKYO_DATA ? window.KOKYO_DATA.counts.tf : 0}）／SVG図解 ${window.KOKYO_DATA ? window.KOKYO_DATA.counts.figures : 0} 点<br>
          ・スキップ：第10章「接続詞」（p.294–325・例文424–472）
        </div>
      </div>`;

    UI.qs('#saveGoal', main).addEventListener('click', () => {
      const v = Math.max(5, Math.min(500, parseInt(UI.qs('#setGoal', main).value, 10) || 30));
      st.settings.goal = v; st.settings.goalAt = Date.now(); APP.save(); UI.toast('目標を ' + v + ' 問にしました');
    });
    main.querySelectorAll('#themeSeg button').forEach(b => b.addEventListener('click', () => {
      st.settings.theme = b.dataset.th; APP.save(); UI.applyTheme();
      main.querySelectorAll('#themeSeg button').forEach(x => x.classList.toggle('active', x === b));
    }));
    UI.qs('#btnExport', main).addEventListener('click', () => {
      let payload = APP.exportJSON();
      try {
        const obj = JSON.parse(payload);
        obj.custom = {
          bonbon: JSON.parse(localStorage.getItem('esp_bonbon_custom_v1') || '[]'),
          idioms: JSON.parse(localStorage.getItem('esp_idioms_custom_v1') || '[]')
        };
        payload = JSON.stringify(obj, null, 1);
      } catch (e) { /* カスタム取得に失敗しても通常バックアップは書き出す */ }
      const blob = new Blob([payload], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `study-portal-backup-${APP.todayStr()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      UI.toast('エクスポートしました');
    });
    UI.qs('#fileImport', main).addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const obj = JSON.parse(rd.result);
          const custom = obj && obj.custom;
          if (obj && obj.custom) delete obj.custom;
          APP.importJSON(JSON.stringify(obj));
          if (custom && typeof custom === 'object') {
            if (Array.isArray(custom.bonbon)) localStorage.setItem('esp_bonbon_custom_v1', JSON.stringify(custom.bonbon));
            if (Array.isArray(custom.idioms)) localStorage.setItem('esp_idioms_custom_v1', JSON.stringify(custom.idioms));
            if (window.BONBON_PLUS) BONBON_PLUS.reload();
            if (window.IDIOM_PLUS) IDIOM_PLUS.reload();
          }
          try { if (window.CloudSync && CloudSync.onLocalChange) CloudSync.onLocalChange('import'); } catch (e) { /* ignore */ }
          UI.applyTheme(); UI.toast('インポートしました'); render(main);
        } catch (err) { alert('インポートに失敗しました: ' + err.message); }
      };
      rd.readAsText(f);
    });
    UI.qs('#btnResetStats', main).addEventListener('click', () => { if (confirm('学習進捗（記録・苦手キュー・連続日数）をリセットします。よろしいですか？')) { APP.resetStats(); UI.toast('リセットしました'); render(main); } });
    UI.qs('#btnResetAll', main).addEventListener('click', () => { if (confirm('すべてのデータ（チェックリスト・設定含む）を初期化します。よろしいですか？')) { APP.resetAll(); APP.load(); UI.applyTheme(); UI.toast('初期化しました'); render(main); } });
    const syncBtn = UI.qs('#btnSyncNow', main);
    if (syncBtn) syncBtn.addEventListener('click', async () => {
      syncBtn.disabled = true;
      let r = null;
      try { r = await (window.CloudSync && CloudSync.manualSync ? CloudSync.manualSync() : Promise.resolve({ ok: false })); } catch (e) { r = { ok: false }; }
      syncBtn.disabled = false;
      try { if (window.CloudSync && CloudSync.paintStatus) CloudSync.paintStatus(); } catch (e) { /* ignore */ }
    });
    try { if (window.CloudSync && CloudSync.paintStatus) CloudSync.paintStatus(); } catch (e) { /* ignore */ }
  }

  window.renderData = render;
})();
