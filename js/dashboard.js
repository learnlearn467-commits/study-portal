/* ============================================================
   dashboard.js — ホーム画面（すっきり版：教科カードから マジ講義 / クイズ）
   ============================================================ */
(function () {
  'use strict';

  /* ホームの教科カード用リンク設定 */
  const QUICK = {
    idioms: {
      lecture: ['#/idioms?tab=guide', '📖 マジ講義'],
      quiz: ['#/idioms?tab=quiz', '⚡ クイズ'],
      subs: [['#/idioms?tab=card', '🃏 カード'], ['#/idioms?tab=list', '🔍 一覧・検索']]
    },
    grammar: {
      lecture: ['#/grammar?tab=guide', '📖 マジ講義'],
      quiz: ['#/grammar?tab=quiz', '⚡ クイズ'],
      subs: [['#/grammar?tab=ref', '🔍 一覧・検索']]
    },
    syntax: {
      lecture: ['#/syntax?tab=lecture', '📖 マジ講義'],
      quiz: ['#/syntax?tab=quiz', '⚡ クイズ'],
      subs: [['#/syntax?tab=glossary', '📚 用語集'], ['#/syntax?tab=tree', '🌳 樹形図']]
    },
    leap: {
      quiz: ['#/leap?tab=quiz', '⚡ クイズ'],
      card: ['#/leap?tab=card', '🃏 単語カード'],
      subs: [['#/leap?tab=list', '🔍 一覧・検索']]
    },
    kobun: {
      lecture: ['#/kobun?tab=lecture', '📖 マジ講義'],
      quiz: ['#/kobun?tab=quiz', '⚡ クイズ'],
      subs: [['#/kobun?tab=card', '🃏 単語カード'], ['#/kobun?tab=list', '🔍 一覧・検索']]
    },
    world: {
      lecture: ['#/world?tab=lecture', '📖 マジ講義'],
      quiz: ['#/world?tab=quiz', '⚡ クイズ'],
      subs: [['#/world?tab=card', '🃏 単語カード'], ['#/world?tab=list', '🔍 一覧・検索']]
    },
    physics: {
      lecture: ['#/physics?tab=lecture', '📖 マジ講義'],
      quiz: ['#/physics?tab=quiz', '⚡ クイズ'],
      subs: [['#/physics?tab=card', '🃏 公式カード'], ['#/physics?tab=list', '🔍 演習・公式検索']]
    },
    civics: {
      lecture: ['#/civics?tab=lecture', '📖 マジ講義'],
      quiz: ['#/civics?tab=quiz', '⚡ クイズ'],
      subs: [['#/civics?tab=list', '🔍 用語・判例検索']]
    }
  };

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
      const id = it.key;
      let label = '';
      if (subjectId === 'idioms') {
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
      } else if (subjectId === 'kobun') {
        if (id.startsWith('w-')) { const w = window.KOBUN_WORDS && window.KOBUN_WORDS.find(x => 'w-' + x.id === id); label = w ? w.word : id; }
        else if (id.startsWith('j-')) { const p = window.KOBUN_JOSHIKI && window.KOBUN_JOSHIKI.quizPairs.find(x => 'j-' + x.id === id); label = p ? p.question.slice(0, 16) : id; }
        else if (id.startsWith('b-')) { const k = window.KOBUN_BUNGAKUSHI && window.KOBUN_BUNGAKUSHI.find(x => 'b-' + x.id === id); label = k ? k.title : id; }
        else label = id;
      } else if (subjectId === 'world') {
        const wd = window.SEKAISHI_DATA;
        if (wd) {
          const t = wd.TERM_BY_KEY[id];
          if (t) label = t.term;
          else { const q = wd.QUIZ_BY_KEY[id]; label = q ? q.question.slice(0, 16) : id; }
        } else label = id;
      } else if (subjectId === 'physics') {
        const pd = window.BUTSURI_DATA;
        if (pd) {
          const q = pd.QUIZ_BY_KEY[id];
          const f = pd.FORMULA_BY_KEY[id];
          const p = pd.PROBLEM_BY_KEY[id];
          if (q) label = q.question.slice(0, 18);
          else if (f) label = '📐 ' + f.name;
          else if (p) label = p.label + (p.title ? ' ' + p.title : '');
          else label = id;
        } else label = id;
      } else if (subjectId === 'civics') {
        const kd = window.KOKYO_DATA;
        if (kd) {
          const q = kd.QUIZ_BY_KEY[id];
          const t = kd.TERM_BY_KEY[id];
          const c = kd.CASE_BY_KEY[id];
          if (q) label = q.question.slice(0, 18);
          else if (t) label = '🔑 ' + t.term;
          else if (c) label = '⚖️ ' + c.name;
          else label = id;
        } else label = id;
      } else label = id;
      out.push(label);
    }
    return { total: list.length, out };
  }

  function subjectCard(s) {
    const ss = APP.subjectStats(s.id);
    const q = QUICK[s.id];
    if (!q) {
      return `<div class="subject-card">
        <div class="sc-head"><span class="sc-ic">${s.icon}</span><div><div class="sc-name">${UI.esc(s.name)}</div><div class="sc-desc">${UI.esc(s.desc || '')}</div></div></div>
        <div class="sc-meta">${ss.answered ? `学習 <b>${ss.answered}</b> 問 <span class="sep">・</span> 正答率 <b>${UI.fmtPct(ss.correct, ss.answered)}</b>` : '未着手'}</div>
        <div class="subject-actions"><a class="action-btn quiz solo" href="${s.route}">開く →</a></div>
      </div>`;
    }
    const actions = [];
    if (q.lecture) actions.push(`<a class="action-btn lecture" href="${q.lecture[0]}">${q.lecture[1]}</a>`);
    if (q.quiz) actions.push(`<a class="action-btn quiz" href="${q.quiz[0]}">${q.quiz[1]}</a>`);
    if (q.card) actions.push(`<a class="action-btn" href="${q.card[0]}">${q.card[1]}</a>`);
    return `<div class="subject-card">
      <div class="sc-head">
        <span class="sc-ic">${s.icon}</span>
        <div><div class="sc-name">${UI.esc(s.name)}</div><div class="sc-desc">${UI.esc(s.desc || '')}</div></div>
      </div>
      <div class="sc-meta">${ss.answered ? `学習 <b>${ss.answered}</b> 問 <span class="sep">・</span> 正答率 <b>${UI.fmtPct(ss.correct, ss.answered)}</b>` : '未着手 — まずはマジ講義から'}</div>
      <div class="subject-actions ${actions.length === 1 ? 'solo' : ''}">${actions.join('')}</div>
      ${q.subs && q.subs.length ? `<div class="sub-links">${q.subs.map(([href, label]) => `<a href="${href}">${label}</a>`).join('')}</div>` : ''}
    </div>`;
  }

  function rankingCard() {
    const room = (window.RankingUI && typeof RankingUI.activeRoom === 'function') ? RankingUI.activeRoom() : null;
    return `<a class="rk-home-card" href="#/ranking" aria-label="ランキング・みんなを開く">
      <span class="rk-home-ic" aria-hidden="true">🏆</span>
      <span class="rk-home-tx">
        <b>ランキング・みんな</b>
        <small>${room ? `合い言葉「${UI.esc(room.code)}」で参加中 — 順位を見る` : '合い言葉を共有した友だちと、学習の記録をゆるくくらべる'}</small>
      </span>
      <span class="rk-home-go" aria-hidden="true">開く →</span>
    </a>`;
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
    const activeSubs = subs.filter(s => s.status === 'active');
    const plannedSubs = subs.filter(s => s.status !== 'active');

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
        <div class="row" style="margin-top:var(--sp-2)">${today >= goal ? '<span>✅ 今日の目標クリア！</span>' : `<span>あと ${goal - today} 問でクリア</span>`}<span>${pct}%</span></div>
      </div>
    </section>

    ${rankingCard()}

    <div class="sec-title"><h2>📚 教科を選ぶ</h2><span class="small muted">📖 マジ講義でじっくり読む ／ ⚡ クイズで解いて確認</span></div>
    <div class="subject-grid">
      ${activeSubs.map(subjectCard).join('')}
    </div>

    <div class="sec-title"><h2>📈 学習の記録</h2></div>
    <div class="stat-row">
      <div class="stat accent">
        <span class="label">合計学習数</span>
        <span class="value">${total}<small class="small muted"> 問</small></span>
        <span class="sub">これまでの累計</span>
      </div>
      <div class="stat accent3">
        <span class="label">連続日数</span>
        <span class="value">${streak}<small class="small muted"> 日</small></span>
        <span class="sub">1問でも解くと継続</span>
      </div>
      <div class="stat accent2">
        <span class="label">今日の学習数</span>
        <span class="value">${today}<small class="small muted"> 問</small></span>
        <span class="sub">目標 ${goal} 問</span>
      </div>
      <div class="stat">
        <span class="label">総合正答率</span>
        <span class="value">${acc === null ? '—' : acc + '<small class="small muted"> %</small>'}</span>
        <span class="sub">正解 ${APP.totalCorrect()} / ${total}</span>
      </div>
    </div>

    <div class="sec-title"><h2>🧠 苦手復習キュー</h2></div>
    <div class="card">
      ${APP.activeSubjects().map(s => {
        const pv = wrongPreview(s.id, 4);
        if (!pv.total) return `<div class="balance-row"><span class="name">${s.icon} ${UI.esc(s.short)}</span><span class="soft small">苦手キューは空です</span><span></span></div>`;
        return `<div style="padding:var(--sp-3) 0;border-bottom:1px dashed var(--line)">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:var(--sp-3);flex-wrap:wrap">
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

    ${plannedSubs.length ? `
    <div class="sec-title"><h2>🧩 これから追加予定</h2><span class="small muted">素材が届いた順にここに並びます</span></div>
    <div class="planned-grid">
      ${plannedSubs.map(s => `<span class="planned-chip">${s.icon} ${UI.esc(s.name)} <small>準備中</small></span>`).join('')}
    </div>` : ''}
    `;

    main.innerHTML = html;

    // チェックリストのクイックチェック
    UI.qsa('input[data-cid]', main).forEach(cb => cb.addEventListener('change', () => {
      APP.toggleCheck(cb.dataset.cid); UI.toast('チェックしました'); render(main);
    }));
  }

  window.renderDashboard = render;
})();
