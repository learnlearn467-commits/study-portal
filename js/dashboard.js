/* ============================================================
   dashboard.js — ホーム画面
   ============================================================ */
(function () {
  'use strict';

  function greeting() {
    const h = new Date().getHours();
    if (h < 5) return 'こんばんは。夜更かしの勉強もおつかれさま';
    if (h < 11) return 'おはよう、涼太。朝のうちに1セットいこう';
    if (h < 17) return 'こんにちは、涼太。スキマ時間に少しずつ';
    return 'こんばんは、涼太。今日の分をやっていこう';
  }

  function dateLabel() {
    const d = new Date();
    const days = ['日', '月', '火', '水', '木', '金', '土'];
    return `${d.getMonth() + 1}月${d.getDate()}日（${days[d.getDay()]}）`;
  }

  function wrongPreview(subjectId, n) {
    const list = APP.wrongList(subjectId).sort((a, b) => b.miss - a.miss || b.key.localeCompare(a.key));
    const out = [];
    for (const it of list.slice(0, n)) {
      let label = '';
      if (subjectId === 'idioms') {
        const id = it.key;
        const itm = window.IDIOM_DATA && (window.IDIOM_DATA.items.find(x => String(x.id) === id) || window.IDIOM_DATA.handwritten.find(x => String(x.id) === id));
        label = itm ? `${itm.en}` : id;
      } else if (subjectId === 'leap') {
        const r = window.LEAP_DATA && window.LEAP_DATA.find(x => String(x.id) === id);
        label = r ? r.word : id;
      } else if (subjectId === 'grammar') {
        const ex = window.GRAMMAR_DATA && window.GRAMMAR_DATA.examples.find(x => String(x.id) === id);
        label = ex ? (typeof ex.no === 'number' ? `#${ex.no} ` : '') + ex.key : id;
      } else if (subjectId === 'syntax') {
        label = id.replace(/^syntax-/, 'Q').replace(/^syntax-q-/, 'Q');
      } else label = id;
      out.push(label);
    }
    return { total: list.length, out };
  }

  function render(main) {
    const st = APP.state();
    const today = APP.todayAnswered();
    const goal = st.settings.goal || 30;
    const pct = Math.min(100, Math.round(today / goal * 100));
    const acc = APP.accuracy();
    const streak = st.streak.last === APP.todayStr() ? st.streak.count : (st.streak.last === APP.todayStr(new Date(Date.now() - 86400000)) ? st.streak.count : 0);
    const total = APP.totalAnswered();

    const subs = APP.SUBJECTS;
    const maxAns = Math.max(1, ...subs.map(s => APP.subjectStats(s.id).answered));

    const checklist = st.checklist || [];
    const openItems = checklist.filter(c => !c.done);
    const doneCount = checklist.length - openItems.length;

    const html = `
    <section class="hero">
      <div class="hero-top">
        <div>
          <div class="date">${dateLabel()}</div>
          <h2>${greeting()}</h2>
        </div>
        <div class="streak-pill" title="連続学習日数">🔥 ${streak}日連続</div>
      </div>
      <div class="hero-goal">
        <div class="row"><span>🎯 今日の学習目標（${goal}問）</span><span><b class="num">${today}</b> / ${goal} 問</span></div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="row" style="margin-top:6px">${today >= goal ? '<span>✅ 今日の目標クリア！</span>' : `<span>あと ${goal - today} 問でクリア</span>`}<span>${pct}%</span></div>
      </div>
    </section>

    <section class="grid g4">
      <div class="card stat accent">
        <span class="label">合計学習数</span>
        <span class="value">${total}<small class="small muted"> 問</small></span>
        <span class="sub">これまでの累計</span>
      </div>
      <div class="card stat accent3">
        <span class="label">連続日数（ストリーク）</span>
        <span class="value">${streak}<small class="small muted"> 日</small></span>
        <span class="sub">1問でも解くと継続</span>
      </div>
      <div class="card stat accent2">
        <span class="label">今日の学習数</span>
        <span class="value">${today}<small class="small muted"> 問</small></span>
        <span class="sub">目標 ${goal} 問</span>
      </div>
      <div class="card stat">
        <span class="label">総合正答率</span>
        <span class="value">${acc === null ? '—' : acc + '<small class="small muted"> %</small>'}</span>
        <span class="sub">正解 ${APP.totalCorrect()} / ${total}</span>
      </div>
    </section>

    <div class="sec-title"><h2>📊 教科別バランス</h2><span class="small muted">${subs.filter(s => APP.subjectStats(s.id).answered > 0).length} / ${subs.length} 教科記録済み</span></div>
    <div class="card">
      ${subs.map(s => {
        const ss = APP.subjectStats(s.id);
        const active = s.status === 'active';
        const w = Math.round(ss.answered / maxAns * 100);
        return `<div class="balance-row ${active ? '' : 'planned'}">
          <span class="name">${s.icon} ${UI.esc(s.name)}</span>
          <span class="track"><i style="width:${active ? Math.max(ss.answered ? 4 : 0, w) : 0}%"></i></span>
          <span class="meta">${active ? (ss.answered ? `${ss.answered}問・${UI.fmtPct(ss.correct, ss.answered)}` : '未着手') : '<span class="tag-soon">準備中</span>'}</span>
        </div>`;
      }).join('')}
    </div>

    <div class="sec-title"><h2>🧠 苦手復習キュー</h2></div>
    <div class="card">
      ${APP.activeSubjects().map(s => {
        const pv = wrongPreview(s.id, 4);
        if (!pv.total) return `<div class="balance-row"><span class="name">${s.icon} ${UI.esc(s.short)}</span><span class="soft small">苦手キューは空です</span><span></span></div>`;
        return `<div style="padding:10px 0;border-bottom:1px dashed var(--line)">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <span class="name" style="font-weight:700">${s.icon} ${UI.esc(s.name)} <span class="badge bad">${pv.total}件</span></span>
            <a class="btn small primary" href="${s.route}?mode=review">苦手を復習する</a>
          </div>
          <div class="chips" style="margin-top:8px">${pv.out.map(t => `<span class="chip" style="cursor:default">${UI.esc(t)}</span>`).join('')}${pv.total > 4 ? '<span class="chip" style="cursor:default">…</span>' : ''}</div>
        </div>`;
      }).join('')}
    </div>

    <div class="sec-title"><h2>✅ 試験・学習チェックリスト</h2><a class="more" href="#/checklist">すべて見る →</a></div>
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:baseline"><span class="soft small">完了 ${doneCount} / ${checklist.length}</span><span class="small muted">未完了 ${openItems.length} 件</span></div>
      <div class="bar" style="background:var(--bg-soft);margin-top:8px"><i style="width:${checklist.length ? Math.round(doneCount / checklist.length * 100) : 0}%;background:linear-gradient(90deg,var(--brand),var(--brand-2))"></i></div>
      <div class="list mt12">
        ${openItems.slice(0, 3).map(c => `<div class="check-item"><input type="checkbox" data-cid="${c.id}" aria-label="完了"><div class="txt"><span class="cat">${UI.esc(c.cat)}</span>${UI.esc(c.text)}</div></div>`).join('') || '<div class="empty">未完了の項目はありません 🎉</div>'}
      </div>
    </div>

    <div class="sec-title"><h2>📚 分野を選んで学習する</h2></div>
    <div class="subj-grid">
      ${subs.filter(s => s.status === 'active').map(s => `
        <a class="subj" href="${s.route}">
          <span class="ic">${s.icon}</span>
          <span class="nm">${UI.esc(s.name)}</span>
          <span class="meta">${UI.esc(s.desc || '')}</span>
          <span class="cta">開く →</span>
        </a>`).join('')}
    </div>
    ${subs.some(s => s.status !== 'active') ? `
    <div class="sec-title"><h2>🧩 これから追加予定</h2><span class="small muted">素材が届いた順にここに並びます</span></div>
    <div class="subj-grid">
      ${subs.filter(s => s.status !== 'active').map(s => `
        <div class="subj planned" aria-disabled="true">
          <span class="ic">${s.icon}</span>
          <span class="nm">${UI.esc(s.name)}</span>
          <span class="meta">${UI.esc(s.desc || '準備中')}</span>
          <span class="cta muted">準備中</span>
        </div>`).join('')}
    </div>` : ''}
    `;

    main.innerHTML = html;

    // チェックリストのクイックチェック
    UI.qsa('input[data-cid]', main).forEach(cb => cb.addEventListener('change', () => {
      APP.toggleCheck(cb.dataset.cid); UI.toast('チェックしました'); render(main);
    }));

    // 今日の目標編集（ホームの目標をタップしても編集できる）
    const badge = UI.qs('.hero .num', main);
    if (badge) badge.style.cursor = 'pointer';
  }

  window.renderDashboard = render;
})();
