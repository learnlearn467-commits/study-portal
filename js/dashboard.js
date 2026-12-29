/* ============================================================
   dashboard.js — ホーム画面（ポルンガ風ベントー・グリッド）
   ------------------------------------------------------------
   ・ヒーロー（ダークグラデ）＋ 学習ステータス（リング・KPI・教科バランス）
   ・チェックリストバナー ／ 教科ベントーグリッド ／ ランキングバナー
   ・苦手復習キュー ／ チェックリスト
   ============================================================ */
(function () {
  'use strict';

  /* ホームの教科カード用リンク設定 */
  const QUICK = {
    idioms: {
      lecture: ['#/idioms?tab=guide', '📖 マジ講義'],
      quiz: ['#/idioms?tab=quiz', '⚡ クイズ'],
      subs: [['#/idioms?tab=ex', '📝 例文穴埋め'], ['#/idioms?tab=card', '🃏 カード'], ['#/idioms?tab=list', '🔍 一覧・検索']]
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
    bonbon: {
      quiz: ['#/bonbon?tab=quiz', '⚡ クイズ'],
      card: ['#/bonbon?tab=card', '🃏 単語カード'],
      subs: [['#/bonbon?tab=home', '🏠 ホーム'], ['#/bonbon?tab=list', '📖 単語帳'], ['#/bonbon?tab=battle', '⚔️ 対戦']]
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
  const GROUP_LABEL = { english: '英語', japanese: '国語', social: '地歴・公民', science: '理科' };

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
      } else if (subjectId === 'bonbon') {
        const r = window.BONBON_DATA && window.BONBON_DATA.words.find(x => String(x.id) === id);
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

  function subjectCard(s, idx) {
    const ss = APP.subjectStats(s.id);
    const q = QUICK[s.id];
    const acc = ss.answered ? Math.round(ss.correct / ss.answered * 100) : null;
    const accent = s.color || '#0d9488';
    const badge = GROUP_LABEL[s.group] || '教科';
    let pr;
    try { pr = APP.progressOf(s.id); } catch (e) { pr = null; }
    if (!pr) pr = { done: 0, total: 0, pct: 0, pctText: '0%', barPct: 0, learning: 0, need: 1, unit: '項目' };
    const ruleNote = pr.need > 1
      ? `合格${pr.need}回で習得${pr.learning ? ` ・ 習得中 ${pr.learning}` : ''}`
      : `${pr.total}${pr.unit}中 ${pr.done}${pr.unit}に正解`;
    const actions = [];
    if (q) {
      if (q.lecture) actions.push(`<a class="pc-btn" href="${q.lecture[0]}">${q.lecture[1]}</a>`);
      if (q.quiz) actions.push(`<a class="pc-btn primary" href="${q.quiz[0]}">${q.quiz[1]}</a>`);
      if (q.card) actions.push(`<a class="pc-btn" href="${q.card[0]}">${q.card[1]}</a>`);
    } else {
      actions.push(`<a class="pc-btn primary" href="${s.route}">開く →</a>`);
    }
    return `<article class="subject-card pcard" data-subject="${UI.esc(s.id)}" data-progress="${pr.pct}" style="--card-accent:${accent};--i:${idx}">
      <div class="pc-top">
        <span class="pc-icon" aria-hidden="true">${s.icon}</span>
        <div class="pc-head">
          <span class="pc-badge">${badge}</span>
          <h3 class="pc-title">${UI.esc(s.name)}</h3>
        </div>
      </div>
      <p class="pc-desc">${UI.esc(s.desc || '')}</p>
      <div class="pc-progress">
        <div class="pc-progress-head">
          <span class="pc-progress-name">達成率</span>
          <b class="pc-progress-pct">${pr.pctText}</b>
          <span class="pc-progress-frac">${pr.done} / ${pr.total}${pr.unit ? ' ' + UI.esc(pr.unit) : ''}</span>
        </div>
        <div class="pc-meter" role="img" aria-label="${UI.esc(s.name)}の達成率 ${pr.pctText}"><i style="width:${pr.barPct}%"></i></div>
        <div class="pc-progress-sub">${ruleNote}</div>
      </div>
      <div class="pc-foot">
        <span class="pc-stat">${ss.answered ? `学習 ${ss.answered} 問 ・ 正答率 ${acc}%` : '未着手 — まずはマジ講義から'}</span>
        <a class="pc-go" href="${s.route}">開く →</a>
      </div>
      <div class="pc-actions">${actions.join('')}</div>
      ${q && q.subs && q.subs.length ? `<div class="pc-subs">${q.subs.map(([href, label]) => `<a href="${href}">${label}</a>`).join('')}</div>` : ''}
    </article>`;
  }

  function rankingBanner() {
    const room = (window.RankingUI && typeof RankingUI.activeRoom === 'function') ? RankingUI.activeRoom() : null;
    return `<a class="checklist-banner ranking-banner" href="#/ranking" aria-label="ランキング・みんなを開く">
      <span class="checklist-left">
        <span class="checklist-icon rank" aria-hidden="true">🏆</span>
        <span class="cb-text">
          <span class="checklist-title">ランキング・みんな <span class="checklist-tag">合い言葉で参加</span></span>
          <span class="checklist-desc">${room ? `合い言葉「${UI.esc(room.code)}」で参加中 — 順位を見る` : '合い言葉を共有した友だちと、学習の記録をゆるくくらべる'}</span>
        </span>
      </span>
      <span class="checklist-cta">ランキングを見る →</span>
    </a>`;
  }

  /* ---------- 🧠 今日の復習（忘却曲線SRS）カード ---------- */
  function dueCardHtml() {
    const active = APP.activeSubjects();
    const rows = active.map(s => ({ s, n: APP.dueCount(s.id) })).filter(x => x.n > 0);
    const total = rows.reduce((a, x) => a + x.n, 0);
    if (!total) {
      return `<section class="srs-home-card done" aria-label="今日の復習">
        <div class="srs-home-head">
          <span class="srs-home-title">🧠 今日の復習（合計 <b>0</b>問）</span>
          <span class="srs-home-note">忘却曲線SRS</span>
        </div>
        <p class="srs-home-msg">今日の復習はすべて完了！✨</p>
      </section>`;
    }
    const hrefMap = window.PORTAL_DUE_HREF || {};
    const badges = rows.map(x => {
      const href = hrefMap[x.s.id] || (x.s.route + '?tab=quiz');
      return `<a class="srs-subj-badge" href="${href}" aria-label="${UI.esc(x.s.name)}の今日の復習 ${x.n}問を始める"><span class="srs-sb-ic" aria-hidden="true">${x.s.icon}</span><span class="srs-sb-name">${UI.esc(x.s.short || x.s.name)}</span><b class="srs-sb-n">${x.n}</b><span class="srs-sb-go" aria-hidden="true">▶</span></a>`;
    }).join('');
    return `<section class="srs-home-card has" aria-label="今日の復習" data-srs-total="${total}">
      <div class="srs-home-head">
        <span class="srs-home-title">🧠 今日の復習（合計 <b>${total}</b>問）</span>
        <span class="srs-home-note">忘却曲線から今日が期限の項目 ・ タップで直行</span>
      </div>
      <div class="srs-home-badges">${badges}</div>
    </section>`;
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
    const donePct = checklist.length ? Math.round(doneCount / checklist.length * 100) : 0;

    // 教科別バランス（解答数シェア）
    const shares = activeSubs.map(s => ({ s, n: (APP.subjectStats(s.id) || {}).answered || 0 }));
    const shareSum = shares.reduce((n, x) => n + x.n, 0);
    const recorded = shares.filter(x => x.n > 0).length;
    const segs = shareSum ? shares.filter(x => x.n > 0).map(x => `<span class="breakdown-seg" style="width:${(x.n / shareSum * 100).toFixed(1)}%;background:${x.s.color || '#0d9488'}"></span>`).join('') : '<span class="breakdown-seg" style="width:100%;background:var(--surface-2)"></span>';
    const legend = shares.map(x => `<span class="legend-item"><i class="legend-dot" style="background:${x.s.color || '#0d9488'}"></i>${x.s.icon} ${UI.esc(x.s.short || x.s.name)} <b class="legend-num">${x.n}</b></span>`).join('');

    // リング
    const R = 42, C = 2 * Math.PI * R;
    const off = C * (1 - pct / 100);

    const html = `
    ${dueCardHtml()}

    <div class="hero-bento">
      <section class="hero hero-stage">
        <div class="hero-orb-1" aria-hidden="true"></div>
        <div class="hero-orb-2" aria-hidden="true"></div>
        <div class="hero-top-row">
          <span class="hero-eyebrow">📅 ${dateLabel()}</span>
          <span class="streak-pill" title="連続学習日数">🔥 ${streak}日連続</span>
        </div>
        <div class="hero-headline-wrap">
          <h2 class="hero-title">${greeting()}<br><span class="hero-title-accent">今日も一歩ずつ、積み上げよう。</span></h2>
          <p class="hero-desc">${activeSubs.length}教科のマジ講義とクイズをひとつに。今日の目標は ${goal} 問。</p>
        </div>
        <div class="hero-goal">
          <div class="row"><span>🎯 今日の学習目標（${goal}問）</span><span><b class="num">${today}</b> / ${goal} 問</span></div>
          <div class="bar"><i style="width:${pct}%"></i></div>
          <div class="row" style="margin-top:var(--sp-2)">${today >= goal ? '<span>✅ 今日の目標クリア！</span>' : `<span>あと ${goal - today} 問でクリア</span>`}<span>${pct}%</span></div>
        </div>
        <div class="hero-cta-row">
          <a class="hero-btn-primary" href="#/bonbon">🎈 ぼんぼんを開く</a>
          <button class="hero-btn-ghost" type="button" id="heroSubjJump">📚 教科を選ぶ</button>
          <a class="hero-btn-ghost" href="#/checklist">✅ チェックリスト</a>
        </div>
      </section>

      <section class="stats-bento">
        <div class="stats-top-split">
          <div class="mastery-ring-wrap">
            <svg class="mastery-ring-svg" viewBox="0 0 100 100" aria-hidden="true">
              <defs><linearGradient id="spRingGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#14b8a6"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient></defs>
              <circle class="mastery-ring-track" cx="50" cy="50" r="${R}"/>
              <circle class="mastery-ring-fill" cx="50" cy="50" r="${R}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
            </svg>
            <div class="mastery-ring-center"><span class="mastery-ring-pct">${pct}%</span><span class="mastery-ring-sub">今日の目標</span></div>
          </div>
          <div class="kpi-grid">
            <div class="kpi-box"><div class="kpi-label">合計学習数</div><div class="kpi-value">${total}<span class="kpi-unit">問</span></div></div>
            <div class="kpi-box"><div class="kpi-label">連続日数</div><div class="kpi-value">${streak}<span class="kpi-unit">日</span></div></div>
            <div class="kpi-box"><div class="kpi-label">今日の学習</div><div class="kpi-value">${today}<span class="kpi-unit">問</span></div></div>
            <div class="kpi-box"><div class="kpi-label">総合正答率</div><div class="kpi-value">${acc === null ? '—' : acc}<span class="kpi-unit">${acc === null ? '' : '%'}</span></div></div>
          </div>
        </div>
        <div class="breakdown-wrap">
          <div class="breakdown-head"><span>教科別バランス</span><span>${recorded} / ${activeSubs.length} 教科記録済み</span></div>
          <div class="breakdown-bar">${segs}</div>
          <div class="breakdown-legend">${legend}</div>
        </div>
      </section>
    </div>

    <a class="checklist-banner" href="#/checklist">
      <span class="checklist-left">
        <span class="checklist-icon" aria-hidden="true">✅</span>
        <span class="cb-text">
          <span class="checklist-title">試験・学習チェックリスト <span class="checklist-tag">未完了 ${openItems.length} 件</span></span>
          <span class="checklist-desc">完了 ${doneCount} / ${checklist.length}（${donePct}%）— 今日やることを確認する</span>
        </span>
      </span>
      <span class="checklist-cta">確認する →</span>
    </a>

    <div class="section-head-row" id="home-subjects">
      <h2 class="section-title">📚 教科を選んで学習する</h2>
      <span class="section-sub">全${activeSubs.length}教科 ＋ ランキング対応</span>
    </div>
    <div class="subject-grid porunga">
      ${activeSubs.map(subjectCard).join('')}
    </div>

    ${rankingBanner()}

    <div class="portal-lower-grid">
      <section class="glass-panel">
        <div class="panel-head"><h3 class="section-title" style="font-size:16px">🧠 苦手復習キュー</h3><span class="small muted">間違えた語・☆苦手</span></div>
        ${APP.activeSubjects().map(s => {
          const pv = wrongPreview(s.id, 4);
          if (!pv.total) return `<div class="balance-row"><span class="name">${s.icon} ${UI.esc(s.short)}</span><span class="soft small">苦手キューは空です</span><span></span></div>`;
          return `<div class="wrong-row">
            <div class="wr-head">
              <span class="name" style="font-weight:700">${s.icon} ${UI.esc(s.name)} <span class="badge bad">${pv.total}件</span></span>
              <a class="btn small primary" href="${s.id === 'bonbon' ? '#/bonbon?mode=review' : s.route + '?mode=review'}">苦手を復習する</a>
            </div>
            <div class="chips" style="margin-top:8px">${pv.out.map(t => `<span class="chip" style="cursor:default">${UI.esc(t)}</span>`).join('')}${pv.total > 4 ? '<span class="chip" style="cursor:default">…</span>' : ''}</div>
          </div>`;
        }).join('')}
      </section>

      <section class="glass-panel">
        <div class="panel-head"><h3 class="section-title" style="font-size:16px">✅ 今日のチェックリスト</h3><a class="more" href="#/checklist">すべて見る →</a></div>
        <div class="cl-progress"><div class="bar" style="background:var(--surface-2)"><i style="width:${donePct}%;background:linear-gradient(90deg,var(--brand),var(--brand-2))"></i></div><span class="small muted">完了 ${doneCount} / ${checklist.length}</span></div>
        <div class="list mt12">
          ${openItems.slice(0, 4).map(c => `<div class="check-item"><input type="checkbox" data-cid="${c.id}" aria-label="完了"><div class="txt"><span class="cat">${UI.esc(c.cat)}</span>${UI.esc(c.text)}</div></div>`).join('') || '<div class="empty">未完了の項目はありません 🎉</div>'}
        </div>
      </section>
    </div>

    ${plannedSubs.length ? `
    <div class="section-head-row"><h2 class="section-title" style="font-size:16px">🧩 これから追加予定</h2><span class="section-sub">素材が届いた順にここに並びます</span></div>
    <div class="planned-grid">
      ${plannedSubs.map(s => `<span class="planned-chip">${s.icon} ${UI.esc(s.name)} <small>準備中</small></span>`).join('')}
    </div>` : ''}
    `;

    main.innerHTML = html;

    const jump = document.getElementById('heroSubjJump');
    if (jump) jump.addEventListener('click', () => {
      const el = document.getElementById('home-subjects');
      if (el) { try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { el.scrollIntoView(); } }
    });

    // チェックリストのクイックチェック
    UI.qsa('input[data-cid]', main).forEach(cb => cb.addEventListener('change', () => {
      APP.toggleCheck(cb.dataset.cid); UI.toast('チェックしました'); render(main);
    }));
  }

  window.renderDashboard = render;
})();
