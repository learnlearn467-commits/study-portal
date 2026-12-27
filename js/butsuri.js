/* ============================================================
   butsuri.js — 物理基礎（第06〜12章・公式73 / 演習107 / クイズ252）
   （マジ講義 / クイズ / 公式カード / 演習・公式検索）
   ------------------------------------------------------------
   入力3ファイルのスキーマ差は、このファイルの正規化アダプターで吸収する。
     BUTSURI_PART1 … 第06章 いろいろな力II / 第07章 仕事とエネルギー / 第08章 熱とエネルギー冒頭
     BUTSURI_PART2 … 第08章 熱とエネルギー後半 / 第09章 波の性質I / 第10章 波の性質II / 第11章 電気と磁気前半
     BUTSURI_PART3 … 第11章 電気と磁気後半 / 第12章 エネルギーとその利用
   ※ 第08章（part1+part2）と第11章（part2+part3）は 1 章に統合して表示する。
   ※ p.130–131 と p.140–143 は写真未添付のため未収録（推測で補わない）。
   ============================================================ */
(function () {
  'use strict';

  const esc = UI.esc;
  const RAW = {
    p1: window.BUTSURI_PART1 || null,
    p2: window.BUTSURI_PART2 || null,
    p3: window.BUTSURI_PART3 || null
  };

  /* ---------- 章メタ（表示順・7章統合） ---------- */
  const CHAPTER_LIST = [
    { id: 'ch06', no: '第06章', num: 6, title: 'いろいろな力II', chip: '第06章 いろいろな力II', short: '第06章', pages: 'p.64–77',
      overview: '「圧力は面を押す力 ÷ その面積」。密度・圧力から、トリチェリの実験による大気圧、水圧とU字管、パスカルの原理とピストン、アルキメデスの原理と浮力までを、流体の圧力という1本の線でつなぐ章。' },
    { id: 'ch07', no: '第07章', num: 7, title: '仕事とエネルギー', chip: '第07章 仕事とエネルギー', short: '第07章', pages: 'p.78–101',
      overview: '三角比の拡張（単位円）から、仕事 W = Fs cosθ、仕事の原理・仕事率、運動エネルギー・位置エネルギー・力学的エネルギー保存則、ばねの弾性エネルギー、保存力・非保存力、滑車までを「仕事とエネルギーの収支」で整理する章。' },
    { id: 'ch08', no: '第08章', num: 8, title: '熱とエネルギー', chip: '第08章 熱とエネルギー', short: '第08章', pages: 'p.102–117',
      overview: '熱は分子の熱運動のエネルギーの移動。物質の三態と状態変化、絶対温度、熱量 cal と 4.2 J、比熱・熱容量、潜熱、内部エネルギーと熱力学第1法則、気体の状態変化まで。' },
    { id: 'ch09', no: '第09章', num: 9, title: '波の性質I', chip: '第09章 波の性質I', short: '第09章', pages: 'p.118–129',
      missing: 'p.130–131は写真未添付のため未収録',
      overview: '波は媒質の振動が次々に伝わる現象。正弦波の振幅・波長・周期・振動数と v = fλ、横波と縦波（疎密波）、重ね合わせの原理と波の独立性、定常波の節と腹まで。' },
    { id: 'ch10', no: '第10章', num: 10, title: '波の性質II', chip: '第10章 波の性質II', short: '第10章', pages: 'p.132–139',
      missing: 'p.140–143は写真未添付のため未収録',
      overview: '音は空気を伝わる疎密波。音速 V = 331.5 + 0.6t、音の3要素、うなり、弦の固有振動、開管・閉管の気柱の共鳴、開口端補正まで。' },
    { id: 'ch11', no: '第11章', num: 11, title: '電気と磁気', chip: '第11章 電気と磁気', short: '第11章', pages: 'p.144–163',
      overview: '電流・電圧・抵抗とオームの法則、電力・ジュール熱、直列・並列の合成抵抗から、電流がつくる磁場、電磁力、電磁誘導、モーター・発電機・交流・変圧器・電磁波まで。' },
    { id: 'ch12', no: '第12章', num: 12, title: 'エネルギーとその利用', chip: '第12章 エネルギーとその利用', short: '第12章', pages: 'p.164–171',
      overview: '一次・二次エネルギーと各種発電、太陽光発電・光電効果、原子と同位体・放射線と崩壊・半減期・放射線量の単位（Bq・Gy・Sv）、核分裂と原子力発電、核融合、エネルギーの移り変わり。' }
  ];
  const CHAPTER_BY_ID = {};
  CHAPTER_LIST.forEach(c => { CHAPTER_BY_ID[c.id] = c; });

  /* ---------- 正規化ヘルパー ---------- */
  function txt(v) { return v == null ? '' : String(v).trim(); }
  function dash(v) { const s = txt(v); return (s === '—' || s === '-' || s === '－' || s === '−') ? '' : s; }
  function chapIdOf(v) {
    if (typeof v === 'number') return 'ch' + String(v).padStart(2, '0');
    const s = String(v == null ? '' : v).trim();
    const m = s.match(/(\d+)/);
    if (!m) return s;
    return 'ch' + String(parseInt(m[1], 10)).padStart(2, '0');
  }
  function fmtPages(v) {
    if (v == null) return '';
    if (Array.isArray(v)) {
      const arr = v.map(x => parseInt(x, 10)).filter(x => !isNaN(x));
      if (!arr.length) return '';
      const a = Math.min.apply(null, arr), b = Math.max.apply(null, arr);
      return a === b ? 'p.' + a : 'p.' + a + '–' + b;
    }
    if (typeof v === 'number') return 'p.' + v;
    let s = txt(v).replace(/〜/g, '–').replace(/~/g, '–');
    if (!s) return '';
    if (/^p\./.test(s)) return s;
    s = s.replace(/^pp?\.?/, '');
    const m = s.match(/^(\d+)\s*[-–—]\s*(\d+)$/);
    if (m) return 'p.' + m[1] + '–' + m[2];
    return 'p.' + s;
  }

  /* ---------- 格納先 ---------- */
  const PARTS = {};       // chapterId -> [{src, pages, summary}]
  const FORMULAS = [], FORMULA_BY_KEY = {};
  const SECTIONS = [];
  const QAS = [];
  const PROBLEMS = [], PROBLEM_BY_KEY = {};
  const QUIZZES = [], QUIZ_BY_KEY = {};
  let SEC_SEQ = 0, QA_SEQ = 0;

  function addPart(chId, part) {
    if (!CHAPTER_BY_ID[chId]) return;
    (PARTS[chId] = PARTS[chId] || []).push(part);
  }

  /* ---------- 公式（全73：記号・単位・落とし穴つき） ---------- */
  function addFormula(f, chId, src) {
    if (!CHAPTER_BY_ID[chId]) return;
    const fi = FORMULAS.length;
    const key = 'ph-f-' + fi;
    const item = {
      key: key, fi: fi, chapter: chId, src: src,
      name: txt(f.name), formula: txt(f.formula),
      vars: txt(f.variables != null ? f.variables : f.meaning),
      unit: dash(f.unit),
      pitfall: txt(f.pitfall != null ? f.pitfall : f.pitfalls),
      page: f.page != null ? fmtPages(f.page) : ''
    };
    FORMULAS.push(item); FORMULA_BY_KEY[key] = item;
  }

  /* ---------- 解説セクション（body / ポイント / 例題 / 表） ---------- */
  function addSection(s, chId, src) {
    if (!CHAPTER_BY_ID[chId]) return;
    const points = (s.keyPoints || s.steps || s.points || []).map(txt).filter(Boolean);
    const examples = [];
    ['example', 'example2'].forEach(k => {
      const e = s[k];
      if (e && (e.statement || e.q)) {
        examples.push({
          title: txt(e.title), statement: txt(e.statement != null ? e.statement : e.q),
          steps: (e.steps || []).map(txt).filter(Boolean)
        });
      }
    });
    (s.examples || []).forEach(e => {
      if (e && (e.q != null || e.statement)) {
        examples.push({
          title: txt(e.title), statement: txt(e.q != null ? e.q : e.statement),
          steps: e.a != null ? [txt(e.a)] : (e.steps || []).map(txt).filter(Boolean)
        });
      }
    });
    const notes = (s.notes || []).map(txt).filter(Boolean);
    const tables = [];
    if (s.table) {
      tables.push({
        caption: txt(s.table.caption || s.table.title || ''),
        headers: (s.table.headers || []).map(txt),
        rows: (s.table.rows || []).map(r => (r || []).map(txt)),
        note: txt(s.table.note || '')
      });
    }
    const pagesRaw = s.pages != null ? s.pages : s.page;
    SECTIONS.push({
      si: SEC_SEQ++, key: 'ph-s-' + SEC_SEQ, chapter: chId, src: src,
      title: txt(s.title != null ? s.title : s.heading),
      page: fmtPages(pagesRaw),
      body: txt(s.body), points: points, examples: examples, notes: notes, tables: tables
    });
  }

  /* ---------- つまずきQ&A ---------- */
  function addQa(qa, chId) {
    if (!CHAPTER_BY_ID[chId]) return;
    QAS.push({
      key: 'ph-qa-' + (QA_SEQ++), chapter: chId,
      q: txt(qa.q), a: txt(qa.a), hint: txt(qa.hint || ''),
      page: qa.page != null ? fmtPages(qa.page) : ''
    });
  }

  /* ---------- 演習問題（全107：問85〜130 / 問131〜182 / 問183〜202） ---------- */
  function addProblem(p, src) {
    const num = typeof p.number === 'number' ? p.number
      : (typeof p.id === 'number' ? p.id : parseInt(String(p.id).replace(/\D/g, ''), 10));
    if (!num) return;
    const chId = chapIdOf(p.chapter);
    if (!CHAPTER_BY_ID[chId]) return;
    const work = txt(p.explanation != null ? p.explanation : (p.work != null ? p.work : ''));
    const computed = p.answerSource === 'computed' || p.verified === false;
    const noteParts = [txt(p.verification || ''), txt(p.note || '')].filter(Boolean);
    const item = {
      key: 'ph-p-' + num, num: num, label: txt(p.label) || ('問' + num),
      chapter: chId, src: src, page: fmtPages(p.page),
      title: txt(p.title || ''), statement: txt(p.statement),
      hints: (p.hints || []).map(txt).filter(Boolean),
      answer: txt(p.answer), work: work, computed: computed,
      note: noteParts.join(' ')
    };
    PROBLEMS.push(item); PROBLEM_BY_KEY[item.key] = item;
  }

  /* ---------- クイズ（全252：4択 / 一問一答 / 正誤） ---------- */
  function addQuiz(q, src) {
    const chId = chapIdOf(q.chapter);
    if (!CHAPTER_BY_ID[chId]) return;
    const raw = txt(q.type).toLowerCase();
    let type = 'choice';
    if (raw === 'qa') type = 'flash';
    else if (raw === 'truefalse' || raw === 'tf') type = 'tf';
    else if (/choice|4/.test(raw)) type = 'choice';
    let choices = [];
    if (type === 'choice' || type === 'tf') {
      const rc = (Array.isArray(q.choices) && q.choices.length) ? q.choices
        : ((Array.isArray(q.options) && q.options.length) ? q.options : []);
      choices = rc.map(txt);
    }
    let ai = (typeof q.answerIndex === 'number') ? q.answerIndex : -1;
    const answer = txt(q.answer);
    if ((type === 'choice' || type === 'tf') && (ai < 0 || ai >= choices.length)) {
      const found = choices.findIndex(c => c === answer);
      if (found >= 0) ai = found;
      else if (type === 'tf') ai = answer.indexOf('×') === 0 ? 1 : 0;
      else ai = 0;
    }
    const item = {
      key: 'ph-q-' + src + '-' + txt(q.id), src: src, rawId: txt(q.id),
      chapter: chId, topic: txt(q.topic || q.category || ''),
      type: type, question: txt(q.question), choices: choices,
      answerIndex: ai, answer: answer,
      explanation: txt(q.explanation), hint: txt(q.hint || ''),
      page: q.page != null ? fmtPages(q.page) : ''
    };
    QUIZZES.push(item); QUIZ_BY_KEY[item.key] = item;
  }

  /* ---------- 3ファイルを読み込み・正規化 ---------- */
  (function () {
    const d = RAW.p1; if (!d) return;
    (d.chapters || []).forEach(c => {
      const chId = chapIdOf(c.id);
      addPart(chId, { src: 'p1', pages: fmtPages(c.pageRange), summary: txt(c.summary) });
      (c.formulas || []).forEach(f => addFormula(f, chId, 'p1'));
      (c.sections || []).forEach(s => addSection(s, chId, 'p1'));
      (c.qaPairs || []).forEach(qa => addQa(qa, chId));
    });
    (d.problems || []).forEach(p => addProblem(p, 'p1'));
    (d.quizPairs || []).forEach(q => addQuiz(q, 'p1'));
  })();
  (function () {
    const d = RAW.p2; if (!d) return;
    (d.chapters || []).forEach(c => {
      const chId = chapIdOf(c.number != null ? c.number : c.id);
      addPart(chId, { src: 'p2', pages: fmtPages(c.pages), summary: txt(c.summary) });
      (c.formulas || []).forEach(f => addFormula(f, chId, 'p2'));
      (c.sections || []).forEach(s => addSection(s, chId, 'p2'));
      (c.qaPairs || []).forEach(qa => addQa(qa, chId));
    });
    (d.problems || []).forEach(p => addProblem(p, 'p2'));
    (d.quizPairs || []).forEach(q => addQuiz(q, 'p2'));
  })();
  (function () {
    const d = RAW.p3; if (!d) return;
    (d.chapters || []).forEach(c => {
      const chId = chapIdOf(c.id != null ? c.id : c.chapter);
      addPart(chId, { src: 'p3', pages: fmtPages(c.pageRange), summary: txt(c.summary) });
      (c.formulas || []).forEach(f => addFormula(f, chId, 'p3'));
      (c.sections || []).forEach(s => addSection(s, chId, 'p3'));
      (c.qaPairs || []).forEach(qa => addQa(qa, chId));
    });
    (d.problems || []).forEach(p => addProblem(p, 'p3'));
    (d.quizPairs || []).forEach(q => addQuiz(q, 'p3'));
  })();

  /* 章ごとの一覧（表示順・演習は問番号順） */
  const CHAPTER_FORMULAS = {}, CHAPTER_SECTIONS = {}, CHAPTER_QAS = {}, CHAPTER_PROBLEMS = {}, CHAPTER_QUIZZES = {};
  CHAPTER_LIST.forEach(c => {
    c.parts = PARTS[c.id] || [];
    CHAPTER_FORMULAS[c.id] = FORMULAS.filter(f => f.chapter === c.id);
    CHAPTER_SECTIONS[c.id] = SECTIONS.filter(s => s.chapter === c.id);
    CHAPTER_QAS[c.id] = QAS.filter(q => q.chapter === c.id);
    CHAPTER_PROBLEMS[c.id] = PROBLEMS.filter(p => p.chapter === c.id).sort((a, b) => a.num - b.num);
    CHAPTER_QUIZZES[c.id] = QUIZZES.filter(q => q.chapter === c.id);
  });

  /* ============================================================
     状態
     ============================================================ */
  const SUBJECT = 'physics';
  const state = {
    tab: 'lecture',            // lecture | quiz | card | list
    /* 講義 */
    lecChapter: 'ch06',
    highlight: null,
    /* クイズ */
    quizChapter: 'all', quizFormat: 'mix', quizReview: false, quizCount: 10,
    reviewAuto: false,
    /* 公式カード */
    cardChapter: 'all', cardReview: false,
    /* 検索 */
    listChapter: 'all', listKind: 'all', listReview: false, listFiltersOpen: false,
    search: '', limit: 60
  };

  /* ---------- 共通ヘルパー ---------- */
  function scrollTop() { try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); } }
  function wrongSet() { return new Set(APP.wrongList(SUBJECT).map(x => x.key)); }
  function isStarred(key) { const f = (APP.state().flag && APP.state().flag[SUBJECT]) || {}; return !!f[key]; }
  function starBtn(key) { const on = isStarred(key); return `<button class="star ${on ? 'on' : ''}" type="button" data-star="${esc(key)}">${on ? '★ 苦手' : '☆ 苦手'}</button>`; }
  function bindStars(root) {
    UI.qsa('[data-star]', root).forEach(b => b.addEventListener('click', () => {
      const on = APP.toggleFlag(SUBJECT, b.dataset.star);
      b.classList.toggle('on', on); b.textContent = on ? '★ 苦手' : '☆ 苦手';
    }));
  }
  function applyHighlight() {
    if (!state.highlight) return;
    const id = state.highlight; state.highlight = null;
    const el = document.getElementById(id);
    if (!el) return;
    if (el.tagName === 'DETAILS') el.open = true;
    setTimeout(() => {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { el.scrollIntoView(); }
      el.classList.add('ph-flash');
      el.style.boxShadow = '0 0 0 3px var(--brand)';
      setTimeout(() => { el.style.boxShadow = ''; el.classList.remove('ph-flash'); }, 1800);
    }, 60);
  }

  /* ============================================================
     📖 マジ講義
     ============================================================ */
  function formulaCardHtml(f) {
    const ch = CHAPTER_BY_ID[f.chapter];
    return `<article class="ph-formula" id="ph-formula-${f.fi}">
      <div class="ph-formula-head">
        <span class="badge">${esc(ch.no)}</span>
        <h4 class="ph-formula-name">${esc(f.name)}</h4>
      </div>
      <div class="ph-formula-expr">${esc(f.formula)}</div>
      ${f.vars ? `<div class="ph-frow"><span class="k">記号</span><span class="v">${esc(f.vars)}</span></div>` : ''}
      ${f.unit ? `<div class="ph-frow"><span class="k">単位</span><span class="v">${esc(f.unit)}</span></div>` : ''}
      ${f.pitfall ? `<div class="ph-pitfall"><span class="pf-ic" aria-hidden="true">⚠️</span><span>${esc(f.pitfall)}</span></div>` : ''}
      <div class="ph-formula-foot">
        <span class="ph-meta">${f.page ? esc(f.page) + ' ・ ' : ''}${esc(ch.no)} ${esc(ch.title)}</span>
        ${starBtn(f.key)}
      </div>
    </article>`;
  }

  function tableHtml(tb) {
    const cols = Math.max(tb.headers.length, tb.rows.reduce((n, r) => Math.max(n, r.length), 0));
    if (!cols) return '';
    const head = tb.headers.length ? `<thead><tr>${tb.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : '';
    const body = `<tbody>${tb.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    return `<div class="ph-table">
      <div class="ph-table-title">📊 ${esc(tb.caption || '表で整理')}</div>
      <div class="table-wrap"><table class="compare-table ph-cols-${cols}">${head}${body}</table></div>
      ${tb.note ? `<div class="ph-table-note">📝 ${esc(tb.note)}</div>` : ''}
    </div>`;
  }

  function sectionHtml(s, no) {
    const paras = s.body ? s.body.split(/\n+/).map(x => x.trim()).filter(Boolean) : [];
    return `<div class="ph-sec" id="ph-sec-${s.si}">
      <h4 class="ph-sec-h"><span class="ph-sec-no">${no}</span><span class="ph-sec-t">${esc(s.title)}</span>${s.page ? `<span class="ph-sec-page">${esc(s.page)}</span>` : ''}</h4>
      ${paras.length ? `<div class="ph-sec-body">${paras.map(p => `<p>${esc(p)}</p>`).join('')}</div>` : ''}
      ${s.points.length ? `<div class="ph-points-label">🔑 押さえるポイント</div><ul class="ph-points">${s.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      ${s.examples.map(ex => `<div class="ph-example">
        <div class="ph-example-title">✏️ ${esc(ex.title || '例題')}</div>
        <div class="ph-example-q">${esc(ex.statement)}</div>
        ${ex.steps.length ? `<ol class="ph-example-steps">${ex.steps.map(st => `<li>${esc(st)}</li>`).join('')}</ol>` : ''}
      </div>`).join('')}
      ${s.tables.map(tableHtml).join('')}
      ${s.notes.length ? `<div class="ph-sec-notes">${s.notes.map(n => `<div class="ph-note">📝 ${esc(n)}</div>`).join('')}</div>` : ''}
    </div>`;
  }

  function qaHtml(qa) {
    return `<div class="ph-qa">
      <div class="ph-qa-q"><span class="q" aria-hidden="true">Q</span><span>${esc(qa.q)}</span></div>
      <div class="ph-qa-a"><span class="a" aria-hidden="true">A</span><span>${esc(qa.a)}
        ${qa.hint ? `<div class="ph-qa-hint">💡 ${esc(qa.hint)}</div>` : ''}
        ${qa.page ? `<div class="ph-qa-page">📄 ${esc(qa.page)}</div>` : ''}
      </span></div>
    </div>`;
  }

  function answerNote(p) {
    const base = p.note || '写真に解答の記入はなく、検算による解答です。';
    if (/未確認/.test(base)) return base;
    return base.replace(/。?$/, '。') + '公式解答は未確認。';
  }

  function problemHtml(p) {
    const prev = p.statement.replace(/\s+/g, ' ').slice(0, 32);
    return `<details class="ph-prob" id="ph-prob-${p.num}">
      <summary>
        <span class="ph-prob-no">${esc(p.label)}</span>
        <span class="ph-prob-ttl">${p.title ? `<b>${esc(p.title)}</b> ` : ''}<span class="ph-prob-prev">${esc(prev)}${p.statement.length > 32 ? '…' : ''}</span></span>
        ${p.page ? `<span class="ph-prob-page">${esc(p.page)}</span>` : ''}
      </summary>
      <div class="ph-prob-body">
        <div class="ph-prob-stmt">${esc(p.statement)}</div>
        ${p.hints.length ? `<div class="ph-hints"><b>💡 ヒント</b><ul>${p.hints.map(h => `<li>${esc(h)}</li>`).join('')}</ul></div>` : ''}
        <details class="ph-ans-acc">
          <summary>✅ 解答・途中式を見る</summary>
          <div class="ph-answer"><b>答え：</b>${esc(p.answer)}</div>
          ${p.work ? `<div class="ph-work"><b>途中式・検算：</b><br>${esc(p.work).replace(/\n/g, '<br>')}</div>` : ''}
          ${p.computed ? `<div class="ph-ans-note">※ ${esc(answerNote(p))}</div>` : ''}
        </details>
      </div>
    </details>`;
  }

  function renderLectureTab(host, main) {
    const ch = CHAPTER_BY_ID[state.lecChapter] || CHAPTER_LIST[0];
    state.lecChapter = ch.id;
    const formulas = CHAPTER_FORMULAS[ch.id] || [];
    const sections = CHAPTER_SECTIONS[ch.id] || [];
    const qas = CHAPTER_QAS[ch.id] || [];
    const probs = CHAPTER_PROBLEMS[ch.id] || [];
    const quizN = (CHAPTER_QUIZZES[ch.id] || []).length;
    const ci = CHAPTER_LIST.indexOf(ch);

    host.innerHTML = `<div class="lecture">
      <div class="guide-hero">
        <div class="gh-kicker">📖 マジ講義 ・ 物理基礎</div>
        <h2>${esc(ch.no)} ${esc(ch.title)}</h2>
        <p class="tagline">${esc(ch.overview)}</p>
        <div class="gh-meta">
          <span class="pill">📄 ${esc(ch.pages)}</span>
          <span class="pill">📐 公式 ${formulas.length}</span>
          <span class="pill">✏️ 演習 ${probs.length}問</span>
          <span class="pill">⚡ クイズ ${quizN}問</span>
          ${ch.missing ? `<span class="pill">📷 ${esc(ch.missing)}</span>` : ''}
        </div>
      </div>

      <div class="lecture-block">
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">📚 章を切り替える（第06〜12章・全7章）</div>
          <div class="chapter-chips ph-chchips" style="margin-bottom:0">
            ${CHAPTER_LIST.map(c => `<button class="chapter-chip ${c.id === ch.id ? 'active' : ''}" type="button" data-phch="${c.id}">${esc(c.chip)} <b>公式${(CHAPTER_FORMULAS[c.id] || []).length}</b></button>`).join('')}
          </div>
        </div>
      </div>

      <article class="ph-chapter">
        <div class="ph-chapter-head" id="ph-chapter-${ch.id}">
          <div class="ph-chapter-kicker">物理基礎 ・ ${esc(ch.no)}</div>
          <h2>${esc(ch.title)}</h2>
          <div class="gh-meta">
            <span class="pill">📄 ${esc(ch.pages)}</span>
            <span class="pill">📐 ${formulas.length}公式</span>
            <span class="pill">🧭 ${sections.length}セクション</span>
            <span class="pill">❓ ${qas.length}Q&amp;A</span>
            <span class="pill">✏️ ${probs.length}問</span>
            <span class="pill">⚡ ${quizN}問</span>
          </div>
          <div class="mt12"><button class="btn small primary" type="button" data-phquizch="${ch.id}">⚡ この章でクイズを解く →</button></div>
        </div>

        <div class="ph-subhead" id="ph-summary-${ch.id}">📌 まとめ</div>
        ${ch.parts.map(p => `<div class="lecture-note ph-summary k-core">
          ${ch.parts.length > 1 && p.pages ? `<div class="ph-part-tag">${esc(p.pages)}</div>` : ''}
          ${p.summary.split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}
        </div>`).join('') || '<div class="empty">まとめがありません。</div>'}

        <div class="ph-subhead" id="ph-formulas">📐 公式ボックス（${formulas.length}）</div>
        <div class="ph-formula-grid">${formulas.map(formulaCardHtml).join('') || '<div class="empty">この章の公式データはありません。</div>'}</div>

        <div class="ph-subhead" id="ph-sections">🧭 解説セクション（${sections.length}）</div>
        ${sections.map((s, i) => sectionHtml(s, i + 1)).join('') || '<div class="empty">セクションがありません。</div>'}

        <div class="ph-subhead" id="ph-qa">❓ つまずきQ&amp;A（${qas.length}）</div>
        <div class="ph-qa-list">${qas.map(qaHtml).join('') || '<div class="empty">Q&amp;Aはありません。</div>'}</div>

        <div class="ph-subhead" id="ph-problems">✏️ 収録演習問題（${probs.length}問）</div>
        <p class="ph-prob-lead">写真には解答の記入がないため、解答はすべて検算によるものです（公式解答は未確認）。タップで問題文 → ヒント → 解答・途中式を開けます。</p>
        <div class="ph-probs">${probs.map(problemHtml).join('') || '<div class="empty">この章の演習問題データはありません。</div>'}</div>
      </article>

      <div class="ws-pager">
        ${ci > 0 ? `<button class="btn" type="button" data-phch="${CHAPTER_LIST[ci - 1].id}">← ${esc(CHAPTER_LIST[ci - 1].no)} ${esc(CHAPTER_LIST[ci - 1].title)}</button>` : '<span></span>'}
        ${ci < CHAPTER_LIST.length - 1 ? `<button class="btn primary" type="button" data-phch="${CHAPTER_LIST[ci + 1].id}">${esc(CHAPTER_LIST[ci + 1].no)} ${esc(CHAPTER_LIST[ci + 1].title)} →</button>` : '<span></span>'}
      </div>
    </div>`;

    UI.qsa('[data-phch]', host).forEach(b => b.addEventListener('click', () => {
      state.lecChapter = b.dataset.phch; renderLectureTab(host, main); scrollTop();
    }));
    UI.qsa('[data-phquizch]', host).forEach(b => b.addEventListener('click', () => {
      state.quizChapter = b.dataset.phquizch; state.quizFormat = 'mix'; state.quizReview = false;
      state.tab = 'quiz'; render(main); scrollTop();
    }));
    bindStars(host);
    applyHighlight();
  }

  /* ============================================================
     ⚡ クイズ（UI.runQuiz 流用・全252問）
     ============================================================ */
  function normAns(s) { return String(s || '').replace(/[\s\u3000（）()・,、。.「」『』：:；;]/g, '').toLowerCase(); }

  /* 一問一答 → 4択用の誤答3つ（同じ章の一問一答 → 全体の順に、答えの長さが近いものから） */
  function flashDistractors(q) {
    const target = String(q.answer || '');
    const nt = normAns(target);
    const seen = new Set([nt]);
    const picked = [];
    function accept(x) {
      const a = String(x.answer || '');
      if (!a || a === target) return false;
      const na = normAns(a);
      if (!na || seen.has(na)) return false;
      if (a.indexOf(target) >= 0 || target.indexOf(a) >= 0) return false;
      return true;
    }
    const levels = [
      QUIZZES.filter(x => x.type === 'flash' && x.chapter === q.chapter && q.topic && x.topic === q.topic),
      QUIZZES.filter(x => x.type === 'flash' && x.chapter === q.chapter),
      QUIZZES.filter(x => x.type === 'flash'),
      QUIZZES
    ];
    function tryPool(pool) {
      const cands = pool.filter(x => x.key !== q.key && accept(x));
      if (!cands.length) return;
      cands.sort((a, b) => Math.abs(a.answer.length - target.length) - Math.abs(b.answer.length - target.length));
      const top = UI.shuffle(cands.slice(0, Math.min(cands.length, 24)));
      for (const x of top) {
        if (picked.length >= 3) break;
        if (!accept(x)) continue;
        seen.add(normAns(x.answer));
        picked.push(x.answer);
      }
    }
    for (const pool of levels) {
      if (picked.length >= 3) break;
      tryPool(pool);
    }
    return picked.slice(0, 3);
  }

  function buildQuestion(q) {
    const ch = CHAPTER_BY_ID[q.chapter] || {};
    let choices, answerIndex;
    if (q.type === 'choice') {
      const arr = UI.shuffle(q.choices.map((c, i) => ({ c: c, ok: i === q.answerIndex })));
      choices = arr.map(x => x.c);
      answerIndex = arr.findIndex(x => x.ok);
      if (answerIndex < 0) answerIndex = 0;
    } else if (q.type === 'tf') {
      choices = q.choices.slice();
      answerIndex = (q.answerIndex >= 0 && q.answerIndex < choices.length) ? q.answerIndex : 0;
    } else {
      const ds = flashDistractors(q);
      const arr = UI.shuffle([{ c: q.answer, ok: true }].concat(ds.map(c => ({ c: c, ok: false }))));
      choices = arr.map(x => x.c);
      answerIndex = arr.findIndex(x => x.ok);
      if (answerIndex < 0) answerIndex = 0;
    }
    const subParts = [];
    if (ch.no) subParts.push(ch.no + ' ' + ch.title);
    if (q.topic) subParts.push(q.topic);
    const fmt = q.type === 'choice' ? '4択' : (q.type === 'tf' ? '正誤（○×）' : '一問一答（4択）');
    return {
      key: q.key,
      prompt: esc(q.question),
      sub: esc(subParts.join(' ・ ')) + ' — ' + fmt,
      choices: choices.map(esc),
      answer: answerIndex,
      explain: `<span class="ec-answer">${esc(q.answer)}</span>${q.explanation ? '<br>' + esc(q.explanation) : ''}`,
      hint: q.hint ? esc(q.hint) : `📖 マジ講義「${esc(ch.no || '')} ${esc(ch.title || '')}」`
    };
  }

  function quizPool() {
    let list = QUIZZES;
    if (state.quizChapter !== 'all') list = list.filter(q => q.chapter === state.quizChapter);
    if (state.quizFormat === 'choice') list = list.filter(q => q.type === 'choice');
    else if (state.quizFormat === 'flash') list = list.filter(q => q.type === 'flash' || q.type === 'tf');
    if (state.quizReview) { const ks = wrongSet(); list = list.filter(q => ks.has(q.key)); }
    return list;
  }
  function buildQuestions() {
    const pool = quizPool();
    const picked = UI.sample(pool, Math.min(pool.length, state.quizCount));
    return picked.map(buildQuestion);
  }
  function reviewQuestions() {
    const keys = APP.wrongList(SUBJECT).map(x => x.key);
    const out = [], seen = new Set();
    keys.forEach(k => {
      if (seen.has(k)) return;
      if (QUIZ_BY_KEY[k]) { seen.add(k); out.push(buildQuestion(QUIZ_BY_KEY[k])); return; }
      const f = FORMULA_BY_KEY[k];
      if (f) {
        let q = QUIZZES.find(x => !seen.has(x.key) && (x.question.indexOf(f.name) >= 0 || x.answer.indexOf(f.name) >= 0 || x.explanation.indexOf(f.name) >= 0));
        if (!q) q = QUIZZES.find(x => !seen.has(x.key) && x.chapter === f.chapter);
        if (q) { seen.add(q.key); out.push(buildQuestion(q)); }
        return;
      }
      const p = PROBLEM_BY_KEY[k];
      if (p) {
        const q = QUIZZES.find(x => !seen.has(x.key) && x.chapter === p.chapter);
        if (q) { seen.add(q.key); out.push(buildQuestion(q)); }
      }
    });
    return UI.sample(out, Math.min(out.length, state.quizCount));
  }
  function quizTitle() {
    if (state.quizChapter === 'all') return '物理基礎 クイズ';
    const ch = CHAPTER_BY_ID[state.quizChapter];
    return ch ? ch.no + ' ' + ch.title + ' クイズ' : '物理基礎 クイズ';
  }

  function startQuiz(main, host, questions, title) {
    if (!questions.length) { UI.toast('出題できる問題がありません'); return; }
    const setup = UI.qs('.quiz-setup', host);
    const stage = UI.qs('#phStage', host);
    if (!setup || !stage) return;
    main.classList.add('in-quiz'); setup.classList.add('hidden');
    scrollTop();
    UI.runQuiz(stage, {
      subject: SUBJECT, title: title,
      questions: questions,
      onExit: () => { main.classList.remove('in-quiz'); setup.classList.remove('hidden'); stage.innerHTML = ''; }
    });
  }

  function chipsHtml(defs, current, attr) {
    return defs.map(([v, l]) => `<button class="chip ${current === v ? 'active' : ''}" type="button" ${attr}="${esc(v)}">${l}</button>`).join('');
  }

  function renderQuizTab(host, main) {
    if (state.quizChapter !== 'all' && !CHAPTER_BY_ID[state.quizChapter]) state.quizChapter = 'all';
    const base = QUIZZES.filter(q => state.quizChapter === 'all' || q.chapter === state.quizChapter);
    const choiceN = base.filter(q => q.type === 'choice').length;
    const flashN = base.filter(q => q.type === 'flash' || q.type === 'tf').length;
    const chapterDefs = [['all', `すべて（${QUIZZES.length}）`]].concat(CHAPTER_LIST.map(c => [c.id, `${esc(c.no)}（${CHAPTER_QUIZZES[c.id].length}）`]));

    const pool = quizPool();
    const n = Math.min(pool.length, state.quizCount);

    host.innerHTML = `<div class="quiz-setup">
      <div class="lecture-block">
        <div class="setup-block">
          <div class="setup-label">📚 出題する章</div>
          <div class="chips">${chipsHtml(chapterDefs, state.quizChapter, 'data-phqch')}</div>
        </div>
        <div class="setup-block">
          <div class="setup-label">✍️ 出題形式</div>
          <div class="chips">
            <button class="chip ${state.quizFormat === 'mix' ? 'active' : ''}" type="button" data-phformat="mix">混在（${choiceN + flashN}）</button>
            <button class="chip ${state.quizFormat === 'choice' ? 'active' : ''}" type="button" data-phformat="choice">4択のみ（${choiceN}）</button>
            <button class="chip ${state.quizFormat === 'flash' ? 'active' : ''}" type="button" data-phformat="flash">一問一答・正誤（${flashN}）</button>
            <button class="chip ${state.quizReview ? 'active' : ''}" type="button" data-phrev>★ 苦手のみ</button>
          </div>
          <p class="small muted mt8">一問一答は、ほかの答えから選択肢を自動生成して4択で出題します。正誤問題は○×の2択で出題します。</p>
        </div>
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">🔢 問題数</div>
          <div class="chips">${[5, 10, 20].map(v => `<button class="chip ${state.quizCount === v ? 'active' : ''}" type="button" data-phcount="${v}">${v}問</button>`).join('')}</div>
        </div>
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${pool.length}</b> 問 ・ 出題 <b>${n}</b> 問</div>
          <div class="btn-row"><button class="btn primary big" id="phQuizStart" type="button">クイズ開始 →</button></div>
        </div>
      </div>
    </div><div id="phStage"></div>`;

    const redraw = () => renderQuizTab(host, main);
    UI.qsa('[data-phqch]', host).forEach(b => b.addEventListener('click', () => { state.quizChapter = b.dataset.phqch; redraw(); }));
    UI.qsa('[data-phformat]', host).forEach(b => b.addEventListener('click', () => { state.quizFormat = b.dataset.phformat; redraw(); }));
    const rev = UI.qs('[data-phrev]', host);
    if (rev) rev.addEventListener('click', () => { state.quizReview = !state.quizReview; redraw(); });
    UI.qsa('[data-phcount]', host).forEach(b => b.addEventListener('click', () => { state.quizCount = Number(b.dataset.phcount); redraw(); }));
    UI.qs('#phQuizStart', host).addEventListener('click', () => {
      const qs = buildQuestions();
      if (!qs.length) { UI.toast('この条件に問題がありません'); return; }
      startQuiz(main, host, qs, quizTitle());
    });
  }

  /* ============================================================
     🃏 公式カード（全73公式）
     ============================================================ */
  function cardPool() {
    let list = FORMULAS;
    if (state.cardChapter !== 'all') list = list.filter(f => f.chapter === state.cardChapter);
    if (state.cardReview) { const ks = wrongSet(); list = list.filter(f => ks.has(f.key)); }
    return list;
  }
  function formulaBack(f) {
    const ch = CHAPTER_BY_ID[f.chapter];
    return `<div class="answer" style="font-size:22px">${esc(f.formula)}</div>
      <div class="small muted" style="margin-top:4px">${esc(f.name)}</div>
      ${f.vars ? `<h4>記号・意味</h4><div>${esc(f.vars)}</div>` : ''}
      ${f.unit ? `<h4>単位</h4><div>${esc(f.unit)}</div>` : ''}
      ${f.pitfall ? `<h4>落とし穴</h4><div>${esc(f.pitfall)}</div>` : ''}
      <h4>章</h4><div>${esc(ch.no)} ${esc(ch.title)}${f.page ? ' ・ ' + esc(f.page) : ''}</div>`;
  }

  function renderCardTab(host, main) {
    if (state.cardChapter !== 'all' && !CHAPTER_BY_ID[state.cardChapter]) state.cardChapter = 'all';
    const chapterDefs = [['all', `すべて（${FORMULAS.length}）`]].concat(CHAPTER_LIST.map(c => [c.id, `${esc(c.no)}（${CHAPTER_FORMULAS[c.id].length}）`]));
    const cnt = cardPool().length;

    host.innerHTML = `<div class="quiz-setup">
      <div class="lecture-block">
        <div class="setup-block">
          <div class="setup-label">📚 カードの章</div>
          <div class="chips">${chipsHtml(chapterDefs, state.cardChapter, 'data-phcch')}</div>
        </div>
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">⭐ 復習</div>
          <div class="chips"><button class="chip ${state.cardReview ? 'active' : ''}" type="button" data-phcrev>★ 苦手のみ</button></div>
        </div>
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${cnt}</b> 枚 ・ タップで裏返して「わかった／もう一度」</div>
          <div class="btn-row"><button class="btn primary big" id="phCardStart" type="button">公式カードを始める →</button></div>
        </div>
      </div>
    </div><div id="phCardStage"></div>`;

    const redraw = () => renderCardTab(host, main);
    UI.qsa('[data-phcch]', host).forEach(b => b.addEventListener('click', () => { state.cardChapter = b.dataset.phcch; redraw(); }));
    const rev = UI.qs('[data-phcrev]', host);
    if (rev) rev.addEventListener('click', () => { state.cardReview = !state.cardReview; redraw(); });
    UI.qs('#phCardStart', host).addEventListener('click', () => {
      const list = cardPool();
      if (!list.length) { UI.toast('この条件にカードがありません'); return; }
      const cards = list.map(f => {
        const ch = CHAPTER_BY_ID[f.chapter];
        return {
          key: f.key, front: esc(f.name),
          hint: [ch.no + ' ' + ch.title, f.unit].filter(Boolean).map(esc).join(' ・ '),
          back: formulaBack(f)
        };
      });
      const setup = UI.qs('.quiz-setup', host), stage = UI.qs('#phCardStage', host);
      main.classList.add('in-quiz'); setup.classList.add('hidden');
      scrollTop();
      UI.runDeck(stage, {
        subject: SUBJECT, title: '物理基礎 公式カード',
        cards: UI.shuffle(cards),
        onExit: () => { main.classList.remove('in-quiz'); setup.classList.remove('hidden'); stage.innerHTML = ''; }
      });
    });
  }

  /* ============================================================
     🔍 演習・公式検索（公式73＋演習107）
     ============================================================ */
  function listSource() {
    const out = [];
    FORMULAS.forEach(f => {
      const ch = CHAPTER_BY_ID[f.chapter];
      out.push({
        kind: 'formula', kindLabel: '📐 公式', key: f.key, ref: f.fi,
        chapter: f.chapter, keyStr: f.key,
        title: f.name, expr: f.formula,
        desc: [f.vars, f.unit ? '単位：' + f.unit : '', f.pitfall ? '⚠️ ' + f.pitfall : ''].filter(Boolean).join(' ／ '),
        meta: [ch.no + ' ' + ch.title, f.page].filter(Boolean).join(' ・ '),
        hay: [f.name, f.formula, f.vars, f.unit, f.pitfall, ch.no, ch.title, '公式'].join(' ').toLowerCase()
      });
    });
    PROBLEMS.forEach(p => {
      const ch = CHAPTER_BY_ID[p.chapter];
      out.push({
        kind: 'problem', kindLabel: '✏️ 演習', key: p.key, ref: p.num,
        chapter: p.chapter, keyStr: p.key,
        title: p.label + (p.title ? ' ' + p.title : ''),
        expr: p.statement.replace(/\s+/g, ' ').slice(0, 110) + (p.statement.length > 110 ? '…' : ''),
        desc: '答え：' + p.answer.replace(/\s+/g, ' ').slice(0, 110) + (p.answer.length > 110 ? '…' : ''),
        meta: [ch.no + ' ' + ch.title, p.page, '検算解答'].filter(Boolean).join(' ・ '),
        hay: [p.label, '問' + p.num, p.title, p.statement, p.answer, p.work, (p.hints || []).join(' '), ch.no, ch.title, '演習'].join(' ').toLowerCase()
      });
    });
    return out;
  }
  const LIST_SOURCE = listSource();

  function listFiltered() {
    const q = state.search.trim().toLowerCase();
    const ks = wrongSet();
    return LIST_SOURCE.filter(it => {
      if (state.listChapter !== 'all' && it.chapter !== state.listChapter) return false;
      if (state.listKind !== 'all' && it.kind !== state.listKind) return false;
      if (state.listReview && (it.kind !== 'formula' || !ks.has(it.key))) return false;
      if (q && it.hay.indexOf(q) < 0) return false;
      return true;
    });
  }

  function listHtml() {
    const q = state.search.trim();
    const all = listFiltered();
    const shown = all.slice(0, state.limit);
    return `<div class="small muted">${all.length} 件ヒット${all.length > shown.length ? `（上位 ${shown.length} 件を表示）` : ''}</div>
      <div class="list mt12">
        ${shown.map(it => `<div class="row-item">
          <span class="idx">${it.kind === 'formula' ? '📐' : esc('問' + it.ref)}</span>
          <div class="body">
            <div class="en"><span class="badge" style="font-size:var(--fs-caption);margin-right:var(--sp-1)">${esc(it.kindLabel)}</span>${UI.hl(it.title, q)}</div>
            <div class="ph-list-expr">${UI.hl(it.expr, q)}</div>
            <div class="ja">${UI.hl(it.desc, q)}</div>
            <div class="eq">${UI.hl(it.meta, q)}</div>
            <div class="chips" style="margin-top:var(--sp-2)"><button class="kb-list-open" type="button" data-phopen="${esc(it.kind)}:${it.ref}">📖 講義で見る</button></div>
          </div>
          <div class="acts">${it.kind === 'formula' ? starBtn(it.keyStr) : ''}</div>
        </div>`).join('') || '<div class="empty">見つかりませんでした。別の言葉で検索してみてください。</div>'}
      </div>
      ${all.length > shown.length ? `<div class="center mt12"><button class="btn small" id="phMore" type="button">もっと見る（＋60）</button></div>` : ''}`;
  }

  function bindListWrap(wrap, main) {
    const more = UI.qs('#phMore', wrap);
    if (more) more.addEventListener('click', () => { state.limit += 60; wrap.innerHTML = listHtml(); bindListWrap(wrap, main); });
    UI.qsa('[data-phopen]', wrap).forEach(b => b.addEventListener('click', () => {
      const parts = b.dataset.phopen.split(':');
      openInLecture(parts[0], parts[1], main);
    }));
    bindStars(wrap);
  }

  function openInLecture(kind, ref, main) {
    if (kind === 'formula') {
      const f = FORMULAS[Number(ref)]; if (!f) return;
      state.tab = 'lecture'; state.lecChapter = f.chapter; state.highlight = 'ph-formula-' + f.fi;
    } else {
      const p = PROBLEM_BY_KEY['ph-p-' + Number(ref)]; if (!p) return;
      state.tab = 'lecture'; state.lecChapter = p.chapter; state.highlight = 'ph-prob-' + p.num;
    }
    state.search = ''; state.limit = 60;
    render(main);
  }

  function renderListTab(host, main) {
    if (state.listChapter !== 'all' && !CHAPTER_BY_ID[state.listChapter]) state.listChapter = 'all';
    const chapterDefs = [['all', `すべての章（${LIST_SOURCE.length}）`]]
      .concat(CHAPTER_LIST.map(c => [c.id, `${esc(c.no)}（${LIST_SOURCE.filter(x => x.chapter === c.id).length}）`]));
    const filterActive = state.listChapter !== 'all' || state.listKind !== 'all' || state.listReview;
    const filterState = [
      state.listChapter === 'all' ? 'すべての章' : (CHAPTER_BY_ID[state.listChapter] || {}).no,
      state.listKind === 'all' ? 'すべての種類' : (state.listKind === 'formula' ? '公式のみ' : '演習のみ'),
      state.listReview ? '★苦手のみ' : ''
    ].filter(Boolean).join(' ・ ');

    host.innerHTML = `<div class="lecture-block" style="margin-bottom:16px">
        <label class="setup-label" for="phSearch" style="margin-bottom:8px">🔍 公式・演習を横断検索</label>
        <input type="search" id="phSearch" placeholder="例：浮力、比熱、オームの法則、電磁誘導、半減期、問100" value="${esc(state.search)}" aria-label="物理基礎の公式・演習を検索">
        <details class="acc ph-list-filters" ${(state.listFiltersOpen || filterActive) ? 'open' : ''}>
          <summary><span>🎯 章・種類でしぼる</span>${filterActive ? `<small class="ph-filter-state">${esc(filterState)}</small>` : ''}</summary>
          <div class="acc-body">
            <div class="setup-block">
              <div class="setup-label">📚 章でしぼる</div>
              <div class="chips">${chipsHtml(chapterDefs, state.listChapter, 'data-phlch')}</div>
            </div>
            <div class="setup-block" style="margin-bottom:0">
              <div class="setup-label">🧩 種類でしぼる</div>
              <div class="chips" style="align-items:center">
                <button class="chip ${state.listKind === 'all' ? 'active' : ''}" type="button" data-phlkind="all">すべての種類（${LIST_SOURCE.length}）</button>
                <button class="chip ${state.listKind === 'formula' ? 'active' : ''}" type="button" data-phlkind="formula">📐 公式（${FORMULAS.length}）</button>
                <button class="chip ${state.listKind === 'problem' ? 'active' : ''}" type="button" data-phlkind="problem">✏️ 演習（${PROBLEMS.length}）</button>
                <button class="chip ${state.listReview ? 'active' : ''}" type="button" data-phlistrev>★ 苦手のみ</button>
              </div>
            </div>
          </div>
        </details>
      </div>
      <div class="lecture-block" id="phListWrap"></div>`;

    const wrap = UI.qs('#phListWrap', host);
    wrap.innerHTML = listHtml(); bindListWrap(wrap, main);
    const sb = UI.qs('#phSearch', host);
    if (sb) sb.addEventListener('input', () => {
      state.search = sb.value; state.limit = 60;
      wrap.innerHTML = listHtml(); bindListWrap(wrap, main);
    });
    const fd = UI.qs('.ph-list-filters', host);
    if (fd) fd.addEventListener('toggle', () => { state.listFiltersOpen = fd.open; });
    UI.qsa('[data-phlch]', host).forEach(b => b.addEventListener('click', () => {
      state.listChapter = b.dataset.phlch; state.limit = 60; renderListTab(host, main);
    }));
    UI.qsa('[data-phlkind]', host).forEach(b => b.addEventListener('click', () => {
      state.listKind = b.dataset.phlkind; state.limit = 60; renderListTab(host, main);
    }));
    const rev = UI.qs('[data-phlistrev]', host);
    if (rev) rev.addEventListener('click', () => { state.listReview = !state.listReview; state.limit = 60; renderListTab(host, main); });
  }

  /* ============================================================
     ルーター
     ============================================================ */
  function render(main, query) {
    query = query || {};
    if (query.mode === 'review') { state.tab = 'quiz'; state.reviewAuto = true; }
    if (query.tab) {
      const t = query.tab;
      if (t === 'lecture' || t === 'guide') state.tab = 'lecture';
      else if (t === 'quiz') state.tab = 'quiz';
      else if (t === 'card' || t === 'flash') state.tab = 'card';
      else if (t === 'list' || t === 'search') state.tab = 'list';
    }

    const modes = [
      { id: 'lecture', icon: '📖', label: 'マジ講義', sub: 'まとめ・公式・演習' },
      { id: 'quiz', icon: '⚡', label: 'クイズ', sub: '4択・一問一答・正誤' },
      { id: 'card', icon: '🃏', label: '公式カード', sub: '表裏で確認' },
      { id: 'list', icon: '🔍', label: '演習・公式検索', sub: '公式73・演習107' }
    ];

    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">PHYSICS ・ 物理基礎</div><h1 class="kb-h1">🧲 物理基礎</h1><p>第06〜12章（全7章）。<b>公式73</b>・<b>演習107問</b>・<b>クイズ252問</b>。<b>マジ講義</b>で読んで、<b>クイズ</b>で確認。</p></div>
      </div>
      ${UI.modebar(modes, state.tab)}
      <div id="phBody"></div>`;

    const body = UI.qs('#phBody', main);
    UI.qsa('.mode-item', main).forEach(b => b.addEventListener('click', () => { state.tab = b.dataset.mode; render(main); scrollTop(); }));

    if (state.tab === 'lecture') renderLectureTab(body, main);
    else if (state.tab === 'quiz') {
      renderQuizTab(body, main);
      if (state.reviewAuto) {
        state.reviewAuto = false;
        const qs = reviewQuestions();
        if (qs.length) startQuiz(main, body, qs, '物理基礎 苦手復習');
        else UI.toast('苦手キューは空です');
      }
    } else if (state.tab === 'card') renderCardTab(body, main);
    else renderListTab(body, main);
  }

  window.renderPhysics = render;
  window.BUTSURI_DATA = {
    CHAPTERS: CHAPTER_LIST, CHAPTER_BY_ID: CHAPTER_BY_ID,
    CHAPTER_FORMULAS: CHAPTER_FORMULAS, CHAPTER_SECTIONS: CHAPTER_SECTIONS, CHAPTER_QAS: CHAPTER_QAS,
    CHAPTER_PROBLEMS: CHAPTER_PROBLEMS, CHAPTER_QUIZZES: CHAPTER_QUIZZES,
    FORMULAS: FORMULAS, SECTIONS: SECTIONS, QAS: QAS, PROBLEMS: PROBLEMS, QUIZZES: QUIZZES,
    FORMULA_BY_KEY: FORMULA_BY_KEY, PROBLEM_BY_KEY: PROBLEM_BY_KEY, QUIZ_BY_KEY: QUIZ_BY_KEY,
    LIST_SOURCE: LIST_SOURCE, buildQuestion: buildQuestion,
    counts: {
      formulas: FORMULAS.length, problems: PROBLEMS.length, quiz: QUIZZES.length,
      choice: QUIZZES.filter(q => q.type === 'choice').length,
      flash: QUIZZES.filter(q => q.type === 'flash').length,
      tf: QUIZZES.filter(q => q.type === 'tf').length,
      sections: SECTIONS.length, qa: QAS.length, chapters: CHAPTER_LIST.length
    }
  };
})();
