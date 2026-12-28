/* ============================================================
   kobun.js — 古文単語300・古文常識・日本文学史
   （マジ講義 / クイズ / 単語カード / 一覧・検索）
   ============================================================ */
(function () {
  'use strict';

  const W = (window.KOBUN_WORDS || []).slice().sort((a, b) => a.id - b.id);
  const J = window.KOBUN_JOSHIKI || { sections: [], quizPairs: [], extra: [], notes: [] };
  const B = (window.KOBUN_BUNGAKUSHI || []).slice().sort((a, b) => a.id - b.id);
  const J_SEC = J.sections || [];
  const PAIRS = (J.quizPairs || []).slice().sort((a, b) => a.id - b.id);
  const PAIR_BY_ID = {};
  PAIRS.forEach(p => { PAIR_BY_ID[p.id] = p; });

  /* 古文常識の項目を1本の配列に（gidx は先頭からの通し番号。一問一答は 2*gidx+1 / 2*gidx+2 が対応） */
  const J_ITEMS = [];
  J_SEC.forEach((s, si) => (s.items || []).forEach((it, ii) => {
    const gidx = J_ITEMS.length;
    J_ITEMS.push({ gidx, si, ii, sec: s.section, secTitle: s.title, item: it, starKey: 'j-' + (2 * gidx + 1) });
  }));

  const W_SECS = [];
  W.forEach(w => { if (!W_SECS.includes(w.section)) W_SECS.push(w.section); });
  const secNo = s => Number((String(s).match(/第(\d+)節/) || [0, 0])[1]);

  const CHAPTERS = [1, 2, 3];
  const CH_CHIP = { 1: '第1章', 2: '第2章 昔と今', 3: '第3章 敬語' };
  const CH_HERO = {
    1: '第1章 基礎単語（第1〜6節）',
    2: '第2章 「昔」と「今」の対比で覚える古文単語',
    3: '第3章 敬語'
  };

  /* 文学史 */
  const ERA_ORDER = [
    '上代（奈良時代）（8世紀）',
    '中古（平安時代）【貴族の時代】',
    '平安時代後期～鎌倉・南北朝',
    '中世（鎌倉・南北朝・室町・安土桃山時代）',
    '近世（江戸時代 初期）',
    '近世（江戸時代 前期）',
    '近世（江戸時代）',
    '近世（江戸時代 中期）',
    '近世（江戸時代 後期）'
  ];
  const ERAS = ERA_ORDER.filter(e => B.some(b => b.era === e));
  B.forEach(b => { if (!ERAS.includes(b.era)) ERAS.push(b.era); });
  const GENRES = [];
  B.forEach(b => { if (!GENRES.includes(b.genre)) GENRES.push(b.genre); });

  const esc = UI.esc;

  const state = {
    tab: 'lecture',            // lecture | quiz | card | list
    /* 講義 */
    lec: 'words',              // words | joshiki | bungaku
    wChapter: '1',             // all | 1 | 2 | 3
    wSection: 'all',
    wLevel: 'all',             // all | A | B | C
    jSection: 'all',
    bView: 'timeline',         // timeline | genre
    bGenre: 'all',
    /* クイズ */
    quizType: 'word',          // word | joshiki | bungaku
    wordCh: 'all', wordLevel: 'all', wordDir: 'w2m', wordReview: false,
    jSec: 'all', jDir: 'all', jReview: false,
    bMode: 'author', bQuizGenre: 'all', bReview: false,
    quizCount: 10,
    reviewAuto: false,
    /* カード */
    cardType: 'word', cardCh: 'all', cardLevel: 'all', cardJ: 'all', cardGenre: 'all', cardReview: false,
    /* 一覧 */
    listType: 'all', listCh: 'all', listLevel: 'all', listJ: 'all', listGenre: 'all', listEra: 'all',
    search: '', limit: 60,
    highlight: null
  };

  /* ---------- 共通ヘルパー ---------- */
  function meanText(w) { return (w.meanings || []).join(' / '); }
  function wordLabel(w) { return w.word + (w.reading && w.reading !== w.word ? '（' + w.reading + '）' : ''); }

  function wrongKeys() { return new Set(APP.wrongList('kobun').map(x => x.key)); }

  function isStarred(key) {
    const st = (APP.state().flag && APP.state().flag.kobun) || {};
    if (key.startsWith('j-')) {
      const id = Number(key.slice(2));
      const idx = Math.floor((id - 1) / 2);
      return !!(st['j-' + (2 * idx + 1)] || st['j-' + (2 * idx + 2)]);
    }
    return !!st[key];
  }
  function setStar(key) {
    if (key.startsWith('j-')) {
      const id = Number(key.slice(2));
      const idx = Math.floor((id - 1) / 2);
      const st = APP.state();
      st.flag.kobun = st.flag.kobun || {};
      const next = !(st.flag.kobun['j-' + (2 * idx + 1)] || st.flag.kobun['j-' + (2 * idx + 2)]);
      ['j-' + (2 * idx + 1), 'j-' + (2 * idx + 2)].forEach(k => { if (next) st.flag.kobun[k] = true; else delete st.flag.kobun[k]; });
      APP.save();
      return next;
    }
    return APP.toggleFlag('kobun', key);
  }
  function starBtn(key) {
    const on = isStarred(key);
    return `<button class="star ${on ? 'on' : ''}" type="button" data-star="${esc(key)}">${on ? '★ 苦手' : '☆ 苦手'}</button>`;
  }
  function bindStars(root) {
    UI.qsa('[data-star]', root).forEach(b => b.addEventListener('click', () => {
      const on = setStar(b.dataset.star);
      b.classList.toggle('on', on); b.textContent = on ? '★ 苦手' : '☆ 苦手';
    }));
  }

  /* 選択肢の重複を避けて n 個取り出す */
  function pickDistinct(pool, getter, n, exclude) {
    const seen = new Set(exclude || []);
    const out = [];
    for (const x of UI.shuffle(pool)) {
      const v = typeof getter === 'function' ? getter(x) : x[getter];
      if (v == null || v === '') continue;
      if (seen.has(v)) continue;
      seen.add(v); out.push(v);
      if (out.length >= n) break;
    }
    return out;
  }

  /* ---------- 単語の講義カード ---------- */
  function wordCard(w) {
    return `<article class="lecture-note kb-card kb-wcard" id="kb-w-${w.id}">
      <div class="kb-head">
        <span class="kb-lv lv-${esc(w.level)}">重要度 ${esc(w.level)}</span>
        <span class="kb-meta">No.${w.id} ・ ${esc(w.section)}${w.block ? ' ／ ' + esc(w.block) : ''} ・ p.${w.sourcePage}</span>
        <span class="kb-pos">${esc(w.pos)}</span>
      </div>
      <div class="kb-title">
        <span class="kb-word">${esc(w.word)}</span>
        ${w.reading && w.reading !== w.word ? `<span class="kb-reading">${esc(w.reading)}</span>` : ''}
      </div>
      <div class="kb-meanings">${(w.meanings || []).map(m => `<div class="kb-mean">${esc(m)}</div>`).join('')}</div>
      ${w.coreImage ? `<div class="kb-core"><b>💡 コアイメージ</b><span>${esc(w.coreImage)}</span></div>` : ''}
      ${w.point ? `<div class="kb-point"><b>ポイント</b>${esc(w.point)}</div>` : ''}
      ${w.example ? `<div class="kb-ex">
        <div class="kb-ex-t">📖 用例</div>
        <div class="kb-ex-old">${esc(w.example.old)}</div>
        <div class="kb-ex-mod">→ ${esc(w.example.modern)}</div>
      </div>` : ''}
      ${w.related && w.related.length ? `<div class="kb-rel"><b>関連語</b>${w.related.map(r => `<span class="kb-rel-item"><b>${esc(r.word)}</b>${r.pos ? ` <span class="kb-rel-pos">${esc(r.pos)}</span>` : ''} ${esc(r.meaning || '')}</span>`).join('')}</div>` : ''}
      <div class="kb-foot"><span class="kb-page">p.${w.sourcePage}</span>${starBtn('w-' + w.id)}</div>
    </article>`;
  }

  /* ============================================================
     マジ講義タブ
     ============================================================ */
  function applyHighlight(root) {
    if (!state.highlight) return;
    const id = state.highlight; state.highlight = null;
    const el = document.getElementById(id);
    if (!el) return;
    setTimeout(() => {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { el.scrollIntoView(); }
      el.style.boxShadow = '0 0 0 3px var(--brand)';
      setTimeout(() => { el.style.boxShadow = ''; }, 1600);
    }, 40);
  }

  function renderWordsLecture(body, main) {
    const chFiltered = state.wChapter === 'all' ? W : W.filter(w => String(w.chapter) === state.wChapter);
    const secs = [];
    chFiltered.forEach(w => { if (!secs.includes(w.section)) secs.push(w.section); });
    if (state.wSection !== 'all' && !secs.includes(state.wSection)) state.wSection = 'all';
    let list = chFiltered;
    if (state.wSection !== 'all') list = list.filter(w => w.section === state.wSection);
    if (state.wLevel !== 'all') list = list.filter(w => w.level === state.wLevel);

    const lvCount = lv => W.filter(w => w.level === lv).length;
    const heroTitle = state.wChapter === 'all' ? '古文単語 300' : CH_HERO[state.wChapter];
    const secCounts = {};
    list.forEach(w => { secCounts[w.section] = (secCounts[w.section] || 0) + 1; });

    let lastSec = null, lastBlock = null;
    const cards = [];
    list.forEach(w => {
      if (w.section !== lastSec) {
        lastSec = w.section; lastBlock = null;
        cards.push(`<div class="kb-sec-head" id="kb-sec-${secNo(w.section)}"><h3>${esc(w.section)}</h3><span>${secCounts[w.section]}語</span></div>`);
      }
      if (w.block && w.block !== lastBlock) { lastBlock = w.block; cards.push(`<div class="kb-block-head">${esc(w.block)}</div>`); }
      if (!w.block) lastBlock = null;
      cards.push(wordCard(w));
    });

    body.innerHTML = `<div class="lecture">
      <div class="guide-hero">
        <div class="gh-kicker">📖 マジ講義 ・ 古文単語300</div>
        <h2>${esc(heroTitle)}</h2>
        <p class="tagline">コアイメージ → ポイント → 関連語の順で読むと、意味が「ただの暗記」じゃなく「納得」になる。</p>
        <div class="gh-meta">
          <span class="pill">📜 全 ${W.length} 語</span>
          <span class="pill">🅰️ 重要度A ${lvCount('A')}</span>
          <span class="pill">🅱️ B ${lvCount('B')}</span>
          <span class="pill">🅾️ C ${lvCount('C')}</span>
          <span class="pill">💬 用例つき ${W.filter(w => w.example).length} 語</span>
        </div>
      </div>

      <div class="lecture-block">
        <div class="setup-block">
          <div class="setup-label">📚 章</div>
          <div class="chapter-chips" style="margin-bottom:0">
            <button class="chapter-chip ${state.wChapter === 'all' ? 'active' : ''}" type="button" data-wch="all">すべて <b>${W.length}</b></button>
            ${CHAPTERS.map(c => `<button class="chapter-chip ${state.wChapter === String(c) ? 'active' : ''}" type="button" data-wch="${c}">${esc(CH_CHIP[c])} <b>${W.filter(w => w.chapter === c).length}</b></button>`).join('')}
          </div>
        </div>
        <div class="setup-block" style="margin-bottom:var(--sp-4)">
          <div class="setup-label">📑 節</div>
          <div class="chips">
            <button class="chip ${state.wSection === 'all' ? 'active' : ''}" type="button" data-wsec="all">すべて</button>
            ${secs.map(s => `<button class="chip ${state.wSection === s ? 'active' : ''}" type="button" data-wsec="${esc(s)}">${esc(s)}</button>`).join('')}
          </div>
        </div>
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">⭐ 重要度</div>
          <div class="chips">
            ${[['all', 'すべて'], ['A', 'A（最重要）'], ['B', 'B（標準）'], ['C', 'C（確認）']].map(([k, l]) => `<button class="chip ${state.wLevel === k ? 'active' : ''}" type="button" data-wlv="${k}">${l}</button>`).join('')}
          </div>
        </div>
      </div>

      <div class="setup-summary" style="border-top:none;margin-top:0;padding-top:0">
        <div class="ss-text">表示中 <b>${list.length}</b> 語 ・ 重要度A＝最重要／B＝標準／C＝確認</div>
        <div class="btn-row"><button class="btn small primary" type="button" id="kWToQuiz">⚡ この条件でクイズを解く →</button></div>
      </div>

      ${cards.join('') || '<div class="empty">この条件に単語がありません。</div>'}
    </div>`;

    UI.qsa('[data-wch]', body).forEach(b => b.addEventListener('click', () => {
      state.wChapter = b.dataset.wch; state.wSection = 'all'; renderWordsLecture(body, main);
    }));
    UI.qsa('[data-wsec]', body).forEach(b => b.addEventListener('click', () => {
      state.wSection = b.dataset.wsec; renderWordsLecture(body, main);
    }));
    UI.qsa('[data-wlv]', body).forEach(b => b.addEventListener('click', () => {
      state.wLevel = b.dataset.wlv; renderWordsLecture(body, main);
    }));
    const tq = UI.qs('#kWToQuiz', body);
    if (tq) tq.addEventListener('click', () => {
      state.quizType = 'word'; state.wordCh = state.wChapter; state.wordLevel = state.wLevel; state.wordReview = false;
      state.tab = 'quiz'; render(main);
    });
    bindStars(body);
  }

  /* ---------- SVG図解（古文：敬語の矢印図・文学史時代マップ） ---------- */
  const KOBUN_FIG_KEIGO = `<svg class="kj-svg" viewBox="0 0 640 420" role="img" aria-label="敬語の矢印図（尊敬・謙譲・丁寧・最高敬語）">
  <defs>
    <marker id="kb1-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand)"/></marker>
    <marker id="kb1-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand-2)"/></marker>
    <marker id="kb1-c" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--good)"/></marker>
    <marker id="kb1-d" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--warn)"/></marker>
  </defs>
  <rect class="box-brand" x="16" y="160" width="140" height="100" rx="14"/>
  <text x="86" y="196" text-anchor="middle" font-size="20" font-weight="700" class="t-brand">話し手・書き手</text>
  <text x="86" y="228" text-anchor="middle" font-size="15" class="t-soft">誰を敬うかで</text>
  <text x="86" y="250" text-anchor="middle" font-size="14" class="t-soft">敬語の種類が決まる</text>
  <path d="M 156 190 L 292 62" fill="none" stroke="var(--brand)" stroke-width="3.5" marker-end="url(#kb1-a)"/>
  <path d="M 156 210 L 292 158" fill="none" stroke="var(--brand-2)" stroke-width="3.5" marker-end="url(#kb1-b)"/>
  <path d="M 156 230 L 292 254" fill="none" stroke="var(--good)" stroke-width="3.5" marker-end="url(#kb1-c)"/>
  <path d="M 156 248 L 292 350" fill="none" stroke="var(--warn)" stroke-width="3.5" marker-end="url(#kb1-d)"/>
  <rect class="box-brand" x="296" y="14" width="330" height="86" rx="14"/>
  <text x="312" y="44" font-size="18" font-weight="700" class="t-brand">尊敬語｜主語（〜は・が）を敬う</text>
  <text x="312" y="70" font-size="15" class="t-soft">動作する人を高める：「おはす」「給ふ」</text>
  <text x="312" y="90" font-size="14" class="t-mute">例：おはします、聞こゆ、たてまつる</text>
  <rect class="box-teal" x="296" y="112" width="330" height="86" rx="14"/>
  <text x="312" y="142" font-size="18" font-weight="700" class="t-teal">謙譲語｜客体（〜を・に）を敬う</text>
  <text x="312" y="168" font-size="15" class="t-soft">相手を高め、自分をへりくだらせる</text>
  <text x="312" y="188" font-size="14" class="t-mute">例：たてまつる、まゐる、聞こゆ、さうづ</text>
  <rect class="box-good" x="296" y="210" width="330" height="86" rx="14"/>
  <text x="312" y="240" font-size="18" font-weight="700" class="t-good">丁寧語｜聞き手・読者を敬う</text>
  <text x="312" y="266" font-size="15" class="t-soft">地の文→読者 ／ 会話文→聞き手</text>
  <text x="312" y="286" font-size="14" class="t-mute">例：〜ます、〜です、はべり、さぶらふ</text>
  <rect class="box-warn" x="296" y="308" width="330" height="86" rx="14"/>
  <text x="312" y="338" font-size="18" font-weight="700" class="t-warn">最高敬語｜皇族・高位の貴族に</text>
  <text x="312" y="364" font-size="15" class="t-soft">天皇・皇族や高位の貴族に使う（地の文）</text>
  <text x="312" y="384" font-size="14" class="t-mute">例：おはします、せさせ給ふ</text>
</svg>`;
  const KOBUN_FIG_ERA = `<svg class="kj-svg" viewBox="0 0 640 380" role="img" aria-label="日本文学史 時代マップ（上代・中古・中世・近世）">
  <defs>
    <marker id="kb2-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand-2)"/></marker>
  </defs>
  <line x1="20" y1="40" x2="612" y2="40" stroke="var(--brand-2)" stroke-width="3" marker-end="url(#kb2-a)"/>
  <rect class="box-brand" x="14" y="58" width="146" height="306" rx="14"/>
  <text x="87" y="88" text-anchor="middle" font-size="19" font-weight="700" class="t-brand">上代</text>
  <text x="87" y="110" text-anchor="middle" font-size="14" class="t-mute">奈良時代・8世紀</text>
  <text x="24" y="146" font-size="15" font-weight="700">・万葉集</text>
  <text x="24" y="176" font-size="15">・古事記</text>
  <text x="24" y="204" font-size="15">・日本書紀</text>
  <text x="24" y="232" font-size="15">・風土記</text>
  <text x="24" y="288" font-size="13" class="t-soft">素朴で力強い歌風。</text>
  <text x="24" y="308" font-size="13" class="t-soft">作者名のわかる歌も</text>
  <text x="24" y="328" font-size="13" class="t-soft">登場する。</text>
  <rect class="box-teal" x="172" y="58" width="146" height="306" rx="14"/>
  <text x="245" y="88" text-anchor="middle" font-size="19" font-weight="700" class="t-teal">中古</text>
  <text x="245" y="110" text-anchor="middle" font-size="13" class="t-mute">平安・9〜12世紀</text>
  <text x="182" y="146" font-size="15" font-weight="700">・古今和歌集</text>
  <text x="182" y="174" font-size="15">・竹取物語</text>
  <text x="182" y="200" font-size="15">・伊勢物語</text>
  <text x="182" y="226" font-size="15">・源氏物語</text>
  <text x="182" y="252" font-size="15">・枕草子</text>
  <text x="182" y="278" font-size="15">・土佐日記</text>
  <text x="182" y="304" font-size="15">・蜻蛉日記</text>
  <text x="182" y="330" font-size="15">・今昔物語集</text>
  <text x="182" y="354" font-size="13" class="t-soft">貴族の宮廷文化。</text>
  <rect class="box-brand" x="330" y="58" width="146" height="306" rx="14"/>
  <text x="403" y="88" text-anchor="middle" font-size="19" font-weight="700" class="t-brand">中世</text>
  <text x="403" y="110" text-anchor="middle" font-size="14" class="t-mute">鎌倉〜安土桃山</text>
  <text x="340" y="146" font-size="15" font-weight="700">・新古今和歌集</text>
  <text x="340" y="174" font-size="15">・方丈記</text>
  <text x="340" y="200" font-size="15">・徒然草</text>
  <text x="340" y="226" font-size="15">・平家物語</text>
  <text x="340" y="252" font-size="15">・太平記</text>
  <text x="340" y="278" font-size="15">・宇治拾遺物語</text>
  <text x="340" y="304" font-size="15">・能・狂言</text>
  <text x="340" y="330" font-size="15">・風姿花伝</text>
  <text x="340" y="354" font-size="13" class="t-soft">武士・庶民へ広がる。</text>
  <rect class="box-teal" x="488" y="58" width="140" height="306" rx="14"/>
  <text x="558" y="88" text-anchor="middle" font-size="19" font-weight="700" class="t-teal">近世</text>
  <text x="558" y="110" text-anchor="middle" font-size="13" class="t-mute">江戸・17〜19世紀</text>
  <text x="498" y="146" font-size="15" font-weight="700">・奥の細道</text>
  <text x="498" y="172" font-size="15">・曽根崎心中</text>
  <text x="498" y="198" font-size="15">・好色一代男</text>
  <text x="498" y="224" font-size="15">・雨月物語</text>
  <text x="498" y="250" font-size="15">・東海道中</text>
  <text x="498" y="268" font-size="15">　膝栗毛</text>
  <text x="498" y="294" font-size="15">・古事記伝</text>
  <text x="498" y="326" font-size="13" class="t-soft">町人文化・国学が</text>
  <text x="498" y="344" font-size="13" class="t-soft">さかんに。</text>
</svg>`;

  /* 古文常識のまとめ（敬語 extra） */
  function keigoSummaryHtml() {
    const extras = J.extra || [];
    const typesEntry = extras.find(e => e.kind === 'keigoTypes');
    const hojo = extras.find(e => e.kind === 'grammarNote');
    const duals = extras.filter(e => e.refId != null);
    let html = `<figure class="kj-fig" id="kb-fig-keigo">
      <div class="kj-fig-head"><span class="kj-fig-kicker">🖼 SVG図解</span><figcaption class="kj-fig-title">敬語の矢印図 — 誰を敬うかで4種類に分ける</figcaption></div>
      <div class="kj-fig-svg">${KOBUN_FIG_KEIGO}</div>
      <ul class="kj-fig-legend">
        <li>尊敬語＝主語（〜は・が）を敬う／謙譲語＝客体（〜を・に）を敬う／丁寧語＝聞き手・読者を敬う／最高敬語＝皇族・高位の貴族に（地の文で）</li>
        <li>「誰を敬うか」を押さえれば、傍線部の敬語が誰の動作かを見抜ける。</li>
      </ul>
    </figure>`;
    if (typesEntry) {
      const d = typesEntry.data || {};
      html += `<article class="lecture-note kb-card" id="kb-keigo-types">
        <div class="kb-head"><span class="kb-lv j">敬語の種類</span><span class="kb-meta">第3章 補足 ・ p.${(typesEntry.sourcePages || [])[0] || ''}</span></div>
        <div class="kb-point" style="margin-top:0"><b>ポイント</b>${esc(d.lead || '敬語は「誰を敬うか」で4つに分ける。')}</div>
        <div class="kb-keigo-grid">${(d.types || []).map(t => `<div class="kb-keigo-item"><b>${esc(t.kind)}</b><span>${esc(t.rule)}</span></div>`).join('')}</div>
      </article>`;
    }
    if (hojo) {
      const d = hojo.data || {};
      html += `<article class="lecture-note kb-card" id="kb-keigo-hojo">
        <div class="kb-head"><span class="kb-lv j">敬語の補助動詞</span><span class="kb-meta">第3章 補足 ・ p.${(hojo.sourcePages || [])[0] || ''}–${(hojo.sourcePages || [])[1] || ''}</span></div>
        <div class="kb-point" style="margin-top:0">${esc(d.body || '')}</div>
        ${(d.types || []).length ? `<div class="table-wrap mt12"><table class="compare-table">
          <thead><tr><th>種類</th><th>単語</th><th>訳し方</th></tr></thead>
          <tbody>${(d.types || []).map(t => `<tr><td><b>${esc(t.kind)}</b></td><td>${esc((t.words || []).join('・'))}</td><td>${esc((t.pattern || '') + (t.translation || ''))}</td></tr>`).join('')}</tbody>
        </table></div>` : ''}
        ${d.note ? `<div class="kb-note">📝 ${esc(d.note)}</div>` : ''}
      </article>`;
    }
    if (duals.length) {
      html += duals.map(e => `<article class="lecture-note kb-card">
        <div class="kb-head"><span class="kb-lv j">2つの意味を持つ敬語</span><span class="kb-meta">${esc(e.label || '')}</span></div>
        <div class="kb-meanings">${(e.meanings || []).map(m => `<div class="kb-mean">${esc(m)}</div>`).join('')}</div>
        ${e.note ? `<div class="kb-point"><b>ポイント</b>${esc(e.note)}</div>` : ''}
      </article>`).join('');
    }
    return html;
  }

  function renderJoshikiLecture(body, main) {
    const secs = J_SEC;
    const shown = state.jSection === 'all' ? secs : secs.filter(s => s.section === state.jSection);
    const totalItems = secs.reduce((n, s) => n + (s.items || []).length, 0);
    const secHtml = shown.map(s => {
      const items = s.items || [];
      const pageTxt = (s.sourcePages || []).length > 1 ? `p.${s.sourcePages[0]}–${s.sourcePages[s.sourcePages.length - 1]}` : `p.${(s.sourcePages || [])[0] || ''}`;
      const pairCnt = PAIRS.filter(p => p.section === s.section).length;
      return `<div class="section-head" id="kb-sec-${esc(s.section)}"><h2>📚 ${esc(s.section)} ${esc(s.title)}</h2><p>${pageTxt} ・ ${items.length}項目 ・ 一問一答 ${pairCnt}ペア</p></div>
        ${items.map((it, idx) => {
          const gidx = J_ITEMS.find(x => x.si === secs.indexOf(s) && x.ii === idx).gidx;
          const stKey = 'j-' + (2 * gidx + 1);
          return `<article class="lecture-note kb-card kb-term" id="kb-j-${gidx}">
            <div class="kb-head">
              <span class="kb-lv j">${esc(s.section)}</span>
              <span class="kb-meta">${esc(it.reading || '')}</span>
            </div>
            <div class="kb-title"><span class="kb-word" style="font-size:21px">${esc(it.term)}</span></div>
            <div class="kb-meanings"><div class="kb-mean">${esc(it.summary || '')}</div></div>
            ${it.point ? `<div class="kb-point"><b>ポイント</b>${esc(it.point)}</div>` : ''}
            <div class="kb-foot"><span class="kb-page">${pageTxt}</span>${starBtn(stKey)}</div>
          </article>`;
        }).join('')}`;
    }).join('');

    body.innerHTML = `<div class="lecture">
      <div class="guide-hero">
        <div class="gh-kicker">📖 マジ講義 ・ 古文常識</div>
        <h2>古文常識まとめ（第13〜19節）</h2>
        <p class="tagline">和歌・恋愛・縁起と占い・病気と死・出家・官位・衣装と住居。読解の背景になる常識を、一問一答とセットで。</p>
        <div class="gh-meta">
          <span class="pill">📚 ${secs.length}節・${totalItems}項目</span>
          <span class="pill">⚡ 一問一答 ${PAIRS.length} ペア</span>
          <span class="pill">👑 敬語まとめ（種類・補助動詞）</span>
        </div>
      </div>

      <div class="lecture-block">
        <div class="setup-label" style="margin-bottom:8px">📑 節でしぼる</div>
        <div class="chips">
          <button class="chip ${state.jSection === 'all' ? 'active' : ''}" type="button" data-jsec="all">すべて（${totalItems}項目）</button>
          ${secs.map(s => `<button class="chip ${state.jSection === s.section ? 'active' : ''}" type="button" data-jsec="${esc(s.section)}">${esc(s.section)} ${esc(s.title)}</button>`).join('')}
        </div>
        <div class="mt12"><button class="btn small primary" type="button" id="kJToQuiz">⚡ この条件で一問一答を解く →</button></div>
      </div>

      <div class="section-head" id="kb-keigo"><h2>👑 敬語まとめ（第3章の補足）</h2><p>p.140・p.150–151 ／ 第11・12節の「2つの意味を持つ敬語」</p></div>
      ${keigoSummaryHtml()}

      ${secHtml || '<div class="empty">この条件の項目がありません。</div>'}
    </div>`;

    UI.qsa('[data-jsec]', body).forEach(b => b.addEventListener('click', () => {
      state.jSection = b.dataset.jsec; renderJoshikiLecture(body, main);
    }));
    const tq = UI.qs('#kJToQuiz', body);
    if (tq) tq.addEventListener('click', () => {
      state.quizType = 'joshiki'; state.jSec = state.jSection; state.jReview = false;
      state.tab = 'quiz'; render(main);
    });
    bindStars(body);
  }

  /* 文学史の作品カード */
  function workCard(b) {
    return `<article class="lecture-note kb-card kb-work" id="kb-b-${b.id}">
      <div class="kb-head">
        <span class="kb-lv b">${esc(b.genre)}</span>
        <span class="kb-meta">No.${b.id} ・ p.${b.sourcePage}</span>
      </div>
      <div class="kb-title"><span class="kb-word" style="font-size:22px">${esc(b.title)}</span></div>
      <div class="kb-work-meta">
        <span class="pill">🕰 ${esc(b.era)}</span>
        <span class="pill">📅 ${esc(b.period)}</span>
        <span class="pill">✍️ ${esc(b.author)}</span>
      </div>
      ${b.content ? `<div class="kb-point"><b>内容</b>${esc(b.content)}</div>` : ''}
      ${b.point ? `<div class="kb-point"><b>ポイント</b>${esc(b.point)}</div>` : ''}
      ${b.note ? `<div class="kb-note">📝 ${esc(b.note)}</div>` : ''}
      <div class="kb-foot"><span class="kb-page">p.${b.sourcePage}</span>${starBtn('b-' + b.id)}</div>
    </article>`;
  }

  function renderBungakuLecture(body, main) {
    const list = state.bGenre === 'all' ? B : B.filter(b => b.genre === state.bGenre);
    let groups = '';
    if (state.bView === 'timeline') {
      const eras = ERAS.filter(e => list.some(b => b.era === e));
      groups = `<div class="toc-scroll" aria-label="時代ジャンプ">${eras.map((e, i) => `<button class="toc-chip" type="button" data-era-jump="kb-era-${i}">${esc(e.split('（')[0])} <b>${list.filter(b => b.era === e).length}</b></button>`).join('')}</div>
        ${eras.map((e, i) => {
          const items = list.filter(b => b.era === e);
          return `<div class="kb-era-h" id="kb-era-${i}"><span class="dot" aria-hidden="true"></span><h3>${esc(e)}</h3><span>${items.length}作品</span></div>
            ${items.map(workCard).join('')}`;
        }).join('')}`;
    } else {
      const genres = GENRES.filter(g => list.some(b => b.genre === g));
      groups = genres.map(g => {
        const items = list.filter(b => b.genre === g);
        return `<div class="kb-genre-h"><h3>${esc(g)}</h3><span>${items.length}作品</span></div>${items.map(workCard).join('')}`;
      }).join('');
    }

    body.innerHTML = `<div class="lecture">
      <div class="guide-hero">
        <div class="gh-kicker">📖 マジ講義 ・ 日本文学史</div>
        <h2>日本文学史（${B.length}作品）</h2>
        <p class="tagline">上代から近世まで。作品・作者・ジャンル・時代・内容・ポイントを、タイムラインとジャンル別の両方からたどる。</p>
        <div class="gh-meta">
          <span class="pill">📖 ${B.length} 作品（p.167〜201）</span>
          <span class="pill">🏷 ${GENRES.length} ジャンル</span>
          <span class="pill">🕰 ${ERAS.length} 時代区分</span>
          <span class="pill">🖼 図解 2点</span>
        </div>
      </div>

      <div class="lecture-block">
        <div class="setup-block" style="margin-bottom:12px">
          <div class="setup-label">👁 表示のしかた</div>
          <div class="seg" id="kbViewSeg">
            <button type="button" data-bview="timeline" class="${state.bView === 'timeline' ? 'active' : ''}">🕰 時代タイムライン</button>
            <button type="button" data-bview="genre" class="${state.bView === 'genre' ? 'active' : ''}">📚 ジャンル別一覧</button>
          </div>
        </div>
        <div class="kb-filters">
          <label class="field grow">ジャンルでしぼる
            <select id="kbGenreSel">
              <option value="all">すべてのジャンル（${B.length}作品）</option>
            </select>
          </label>
          <button class="btn small primary" type="button" id="kBToQuiz">⚡ 文学史クイズを解く →</button>
        </div>
      </div>

      <figure class="kj-fig" id="kb-fig-era">
        <div class="kj-fig-head"><span class="kj-fig-kicker">🖼 SVG図解</span><figcaption class="kj-fig-title">日本文学史 時代マップ（上代 → 中古 → 中世 → 近世）</figcaption></div>
        <div class="kj-fig-svg">${KOBUN_FIG_ERA}</div>
        <ul class="kj-fig-legend">
          <li>上代＝奈良時代の万葉集・古事記・日本書紀／中古＝平安貴族の宮廷文学（源氏物語・枕草子・古今和歌集）</li>
          <li>中世＝鎌倉〜安土桃山の武士・庶民へ（平家物語・徒然草・新古今和歌集）／近世＝江戸の町人文化と国学（奥の細道・雨月物語・古事記伝）</li>
        </ul>
      </figure>

      ${groups || '<div class="empty">この条件の作品がありません。</div>'}
    </div>`;

    const sel = UI.qs('#kbGenreSel', body);
    if (sel) {
      sel.innerHTML = `<option value="all">すべてのジャンル（${B.length}作品）</option>` + GENRES.map(g => `<option value="${esc(g)}" ${state.bGenre === g ? 'selected' : ''}>${esc(g)}（${B.filter(b => b.genre === g).length}）</option>`).join('');
      sel.addEventListener('change', () => { state.bGenre = sel.value; renderBungakuLecture(body, main); });
    }
    UI.qsa('[data-bview]', body).forEach(b => b.addEventListener('click', () => { state.bView = b.dataset.bview; renderBungakuLecture(body, main); }));
    UI.qsa('[data-era-jump]', body).forEach(b => b.addEventListener('click', () => {
      const el = document.getElementById(b.dataset.eraJump);
      if (el) { try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { el.scrollIntoView(); } }
    }));
    const tq = UI.qs('#kBToQuiz', body);
    if (tq) tq.addEventListener('click', () => { state.quizType = 'bungaku'; state.bQuizGenre = state.bGenre; state.bReview = false; state.tab = 'quiz'; render(main); });
    bindStars(body);
  }

  function renderLectureTab(host, main) {
    const segs = [
      { id: 'words', icon: '📜', label: `古文単語300` },
      { id: 'joshiki', icon: '📚', label: `古文常識まとめ` },
      { id: 'bungaku', icon: '📖', label: `日本文学史` }
    ];
    host.innerHTML = `<div class="sub-seg" id="kLecSeg">${segs.map(s => `<button type="button" data-lec="${s.id}" class="${state.lec === s.id ? 'on' : ''}">${s.icon} ${s.label}</button>`).join('')}</div><div id="kLecBody"></div>`;
    UI.qsa('#kLecSeg button', host).forEach(b => b.addEventListener('click', () => {
      state.lec = b.dataset.lec; state.highlight = null; renderLectureTab(host, main);
      try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    }));
    const body = UI.qs('#kLecBody', host);
    if (state.lec === 'words') renderWordsLecture(body, main);
    else if (state.lec === 'joshiki') renderJoshikiLecture(body, main);
    else renderBungakuLecture(body, main);
    applyHighlight(body);
  }

  /* ============================================================
     クイズ
     ============================================================ */
  function wordQuestion(w, dir) {
    if (dir === 'm2w') {
      const ans = w.word;
      const others = pickDistinct(W.filter(x => x.id !== w.id && meanText(x) !== meanText(w)), 'word', 3, new Set([ans]));
      const choices = UI.shuffle([ans, ...others]);
      return {
        key: 'w-' + w.id,
        prompt: esc(meanText(w)),
        sub: `重要度${w.level} ・ ${esc(w.section)} — この意味の単語は？`,
        choices: choices.map(esc), answer: choices.indexOf(ans),
        explain: `<span class="ec-answer">${esc(wordLabel(w))}</span>［${esc(w.pos)}］<br>${(w.meanings || []).map(esc).join('<br>')}${w.coreImage ? `<br>コアイメージ：${esc(w.coreImage)}` : ''}${w.point ? `<br>${esc(w.point)}` : ''}`,
        hint: `📖 マジ講義「${esc(w.section)}」・p.${w.sourcePage}${w.block ? '（' + esc(w.block) + '）' : ''}`
      };
    }
    const ans = meanText(w);
    const others = pickDistinct(W.filter(x => x.id !== w.id), meanText, 3, new Set([ans]));
    const choices = UI.shuffle([ans, ...others]);
    return {
      key: 'w-' + w.id,
      prompt: `<span>${esc(w.word)}</span>`,
      sub: `${w.reading && w.reading !== w.word ? esc(w.reading) + ' ／ ' : ''}${esc(w.pos)} ・ 重要度${w.level} ・ ${esc(w.section)} — 意味は？`,
      choices: choices.map(esc), answer: choices.indexOf(ans),
      explain: `<span class="ec-answer">${esc(w.word)}</span>${w.reading && w.reading !== w.word ? `（${esc(w.reading)}）` : ''}：${esc(ans)}${w.coreImage ? `<br>コアイメージ：${esc(w.coreImage)}` : ''}${w.point ? `<br>${esc(w.point)}` : ''}`,
      hint: `📖 マジ講義「${esc(w.section)}」・p.${w.sourcePage}${w.block ? '（' + esc(w.block) + '）' : ''}`
    };
  }
  function joshikiQuestion(pair) {
    const sameType = PAIRS.filter(p => p.id !== pair.id && p.type === pair.type);
    let others = pickDistinct(sameType.filter(p => p.section === pair.section), 'answer', 3, new Set([pair.answer]));
    if (others.length < 3) others = others.concat(pickDistinct(sameType, 'answer', 3 - others.length, new Set([pair.answer, ...others])));
    const choices = UI.shuffle([pair.answer, ...others]);
    const sec = J_SEC.find(s => s.section === pair.section) || {};
    const ask = pair.type === 'meaning_to_term' ? 'この説明の用語は？' : '意味は？';
    return {
      key: 'j-' + pair.id,
      prompt: esc(pair.question),
      sub: `${esc(pair.section)} ${esc(sec.title || '')} — ${ask}`,
      choices: choices.map(esc), answer: choices.indexOf(pair.answer),
      explain: `<span class="ec-answer">${esc(pair.answer)}</span>${pair.hint ? `<br>💡 ${esc(pair.hint)}` : ''}`,
      hint: `📖 マジ講義「古文常識まとめ」→ ${esc(pair.section)} ${esc(sec.title || '')}`
    };
  }

  const B_FIELD = { author: 'author', genre: 'genre', era: 'era' };
  const B_ASK = { author: '作者は？', genre: 'ジャンルは？', era: '時代は？' };
  const B_NAME = { author: '作者', genre: 'ジャンル', era: '時代' };
  function bungakuQuestion(b, mode) {
    const field = B_FIELD[mode] || 'author';
    const val = b[field];
    const pool = B.filter(x => x.id !== b.id);
    let others = pickDistinct(pool.filter(x => x.genre === b.genre || x.era === b.era), field, 3, new Set([val]));
    if (others.length < 3) others = others.concat(pickDistinct(pool, field, 3 - others.length, new Set([val, ...others])));
    const choices = UI.shuffle([val, ...others]);
    return {
      key: 'b-' + b.id,
      prompt: `<span>${esc(b.title)}</span>`,
      sub: `${esc(b.genre)} ・ ${esc(b.era)} — ${B_ASK[field] || '作者は？'}`,
      choices: choices.map(esc), answer: choices.indexOf(val),
      explain: `<span class="ec-answer">${esc(b.title)}</span> — ${esc(B_NAME[field] || '作者')}：${esc(val)}<br>ジャンル：${esc(b.genre)} ／ 時代：${esc(b.era)} ／ 成立：${esc(b.period)}${b.content ? `<br>${esc(b.content)}` : ''}${b.point ? `<br>💡 ${esc(b.point)}` : ''}${b.note ? `<br>📝 ${esc(b.note)}` : ''}`,
      hint: `📖 マジ講義「日本文学史」→ ${esc(b.genre)}・p.${b.sourcePage}`
    };
  }

  function wordQuizPool() {
    let list = W;
    if (state.wordCh !== 'all') list = list.filter(w => String(w.chapter) === state.wordCh);
    if (state.wordLevel !== 'all') list = list.filter(w => w.level === state.wordLevel);
    if (state.wordDir === 'm2w') {
      const cnt = {};
      W.forEach(w => { const m = meanText(w); cnt[m] = (cnt[m] || 0) + 1; });
      list = list.filter(w => cnt[meanText(w)] === 1);
    }
    if (state.wordReview) { const ks = wrongKeys(); list = list.filter(w => ks.has('w-' + w.id)); }
    return list;
  }
  function joshikiQuizPool() {
    let list = PAIRS.filter(p => state.jDir === 'all' || p.type === state.jDir);
    if (state.jSec !== 'all') list = list.filter(p => p.section === state.jSec);
    if (state.jReview) { const ks = wrongKeys(); list = list.filter(p => ks.has('j-' + p.id)); }
    return list;
  }
  function bungakuQuizPool() {
    let list = B;
    if (state.bQuizGenre !== 'all') list = list.filter(b => b.genre === state.bQuizGenre);
    if (state.bReview) { const ks = wrongKeys(); list = list.filter(b => ks.has('b-' + b.id)); }
    return list;
  }

  function quizPool() {
    if (state.quizType === 'joshiki') return joshikiQuizPool();
    if (state.quizType === 'bungaku') return bungakuQuizPool();
    return wordQuizPool();
  }
  function buildQuestions() {
    const list = quizPool();
    const picked = UI.sample(list, Math.min(list.length, state.quizCount));
    if (state.quizType === 'joshiki') return picked.map(p => joshikiQuestion(p));
    if (state.quizType === 'bungaku') return picked.map(b => bungakuQuestion(b, state.bMode));
    return picked.map(w => wordQuestion(w, state.wordDir));
  }
  function reviewQuestions() {
    const keys = APP.wrongList('kobun').map(x => x.key);
    const out = [];
    keys.forEach(k => {
      if (k.startsWith('w-')) { const w = W.find(x => 'w-' + x.id === k); if (w) out.push(wordQuestion(w, 'w2m')); }
      else if (k.startsWith('j-')) { const p = PAIR_BY_ID[Number(k.slice(2))]; if (p) out.push(joshikiQuestion(p)); }
      else if (k.startsWith('b-')) { const b = B.find(x => 'b-' + x.id === Number(k.slice(2))); if (b) out.push(bungakuQuestion(b, 'author')); }
    });
    return UI.sample(out, Math.min(out.length, state.quizCount));
  }

  function quizTitle() {
    if (state.quizType === 'joshiki') return '古文常識 一問一答';
    if (state.quizType === 'bungaku') return '日本文学史 クイズ';
    return '古文単語300 クイズ';
  }

  function startQuiz(main, host, questions, title) {
    if (!questions.length) { UI.toast('出題できる問題がありません'); return; }
    const setup = UI.qs('.quiz-setup', host);
    const stage = UI.qs('#kStage', host);
    if (!setup || !stage) return;
    main.classList.add('in-quiz'); setup.classList.add('hidden');
    try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    UI.runQuiz(stage, {
      subject: 'kobun', title,
      questions,
      onExit: () => { main.classList.remove('in-quiz'); setup.classList.remove('hidden'); stage.innerHTML = ''; }
    });
  }

  function chipsHtml(defs, current, attr) {
    return defs.map(([v, l]) => `<button class="chip ${current === v ? 'active' : ''}" type="button" ${attr}="${esc(v)}">${l}</button>`).join('');
  }

  function renderQuizTab(host, main) {
    const typeDefs = [['word', '📜 古文単語4択'], ['joshiki', '📚 古文常識一問一答'], ['bungaku', '📖 文学史4択']];
    let opts = '';
    if (state.quizType === 'word') {
      opts = `
        <div class="setup-block">
          <div class="setup-label">📚 出題する章</div>
          <div class="chips">${chipsHtml([['all', `すべて（${W.length}）`], ...CHAPTERS.map(c => [String(c), `${CH_CHIP[c]}（${W.filter(w => w.chapter === c).length}）`])], state.wordCh, 'data-wchq')}</div>
        </div>
        <div class="setup-block">
          <div class="setup-label">⭐ 重要度</div>
          <div class="chips">${chipsHtml([['all', 'すべて'], ['A', `A（${W.filter(w => w.level === 'A').length}）`], ['B', `B（${W.filter(w => w.level === 'B').length}）`], ['C', `C（${W.filter(w => w.level === 'C').length}）`]], state.wordLevel, 'data-wlvq')}</div>
        </div>
        <div class="setup-block">
          <div class="setup-label">✍️ 出題形式</div>
          <div class="chips">${chipsHtml([['w2m', '単語 → 意味'], ['m2w', '意味 → 単語']], state.wordDir, 'data-wdir')}
            <button class="chip ${state.wordReview ? 'active' : ''}" type="button" data-wrev>★ 苦手のみ</button></div>
        </div>`;
    } else if (state.quizType === 'joshiki') {
      opts = `
        <div class="setup-block">
          <div class="setup-label">📑 出題する節</div>
          <div class="chips">${chipsHtml([['all', `すべて（${PAIRS.length}ペア）`], ...J_SEC.map(s => [s.section, `${s.section} ${s.title}（${PAIRS.filter(p => p.section === s.section).length}）`])], state.jSec, 'data-jsecq')}</div>
        </div>
        <div class="setup-block">
          <div class="setup-label">✍️ 出題形式</div>
          <div class="chips">${chipsHtml([['all', '両方ミックス'], ['term_to_meaning', '用語 → 説明'], ['meaning_to_term', '説明 → 用語']], state.jDir, 'data-jdir')}
            <button class="chip ${state.jReview ? 'active' : ''}" type="button" data-jrev>★ 苦手のみ</button></div>
        </div>`;
    } else {
      opts = `
        <div class="setup-block">
          <div class="setup-label">✍️ 何を聞くか</div>
          <div class="chips">${chipsHtml([['author', '作品 → 作者'], ['genre', '作品 → ジャンル'], ['era', '作品 → 時代']], state.bMode, 'data-bmode')}</div>
        </div>
        <div class="setup-block">
          <div class="setup-label">🏷 ジャンルでしぼる</div>
          <label class="field"><select id="kQuizGenre">${[['all', `すべてのジャンル（${B.length}作品）`], ...GENRES.map(g => [g, `${g}（${B.filter(b => b.genre === g).length}）`])].map(([v, l]) => `<option value="${esc(v)}" ${state.bQuizGenre === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        </div>
        <div class="setup-block">
          <div class="setup-label">⭐ 復習</div>
          <div class="chips"><button class="chip ${state.bReview ? 'active' : ''}" type="button" data-brev>★ 苦手のみ</button></div>
        </div>`;
    }

    const pool = quizPool();
    const n = Math.min(pool.length, state.quizCount);
    host.innerHTML = `<div class="quiz-setup">
      <div class="lecture-block">
        <div class="setup-block">
          <div class="setup-label">🎯 出題タイプ</div>
          <div class="chips">${chipsHtml(typeDefs, state.quizType, 'data-kqtype')}</div>
        </div>
        ${opts}
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">🔢 問題数</div>
          <div class="chips">${[5, 10, 20].map(v => `<button class="chip ${state.quizCount === v ? 'active' : ''}" type="button" data-kcount="${v}">${v}問</button>`).join('')}</div>
        </div>
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${pool.length}</b> 問 ・ 出題 <b>${n}</b> 問</div>
          <div class="btn-row"><button class="btn primary big" id="kStart" type="button">クイズ開始 →</button></div>
        </div>
      </div>
    </div><div id="kStage"></div>`;

    const redraw = () => renderQuizTab(host, main);
    UI.qsa('[data-kqtype]', host).forEach(b => b.addEventListener('click', () => { state.quizType = b.dataset.kqtype; redraw(); }));
    UI.qsa('[data-wchq]', host).forEach(b => b.addEventListener('click', () => { state.wordCh = b.dataset.wchq; redraw(); }));
    UI.qsa('[data-wlvq]', host).forEach(b => b.addEventListener('click', () => { state.wordLevel = b.dataset.wlvq; redraw(); }));
    UI.qsa('[data-wdir]', host).forEach(b => b.addEventListener('click', () => { state.wordDir = b.dataset.wdir; redraw(); }));
    const wrev = UI.qs('[data-wrev]', host); if (wrev) wrev.addEventListener('click', () => { state.wordReview = !state.wordReview; redraw(); });
    UI.qsa('[data-jsecq]', host).forEach(b => b.addEventListener('click', () => { state.jSec = b.dataset.jsecq; redraw(); }));
    UI.qsa('[data-jdir]', host).forEach(b => b.addEventListener('click', () => { state.jDir = b.dataset.jdir; redraw(); }));
    const jrev = UI.qs('[data-jrev]', host); if (jrev) jrev.addEventListener('click', () => { state.jReview = !state.jReview; redraw(); });
    UI.qsa('[data-bmode]', host).forEach(b => b.addEventListener('click', () => { state.bMode = b.dataset.bmode; redraw(); }));
    const bsel = UI.qs('#kQuizGenre', host); if (bsel) bsel.addEventListener('change', () => { state.bQuizGenre = bsel.value; redraw(); });
    const brev = UI.qs('[data-brev]', host); if (brev) brev.addEventListener('click', () => { state.bReview = !state.bReview; redraw(); });
    UI.qsa('[data-kcount]', host).forEach(b => b.addEventListener('click', () => { state.quizCount = Number(b.dataset.kcount); redraw(); }));
    UI.qs('#kStart', host).addEventListener('click', () => {
      const qs = buildQuestions();
      if (!qs.length) { UI.toast('この条件に問題がありません'); return; }
      startQuiz(main, host, qs, quizTitle());
    });
  }

  /* ============================================================
     単語カード
     ============================================================ */
  function wordBack(w) {
    return `<div class="answer">${esc(meanText(w))}</div>
      <div class="small muted" style="margin-top:4px">${esc(wordLabel(w))} ・ ${esc(w.pos)} ・ 重要度${w.level}</div>
      ${w.coreImage ? `<h4>コアイメージ</h4><div>${esc(w.coreImage)}</div>` : ''}
      ${w.point ? `<h4>ポイント</h4><div>${esc(w.point)}</div>` : ''}
      ${w.example ? `<h4>用例</h4><div>${esc(w.example.old)}<br><span class="muted">→ ${esc(w.example.modern)}</span></div>` : ''}
      ${w.related && w.related.length ? `<h4>関連語</h4><div>${w.related.map(r => `・<b>${esc(r.word)}</b> ${esc(r.meaning || '')}`).join('<br>')}</div>` : ''}
      <div class="small muted" style="margin-top:8px">${esc(w.section)}${w.block ? ' ／ ' + esc(w.block) : ''} ・ p.${w.sourcePage}</div>`;
  }
  function joshikiBack(it, s) {
    return `<div class="answer" style="font-size:17px">${esc(it.summary || '')}</div>
      <div class="small muted" style="margin-top:4px">${esc(it.term)}${it.reading ? '（' + esc(it.reading) + '）' : ''}</div>
      ${it.point ? `<h4>ポイント</h4><div>${esc(it.point)}</div>` : ''}
      <div class="small muted" style="margin-top:8px">${esc(s.section)} ${esc(s.title)}</div>`;
  }
  function bungakuBack(b) {
    return `<div class="answer" style="font-size:18px">${esc(b.author)}</div>
      <div class="small muted" style="margin-top:4px">${esc(b.genre)} ・ ${esc(b.era)} ・ ${esc(b.period)}</div>
      ${b.content ? `<h4>内容</h4><div>${esc(b.content)}</div>` : ''}
      ${b.point ? `<h4>ポイント</h4><div>${esc(b.point)}</div>` : ''}
      ${b.note ? `<h4>メモ</h4><div>${esc(b.note)}</div>` : ''}`;
  }

  function cardPool() {
    const ks = wrongKeys();
    if (state.cardType === 'joshiki') {
      let list = J_ITEMS;
      if (state.cardJ !== 'all') list = list.filter(x => x.sec === state.cardJ);
      if (state.cardReview) list = list.filter(x => ks.has(x.starKey) || ks.has('j-' + (2 * x.gidx + 2)));
      return list;
    }
    if (state.cardType === 'bungaku') {
      let list = B;
      if (state.cardGenre !== 'all') list = list.filter(b => b.genre === state.cardGenre);
      if (state.cardReview) list = list.filter(b => ks.has('b-' + b.id));
      return list;
    }
    let list = W;
    if (state.cardCh !== 'all') list = list.filter(w => String(w.chapter) === state.cardCh);
    if (state.cardLevel !== 'all') list = list.filter(w => w.level === state.cardLevel);
    if (state.cardReview) list = list.filter(w => ks.has('w-' + w.id));
    return list;
  }

  function renderCardTab(host, main) {
    let opts = '';
    if (state.cardType === 'word') {
      opts = `<div class="setup-block"><div class="setup-label">📚 章</div><div class="chips">${chipsHtml([['all', `すべて（${W.length}）`], ...CHAPTERS.map(c => [String(c), `${CH_CHIP[c]}（${W.filter(w => w.chapter === c).length}）`])], state.cardCh, 'data-cch')}</div></div>
        <div class="setup-block"><div class="setup-label">⭐ 重要度</div><div class="chips">${chipsHtml([['all', 'すべて'], ['A', 'A'], ['B', 'B'], ['C', 'C']], state.cardLevel, 'data-clv')}
        <button class="chip ${state.cardReview ? 'active' : ''}" type="button" data-crev>★ 苦手のみ</button></div></div>`;
    } else if (state.cardType === 'joshiki') {
      opts = `<div class="setup-block"><div class="setup-label">📑 節</div><div class="chips">${chipsHtml([['all', `すべて（${J_ITEMS.length}項目）`], ...J_SEC.map(s => [s.section, `${s.section} ${s.title}`])], state.cardJ, 'data-cj')}
        <button class="chip ${state.cardReview ? 'active' : ''}" type="button" data-crev>★ 苦手のみ</button></div></div>`;
    } else {
      opts = `<div class="setup-block"><div class="setup-label">🏷 ジャンル</div><label class="field"><select id="kCardGenre">${[['all', `すべて（${B.length}作品）`], ...GENRES.map(g => [g, `${g}（${B.filter(b => b.genre === g).length}）`])].map(([v, l]) => `<option value="${esc(v)}" ${state.cardGenre === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>
        <div class="setup-block"><div class="setup-label">⭐ 復習</div><div class="chips"><button class="chip ${state.cardReview ? 'active' : ''}" type="button" data-crev>★ 苦手のみ</button></div></div>`;
    }
    const cnt = cardPool().length;
    host.innerHTML = `<div class="quiz-setup">
      <div class="lecture-block">
        <div class="setup-block"><div class="setup-label">🎯 カードの種類</div><div class="chips">${chipsHtml([['word', '📜 古文単語'], ['joshiki', '📚 古文常識'], ['bungaku', '📖 文学史']], state.cardType, 'data-ctype')}</div></div>
        ${opts}
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${cnt}</b> 枚 ・ タップで裏返して「わかった／もう一度」</div>
          <div class="btn-row"><button class="btn primary big" id="kCardStart" type="button">カードを始める →</button></div>
        </div>
      </div>
    </div><div id="kCardStage"></div>`;

    const redraw = () => renderCardTab(host, main);
    UI.qsa('[data-ctype]', host).forEach(b => b.addEventListener('click', () => { state.cardType = b.dataset.ctype; state.cardReview = false; redraw(); }));
    UI.qsa('[data-cch]', host).forEach(b => b.addEventListener('click', () => { state.cardCh = b.dataset.cch; redraw(); }));
    UI.qsa('[data-clv]', host).forEach(b => b.addEventListener('click', () => { state.cardLevel = b.dataset.clv; redraw(); }));
    UI.qsa('[data-cj]', host).forEach(b => b.addEventListener('click', () => { state.cardJ = b.dataset.cj; redraw(); }));
    const gsel = UI.qs('#kCardGenre', host); if (gsel) gsel.addEventListener('change', () => { state.cardGenre = gsel.value; redraw(); });
    const rev = UI.qs('[data-crev]', host); if (rev) rev.addEventListener('click', () => { state.cardReview = !state.cardReview; redraw(); });
    UI.qs('#kCardStart', host).addEventListener('click', () => {
      const list = cardPool();
      if (!list.length) { UI.toast('この条件にカードがありません'); return; }
      let cards = [];
      if (state.cardType === 'joshiki') {
        cards = list.map(x => ({ key: x.starKey, front: esc(x.item.term), hint: `${x.sec} ・ ${x.secTitle}`, back: joshikiBack(x.item, { section: x.sec, title: x.secTitle }) }));
      } else if (state.cardType === 'bungaku') {
        cards = list.map(b => ({ key: 'b-' + b.id, front: esc(b.title), hint: `${b.genre} ・ ${b.era}`, back: bungakuBack(b) }));
      } else {
        cards = list.map(w => ({ key: 'w-' + w.id, front: esc(w.word), hint: `${w.reading && w.reading !== w.word ? w.reading + ' ・ ' : ''}${w.section} ・ 重要度${w.level}`, back: wordBack(w) }));
      }
      const setup = UI.qs('.quiz-setup', host), stage = UI.qs('#kCardStage', host);
      main.classList.add('in-quiz'); setup.classList.add('hidden');
      try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
      const title = state.cardType === 'joshiki' ? '古文常識 カード' : state.cardType === 'bungaku' ? '日本文学史 カード' : '古文単語 カード';
      UI.runDeck(stage, { subject: 'kobun', title, cards: UI.shuffle(cards), onExit: () => { main.classList.remove('in-quiz'); setup.classList.remove('hidden'); stage.innerHTML = ''; } });
    });
  }

  /* ============================================================
     一覧・検索
     ============================================================ */
  function listFiltered() {
    const q = state.search.trim().toLowerCase();
    const ks = wrongKeys();
    const entries = [];
    const types = state.listType === 'all' ? ['word', 'joshiki', 'bungaku'] : [state.listType];
    if (types.includes('word')) {
      W.forEach(w => {
        if (state.listCh !== 'all' && String(w.chapter) !== state.listCh) return;
        if (state.listLevel !== 'all' && w.level !== state.listLevel) return;
        const hay = [w.word, w.reading, w.pos, w.section, w.block || '', w.level, meanText(w), w.coreImage, w.point, (w.related || []).map(r => r.word + ' ' + r.meaning).join(' ')].join(' ').toLowerCase();
        if (q && !hay.includes(q)) return;
        entries.push({
          kind: 'word', mark: String(w.id), title: w.word, titleSub: w.reading && w.reading !== w.word ? w.reading : '',
          sub: meanText(w), extra: w.coreImage || '', meta: `${CH_CHIP[w.chapter] || ('第' + w.chapter + '章')} ・ ${w.section}${w.block ? ' ／ ' + w.block : ''} ・ 重要度${w.level} ・ p.${w.sourcePage}`,
          star: 'w-' + w.id, open: 'word:' + w.id
        });
      });
    }
    if (types.includes('joshiki')) {
      J_ITEMS.forEach(x => {
        if (state.listJ !== 'all' && x.sec !== state.listJ) return;
        const it = x.item;
        const hay = [it.term, it.reading || '', it.summary || '', it.point || '', x.secTitle].join(' ').toLowerCase();
        if (q && !hay.includes(q)) return;
        entries.push({
          kind: 'joshiki', mark: String(x.gidx + 1), title: it.term, titleSub: it.reading || '',
          sub: it.summary || '', extra: it.point ? '💡 ' + it.point : '', meta: `${x.sec} ${x.secTitle} ・ 古文常識`,
          star: x.starKey, open: 'joshiki:' + x.gidx
        });
      });
    }
    if (types.includes('bungaku')) {
      B.forEach(b => {
        if (state.listGenre !== 'all' && b.genre !== state.listGenre) return;
        if (state.listEra !== 'all' && b.era !== state.listEra) return;
        const hay = [b.title, b.author, b.genre, b.era, b.period, b.content || '', b.point || '', b.note || ''].join(' ').toLowerCase();
        if (q && !hay.includes(q)) return;
        entries.push({
          kind: 'bungaku', mark: String(b.id), title: b.title, titleSub: '',
          sub: `${b.author} ／ ${b.genre} ／ ${b.era} ／ ${b.period}`, extra: [b.content, b.point, b.note].filter(Boolean).join(' ／ '),
          meta: `日本文学史 ・ p.${b.sourcePage}`,
          star: 'b-' + b.id, open: 'bungaku:' + b.id
        });
      });
    }
    return entries;
  }

  function listHtml() {
    const q = state.search.trim();
    const all = listFiltered();
    const shown = all.slice(0, state.limit);
    return `<input type="search" id="kSearch" placeholder="横断検索（例：をかし、源氏物語、紫式部、まゐる、出家）" value="${esc(state.search)}" aria-label="古文を検索">
      <div class="small muted mt8">${all.length} 件ヒット${all.length > shown.length ? `（上位 ${shown.length} 件を表示）` : ''}</div>
      <div class="list mt12">
        ${shown.map(e => `<div class="row-item">
          <span class="idx">${esc(e.mark)}</span>
          <div class="body">
            <div class="en"><span class="badge" style="font-size:var(--fs-caption);margin-right:var(--sp-1)">${e.kind === 'word' ? '単語' : e.kind === 'joshiki' ? '常識' : '文学史'}</span>${UI.hl(e.title, q)}${e.titleSub ? ` <span class="small muted" style="font-weight:600">${UI.hl(e.titleSub, q)}</span>` : ''}</div>
            <div class="ja">${UI.hl(e.sub, q)}</div>
            ${e.extra ? `<div class="eq">${UI.hl(e.extra, q)}</div>` : ''}
            <div class="eq">${UI.hl(e.meta, q)}</div>
            <div class="chips" style="margin-top:var(--sp-2)"><button class="kb-list-open" type="button" data-open="${esc(e.open)}">📖 講義で見る</button></div>
          </div>
          <div class="acts">${starBtn(e.star)}</div>
        </div>`).join('') || '<div class="empty">見つかりませんでした。別の言葉で検索してみてください。</div>'}
      </div>
      ${all.length > shown.length ? `<div class="center mt12"><button class="btn small" id="kMore" type="button">もっと見る（＋60）</button></div>` : ''}`;
  }

  function bindListWrap(wrap, main) {
    const sb = UI.qs('#kSearch', wrap);
    if (sb) sb.addEventListener('input', () => {
      state.search = sb.value; state.limit = 60;
      const pos = sb.selectionStart;
      wrap.innerHTML = listHtml(); bindListWrap(wrap, main);
      const s2 = UI.qs('#kSearch', wrap);
      s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (e) { }
    });
    const more = UI.qs('#kMore', wrap);
    if (more) more.addEventListener('click', () => { state.limit += 60; wrap.innerHTML = listHtml(); bindListWrap(wrap, main); });
    UI.qsa('[data-open]', wrap).forEach(b => b.addEventListener('click', () => openInLecture(b.dataset.open, main)));
    bindStars(wrap);
  }

  function openInLecture(spec, main) {
    const idx = spec.indexOf(':');
    const kind = spec.slice(0, idx), idStr = spec.slice(idx + 1);
    state.tab = 'lecture';
    if (kind === 'word') {
      const w = W.find(x => x.id === Number(idStr)); if (!w) return;
      state.lec = 'words'; state.wChapter = String(w.chapter); state.wSection = 'all'; state.wLevel = 'all';
      state.highlight = 'kb-w-' + w.id;
    } else if (kind === 'joshiki') {
      state.lec = 'joshiki'; state.jSection = 'all'; state.highlight = 'kb-j-' + idStr;
    } else {
      state.lec = 'bungaku'; state.bGenre = 'all'; state.highlight = 'kb-b-' + idStr;
    }
    state.search = ''; state.limit = 60;
    render(main);
  }

  function renderListTab(host, main) {
    let filters = '';
    if (state.listType === 'all' || state.listType === 'word') {
      filters += `<label class="field">章
        <select id="kListCh">${[['all', `すべて（${W.length}）`], ...CHAPTERS.map(c => [String(c), `${CH_CHIP[c]}（${W.filter(w => w.chapter === c).length}）`])].map(([v, l]) => `<option value="${esc(v)}" ${state.listCh === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        <label class="field">重要度
        <select id="kListLv">${[['all', 'すべて'], ['A', `A（${W.filter(w => w.level === 'A').length}）`], ['B', `B（${W.filter(w => w.level === 'B').length}）`], ['C', `C（${W.filter(w => w.level === 'C').length}）`]].map(([v, l]) => `<option value="${esc(v)}" ${state.listLevel === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
    }
    if (state.listType === 'all' || state.listType === 'joshiki') {
      filters += `<label class="field">常識の節
        <select id="kListJ">${[['all', `すべて（${J_ITEMS.length}項目）`], ...J_SEC.map(s => [s.section, `${s.section} ${s.title}（${(s.items || []).length}）`])].map(([v, l]) => `<option value="${esc(v)}" ${state.listJ === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
    }
    if (state.listType === 'all' || state.listType === 'bungaku') {
      filters += `<label class="field">文学史の時代
        <select id="kListEra">${[['all', `すべて（${B.length}作品）`], ...ERAS.map(e => [e, `${e}（${B.filter(b => b.era === e).length}）`])].map(([v, l]) => `<option value="${esc(v)}" ${state.listEra === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        <label class="field">文学史のジャンル
        <select id="kListGenre">${[['all', 'すべて'], ...GENRES.map(g => [g, `${g}（${B.filter(b => b.genre === g).length}）`])].map(([v, l]) => `<option value="${esc(v)}" ${state.listGenre === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
    }

    host.innerHTML = `<div class="lecture-block" style="margin-bottom:16px">
        <div class="setup-label" style="margin-bottom:8px">🎯 種類</div>
        <div class="chips">${chipsHtml([['all', `すべて（${W.length + J_ITEMS.length + B.length}）`], ['word', `📜 古文単語（${W.length}）`], ['joshiki', `📚 古文常識（${J_ITEMS.length}）`], ['bungaku', `📖 文学史（${B.length}）`]], state.listType, 'data-ltype')}</div>
        <div class="kb-filters mt12">${filters}</div>
      </div>
      <div class="lecture-block" id="kListWrap"></div>`;

    const wrap = UI.qs('#kListWrap', host);
    wrap.innerHTML = listHtml(); bindListWrap(wrap, main);
    UI.qsa('[data-ltype]', host).forEach(b => b.addEventListener('click', () => {
      state.listType = b.dataset.ltype; state.limit = 60; state.search = ''; renderListTab(host, main);
    }));
    const bindSel = (id, prop) => {
      const el = UI.qs(id, host);
      if (el) el.addEventListener('change', () => { state[prop] = el.value; state.limit = 60; wrap.innerHTML = listHtml(); bindListWrap(wrap, main); });
    };
    bindSel('#kListCh', 'listCh'); bindSel('#kListLv', 'listLevel'); bindSel('#kListJ', 'listJ');
    bindSel('#kListEra', 'listEra'); bindSel('#kListGenre', 'listGenre');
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
      { id: 'lecture', icon: '📖', label: 'マジ講義', sub: '単語・常識・文学史' },
      { id: 'quiz', icon: '⚡', label: 'クイズ', sub: '4択・一問一答' },
      { id: 'card', icon: '🃏', label: '単語カード', sub: '表裏で確認' },
      { id: 'list', icon: '🔍', label: '一覧・検索', sub: '300＋78＋109' }
    ];

    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">KOBUN ・ JAPANESE</div><h1 class="kb-h1">📜 古文単語300・常識・文学史</h1><p>古文単語 ${W.length}語＋古文常識 ${J_ITEMS.length}項目（一問一答 ${PAIRS.length}ペア）＋日本文学史 ${B.length}作品。<b>マジ講義</b>で読んで、<b>クイズ</b>で確認。</p></div>
      </div>
      ${UI.modebar(modes, state.tab)}
      <div class="prog-slot">${UI.progressPanel('kobun')}</div>
      <div id="kBody"></div>`;

    const body = UI.qs('#kBody', main);
    UI.qsa('.mode-item', main).forEach(b => b.addEventListener('click', () => { state.tab = b.dataset.mode; render(main); }));

    if (state.tab === 'lecture') renderLectureTab(body, main);
    else if (state.tab === 'quiz') {
      renderQuizTab(body, main);
      if (state.reviewAuto) {
        state.reviewAuto = false;
        const qs = reviewQuestions();
        if (qs.length) startQuiz(main, body, qs, '古文 苦手復習');
        else UI.toast('苦手キューは空です');
      }
    } else if (state.tab === 'card') renderCardTab(body, main);
    else renderListTab(body, main);
  }

  /* ---------- 達成率プロバイダ（古文単語300＋常識一問一答156＋文学史109、1回正解で達成） ---------- */
  APP.registerProgress('kobun', function () {
    const wKeys = W.map(w => 'w-' + w.id);
    const jKeys = PAIRS.map(p => 'j-' + p.id);
    const bKeys = B.map(b => 'b-' + b.id);
    const sections = CHAPTERS.map(c => ({
      id: 'wch' + c, label: '古文単語 ' + CH_CHIP[c],
      keys: W.filter(w => Number(w.chapter) === Number(c)).map(w => 'w-' + w.id)
    }));
    sections.push({ id: 'joshiki', label: '古文常識 一問一答', keys: jKeys });
    sections.push({ id: 'bungaku', label: '日本文学史', keys: bKeys });
    return APP.buildProgress('kobun', wKeys.concat(jKeys, bKeys), sections, { unit: '項目' });
  });

  window.renderKobun = render;
})();
