/* ============================================================
   kokyo.js — 公共（p.16〜203・単元①〜⑮＋補講）
   用語1,019 / 比較表160 / 判例17 / チェック問題23 / クイズ482
   （📖 マジ講義＋SVG図解6点 / ⚡ クイズ / 🔍 用語・判例検索）
   ------------------------------------------------------------
   5つの入力ファイル（KOKYO_PART1〜5）のスキーマ差は、このファイルの
   正規化アダプターで吸収する。
     PART1 … ①〜③（p.16–55、tables は headers、keyTerms は語の文字列）
     PART2 … ③補遺 3S（p.56–59）・④・⑤・⑥（p.60–95）
     PART3 … ⑥補遺 6S（p.96–101）・⑦・⑧・⑨（p.102–135）
     PART4 … ⑩ 10S（p.136–139）・⑪・⑫・⑬・⑭冒頭（p.140–175）
     PART5 … ⑭（p.176–183）・⑮・補講 K（p.184–203）
   ※ ③（ch1-3＋3S）、⑥（6＋6S）、⑭（14冒頭＋14）は1単元に統合。
   ============================================================ */
(function () {
  'use strict';

  const esc = UI.esc;
  const RAW = {
    p1: window.KOKYO_PART1 || null,
    p2: window.KOKYO_PART2 || null,
    p3: window.KOKYO_PART3 || null,
    p4: window.KOKYO_PART4 || null,
    p5: window.KOKYO_PART5 || null
  };

  /* ---------- 単元メタ（表示順・16単元） ---------- */
  const UNIT_DEFS = [
    { id: 'u01', mark: '①', title: '民主政治の基本原理', chip: '① 民主政治の基本原理', short: '民主政治の基本原理', pages: 'p.16–29',
      overview: '民主政治の4条件から、法の支配・国民主権・権力分立、社会契約説（ホッブズ・ロック・ルソー）、人権宣言の歴史、各国の政治制度まで。' },
    { id: 'u02', mark: '②', title: '日本国憲法と平和主義', chip: '② 日本国憲法と平和主義', short: '日本国憲法と平和主義', pages: 'p.30–41',
      overview: '明治憲法と日本国憲法のちがい、象徴天皇制と国事行為、憲法改正手続き、第9条の平和主義と冷戦後の日本の安全保障。' },
    { id: 'u03', mark: '③', title: '基本的人権の保障', chip: '③ 基本的人権の保障', short: '基本的人権の保障', pages: 'p.42–59',
      overview: '人権の主体・公共の福祉から、平等権・自由権・社会権・参政権・請求権・新しい人権まで、17件の重要判例とあわせて。' },
    { id: 'u04', mark: '④', title: '日本の統治機構', chip: '④ 日本の統治機構', short: '日本の統治機構', pages: 'p.60–75',
      overview: '国会・内閣・裁判所の三権分立と議院内閣制。衆議院の優越、解散と総辞職、三審制・司法権の独立・違憲審査権。' },
    { id: 'u05', mark: '⑤', title: '地方自治と日本政治の諸問題', chip: '⑤ 地方自治と日本政治', short: '地方自治と日本政治', pages: 'p.76–89',
      overview: '地方自治の二元代表制と直接請求制度、地方財政、選挙制度（小選挙区比例代表並立制・ドント式）、政党政治、行政の民主化。' },
    { id: 'u06', mark: '⑥', title: '現代の市場経済', chip: '⑥ 現代の市場経済', short: '現代の市場経済', pages: 'p.90–101',
      overview: '需要と供給の曲線とシフト、市場の失敗、寡占、資本主義と社会主義（マルクス・ケインズ）、現代経済と企業・会社法。' },
    { id: 'u07', mark: '⑦', title: '国民所得と経済成長', chip: '⑦ 国民所得と経済成長', short: '国民所得と経済成長', pages: 'p.102–107',
      overview: '国民所得と国富（GDP・GNP・NNP）、三面等価の原則、名目・実質経済成長率、景気循環の4局面。' },
    { id: 'u08', mark: '⑧', title: '金融と財政', chip: '⑧ 金融と財政', short: '金融と財政', pages: 'p.108–121',
      overview: '通貨と物価、金融政策（公開市場操作・操作目標）、財政の3機能と財政政策、直接税・間接税、国債とプライマリー・バランス。' },
    { id: 'u09', mark: '⑨', title: '日本経済の発展と課題', chip: '⑨ 日本経済の発展と課題', short: '日本経済の発展と課題', pages: 'p.122–135',
      overview: '戦後日本経済の歩み（高度経済成長・バブル・失われた10年）、中小企業問題、農業問題、消費者問題、成人年齢の引下げ。' },
    { id: 'u10', mark: '⑩', title: '公害問題と資源リサイクル', chip: '⑩ 公害・資源リサイクル', short: '公害・資源リサイクル', pages: 'p.136–139',
      overview: '公害の歴史と四大公害訴訟、公害規制の原則（PPP・無過失責任・総量規制）、循環型社会と3R・資源リサイクル関連法。' },
    { id: 'u11', mark: '⑪', title: '労働・社会保障問題', chip: '⑪ 労働・社会保障問題', short: '労働・社会保障問題', pages: 'p.140–155',
      overview: '労働三権と労働三法、労働基準法・働き方改革・日本的雇用慣行、社会保障の4つの柱と類型、高齢化と負担の課題。' },
    { id: 'u12', mark: '⑫', title: '国際社会の成立と国際機関', chip: '⑫ 国際社会と国際機関', short: '国際社会と国際機関', pages: 'p.156–165',
      overview: '国家の領域と国際法、国際連盟と集団安全保障、国際連合の主要機関とPKO、国連軍・PKO・多国籍軍のちがい。' },
    { id: 'u13', mark: '⑬', title: '戦後の国際政治', chip: '⑬ 戦後の国際政治', short: '戦後の国際政治', pages: 'p.166–173',
      overview: '冷戦の展開と終結、地域紛争とパレスチナ問題、軍縮・非核地帯、日本の戦後外交と国際社会への復帰。' },
    { id: 'u14', mark: '⑭', title: '国際経済のしくみ', chip: '⑭ 国際経済のしくみ', short: '国際経済のしくみ', pages: 'p.174–183',
      overview: '比較生産費説と比較優位、国際分業と貿易、国際収支の内訳、外国為替相場の変動とその影響。' },
    { id: 'u15', mark: '⑮', title: '戦後国際経済の諸問題', chip: '⑮ 戦後国際経済の諸問題', short: '戦後国際経済の諸問題', pages: 'p.184–199',
      overview: 'ブレトンウッズ体制から変動相場制へ、南北問題とODA、地域的経済統合、世界金融危機。' },
    { id: 'u16', mark: '補講', title: '課題追究学習', chip: '補講 課題追究学習', short: '課題追究学習', pages: 'p.200–203',
      overview: '課題追究学習の進め方（ブレインストーミング・KJ法）、情報収集（インタビュー・アンケート・全数／標本調査）、発表の方法。' }
  ];
  const UNIT_BY_ID = {};
  UNIT_DEFS.forEach(u => {
    u.parts = []; u.sections = []; u.cases = []; u.check = [];
    u.terms = []; u.quizzes = []; u.themes = [];
    UNIT_BY_ID[u.id] = u;
  });

  /* PART → 統合単元ID のマップ */
  const UNIT_OF = {
    p1: { 'ch1-1': 'u01', 'ch1-2': 'u02', 'ch1-3': 'u03' },
    p2: { '3S': 'u03', '4': 'u04', '5': 'u05', '6': 'u06' },
    p3: { '6S': 'u06', '7': 'u07', '8': 'u08', '9': 'u09' },
    p4: { '10S': 'u10', '11': 'u11', '12': 'u12', '13': 'u13', '14': 'u14' },
    p5: { '14': 'u14', '15': 'u15', 'K': 'u16' }
  };

  /* ---------- 正規化ヘルパー ---------- */
  function txt(v) { return v == null ? '' : String(v).trim(); }
  function rangeStr(v) {
    if (v == null) return '';
    if (Array.isArray(v)) {
      const a = v.map(x => parseInt(x, 10)).filter(x => !isNaN(x));
      if (!a.length) return '';
      const lo = Math.min.apply(null, a), hi = Math.max.apply(null, a);
      return lo === hi ? 'p.' + lo : 'p.' + lo + '–' + hi;
    }
    let s = String(v).trim().replace(/〜/g, '–').replace(/~/g, '–');
    s = s.replace(/^pp?\.\s*/i, '');
    const m = s.match(/^(\d+)\s*[-–—]\s*(\d+)$/);
    if (m) return 'p.' + m[1] + '–' + m[2];
    if (/^\d+$/.test(s)) return 'p.' + s;
    return s ? 'p.' + s : '';
  }
  function pageStr(v) { return (v == null || v === '') ? '' : 'p.' + v; }
  function normTable(t) {
    t = t || {};
    const headers = (t.headers || t.columns || []).map(txt);
    const rows = (t.rows || []).map(r => (Array.isArray(r) ? r : [r]).map(txt));
    return {
      caption: txt(t.title || t.caption), headers: headers, rows: rows,
      note: txt(t.note), page: pageStr(t.sourcePage)
    };
  }

  /* ---------- 格納先 ---------- */
  const SECTIONS = [], TERMS = [], CASES = [], CHECKS = [], QUIZZES = [];
  const TERM_BY_KEY = {}, CASE_BY_KEY = {}, QUIZ_BY_KEY = {};
  let SEC_SEQ = 0;

  function addPart(uid, part) {
    const u = UNIT_BY_ID[uid]; if (!u) return;
    u.parts.push(part);
  }
  function addTheme(uid, t) {
    const u = UNIT_BY_ID[uid]; if (!u) return;
    if (typeof t === 'string') {
      const m = t.split(/\s+[—–-]\s+/);
      u.themes.push({ heading: txt(m[0]), point: txt(m.slice(1).join(' — ')) });
    } else if (t && typeof t === 'object') {
      u.themes.push({ heading: txt(t.heading || t.title), point: txt(t.point || '') });
    }
  }
  function addSection(uid, s, src, flags) {
    const u = UNIT_BY_ID[uid]; if (!u) return;
    flags = flags || {};
    const sec = {
      key: 'kj-s-' + (SEC_SEQ + 1), seq: SEC_SEQ + 1, unit: uid, src: src,
      isSupplement: !!flags.isSupplement, isPartial: !!flags.isPartial,
      heading: txt(s.heading || s.title),
      pages: rangeStr(s.pageRange != null ? s.pageRange : s.pages),
      bullets: (s.bullets || []).map(txt).filter(Boolean),
      tables: (s.tables || []).map(normTable),
      themeText: Array.isArray(s.themes) ? s.themes.map(txt).join(' / ') : txt(s.themes)
    };
    SEC_SEQ++;
    SECTIONS.push(sec); u.sections.push(sec);
  }
  function addTerm(t, src) {
    const uid = (UNIT_OF[src] || {})[t.unit]; if (!uid) return;
    const key = 'kj-t-' + src + '-' + txt(t.id);
    if (TERM_BY_KEY[key]) return;
    const item = {
      key: key, src: src, unit: uid,
      term: txt(t.term), desc: txt(t.desc),
      year: txt(t.year), article: txt(t.article),
      section: txt(t.section),
      page: pageStr(t.sourcePage),
      hay: ''
    };
    item.hay = [item.term, item.desc, item.year, item.article, item.section, (UNIT_BY_ID[uid] || {}).title || '', '用語'].join(' ').toLowerCase();
    TERMS.push(item); TERM_BY_KEY[key] = item; UNIT_BY_ID[uid].terms.push(item);
  }
  function addCase(uid, c) {
    const u = UNIT_BY_ID[uid]; if (!u) return;
    const key = 'kj-c-' + (CASES.length + 1);
    const item = {
      key: key, unit: uid, name: txt(c.name), year: txt(c.year),
      yearInText: !!c.yearInText, issue: txt(c.issue), ruling: txt(c.ruling),
      point: txt(c.point), page: pageStr(c.sourcePage), hay: ''
    };
    item.hay = [item.name, item.year, item.issue, item.ruling, item.point, u.title, '判例'].join(' ').toLowerCase();
    CASES.push(item); CASE_BY_KEY[key] = item; u.cases.push(item);
  }
  function addCheck(uid, cp, src) {
    const u = UNIT_BY_ID[uid]; if (!u) return;
    const choices = (cp.choices || []).map(txt);
    let ai = (typeof cp.answerIndex === 'number') ? cp.answerIndex : 0;
    if (ai < 0 || ai >= Math.max(choices.length, 1)) ai = 0;
    const key = 'kj-cp-' + src + '-' + txt(cp.id);
    const item = {
      key: key, unit: uid, src: src,
      label: txt(cp.label) || 'チェック問題',
      source: txt(cp.source),
      level: txt(cp.level) || [txt(cp.difficulty), txt(cp.timeLimit)].filter(Boolean).join(' '),
      page: cp.sourcePage != null ? pageStr(cp.sourcePage) : pageStr(cp.page),
      statement: txt(cp.statement != null ? cp.statement : cp.question),
      choices: choices, answerIndex: ai, answer: txt(cp.answer),
      explanation: txt(cp.explanation),
      table: cp.table ? normTable({ title: '問題の表', headers: cp.table.columns || cp.table.headers, rows: cp.table.rows, note: cp.table.note }) : null
    };
    CHECKS.push(item); u.check.push(item);
  }
  function addQuiz(q, src) {
    const uid = (UNIT_OF[src] || {})[q.unit]; if (!uid) return;
    const rawType = txt(q.type).toLowerCase();
    let type = 'choice';
    if (rawType === 'qa' || rawType === 'flash') type = 'flash';
    else if (rawType === 'tf' || rawType === 'truefalse' || rawType === 'true/false') type = 'tf';
    else if (/choice/.test(rawType)) type = 'choice';
    let choices = [], answerIndex = 0;
    let answer = txt(q.answer);
    if (type === 'choice') {
      const rc = (Array.isArray(q.choices) && q.choices.length) ? q.choices : ((Array.isArray(q.options) && q.options.length) ? q.options : []);
      choices = rc.map(txt);
      answerIndex = (typeof q.answerIndex === 'number') ? q.answerIndex : -1;
      if (answerIndex < 0 || answerIndex >= choices.length) {
        const found = choices.findIndex(c => c === answer);
        answerIndex = found >= 0 ? found : 0;
      }
    } else if (type === 'tf') {
      choices = ['○', '×'];
      let isTrue;
      if (typeof q.isTrue === 'boolean') isTrue = q.isTrue;
      else if (answer === '○' || answer === '正' || answer === 'true' || answer === '正しい') isTrue = true;
      else if (answer === '×' || answer === '誤' || answer === 'false' || answer === '誤り') isTrue = false;
      else isTrue = !(typeof q.answerIndex === 'number' && q.answerIndex === 1);
      answerIndex = isTrue ? 0 : 1;
      answer = isTrue ? '○' : '×';
    } else {
      choices = [];
      answerIndex = -1;
    }
    const rawId = txt(q.id);
    const key = 'kj-q-' + src + '-' + rawId;
    if (QUIZ_BY_KEY[key]) return;
    const item = {
      key: key, unit: uid, src: src, rawId: rawId,
      topic: txt(q.topic), type: type, question: txt(q.question),
      choices: choices, answerIndex: answerIndex, answer: answer,
      explanation: txt(q.explanation), page: pageStr(q.sourcePage)
    };
    QUIZZES.push(item); QUIZ_BY_KEY[key] = item; UNIT_BY_ID[uid].quizzes.push(item);
  }

  /* ---------- 入力5ファイルを読み込み・正規化 ---------- */
  (function () {
    const d = RAW.p1; if (!d) return;
    (d.units || []).forEach(u => {
      const uid = UNIT_OF.p1[u.id]; if (!uid) return;
      addPart(uid, { src: 'p1', tag: rangeStr(u.pageRange), isSupplement: false, summary: txt(u.summary), note: txt(u.note) });
      (u.themes || []).forEach(t => addTheme(uid, t));
      (u.sections || []).forEach(s => addSection(uid, s, 'p1', {}));
      (u.cases || []).forEach(c => addCase(uid, c));
      (u.checkProblems || []).forEach(cp => addCheck(uid, cp, 'p1'));
    });
    (d.terms || []).forEach(t => addTerm(t, 'p1'));
    (d.quizPairs || []).forEach(q => addQuiz(q, 'p1'));
  })();
  function loadOther(src, d) {
    if (!d) return;
    (d.units || []).forEach(u => {
      const uid = (UNIT_OF[src] || {})[u.id]; if (!uid) return;
      const tagBase = rangeStr(u.pages != null ? u.pages : u.pageRange);
      const tag = tagBase + (u.isSupplement ? '・補遺' : (u.isPartial ? '・冒頭' : ''));
      addPart(uid, { src: src, tag: tag, isSupplement: !!u.isSupplement, isPartial: !!u.isPartial, summary: txt(u.summary), note: txt(u.note) });
      (u.themes || []).forEach(t => addTheme(uid, t));
      (u.sections || []).forEach(s => addSection(uid, s, src, { isSupplement: !!u.isSupplement, isPartial: !!u.isPartial }));
      (u.checkProblems || []).forEach(cp => addCheck(uid, cp, src));
    });
    (d.terms || []).forEach(t => addTerm(t, src));
    (d.quizPairs || []).forEach(q => addQuiz(q, src));
  }
  loadOther('p2', RAW.p2);
  loadOther('p3', RAW.p3);
  loadOther('p4', RAW.p4);
  loadOther('p5', RAW.p5);

  /* 単元ごとの並びを整理 */
  UNIT_DEFS.forEach(u => {
    u.quizzes.sort((a, b) => (a.page || '').localeCompare(b.page || '', 'ja', { numeric: true }));
  });

  /* SVG図解 6点（ライト／ダーク両対応：既存CSSトークンのみ使用） */
  const FIGURES = {
    u01: [{
      id: 'kj-fig-shakuyaku', title: '社会契約説 3人比較図（ホッブズ・ロック・ルソー）',
      caption: '自然状態をどう見るかが「契約」と「理想の国家」を決める。ホッブズは戦争状態から自然権を全部譲って強い国家へ、ロックは平和な自然状態から一部を信託して間接民主制へ、ルソーは一般意志に服して直接民主制へ。',
      legend: [],
      svg: `<svg class="kj-svg" viewBox="0 0 640 372" role="img" aria-label="社会契約説 3人比較図">
  <defs>
    <marker id="kj1-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand)"/></marker>
  </defs>
  <text x="83" y="20" text-anchor="middle" font-size="20" class="t-mute">論者・自然状態</text>
  <text x="288" y="20" text-anchor="middle" font-size="20" class="t-mute">社会契約（何を託すか）</text>
  <text x="525" y="20" text-anchor="middle" font-size="20" class="t-mute">理想の国家</text>
  <line x1="160" y1="84" x2="187" y2="84" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj1-arrow)"/>
  <line x1="388" y1="84" x2="415" y2="84" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj1-arrow)"/>
  <line x1="160" y1="192" x2="187" y2="192" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj1-arrow)"/>
  <line x1="388" y1="192" x2="415" y2="192" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj1-arrow)"/>
  <line x1="160" y1="300" x2="187" y2="300" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj1-arrow)"/>
  <line x1="388" y1="300" x2="415" y2="300" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj1-arrow)"/>
  <rect class="box-brand" x="8" y="34" width="150" height="100" rx="12"/>
  <text x="83" y="68" text-anchor="middle" font-size="26" font-weight="700" class="t-brand">ホッブズ</text>
  <text x="83" y="94" text-anchor="middle" font-size="18" class="t-mute">自然状態</text>
  <text x="83" y="122" text-anchor="middle" font-size="22">戦争状態</text>
  <rect class="box" x="190" y="34" width="196" height="100" rx="12"/>
  <text x="288" y="82" text-anchor="middle" font-size="22">自然権の</text>
  <text x="288" y="110" text-anchor="middle" font-size="22">譲渡・放棄</text>
  <rect class="box-teal" x="418" y="34" width="214" height="100" rx="12"/>
  <text x="525" y="82" text-anchor="middle" font-size="22">強力な国家</text>
  <text x="525" y="110" text-anchor="middle" font-size="21">（絶対王政）</text>
  <rect class="box-brand" x="8" y="142" width="150" height="100" rx="12"/>
  <text x="83" y="176" text-anchor="middle" font-size="26" font-weight="700" class="t-brand">ロック</text>
  <text x="83" y="202" text-anchor="middle" font-size="18" class="t-mute">自然状態</text>
  <text x="83" y="230" text-anchor="middle" font-size="21">基本的に平和</text>
  <rect class="box" x="190" y="142" width="196" height="100" rx="12"/>
  <text x="288" y="190" text-anchor="middle" font-size="22">自然権の一部を</text>
  <text x="288" y="218" text-anchor="middle" font-size="22">信託</text>
  <rect class="box-teal" x="418" y="142" width="214" height="100" rx="12"/>
  <text x="525" y="198" text-anchor="middle" font-size="23">間接民主制</text>
  <rect class="box-brand" x="8" y="250" width="150" height="100" rx="12"/>
  <text x="83" y="284" text-anchor="middle" font-size="26" font-weight="700" class="t-brand">ルソー</text>
  <text x="83" y="310" text-anchor="middle" font-size="18" class="t-mute">自然状態</text>
  <text x="83" y="338" text-anchor="middle" font-size="22">平和</text>
  <rect class="box" x="190" y="250" width="196" height="100" rx="12"/>
  <text x="288" y="298" text-anchor="middle" font-size="22">一般意志に</text>
  <text x="288" y="326" text-anchor="middle" font-size="22">服従</text>
  <rect class="box-teal" x="418" y="250" width="214" height="100" rx="12"/>
  <text x="525" y="306" text-anchor="middle" font-size="23">直接民主制</text>
</svg>`
    }],
    u04: [{
      id: 'kj-fig-sanbunken', title: '三権分立と衆議院の優越（国会・内閣・裁判所）',
      caption: '3つの権力が互いに抑え合う。番号は矢印の意味：①国会→内閣（内閣総理大臣の指名・内閣不信任決議）②内閣→国会（衆議院の解散・国会の召集）③内閣→裁判所（最高裁長官の指名・裁判官の任命）④国会→裁判所（裁判官の訴追・弾劾裁判）⑤裁判所→国会（違憲立法審査権）。下の枠は衆議院の優越（憲法59・60・61・67・69条）。',
      legend: [
        '① 国会→内閣：内閣総理大臣の指名（67条）・内閣不信任決議（69条）',
        '② 内閣→国会：衆議院の解散（7条・69条）・国会の召集',
        '③ 内閣→裁判所：最高裁判所長官の指名（6条）・裁判官の任命（79・80条）',
        '④ 国会→裁判所：裁判官の訴追（訴追委員会）・弾劾裁判（64条）',
        '⑤ 裁判所→国会：違憲立法審査権（81条）'
      ],
      svg: `<svg class="kj-svg" viewBox="0 0 640 572" role="img" aria-label="三権分立と衆議院の優越の図">
  <defs>
    <marker id="kj2-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand)"/></marker>
  </defs>
  <line x1="240" y1="84" x2="112" y2="198" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj2-arrow)"/>
  <line x1="162" y1="198" x2="292" y2="84" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj2-arrow)"/>
  <line x1="226" y1="235" x2="414" y2="235" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj2-arrow)"/>
  <line x1="392" y1="90" x2="502" y2="194" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj2-arrow)"/>
  <line x1="540" y1="194" x2="432" y2="90" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj2-arrow)"/>
  <rect class="box-brand" x="190" y="14" width="260" height="74" rx="12"/>
  <text x="320" y="44" text-anchor="middle" font-size="25" font-weight="700" class="t-brand">国会（立法）</text>
  <text x="320" y="70" text-anchor="middle" font-size="15" class="t-soft">最高機関・唯一の立法機関</text>
  <rect class="box-brand" x="24" y="196" width="200" height="76" rx="12"/>
  <text x="124" y="228" text-anchor="middle" font-size="25" font-weight="700" class="t-brand">内閣（行政）</text>
  <text x="124" y="254" text-anchor="middle" font-size="15" class="t-soft">議院内閣制（66条3項）</text>
  <rect class="box-brand" x="416" y="196" width="200" height="76" rx="12"/>
  <text x="516" y="228" text-anchor="middle" font-size="25" font-weight="700" class="t-brand">裁判所（司法）</text>
  <text x="516" y="254" text-anchor="middle" font-size="15" class="t-soft">三審制・司法権の独立</text>
  <circle cx="176" cy="141" r="14" fill="var(--brand)"/><text x="176" y="147" text-anchor="middle" font-size="18" font-weight="700" fill="var(--on-brand)">1</text>
  <circle cx="228" cy="141" r="14" fill="var(--brand)"/><text x="228" y="147" text-anchor="middle" font-size="18" font-weight="700" fill="var(--on-brand)">2</text>
  <circle cx="320" cy="235" r="14" fill="var(--brand)"/><text x="320" y="241" text-anchor="middle" font-size="18" font-weight="700" fill="var(--on-brand)">3</text>
  <circle cx="444" cy="140" r="14" fill="var(--brand)"/><text x="444" y="146" text-anchor="middle" font-size="18" font-weight="700" fill="var(--on-brand)">4</text>
  <circle cx="488" cy="140" r="14" fill="var(--brand)"/><text x="488" y="146" text-anchor="middle" font-size="18" font-weight="700" fill="var(--on-brand)">5</text>
  <rect class="box" x="16" y="300" width="608" height="262" rx="12"/>
  <text x="34" y="334" font-size="22" font-weight="700" class="t-brand">衆議院の優越（憲法59・60・61・67・69条）</text>
  <text x="34" y="368" font-size="19" font-weight="700">● 法律案</text>
  <text x="34" y="392" font-size="18">参院が否決／60日以内に議決しない → 衆院で出席議員の</text>
  <text x="52" y="416" font-size="18">3分の2以上の再可決で成立（59条2項）</text>
  <text x="34" y="446" font-size="19" font-weight="700">● 予算・条約</text>
  <text x="34" y="470" font-size="18">参院が30日以内に議決しない → 衆院の議決が国会の議決に（60・61条）</text>
  <text x="34" y="500" font-size="19" font-weight="700">● 内閣総理大臣の指名</text>
  <text x="34" y="524" font-size="18">参院が10日以内に議決しない → 衆院の議決が国会の議決に（67条2項）</text>
  <text x="34" y="550" font-size="18">● 内閣不信任決議は衆議院だけ／予算は衆議院に先に提出（69・60条）</text>
</svg>`
    }],
    u05: [{
      id: 'kj-fig-chokusei', title: '直接請求制度のフロー図（1/50・1/3）',
      caption: '有権者（住民）の署名で、条例の制定・改廃や監査を請求できるのが有権者の1/50以上。議会の解散や首長・議員の解職は1/3以上で、住民投票にかけられ過半数の同意で成立する。',
      legend: [
        '1/50 以上の例：有権者10万人 → 2,000人以上が署名（条例の制定・改廃／監査の請求）',
        '1/3 以上の例：有権者10万人 → 約33,333人以上が署名（議会の解散／首長・議員の解職）',
        '請求先：条例・監査は首長／監査委員、解散・解職は選挙管理委員会（数字は地方自治法の原則）'
      ],
      svg: `<svg class="kj-svg" viewBox="0 0 560 304" role="img" aria-label="直接請求制度のフロー図">
  <defs>
    <marker id="kj3-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand)"/></marker>
    <marker id="kj3-arrow-t" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand-2)"/></marker>
  </defs>
  <rect class="box-brand" x="200" y="8" width="160" height="44" rx="12"/>
  <text x="280" y="38" text-anchor="middle" font-size="22" font-weight="700" class="t-brand">有権者（住民）</text>
  <line x1="258" y1="54" x2="148" y2="78" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj3-arrow)"/>
  <line x1="302" y1="54" x2="412" y2="78" stroke="var(--brand-2)" stroke-width="3" marker-end="url(#kj3-arrow-t)"/>
  <rect class="box-brand" x="8" y="82" width="264" height="56" rx="12"/>
  <text x="140" y="106" text-anchor="middle" font-size="21" font-weight="700" class="t-brand">① 署名 1/50 以上</text>
  <text x="140" y="128" text-anchor="middle" font-size="15" class="t-soft">条例の制定・改廃 ／ 監査</text>
  <rect class="box-teal" x="288" y="82" width="264" height="56" rx="12"/>
  <text x="420" y="106" text-anchor="middle" font-size="21" font-weight="700" class="t-teal">② 署名 1/3 以上</text>
  <text x="420" y="128" text-anchor="middle" font-size="15" class="t-soft">議会の解散 ／ 首長・議員の解職</text>
  <line x1="108" y1="140" x2="84" y2="160" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj3-arrow)"/>
  <line x1="172" y1="140" x2="196" y2="160" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj3-arrow)"/>
  <line x1="388" y1="140" x2="364" y2="160" stroke="var(--brand-2)" stroke-width="3" marker-end="url(#kj3-arrow-t)"/>
  <line x1="452" y1="140" x2="476" y2="160" stroke="var(--brand-2)" stroke-width="3" marker-end="url(#kj3-arrow-t)"/>
  <rect class="box" x="8" y="162" width="128" height="80" rx="12"/>
  <text x="72" y="188" text-anchor="middle" font-size="16" font-weight="700">条例の制定・改廃</text>
  <text x="72" y="211" text-anchor="middle" font-size="14" class="t-soft">首長へ請求 → 議会</text>
  <text x="72" y="231" text-anchor="middle" font-size="14" class="t-soft">結果を報告</text>
  <rect class="box" x="144" y="162" width="128" height="80" rx="12"/>
  <text x="208" y="188" text-anchor="middle" font-size="16" font-weight="700">監査の請求</text>
  <text x="208" y="211" text-anchor="middle" font-size="14" class="t-soft">監査委員へ</text>
  <text x="208" y="231" text-anchor="middle" font-size="14" class="t-soft">監査結果を報告</text>
  <rect class="box" x="288" y="162" width="128" height="80" rx="12"/>
  <text x="352" y="188" text-anchor="middle" font-size="16" font-weight="700">議会の解散</text>
  <text x="352" y="211" text-anchor="middle" font-size="13" class="t-soft">選挙管理委員会へ</text>
  <text x="352" y="231" text-anchor="middle" font-size="14" class="t-soft">住民投票へ</text>
  <rect class="box" x="424" y="162" width="128" height="80" rx="12"/>
  <text x="488" y="188" text-anchor="middle" font-size="16" font-weight="700">首長・議員の解職</text>
  <text x="488" y="211" text-anchor="middle" font-size="13" class="t-soft">選挙管理委員会へ</text>
  <text x="488" y="231" text-anchor="middle" font-size="14" class="t-soft">住民投票へ</text>
  <rect class="box-brand" x="8" y="254" width="264" height="40" rx="10"/>
  <text x="140" y="279" text-anchor="middle" font-size="15" class="t-brand">▼ 議会・監査委員が処理し結果を報告</text>
  <rect class="box-teal" x="288" y="254" width="264" height="40" rx="10"/>
  <text x="420" y="279" text-anchor="middle" font-size="15" class="t-teal">▼ 住民投票 → 過半数で解散・解職</text>
</svg>`
    }],
    u06: [{
      id: 'kj-fig-jukyu', title: '需要・供給曲線のシフト図（右シフト／左シフト）',
      caption: '曲線そのものが動くのが「シフト」、価格変化による曲線上のおつきあいが「移動」。需要が増えると需要曲線は右シフトして価格↑・取引量↑、供給が増えると供給曲線は右シフトして価格↓・取引量↑。左シフトは逆方向。',
      legend: [],
      svg: `<svg class="kj-svg" viewBox="0 0 640 570" role="img" aria-label="需要曲線と供給曲線のシフト図">
  <defs>
    <marker id="kj4-teal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand-2)"/></marker>
    <marker id="kj4-warn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--warn)"/></marker>
  </defs>
  <rect class="box" x="8" y="8" width="624" height="258" rx="12"/>
  <text x="24" y="42" font-size="23" font-weight="700" class="t-brand">① 需要曲線のシフト（需要の変化）</text>
  <line x1="70" y1="72" x2="70" y2="240" stroke="var(--line-strong)" stroke-width="2"/>
  <line x1="70" y1="240" x2="352" y2="240" stroke="var(--line-strong)" stroke-width="2"/>
  <text x="52" y="84" font-size="19" class="t-mute">P</text>
  <text x="358" y="256" font-size="19" class="t-mute">Q</text>
  <text x="54" y="256" font-size="17" class="t-mute">O</text>
  <line x1="92" y1="222" x2="296" y2="92" stroke="var(--ink-soft)" stroke-width="3"/>
  <text x="302" y="88" font-size="19" class="t-soft">S</text>
  <line x1="120" y1="90" x2="290" y2="230" stroke="var(--brand)" stroke-width="3"/>
  <text x="296" y="234" font-size="19" font-weight="700" class="t-brand">D</text>
  <line x1="160" y1="90" x2="330" y2="230" stroke="var(--brand-2)" stroke-width="3" stroke-dasharray="8 6"/>
  <text x="334" y="234" font-size="19" font-weight="700" class="t-teal">D′</text>
  <line x1="82" y1="96" x2="250" y2="230" stroke="var(--warn)" stroke-width="3" stroke-dasharray="8 6"/>
  <text x="252" y="224" font-size="18" font-weight="700" class="t-warn">D″</text>
  <line x1="214" y1="160" x2="240" y2="160" stroke="var(--brand-2)" stroke-width="3" marker-end="url(#kj4-teal)"/>
  <line x1="196" y1="176" x2="170" y2="176" stroke="var(--warn)" stroke-width="3" marker-end="url(#kj4-warn)"/>
  <text x="372" y="92" font-size="19" font-weight="700" class="t-teal">需要の増加 → 右シフト</text>
  <text x="372" y="118" font-size="18">均衡価格 ↑ ・取引量 ↑</text>
  <text x="372" y="160" font-size="19" font-weight="700" class="t-warn">需要の減少 → 左シフト</text>
  <text x="372" y="186" font-size="18">均衡価格 ↓ ・取引量 ↓</text>
  <text x="372" y="216" font-size="16" class="t-mute">例：所得・選好の増大、</text>
  <text x="372" y="238" font-size="16" class="t-mute">減税（右シフトのとき）</text>
  <rect class="box" x="8" y="282" width="624" height="282" rx="12"/>
  <text x="24" y="316" font-size="23" font-weight="700" class="t-brand">② 供給曲線のシフト（供給の変化）</text>
  <line x1="70" y1="348" x2="70" y2="524" stroke="var(--line-strong)" stroke-width="2"/>
  <line x1="70" y1="524" x2="352" y2="524" stroke="var(--line-strong)" stroke-width="2"/>
  <text x="52" y="360" font-size="19" class="t-mute">P</text>
  <text x="358" y="530" font-size="19" class="t-mute">Q</text>
  <text x="54" y="538" font-size="17" class="t-mute">O</text>
  <line x1="104" y1="368" x2="296" y2="504" stroke="var(--ink-soft)" stroke-width="3"/>
  <text x="300" y="512" font-size="19" class="t-soft">D</text>
  <line x1="104" y1="504" x2="290" y2="368" stroke="var(--brand)" stroke-width="3"/>
  <text x="294" y="366" font-size="19" font-weight="700" class="t-brand">S</text>
  <line x1="150" y1="504" x2="336" y2="368" stroke="var(--brand-2)" stroke-width="3" stroke-dasharray="8 6"/>
  <text x="340" y="366" font-size="19" font-weight="700" class="t-teal">S′</text>
  <line x1="80" y1="510" x2="252" y2="382" stroke="var(--warn)" stroke-width="3" stroke-dasharray="8 6"/>
  <text x="256" y="380" font-size="18" font-weight="700" class="t-warn">S″</text>
  <line x1="214" y1="440" x2="242" y2="440" stroke="var(--brand-2)" stroke-width="3" marker-end="url(#kj4-teal)"/>
  <line x1="196" y1="458" x2="168" y2="458" stroke="var(--warn)" stroke-width="3" marker-end="url(#kj4-warn)"/>
  <text x="372" y="364" font-size="19" font-weight="700" class="t-teal">供給の増加 → 右シフト</text>
  <text x="372" y="390" font-size="18">均衡価格 ↓ ・取引量 ↑</text>
  <text x="372" y="432" font-size="19" font-weight="700" class="t-warn">供給の減少 → 左シフト</text>
  <text x="372" y="458" font-size="18">均衡価格 ↑ ・取引量 ↓</text>
  <text x="372" y="496" font-size="16" class="t-mute">例：生産性の上昇、資源価格の</text>
  <text x="372" y="518" font-size="16" class="t-mute">下落、間接税の減税（右）</text>
</svg>`
    }],
    u08: [{
      id: 'kj-fig-kaiou', title: '日銀の金融政策 — 公開市場操作（買いオペ／売りオペ）',
      caption: '日銀が市中銀行と有価証券（国債など）を売買して、市場に出回る資金量を調整する。買いオペは資金を供給して金融緩和、売りオペは資金を吸収して金融引き締め。',
      legend: [],
      svg: `<svg class="kj-svg" viewBox="0 0 640 476" role="img" aria-label="公開市場操作の矢印図">
  <defs>
    <marker id="kj5-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand)"/></marker>
    <marker id="kj5-good" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--good)"/></marker>
    <marker id="kj5-warn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--warn)"/></marker>
  </defs>
  <rect class="box-good" x="12" y="10" width="300" height="46" rx="23"/>
  <text x="162" y="41" text-anchor="middle" font-size="19" font-weight="700" class="t-good">買いオペ（不況時・緩和）</text>
  <rect class="box-warn" x="328" y="10" width="300" height="46" rx="23"/>
  <text x="478" y="41" text-anchor="middle" font-size="19" font-weight="700" class="t-warn">売りオペ（好況時・引き締め）</text>
  <line x1="162" y1="176" x2="162" y2="204" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj5-arrow)"/>
  <line x1="478" y1="176" x2="478" y2="204" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj5-arrow)"/>
  <line x1="162" y1="306" x2="162" y2="334" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj5-arrow)"/>
  <line x1="478" y1="306" x2="478" y2="334" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj5-arrow)"/>
  <rect class="box" x="12" y="72" width="300" height="102" rx="12"/>
  <text x="162" y="102" text-anchor="middle" font-size="20" font-weight="700">① 日銀が市中銀行から</text>
  <text x="162" y="128" text-anchor="middle" font-size="20">有価証券（国債など）を購入</text>
  <text x="162" y="156" text-anchor="middle" font-size="17" class="t-good">→ 市中銀行へ代金（資金）が入る</text>
  <rect class="box" x="328" y="72" width="300" height="102" rx="12"/>
  <text x="478" y="102" text-anchor="middle" font-size="20" font-weight="700">① 日銀が市中銀行へ</text>
  <text x="478" y="128" text-anchor="middle" font-size="20">有価証券（国債など）を売却</text>
  <text x="478" y="156" text-anchor="middle" font-size="17" class="t-warn">→ 日銀へ資金が吸収される</text>
  <rect class="box" x="12" y="208" width="300" height="96" rx="12"/>
  <text x="162" y="244" text-anchor="middle" font-size="20" font-weight="700">② 市中銀行の資金が増える</text>
  <text x="162" y="274" text-anchor="middle" font-size="19" class="t-soft">→ 貸し出しが増える</text>
  <rect class="box" x="328" y="208" width="300" height="96" rx="12"/>
  <text x="478" y="244" text-anchor="middle" font-size="20" font-weight="700">② 市中銀行の資金が減る</text>
  <text x="478" y="274" text-anchor="middle" font-size="19" class="t-soft">→ 貸し出しが減る</text>
  <rect class="box" x="12" y="338" width="300" height="86" rx="12"/>
  <text x="162" y="372" text-anchor="middle" font-size="20" font-weight="700">③ 市場に資金が回る</text>
  <text x="162" y="400" text-anchor="middle" font-size="19" class="t-good">→ 金利↓・景気を刺激</text>
  <rect class="box" x="328" y="338" width="300" height="86" rx="12"/>
  <text x="478" y="372" text-anchor="middle" font-size="20" font-weight="700">③ 市場の資金が減る</text>
  <text x="478" y="400" text-anchor="middle" font-size="19" class="t-warn">→ 金利↑・景気を抑制</text>
  <rect class="box-good" x="12" y="432" width="300" height="36" rx="18"/>
  <text x="162" y="456" text-anchor="middle" font-size="17" font-weight="700" class="t-good">＝ 金融緩和（マネーストック↑）</text>
  <rect class="box-warn" x="328" y="432" width="300" height="36" rx="18"/>
  <text x="478" y="456" text-anchor="middle" font-size="17" font-weight="700" class="t-warn">＝ 金融引き締め（マネーストック↓）</text>
</svg>`
    }, {
      id: 'kj-fig-zaisei', title: '直接税・間接税と財政の3機能',
      caption: '直接税は納税者と担税者が一致し（所得税・法人税・相続税など）、間接税は一致しない（消費税など、価格に転嫁される）。財政の3機能は「資源配分の調整」「所得の再分配」「経済の安定化」。',
      legend: [],
      svg: `<svg class="kj-svg" viewBox="0 0 640 530" role="img" aria-label="直接税・間接税と財政3機能の図">
  <defs>
    <marker id="kj6-brand" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand)"/></marker>
    <marker id="kj6-warn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--warn)"/></marker>
    <marker id="kj6-teal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand-2)"/></marker>
  </defs>
  <text x="16" y="28" font-size="22" font-weight="700" class="t-brand">① 直接税と間接税 — 誰が負担する？</text>
  <rect class="box-brand" x="14" y="48" width="130" height="64" rx="12"/>
  <text x="79" y="87" text-anchor="middle" font-size="22" font-weight="700" class="t-brand">納税者</text>
  <rect class="box-teal" x="496" y="48" width="130" height="64" rx="12"/>
  <text x="561" y="76" text-anchor="middle" font-size="21" font-weight="700" class="t-teal">国・地方</text>
  <text x="561" y="100" text-anchor="middle" font-size="18" class="t-soft">（政府）</text>
  <line x1="148" y1="80" x2="490" y2="80" stroke="var(--brand)" stroke-width="3" marker-end="url(#kj6-brand)"/>
  <text x="320" y="64" text-anchor="middle" font-size="19" font-weight="700" class="t-brand">直接税（所得税・法人税・相続税など）</text>
  <text x="320" y="104" text-anchor="middle" font-size="17" class="t-soft">納税者と担税者が一致</text>
  <path d="M79 112 L79 180 L226 180" fill="none" stroke="var(--warn)" stroke-width="3" marker-end="url(#kj6-warn)"/>
  <text x="152" y="170" text-anchor="middle" font-size="17" font-weight="700" class="t-warn">間接税（消費税など）</text>
  <rect class="box-warn" x="230" y="148" width="190" height="64" rx="12"/>
  <text x="325" y="176" text-anchor="middle" font-size="21" font-weight="700" class="t-warn">店・企業</text>
  <text x="325" y="200" text-anchor="middle" font-size="18" class="t-soft">（担税者）</text>
  <path d="M420 180 L561 180 L561 114" fill="none" stroke="var(--brand-2)" stroke-width="3" marker-end="url(#kj6-teal)"/>
  <text x="492" y="170" text-anchor="middle" font-size="17" class="t-soft">納入</text>
  <text x="325" y="240" text-anchor="middle" font-size="17" class="t-soft">納税者と担税者がズレる（価格に転嫁）</text>
  <line x1="16" y1="264" x2="624" y2="264" stroke="var(--line)" stroke-width="2"/>
  <text x="16" y="296" font-size="22" font-weight="700" class="t-brand">② 財政の三つの機能</text>
  <rect class="box-brand" x="14" y="314" width="194" height="128" rx="12"/>
  <text x="111" y="348" text-anchor="middle" font-size="21" font-weight="700" class="t-brand">資源配分の調整</text>
  <text x="111" y="382" text-anchor="middle" font-size="17">公共財（社会資本・</text>
  <text x="111" y="406" text-anchor="middle" font-size="17">公共サービス）の供給</text>
  <rect class="box-brand" x="223" y="314" width="194" height="128" rx="12"/>
  <text x="320" y="348" text-anchor="middle" font-size="21" font-weight="700" class="t-brand">所得の再分配</text>
  <text x="320" y="382" text-anchor="middle" font-size="17">所得税・社会保障などで</text>
  <text x="320" y="406" text-anchor="middle" font-size="17">所得の格差を是正</text>
  <rect class="box-brand" x="432" y="314" width="194" height="128" rx="12"/>
  <text x="529" y="348" text-anchor="middle" font-size="21" font-weight="700" class="t-brand">経済の安定化</text>
  <text x="529" y="382" text-anchor="middle" font-size="17">財政政策で</text>
  <text x="529" y="406" text-anchor="middle" font-size="17">景気変動の波を緩和</text>
  <text x="320" y="486" text-anchor="middle" font-size="18" class="t-mute">財政政策：裁量的財政政策 ／ ビルト・イン・スタビライザー</text>
  <text x="320" y="514" text-anchor="middle" font-size="17" class="t-mute">直接税＝累進課税で再分配に強い ／ 間接税＝水平的公平に強い</text>
</svg>`
    }]
  };

  /* ---------- 検索ソース（用語1,019＋判例17） ---------- */
  const LIST_SOURCE = [];
  TERMS.forEach(t => {
    const u = UNIT_BY_ID[t.unit] || {};
    LIST_SOURCE.push({
      kind: 'term', kindLabel: '🔑 用語', key: t.key, unit: t.unit, anchor: 'kj-term-' + t.key,
      title: t.term,
      tags: [t.year, t.article].filter(Boolean),
      desc: t.desc,
      meta: [u.mark ? u.mark + ' ' + u.title : u.title, t.section, t.page].filter(Boolean).join(' ・ '),
      hay: t.hay
    });
  });
  CASES.forEach(c => {
    const u = UNIT_BY_ID[c.unit] || {};
    LIST_SOURCE.push({
      kind: 'case', kindLabel: '⚖️ 判例', key: c.key, unit: c.unit, anchor: 'kj-case-' + c.key,
      title: c.name + (c.year ? '（' + c.year + '）' : ''),
      tags: ['判例'],
      desc: '争点：' + c.issue + ' ／ 判決：' + c.ruling + ' ／ ポイント：' + c.point,
      meta: [u.mark ? u.mark + ' ' + u.title : u.title, c.page].filter(Boolean).join(' ・ '),
      hay: c.hay
    });
  });

  /* ---------- 集計 ---------- */
  const COUNTS = {
    units: UNIT_DEFS.length,
    sections: SECTIONS.length,
    tables: SECTIONS.reduce((n, s) => n + s.tables.length, 0),
    terms: TERMS.length,
    cases: CASES.length,
    check: CHECKS.length,
    quiz: QUIZZES.length,
    choice: QUIZZES.filter(q => q.type === 'choice').length,
    flash: QUIZZES.filter(q => q.type === 'flash').length,
    tf: QUIZZES.filter(q => q.type === 'tf').length,
    figures: Object.keys(FIGURES).reduce((n, k) => n + FIGURES[k].length, 0)
  };

  /* ============================================================
     状態
     ============================================================ */
  const SUBJECT = 'civics';
  const state = {
    tab: 'lecture',            // lecture | quiz | list
    lecUnit: 'u01',
    highlight: null,
    quizUnit: 'all', quizFormat: 'mix', quizFilter: 'all', quizCount: 10,
    reviewAuto: false,
    listUnit: 'all', listKind: 'all', listReview: false, listFiltersOpen: false,
    search: '', limit: 60
  };

  /* ---------- 共通ヘルパー ---------- */
  function scrollTop() { try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); } }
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
    let p = el;
    while (p && p.tagName) { if (p.tagName === 'DETAILS') p.open = true; p = p.parentElement; }
    setTimeout(() => {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { el.scrollIntoView(); }
      el.classList.add('kj-flash');
      el.style.boxShadow = '0 0 0 3px var(--brand)';
      setTimeout(() => { el.style.boxShadow = ''; el.classList.remove('kj-flash'); }, 2000);
    }, 60);
  }
  const OPT = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];

  /* ============================================================
     📖 マジ講義
     ============================================================ */
  function tableHtml(tb) {
    const cols = tb.rows.reduce((n, r) => Math.max(n, r.length), tb.headers.length);
    if (!cols) return '';
    const head = tb.headers.length ? `<thead><tr>${tb.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : '';
    const body = `<tbody>${tb.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    return `<div class="kj-table">
      <div class="kj-table-title">📊 ${esc(tb.caption || '表で整理')}${tb.page ? ` <span class="kj-tbl-page">${esc(tb.page)}</span>` : ''}</div>
      <div class="table-wrap"><table class="compare-table kj-cols-${Math.min(cols, 6)}">${head}${body}</table></div>
      ${tb.note ? `<div class="kj-table-note">📝 ${esc(tb.note)}</div>` : ''}
    </div>`;
  }

  function sectionHtml(s, no) {
    return `<div class="kj-sec" id="${esc(s.key)}">
      <h4 class="kj-sec-h">
        <span class="kj-sec-no">${no}</span>
        <span class="kj-sec-t">${esc(s.heading)}</span>
        ${s.isSupplement ? '<span class="badge warn">補遺</span>' : ''}
        ${s.pages ? `<span class="kj-sec-page">${esc(s.pages)}</span>` : ''}
      </h4>
      ${s.bullets.length ? `<ul class="kj-bullets">${s.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
      ${s.tables.map(tableHtml).join('')}
    </div>`;
  }

  function figureHtml(f) {
    return `<figure class="kj-fig" id="${esc(f.id)}">
      <div class="kj-fig-head"><span class="kj-fig-kicker">🖼 SVG図解</span><figcaption class="kj-fig-title">${esc(f.title)}</figcaption></div>
      <div class="kj-fig-svg">${f.svg}</div>
      ${f.legend && f.legend.length ? `<ul class="kj-fig-legend">${f.legend.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${f.caption ? `<div class="kj-fig-cap">${esc(f.caption)}</div>` : ''}
    </figure>`;
  }

  function termHtml(t) {
    return `<article class="kj-term" id="kj-term-${esc(t.key)}">
      <div class="kj-term-head">
        <span class="kj-term-name">${esc(t.term)}</span>
        ${t.year ? `<span class="badge">${esc(t.year)}</span>` : ''}
        ${t.article ? `<span class="badge warn">${esc(t.article)}</span>` : ''}
      </div>
      <p class="kj-term-desc">${esc(t.desc)}</p>
      <div class="kj-term-foot">
        <span class="kj-meta">${esc(t.page)}${t.section ? ' ・ ' + esc(t.section) : ''}</span>
        ${starBtn(t.key)}
      </div>
    </article>`;
  }

  function caseHtml(c) {
    return `<article class="kj-case" id="kj-case-${esc(c.key)}">
      <div class="kj-case-head">
        <h4>⚖️ ${esc(c.name)}</h4>
        <span class="badge">${esc(c.year)}</span>
      </div>
      <div class="kj-case-row"><span class="k">争点</span><span class="v">${esc(c.issue)}</span></div>
      <div class="kj-case-row"><span class="k">判決</span><span class="v">${esc(c.ruling)}</span></div>
      <div class="kj-case-row"><span class="k">ポイント</span><span class="v">${esc(c.point)}</span></div>
      <div class="kj-case-foot">
        <span class="kj-meta">${esc(c.page)}${c.yearInText ? ' ・ 年号は本文に記載' : ''}</span>
        ${starBtn(c.key)}
      </div>
    </article>`;
  }

  function checkHtml(cp) {
    return `<details class="kj-cp" id="${esc(cp.key)}">
      <summary>
        <span class="kj-cp-no">${esc(cp.label)}</span>
        <span class="kj-cp-ttl">${esc(cp.source || 'チェック問題')}${cp.level ? ` ・ ${esc(cp.level)}` : ''}</span>
        ${cp.page ? `<span class="kj-cp-page">${esc(cp.page)}</span>` : ''}
      </summary>
      <div class="kj-cp-body">
        <div class="kj-cp-stmt">${esc(cp.statement)}</div>
        ${cp.table ? tableHtml(cp.table) : ''}
        <ol class="kj-cp-choices">${cp.choices.map((c, i) => `<li><span class="kj-opt">${OPT[i] || (i + 1)}</span><span>${esc(c)}</span></li>`).join('')}</ol>
        <details class="kj-cp-acc">
          <summary>✅ 解答・解説を見る</summary>
          <div class="kj-answer"><b>答え：${esc(cp.answer)}</b>${cp.choices[cp.answerIndex] ? ' ' + esc(cp.choices[cp.answerIndex]) : ''}</div>
          <div class="kj-work">${esc(cp.explanation).replace(/\n/g, '<br>')}</div>
        </details>
      </div>
    </details>`;
  }

  function renderLectureTab(host, main) {
    const u = UNIT_BY_ID[state.lecUnit] || UNIT_DEFS[0];
    state.lecUnit = u.id;
    const figs = FIGURES[u.id] || [];
    const ui = UNIT_DEFS.indexOf(u);
    const themeSeen = new Set();
    const themes = u.themes.filter(t => { const k = t.heading; if (themeSeen.has(k)) return false; themeSeen.add(k); return true; });

    host.innerHTML = `<div class="lecture kj-lecture">
      <div class="guide-hero">
        <div class="gh-kicker">📖 マジ講義 ・ 公共</div>
        <h2>${esc(u.chip)}</h2>
        <p class="tagline">${esc(u.overview)}</p>
        <div class="gh-meta">
          <span class="pill">📄 ${esc(u.pages)}</span>
          <span class="pill">🔑 用語 ${u.terms.length}</span>
          <span class="pill">📊 比較表 ${u.sections.reduce((n, s) => n + s.tables.length, 0)}</span>
          <span class="pill">⚖️ 判例 ${u.cases.length}</span>
          <span class="pill">✏️ チェック ${u.check.length}</span>
          <span class="pill">⚡ クイズ ${u.quizzes.length}問</span>
        </div>
      </div>

      <div class="lecture-block">
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">📚 単元を切り替える（①〜⑮＋補講・全16単元）</div>
          <div class="chapter-chips kj-chchips" style="margin-bottom:0">
            ${UNIT_DEFS.map(c => `<button class="chapter-chip ${c.id === u.id ? 'active' : ''}" type="button" data-kjunit="${c.id}">${esc(c.chip)} <b>${c.terms.length}語</b></button>`).join('')}
          </div>
        </div>
      </div>

      <article class="kj-chapter">
        <div class="kj-chapter-head" id="kj-chapter-${u.id}">
          <div class="kj-chapter-kicker">公共 ・ ${esc(u.mark)}</div>
          <h2>${esc(u.title)}</h2>
          <div class="gh-meta">
            <span class="pill">📄 ${esc(u.pages)}</span>
            <span class="pill">🧭 ${u.sections.length}セクション</span>
            <span class="pill">🔑 ${u.terms.length}語</span>
            <span class="pill">📊 ${u.sections.reduce((n, s) => n + s.tables.length, 0)}表</span>
            <span class="pill">⚖️ ${u.cases.length}判例</span>
            <span class="pill">✏️ ${u.check.length}問</span>
            <span class="pill">⚡ ${u.quizzes.length}問</span>
          </div>
          <div class="mt12"><button class="btn small primary" type="button" data-kjquizunit="${u.id}">⚡ この単元でクイズを解く →</button></div>
        </div>

        ${themes.length ? `<div class="kj-themes"><div class="kj-subhead" style="margin-top:0">🧭 この単元の問い</div>
          <ul>${themes.map(t => `<li><b>${esc(t.heading)}</b>${t.point ? ` — ${esc(t.point)}` : ''}</li>`).join('')}</ul></div>` : ''}

        <div class="kj-subhead" id="kj-summary-${u.id}">📌 まとめ</div>
        ${u.parts.map(p => `<div class="kj-summary">
          ${p.tag || p.isSupplement || p.isPartial ? `<div class="kj-part-tag">${esc(p.tag || (p.isSupplement ? '補遺' : '冒頭'))}</div>` : ''}
          ${p.summary.split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}
        </div>`).join('') || '<div class="empty">まとめがありません。</div>'}
        ${u.parts.some(p => p.note) ? u.parts.filter(p => p.note).map(p => `<div class="kj-note">📝 ${esc(p.note)}</div>`).join('') : ''}

        ${figs.length ? `<div class="kj-subhead" id="kj-figs-${u.id}">🖼 図解でひと目で（SVG ${figs.length}点）</div>
        <div class="kj-figs">${figs.map(figureHtml).join('')}</div>` : ''}

        <div class="kj-subhead" id="kj-sections-${u.id}">🧭 解説セクション（${u.sections.length}）</div>
        ${u.sections.map((s, i) => sectionHtml(s, i + 1)).join('') || '<div class="empty">セクションがありません。</div>'}

        ${u.cases.length ? `<div class="kj-subhead" id="kj-cases-${u.id}">⚖️ 判例カード（${u.cases.length}）</div>
        <div class="kj-cases">${u.cases.map(caseHtml).join('')}</div>` : ''}

        ${u.check.length ? `<div class="kj-subhead" id="kj-checks-${u.id}">✏️ チェック問題（${u.check.length}）</div>
        <p class="kj-lead">タップで問題文 → 選択肢 → 解答・解説を開けます。</p>
        <div class="kj-cps">${u.check.map(checkHtml).join('')}</div>` : ''}

        ${u.terms.length ? `<div class="kj-subhead" id="kj-terms-${u.id}">🔑 重要用語（${u.terms.length}）</div>
        <div class="kj-terms">${u.terms.map(termHtml).join('')}</div>` : ''}
      </article>

      <div class="ws-pager">
        ${ui > 0 ? `<button class="btn" type="button" data-kjunit="${UNIT_DEFS[ui - 1].id}">← ${esc(UNIT_DEFS[ui - 1].chip)}</button>` : '<span></span>'}
        ${ui < UNIT_DEFS.length - 1 ? `<button class="btn primary" type="button" data-kjunit="${UNIT_DEFS[ui + 1].id}">${esc(UNIT_DEFS[ui + 1].chip)} →</button>` : '<span></span>'}
      </div>
    </div>`;

    UI.qsa('[data-kjunit]', host).forEach(b => b.addEventListener('click', () => {
      state.lecUnit = b.dataset.kjunit; renderLectureTab(host, main); scrollTop();
    }));
    UI.qsa('[data-kjquizunit]', host).forEach(b => b.addEventListener('click', () => {
      state.quizUnit = b.dataset.kjquizunit; state.quizFormat = 'mix'; state.quizFilter = 'all';
      state.tab = 'quiz'; render(main); scrollTop();
    }));
    bindStars(host);
    applyHighlight();
  }

  /* ============================================================
     ⚡ クイズ（UI.runQuiz 流用・全482問）
     ============================================================ */
  function normAns(s) { return String(s || '').replace(/[\s\u3000（）()・,、。.「」『』：:；;／/]/g, '').toLowerCase(); }

  /* 一問一答 → 4択用の誤答3つ（同じ単元・同じトピック → 単元 → 全体の順） */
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
      QUIZZES.filter(x => x.type === 'flash' && x.unit === q.unit && q.topic && x.topic === q.topic),
      QUIZZES.filter(x => x.type === 'flash' && x.unit === q.unit),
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
    const u = UNIT_BY_ID[q.unit] || {};
    let choices, answerIndex;
    if (q.type === 'choice') {
      const arr = UI.shuffle(q.choices.map((c, i) => ({ c: c, ok: i === q.answerIndex })));
      choices = arr.map(x => x.c);
      answerIndex = arr.findIndex(x => x.ok);
      if (answerIndex < 0) answerIndex = 0;
    } else if (q.type === 'tf') {
      choices = ['○', '×'];
      answerIndex = q.answerIndex === 1 ? 1 : 0;
    } else {
      const ds = flashDistractors(q);
      const arr = UI.shuffle([{ c: q.answer, ok: true }].concat(ds.map(c => ({ c: c, ok: false }))));
      choices = arr.map(x => x.c);
      answerIndex = arr.findIndex(x => x.ok);
      if (answerIndex < 0) answerIndex = 0;
    }
    const subParts = [];
    subParts.push(u.mark && u.mark !== '補講' ? u.mark + ' ' + u.title : (u.title || '公共'));
    if (q.topic) subParts.push(q.topic);
    const fmt = q.type === 'choice' ? '4択' : (q.type === 'tf' ? '正誤（○×）' : '一問一答（4択）');
    return {
      key: q.key,
      prompt: esc(q.question),
      sub: esc(subParts.join(' ・ ')) + ' — ' + fmt,
      choices: choices.map(esc),
      answer: answerIndex,
      explain: `<span class="ec-answer">${esc(q.answer)}</span>${q.explanation ? '<br>' + esc(q.explanation) : ''}`,
      hint: `📖 マジ講義「${esc(u.title || '公共')}」${q.page ? ' ' + esc(q.page) : ''}`
    };
  }

  function wrongSet() { return new Set(APP.wrongList(SUBJECT).map(x => x.key)); }

  /* 苦手キュー（クイズの誤答＋☆を付けた用語・判例）→ 出題するクイズキーの集合 */
  function reviewQuizKeySet() {
    const out = new Set();
    APP.wrongList(SUBJECT).forEach(it => {
      const k = it.key;
      if (QUIZ_BY_KEY[k]) { out.add(k); return; }
      const t = TERM_BY_KEY[k] || CASE_BY_KEY[k];
      if (t) {
        const q = QUIZZES.find(x => x.unit === t.unit && !out.has(x.key));
        if (q) out.add(q.key);
      }
    });
    return out;
  }

  function quizBasePool() {
    let list = QUIZZES;
    if (state.quizUnit !== 'all') list = list.filter(q => q.unit === state.quizUnit);
    if (state.quizFormat === 'choice') list = list.filter(q => q.type === 'choice');
    else if (state.quizFormat === 'flash') list = list.filter(q => q.type === 'flash');
    else if (state.quizFormat === 'tf') list = list.filter(q => q.type === 'tf');
    return list;
  }
  function quizPool() {
    const base = quizBasePool();
    if (state.quizFilter && state.quizFilter !== 'all') return base.filter(q => UI.filterMatch(SUBJECT, q.key, state.quizFilter));
    return base;
  }
  function buildQuestions() {
    const pool = quizPool();
    const picked = UI.sample(pool, UI.resolveCount(pool.length, state.quizCount));
    return picked.map(buildQuestion);
  }
  function reviewQuestions() {
    const ks = reviewQuizKeySet();
    const list = QUIZZES.filter(q => ks.has(q.key));
    return UI.sample(list, UI.resolveCount(list.length, state.quizCount)).map(buildQuestion);
  }
  function quizTitle() {
    if (state.quizUnit === 'all') return '公共 クイズ';
    const u = UNIT_BY_ID[state.quizUnit];
    return u ? u.chip + ' クイズ' : '公共 クイズ';
  }

  function startQuiz(main, host, questions, title) {
    if (!questions.length) { UI.toast('出題できる問題がありません'); return; }
    const setup = UI.qs('.quiz-setup', host);
    const stage = UI.qs('#kjStage', host);
    if (!setup || !stage) return;
    main.classList.add('in-quiz'); setup.classList.add('hidden');
    scrollTop();
    UI.runQuiz(stage, {
      subject: SUBJECT, title: title,
      questions: questions,
      onExit: () => { main.classList.remove('in-quiz'); stage.innerHTML = ''; renderQuizTab(host, main); }
    });
  }

  function chipsHtml(defs, current, attr) {
    return defs.map(([v, l]) => `<button class="chip ${current === v ? 'active' : ''}" type="button" ${attr}="${esc(v)}">${l}</button>`).join('');
  }

  function renderQuizTab(host, main) {
    if (state.quizUnit !== 'all' && !UNIT_BY_ID[state.quizUnit]) state.quizUnit = 'all';
    const base = QUIZZES.filter(q => state.quizUnit === 'all' || q.unit === state.quizUnit);
    const choiceN = base.filter(q => q.type === 'choice').length;
    const flashN = base.filter(q => q.type === 'flash').length;
    const tfN = base.filter(q => q.type === 'tf').length;
    const unitDefs = [['all', `すべて（${QUIZZES.length}）`]].concat(UNIT_DEFS.map(u => [u.id, `${esc(u.mark)}（${u.quizzes.length}）`]));

    const pool = quizPool();
    const n = UI.resolveCount(pool.length, state.quizCount);
    const counts = UI.filterCounts(SUBJECT, quizBasePool().map(q => q.key));

    host.innerHTML = `<div class="quiz-setup">
      <div class="lecture-block">
        <div class="setup-block">
          <div class="setup-label">📚 出題する単元</div>
          <div class="chips">${chipsHtml(unitDefs, state.quizUnit, 'data-kjqch')}</div>
        </div>
        <div class="setup-block">
          <div class="setup-label">✍️ 出題形式</div>
          <div class="chips">
            <button class="chip ${state.quizFormat === 'mix' ? 'active' : ''}" type="button" data-kjformat="mix">混在（${base.length}）</button>
            <button class="chip ${state.quizFormat === 'choice' ? 'active' : ''}" type="button" data-kjformat="choice">4択のみ（${choiceN}）</button>
            <button class="chip ${state.quizFormat === 'flash' ? 'active' : ''}" type="button" data-kjformat="flash">一問一答（${flashN}）</button>
            <button class="chip ${state.quizFormat === 'tf' ? 'active' : ''}" type="button" data-kjformat="tf">正誤（${tfN}）</button>
          </div>
          <p class="small muted mt8">一問一答は、ほかの答えから選択肢を自動生成して4択で出題します。正誤問題は○×の2択で出題します。</p>
        </div>
        <div class="setup-block">
          <div class="setup-label">🎯 出題対象</div>
          <div class="chips" id="kjFilterChips">${UI.filterChipsHtml(SUBJECT, state.quizFilter, 'qfilter', counts)}</div>
          <div class="fl-hint">${UI.filterHintHtml(SUBJECT)}</div>
        </div>
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">🔢 問題数</div>
          <div class="chips" id="kjCountChips">${UI.countChipsHtml(state.quizCount, 'qcount', [5, 10, 20])}</div>
        </div>
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${pool.length}</b> 問 ・ 出題 <b>${n}</b> 問</div>
          <div class="btn-row"><button class="btn primary big" id="kjQuizStart" type="button" ${pool.length ? '' : 'disabled'}>クイズ開始 →</button></div>
        </div>
        ${UI.filterEmptyNote(pool.length)}
      </div>
    </div><div id="kjStage"></div>`;

    const redraw = () => renderQuizTab(host, main);
    UI.qsa('[data-kjqch]', host).forEach(b => b.addEventListener('click', () => { state.quizUnit = b.dataset.kjqch; redraw(); }));
    UI.qsa('[data-kjformat]', host).forEach(b => b.addEventListener('click', () => { state.quizFormat = b.dataset.kjformat; redraw(); }));
    UI.qsa('[data-qfilter]', host).forEach(b => b.addEventListener('click', () => { state.quizFilter = b.dataset.qfilter; redraw(); }));
    UI.qsa('[data-qcount]', host).forEach(b => b.addEventListener('click', () => { state.quizCount = b.dataset.qcount === 'all' ? 'all' : Number(b.dataset.qcount); redraw(); }));
    const startBtn = UI.qs('#kjQuizStart', host);
    if (startBtn) startBtn.addEventListener('click', () => {
      const qs = buildQuestions();
      if (!qs.length) { UI.toast('この条件に問題がありません'); return; }
      startQuiz(main, host, qs, quizTitle());
    });
  }

  /* ============================================================
     🔍 用語・判例検索（1,019語＋判例17）
     ============================================================ */
  function listFiltered() {
    const q = state.search.trim().toLowerCase();
    const ks = wrongSet();
    return LIST_SOURCE.filter(it => {
      if (state.listUnit !== 'all' && it.unit !== state.listUnit) return false;
      if (state.listKind !== 'all' && it.kind !== state.listKind) return false;
      if (state.listReview && !ks.has(it.key)) return false;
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
          <span class="idx">${it.kind === 'case' ? '⚖️' : '🔑'}</span>
          <div class="body">
            <div class="en"><span class="badge" style="font-size:var(--fs-caption);margin-right:var(--sp-1)">${esc(it.kindLabel)}</span>${UI.hl(it.title, q)}${(it.tags || []).map(tg => ` <span class="badge warn" style="font-size:var(--fs-caption)">${esc(tg)}</span>`).join('')}</div>
            <div class="kj-list-desc">${UI.hl(it.desc, q)}</div>
            <div class="eq">${UI.hl(it.meta, q)}</div>
            <div class="chips" style="margin-top:var(--sp-2)"><button class="kb-list-open" type="button" data-kjopen="${esc(it.anchor)}" data-kjopenunit="${esc(it.unit)}">📖 講義で見る</button></div>
          </div>
          <div class="acts">${it.kind === 'term' ? starBtn(it.key) : starBtn(it.key)}</div>
        </div>`).join('') || '<div class="empty">見つかりませんでした。別の言葉で検索してみてください。</div>'}
      </div>
      ${all.length > shown.length ? `<div class="center mt12"><button class="btn small" id="kjMore" type="button">もっと見る（＋60）</button></div>` : ''}`;
  }

  function bindListWrap(wrap, main) {
    const more = UI.qs('#kjMore', wrap);
    if (more) more.addEventListener('click', () => { state.limit += 60; wrap.innerHTML = listHtml(); bindListWrap(wrap, main); });
    UI.qsa('[data-kjopen]', wrap).forEach(b => b.addEventListener('click', () => {
      state.tab = 'lecture';
      state.lecUnit = b.dataset.kjopenunit;
      state.highlight = b.dataset.kjopen;
      state.search = ''; state.limit = 60;
      render(main);
    }));
    bindStars(wrap);
  }

  function renderListTab(host, main) {
    if (state.listUnit !== 'all' && !UNIT_BY_ID[state.listUnit]) state.listUnit = 'all';
    const unitDefs = [['all', `すべての単元（${LIST_SOURCE.length}）`]]
      .concat(UNIT_DEFS.map(u => [u.id, `${esc(u.mark)}（${LIST_SOURCE.filter(x => x.unit === u.id).length}）`]));
    const filterActive = state.listUnit !== 'all' || state.listKind !== 'all' || state.listReview;
    const filterState = [
      state.listUnit === 'all' ? 'すべての単元' : (UNIT_BY_ID[state.listUnit] || {}).mark,
      state.listKind === 'all' ? 'すべての種類' : (state.listKind === 'term' ? '用語のみ' : '判例のみ'),
      state.listReview ? '★苦手のみ' : ''
    ].filter(Boolean).join(' ・ ');

    host.innerHTML = `<div class="lecture-block" style="margin-bottom:16px">
        <label class="setup-label" for="kjSearch" style="margin-bottom:8px">🔍 用語・判例を横断検索（1,019語＋判例17）</label>
        <input type="search" id="kjSearch" placeholder="例：法の支配、公共の福祉、違憲審査権、尊属殺、公開市場操作、比較優位" value="${esc(state.search)}" aria-label="公共の用語・判例を検索" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
        <details class="acc kj-list-filters" ${(state.listFiltersOpen || filterActive) ? 'open' : ''}>
          <summary><span>🎯 単元・種類でしぼる</span>${filterActive ? `<small class="kj-filter-state">${esc(filterState)}</small>` : ''}</summary>
          <div class="acc-body">
            <div class="setup-block">
              <div class="setup-label">📚 単元でしぼる</div>
              <div class="chips">${chipsHtml(unitDefs, state.listUnit, 'data-kjlunit')}</div>
            </div>
            <div class="setup-block" style="margin-bottom:0">
              <div class="setup-label">🧩 種類でしぼる</div>
              <div class="chips" style="align-items:center">
                <button class="chip ${state.listKind === 'all' ? 'active' : ''}" type="button" data-kjlkind="all">すべての種類（${LIST_SOURCE.length}）</button>
                <button class="chip ${state.listKind === 'term' ? 'active' : ''}" type="button" data-kjlkind="term">🔑 用語（${TERMS.length}）</button>
                <button class="chip ${state.listKind === 'case' ? 'active' : ''}" type="button" data-kjlkind="case">⚖️ 判例（${CASES.length}）</button>
                <button class="chip ${state.listReview ? 'active' : ''}" type="button" data-kjlistrev>★ 苦手のみ</button>
              </div>
            </div>
          </div>
        </details>
      </div>
      <div class="lecture-block kj-list-wrap" id="kjListWrap"></div>`;

    const wrap = UI.qs('#kjListWrap', host);
    wrap.innerHTML = listHtml(); bindListWrap(wrap, main);
    const sb = UI.qs('#kjSearch', host);
    // IME未確定中は描画スキップ・確定時に1回だけ描画（input自体は再生成しない）
    if (sb) UI.bindSearchInput(sb, (v) => {
      state.search = v; state.limit = 60;
      wrap.innerHTML = listHtml(); bindListWrap(wrap, main);
    });
    const fd = UI.qs('.kj-list-filters', host);
    if (fd) fd.addEventListener('toggle', () => { state.listFiltersOpen = fd.open; });
    UI.qsa('[data-kjlunit]', host).forEach(b => b.addEventListener('click', () => {
      state.listUnit = b.dataset.kjlunit; state.limit = 60; renderListTab(host, main);
    }));
    UI.qsa('[data-kjlkind]', host).forEach(b => b.addEventListener('click', () => {
      state.listKind = b.dataset.kjlkind; state.limit = 60; renderListTab(host, main);
    }));
    const rev = UI.qs('[data-kjlistrev]', host);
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
      else if (t === 'list' || t === 'search') state.tab = 'list';
    }

    const modes = [
      { id: 'lecture', icon: '📖', label: 'マジ講義', sub: '16単元・図解6点・用語' },
      { id: 'quiz', icon: '⚡', label: 'クイズ', sub: '482問・4択/一問一答/正誤' },
      { id: 'list', icon: '🔍', label: '用語・判例検索', sub: '1,019語＋判例17' }
    ];

    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">CIVICS ・ 公共</div><h1 class="kb-h1">🏛️ 公共</h1><p>単元①〜⑮＋補講（p.16〜203・全188ページ）。<b>用語1,019</b>・<b>比較表160</b>・<b>判例17</b>・<b>チェック問題23</b>・<b>クイズ482問</b>・<b>SVG図解6点</b>。<b>マジ講義</b>で読んで、<b>クイズ</b>で確認。</p></div>
      </div>
      ${UI.modebar(modes, state.tab)}
      <div class="prog-slot">${UI.progressPanel('civics')}</div>
      <div id="kjBody"></div>`;

    const body = UI.qs('#kjBody', main);
    UI.qsa('.mode-item', main).forEach(b => b.addEventListener('click', () => { state.tab = b.dataset.mode; render(main); scrollTop(); }));

    if (state.tab === 'lecture') renderLectureTab(body, main);
    else if (state.tab === 'quiz') {
      renderQuizTab(body, main);
      if (state.reviewAuto) {
        state.reviewAuto = false;
        const qs = reviewQuestions();
        if (qs.length) startQuiz(main, body, qs, '公共 苦手復習');
        else UI.toast('苦手キューは空です');
      }
    } else renderListTab(body, main);
  }

  /* ---------- 達成率プロバイダ（クイズ482問、1回正解で達成） ---------- */
  APP.registerProgress('civics', function () {
    const qKeys = QUIZZES.map(q => String(q.key));
    const sections = UNIT_DEFS.map(u => ({
      id: u.id,
      label: u.chip,
      keys: QUIZZES.filter(q => q.unit === u.id).map(q => String(q.key))
    }));
    return APP.buildProgress('civics', qKeys, sections, { unit: '問' });
  });

  window.renderCivics = render;
  window.KOKYO_DATA = {
    UNITS: UNIT_DEFS, UNIT_BY_ID: UNIT_BY_ID,
    SECTIONS: SECTIONS, TERMS: TERMS, CASES: CASES, CHECKS: CHECKS, QUIZZES: QUIZZES,
    TERM_BY_KEY: TERM_BY_KEY, CASE_BY_KEY: CASE_BY_KEY, QUIZ_BY_KEY: QUIZ_BY_KEY,
    FIGURES: FIGURES, LIST_SOURCE: LIST_SOURCE, buildQuestion: buildQuestion,
    counts: COUNTS
  };
})();
