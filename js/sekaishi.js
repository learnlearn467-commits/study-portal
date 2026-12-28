/* ============================================================
   sekaishi.js — 世界史・歴史総合（1,775語句・609問）
   （マジ講義 / クイズ / 単語カード / 一覧・検索）
   ------------------------------------------------------------
   入力6ファイルのスキーマ差は、このファイルの正規化アダプターで吸収する。
     SEKAISHI_CH1            … 第1章 古代地中海世界（テーマ1〜5）
     SEKAISHI_CH2_THEMES67   … 第2章 テーマ6・7
     SEKAISHI_CH2_PART1      … 第2章 テーマ7後半〜14前半・重要テーマ1〜2
     SEKAISHI_CH2_PART2      … 第2章 テーマ14後半〜21前半
     SEKAISHI_CH3            … 第3章 中世ヨーロッパ＋世界史の中の日本①②
     REKISHI_SOGO_JP         … 歴史総合 日本史編 幕末〜現代（テーマ1〜6）
   ============================================================ */
(function () {
  'use strict';

  const esc = UI.esc;
  const RAW = {
    c1: window.SEKAISHI_CH1 || null,
    c2a: window.SEKAISHI_CH2_THEMES67 || null,
    c2b: window.SEKAISHI_CH2_PART1 || null,
    c2c: window.SEKAISHI_CH2_PART2 || null,
    c3: window.SEKAISHI_CH3 || null,
    rs: window.REKISHI_SOGO_JP || null
  };

  /* ---------- 章メタ（表示順） ---------- */
  const CHAPTER_LIST = [
    { id: 'ch1', book: '世界史', no: '第1章', name: '古代地中海世界', chip: '第1章 古代地中海', short: '第1章', pages: 'p.12–43',
      overview: '先史時代の人類と文明の形成から、古代オリエント・古代ギリシア・古代ローマまで。エジプト・メソポタミアの二大河川文明、ポリスと民主政、アレクサンドロスの東方遠征とヘレニズム、ローマの共和政から帝政・東西分裂・キリスト教の成立までを扱う。' },
    { id: 'ch2', book: '世界史', no: '第2章', name: '前近代のアジア世界', chip: '第2章 アジア・イスラーム', short: '第2章', pages: 'p.44–131',
      overview: '中国史（黄河文明〜春秋戦国・秦漢・魏晋南北朝・隋唐・宋・モンゴル・明・清）と、朝鮮・琉球・内陸アジア・インド・東南アジア・イスラーム世界・アフリカの前近代まで。テーマ6〜21と重要テーマ1・2を、年代と地域のつながりで整理する。' },
    { id: 'ch3', book: '世界史', no: '第3章', name: '中世ヨーロッパ世界', chip: '第3章 中世ヨーロッパ', short: '第3章', pages: 'p.134–165',
      overview: 'ローマ帝国の分裂・滅亡後、ゲルマン人の大移動・フランク王国・封建社会・東欧世界・教皇権と十字軍・商業の発展と荘園制の崩壊・百年戦争とレコンキスタまで。巻末の「世界史の中の日本①②」も収録。' },
    { id: 'rs', book: '歴史総合', no: '第2部 歴史総合', name: '日本史編 幕末〜現代', chip: '歴史総合 日本史編', short: '歴史総合', pages: 'p.518–552',
      overview: '幕末の開国と動乱、明治維新と立憲国家、大正デモクラシー、昭和の恐慌と戦争、戦後の占領改革・独立・高度経済成長・現代までをテーマ1〜6で通観する。' }
  ];
  const CHAPTER_BY_ID = {};
  CHAPTER_LIST.forEach(c => { CHAPTER_BY_ID[c.id] = c; });

  /* ---------- 図解（歴史地図3枚・年表SVG2点） ----------
     地図は Wikimedia Commons のフリーライセンス画像（すべて HTTP 200 とライセンスを確認済み）。
     出典リンク・ライセンスを図の下に明記する。 */
  const CHAPTER_FIGURES = {
    ch1: [
      { type: 'map', id: 'ws-map-rome', title: '歴史地図① ローマ帝国の最大版図（117年・トラヤヌス帝のとき）', src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/Roman_Empire_Trajan_117AD.png/1280px-Roman_Empire_Trajan_117AD.png', alt: 'ローマ帝国とその属国の地図（117年）', w: 1280, h: 815, caption: '赤がローマ帝国本土、ピンクが属国。地中海全体を「われらの海（マレ・ノストルム）」と呼ぶほどに広がった。', license: 'CC BY-SA 3.0', author: 'Tataryn', page: 'https://commons.wikimedia.org/wiki/File:Roman_Empire_Trajan_117AD.png', original: 'https://upload.wikimedia.org/wikipedia/commons/0/00/Roman_Empire_Trajan_117AD.png' },
      { type: 'svg', id: 'ws-tl-ch1', title: '年表① 古代地中海世界 → ローマの流れ', caption: 'エジプト・メソポタミアの文明から、ポリス・ヘレニズムを経てローマ帝国へ。年号の並びごと覚える。', legend: ['BC3000頃 エジプト・メソポタミア文明 → BC8〜6c ポリス成立 → BC5c ペルシア戦争・アテネ民主政','BC4c アレクサンドロス東方遠征 → BC3〜1c ローマ共和政・ポエニ戦争 → BC27 帝政開始 → 395 東西分裂 → 476 西ローマ滅亡'], svg: `<svg class="kj-svg" viewBox="0 0 640 300" role="img" aria-label="古代地中海世界・ローマの年表タイムライン">
  <defs>
    <marker id="ws1-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand)"/></marker>
  </defs>
  <line x1="24" y1="146" x2="616" y2="146" stroke="var(--brand)" stroke-width="4" marker-end="url(#ws1-a)"/>
  <circle cx="92" cy="146" r="8" fill="var(--brand)"/>
  <text x="92" y="122" text-anchor="middle" font-size="16" font-weight="700" class="t-brand">BC3000頃</text>
  <text x="92" y="176" text-anchor="middle" font-size="15">エジプト・</text>
  <text x="92" y="196" text-anchor="middle" font-size="15">メソポタミア</text>
  <text x="92" y="216" text-anchor="middle" font-size="15">文明の誕生</text>

  <circle cx="176" cy="146" r="8" fill="var(--brand)"/>
  <text x="176" y="122" text-anchor="middle" font-size="16" font-weight="700" class="t-brand">BC8〜6c</text>
  <text x="176" y="176" text-anchor="middle" font-size="15">ポリス成立・</text>
  <text x="176" y="196" text-anchor="middle" font-size="15">ギリシア植民</text>

  <circle cx="262" cy="146" r="8" fill="var(--brand)"/>
  <text x="262" y="122" text-anchor="middle" font-size="16" font-weight="700" class="t-brand">BC5c</text>
  <text x="262" y="176" text-anchor="middle" font-size="15">ペルシア戦争・</text>
  <text x="262" y="196" text-anchor="middle" font-size="15">アテネ民主政</text>

  <circle cx="350" cy="146" r="8" fill="var(--brand)"/>
  <text x="350" y="122" text-anchor="middle" font-size="16" font-weight="700" class="t-brand">BC4c</text>
  <text x="350" y="176" text-anchor="middle" font-size="15">アレクサンドロス</text>
  <text x="350" y="196" text-anchor="middle" font-size="15">東方遠征</text>

  <circle cx="436" cy="146" r="8" fill="var(--brand)"/>
  <text x="436" y="122" text-anchor="middle" font-size="16" font-weight="700" class="t-brand">BC3〜1c</text>
  <text x="436" y="176" text-anchor="middle" font-size="15">ローマ共和政・</text>
  <text x="436" y="196" text-anchor="middle" font-size="15">ポエニ戦争</text>

  <circle cx="520" cy="146" r="8" fill="var(--brand)"/>
  <text x="520" y="122" text-anchor="middle" font-size="16" font-weight="700" class="t-brand">BC27</text>
  <text x="520" y="176" text-anchor="middle" font-size="15">ローマ帝政</text>
  <text x="520" y="196" text-anchor="middle" font-size="15">（初代アウグストゥス）</text>

  <circle cx="590" cy="146" r="8" fill="var(--brand)"/>
  <text x="590" y="122" text-anchor="middle" font-size="16" font-weight="700" class="t-brand">395 / 476</text>
  <text x="590" y="176" text-anchor="middle" font-size="15">東西分裂 →</text>
  <text x="590" y="196" text-anchor="middle" font-size="15">西ローマ滅亡</text>

  <rect class="box-teal" x="24" y="244" width="592" height="40" rx="10"/>
  <text x="320" y="270" text-anchor="middle" font-size="15" class="t-teal">地中海世界 → ヘレニズム → ローマへ、文明の中心が東から西へ移っていく</text>
</svg>` }
    ],
    ch2: [
      { type: 'map', id: 'ws-map-silk', title: '歴史地図② 1世紀のシルクロードとユーラシアの交易路', src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Silk_Road_in_the_I_century_AD_-_en.svg/1280px-Silk_Road_in_the_I_century_AD_-_en.svg.png', alt: '1世紀頃のシルクロード交易路の地図', w: 1280, h: 752, caption: '漢の武帝の時代に張騫が西域へ派遣され、シルクロードが開かれた。中国の絹が地中海世界へ運ばれる。', license: 'CC BY-SA 4.0', author: 'Kaidor', page: 'https://commons.wikimedia.org/wiki/File:Silk_Road_in_the_I_century_AD_-_en.svg', original: 'https://upload.wikimedia.org/wikipedia/commons/3/37/Silk_Road_in_the_I_century_AD_-_en.svg' },
      { type: 'svg', id: 'ws-tl-ch2', title: '年表② 中国王朝の交替（殷 → 清）', caption: '殷周秦漢・隋唐宋元明清の順を、時代の特色とセットでたどる。', legend: ['殷周秦漢 → 隋唐宋元明清 の順番で覚える','秦＝初の統一王朝（始皇帝）／漢＝武帝・シルクロード／唐＝長安・律令制／宋＝文治主義／元＝フビライ／明＝洪武帝／清＝満洲族'], svg: `<svg class="kj-svg" viewBox="0 0 640 320" role="img" aria-label="中国王朝の交替タイムライン（殷から清まで）">
  <defs>
    <marker id="ws2-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--brand-2)"/></marker>
  </defs>
  <line x1="20" y1="44" x2="620" y2="44" stroke="var(--brand-2)" stroke-width="3" marker-end="url(#ws2-a)"/>
  <rect class="box" x="14" y="62" width="82" height="92" rx="10"/>
  <text x="55" y="88" text-anchor="middle" font-size="19" font-weight="800" class="t-brand">殷</text>
  <text x="55" y="110" text-anchor="middle" font-size="12" class="t-mute">BC17〜11c</text>
  <text x="55" y="132" text-anchor="middle" font-size="12">甲骨文字</text>
  <rect class="box" x="102" y="62" width="82" height="92" rx="10"/>
  <text x="143" y="88" text-anchor="middle" font-size="19" font-weight="800" class="t-brand">周</text>
  <text x="143" y="110" text-anchor="middle" font-size="12" class="t-mute">BC11〜3c</text>
  <text x="143" y="132" text-anchor="middle" font-size="12">孔子・諸子</text>
  <rect class="box" x="190" y="62" width="82" height="92" rx="10"/>
  <text x="231" y="88" text-anchor="middle" font-size="19" font-weight="800" class="t-brand">秦</text>
  <text x="231" y="110" text-anchor="middle" font-size="12" class="t-mute">BC221〜206</text>
  <text x="231" y="132" text-anchor="middle" font-size="12">始皇帝・統一</text>
  <rect class="box-teal" x="278" y="62" width="82" height="92" rx="10"/>
  <text x="319" y="88" text-anchor="middle" font-size="19" font-weight="800" class="t-teal">漢</text>
  <text x="319" y="110" text-anchor="middle" font-size="12" class="t-mute">BC202〜220</text>
  <text x="319" y="132" text-anchor="middle" font-size="12">武帝・シルクロード</text>
  <rect class="box" x="366" y="62" width="82" height="92" rx="10"/>
  <text x="407" y="88" text-anchor="middle" font-size="16" font-weight="800" class="t-brand">魏晋南北朝</text>
  <text x="407" y="110" text-anchor="middle" font-size="12" class="t-mute">220〜589</text>
  <text x="407" y="132" text-anchor="middle" font-size="12">分裂・民族移動</text>
  <rect class="box" x="454" y="62" width="82" height="92" rx="10"/>
  <text x="495" y="88" text-anchor="middle" font-size="19" font-weight="800" class="t-brand">隋</text>
  <text x="495" y="110" text-anchor="middle" font-size="12" class="t-mute">581〜618</text>
  <text x="495" y="132" text-anchor="middle" font-size="12">科挙・大運河</text>
  <rect class="box-teal" x="542" y="62" width="82" height="92" rx="10"/>
  <text x="583" y="88" text-anchor="middle" font-size="19" font-weight="800" class="t-teal">唐</text>
  <text x="583" y="110" text-anchor="middle" font-size="12" class="t-mute">618〜907</text>
  <text x="583" y="132" text-anchor="middle" font-size="12">長安・律令</text>

  <rect class="box" x="30" y="174" width="100" height="86" rx="10"/>
  <text x="80" y="200" text-anchor="middle" font-size="19" font-weight="800" class="t-brand">宋</text>
  <text x="80" y="222" text-anchor="middle" font-size="12" class="t-mute">960〜1279</text>
  <text x="80" y="244" text-anchor="middle" font-size="12">文治主義・経済</text>
  <rect class="box" x="160" y="174" width="100" height="86" rx="10"/>
  <text x="210" y="200" text-anchor="middle" font-size="19" font-weight="800" class="t-brand">元</text>
  <text x="210" y="222" text-anchor="middle" font-size="12" class="t-mute">1271〜1368</text>
  <text x="210" y="244" text-anchor="middle" font-size="12">モンゴル・フビライ</text>
  <rect class="box-teal" x="290" y="174" width="100" height="86" rx="10"/>
  <text x="340" y="200" text-anchor="middle" font-size="19" font-weight="800" class="t-teal">明</text>
  <text x="340" y="222" text-anchor="middle" font-size="12" class="t-mute">1368〜1644</text>
  <text x="340" y="244" text-anchor="middle" font-size="12">洪武帝・鄭和</text>
  <rect class="box" x="420" y="174" width="100" height="86" rx="10"/>
  <text x="470" y="200" text-anchor="middle" font-size="19" font-weight="800" class="t-brand">清</text>
  <text x="470" y="222" text-anchor="middle" font-size="12" class="t-mute">1636〜1912</text>
  <text x="470" y="244" text-anchor="middle" font-size="12">満洲族・康煕帝</text>
  <rect class="box-warn" x="540" y="174" width="88" height="86" rx="10"/>
  <text x="584" y="206" text-anchor="middle" font-size="14" font-weight="800" class="t-warn">覚え方</text>
  <text x="584" y="230" text-anchor="middle" font-size="12">殷周秦漢</text>
  <text x="584" y="248" text-anchor="middle" font-size="12">隋唐宋元明清</text>

  <rect class="box-teal" x="30" y="276" width="598" height="36" rx="10"/>
  <text x="329" y="300" text-anchor="middle" font-size="14" class="t-teal">黄河・長江流域に生まれた文明 → 秦の統一 → 漢・唐の世界帝国 → 宋・元・明・清へ</text>
</svg>` }
    ],
    ch3: [
      { type: 'map', id: 'ws-map-europe814', title: '歴史地図③ 814年のヨーロッパ（フランク王国のカロリング朝）', src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/Europe_814.jpg/1280px-Europe_814.jpg', alt: '814年頃のヨーロッパ地図（フランク王国・ビザンツ帝国など）', w: 1280, h: 1009, caption: 'カール大帝が治めたフランク王国が西ヨーロッパの大半を覆う。816年の大帝の死後、843年のヴェルダン条約で国は3つに分裂する。', license: 'Public domain', author: 'Charles Colbeck（歴史地図）', page: 'https://commons.wikimedia.org/wiki/File:Europe_814.jpg', original: 'https://upload.wikimedia.org/wikipedia/commons/7/76/Europe_814.jpg' }
    ]
  };

  function histFigureHtml(f) {
    if (f.type === 'map') {
      return `<figure class="hist-fig" id="${f.id}">
        <div class="kj-fig-head"><span class="kj-fig-kicker">🗺 歴史地図</span><figcaption class="kj-fig-title">${esc(f.title)}</figcaption></div>
        <div class="hist-map-wrap"><img class="hist-map-img" src="${f.src}" alt="${esc(f.alt)}" width="${f.w}" height="${f.h}" loading="lazy" decoding="async"></div>
        ${f.caption ? `<div class="hist-cap">${esc(f.caption)}</div>` : ''}
        <div class="hist-map-meta">
          <span class="lic">${esc(f.license)}</span>
          <span>作者：${esc(f.author)}</span>
          <span>出典：<a href="${f.page}" target="_blank" rel="noopener noreferrer">Wikimedia Commons「${esc(f.title.replace(/^歴史地図[①②③]\s*/, ''))}」</a></span>
          <span><a href="${f.original}" target="_blank" rel="noopener noreferrer">元画像（高解像度）</a></span>
        </div>
      </figure>`;
    }
    return `<figure class="hist-fig" id="${f.id}">
      <div class="kj-fig-head"><span class="kj-fig-kicker">🖼 SVG図解</span><figcaption class="kj-fig-title">${esc(f.title)}</figcaption></div>
      <div class="kj-fig-svg">${f.svg}</div>
      ${f.legend && f.legend.length ? `<ul class="kj-fig-legend">${f.legend.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${f.caption ? `<div class="kj-fig-cap">${esc(f.caption)}</div>` : ''}
    </figure>`;
  }


  /* 章ごとのテーマ表示順（slug） */
  const THEME_ORDER = {
    ch1: ['t1', 't2', 't3', 't4', 't5'],
    ch2: ['t6', 't7', 't8', 't9', 'imp1', 't10', 'imp2', 't11', 't12', 't13', 't14', 't15', 't16', 't17', 't18', 't19', 't20', 't21'],
    ch3: ['t22', 't23', 't24', 't25', 't26', 't27', 'jp'],
    rs: ['t1', 't2', 't3', 't4', 't5', 't6']
  };

  /* ---------- 正規化ヘルパー ---------- */
  function txt(v) { return v == null ? '' : String(v).trim(); }
  function dash(v) { const s = txt(v); return (s === '—' || s === '-' || s === '－' || s === '−') ? '' : s; }

  function themeSlug(raw) {
    if (typeof raw === 'number') return 't' + raw;
    const s = String(raw == null ? '' : raw).trim();
    let m = s.match(/重要テーマ\s*(\d+)/); if (m) return 'imp' + m[1];
    m = s.match(/テーマ\s*(\d+)/); if (m) return 't' + m[1];
    if (s.indexOf('日本') >= 0) return 'jp';
    return 'x' + s.replace(/\s+/g, '');
  }
  function themeLabelOf(slug) {
    if (/^t\d+$/.test(slug)) return 'テーマ' + slug.slice(1);
    if (/^imp\d+$/.test(slug)) return '重要テーマ' + slug.slice(3);
    if (slug === 'jp') return '世界史の中の日本';
    return slug;
  }
  function pageStr(pages, pagesLabel) {
    if (pagesLabel) { const s = txt(pagesLabel); return /^p\./.test(s) ? s : 'p.' + s; }
    if (Array.isArray(pages) && pages.length) {
      const a = pages[0], b = pages[pages.length - 1];
      return a === b ? 'p.' + a : 'p.' + a + '–' + b;
    }
    return '';
  }
  function normSections(secs) {
    return (secs || []).map(s => ({
      heading: txt(s.heading),
      page: typeof s.page === 'number' ? 'p.' + s.page : txt(s.page),
      bullets: (s.bullets || []).map(b => txt(b)).filter(Boolean),
      tables: (s.tables || []).map(tb => ({
        title: txt(tb.title || tb.caption || ''),
        headers: (tb.headers || []).map(h => txt(h)),
        rows: (tb.rows || []).map(r => (r || []).map(c => txt(c))),
        note: txt(tb.note || '')
      })).filter(tb => tb.headers.length || tb.rows.length),
      keyTerms: (s.keyTerms || []).map(kt => typeof kt === 'string'
        ? { term: txt(kt), reading: '', year: '', desc: '', category: '', importance: '' }
        : { term: txt(kt.term), reading: dash(kt.reading), year: dash(kt.year), desc: txt(kt.desc), category: txt(kt.category), importance: txt(kt.importance) }
      ).filter(k => k.term)
    })).filter(s => s.heading || s.bullets.length || s.tables.length);
  }
  function normQa(list) {
    return (list || []).map(x => ({ q: txt(x.q != null ? x.q : x.question), a: txt(x.a != null ? x.a : x.answer) })).filter(x => x.q || x.a);
  }

  /* ---------- テーマの統合（テーマ7・テーマ14は2ファイルにまたがるため1テーマに結合） ---------- */
  const THEMES = [], THEME_BY_KEY = {};
  function ensureTheme(chapterId, slug, title) {
    const key = chapterId + '-' + slug;
    let g = THEME_BY_KEY[key];
    if (!g) {
      g = { key: key, chapter: chapterId, slug: slug, label: themeLabelOf(slug), title: title || themeLabelOf(slug), parts: [], terms: [], quizCount: 0 };
      THEME_BY_KEY[key] = g; THEMES.push(g);
    } else if ((!g.title || g.title === g.label) && title) g.title = title;
    return g;
  }
  function addPart(g, part) { g.parts.push(part); }

  /* 第1章 */
  (function () {
    const d = RAW.c1; if (!d) return;
    (d.chapters || []).forEach(c => { if (c.overview) CHAPTER_BY_ID.ch1.overview = txt(c.overview); });
    (d.themes || []).forEach(t => {
      const g = ensureTheme('ch1', themeSlug(t.theme), txt(t.title));
      addPart(g, { label: '', pages: pageStr(t.pages), summary: txt(t.summary), sections: normSections(t.sections), qaPairs: normQa(t.qaPairs) });
    });
  })();

  /* 第2章（テーマ6-7 → テーマ7後半〜14前半・重要テーマ → テーマ14後半〜21） */
  (function () {
    [RAW.c2a, RAW.c2b, RAW.c2c].forEach(d => {
      if (!d) return;
      (d.themes || []).forEach(t => {
        const g = ensureTheme('ch2', themeSlug(t.theme), txt(t.title));
        addPart(g, { label: pageStr(t.pages, t.pagesLabel), pages: pageStr(t.pages, t.pagesLabel), summary: txt(t.summary), sections: normSections(t.sections), qaPairs: normQa(t.qaPairs), note: txt(t.coverageNote) });
      });
    });
  })();

  /* 第3章（テーマ22〜27＋世界史の中の日本①②） */
  (function () {
    const d = RAW.c3; if (!d) return;
    (d.themes || []).forEach(t => {
      const g = ensureTheme('ch3', themeSlug(t.theme), txt(t.title));
      addPart(g, { label: pageStr(t.pages), pages: pageStr(t.pages), summary: txt(t.summary), sections: normSections(t.sections), qaPairs: normQa(t.qaPairs) });
    });
    (d.japanLinks || []).forEach(jl => {
      const g = ensureTheme('ch3', 'jp', '世界史の中の日本①②');
      addPart(g, { label: txt(jl.title), pages: pageStr(jl.pages), summary: '', sections: normSections(jl.sections), qaPairs: normQa(jl.qaPairs) });
    });
  })();

  /* 歴史総合 日本史編 */
  (function () {
    const d = RAW.rs; if (!d) return;
    (d.chapters || []).forEach(c => {
      if (c.overview) CHAPTER_BY_ID.rs.overview = txt(c.overview);
      if (Array.isArray(c.pages) && c.pages.length) CHAPTER_BY_ID.rs.pages = 'p.' + c.pages[0] + '–' + c.pages[c.pages.length - 1];
    });
    (d.themes || []).forEach(t => {
      const g = ensureTheme('rs', themeSlug(t.theme), txt(t.title));
      addPart(g, { label: pageStr(t.pages), pages: pageStr(t.pages), summary: txt(t.summary), sections: normSections(t.sections), qaPairs: normQa(t.qaPairs) });
    });
  })();

  /* 章ごとに表示順を整える */
  const CHAPTER_THEMES = {};
  CHAPTER_LIST.forEach(c => {
    const ord = THEME_ORDER[c.id] || [];
    CHAPTER_THEMES[c.id] = THEMES.filter(t => t.chapter === c.id)
      .sort((a, b) => (ord.indexOf(a.slug) < 0 ? 99 : ord.indexOf(a.slug)) - (ord.indexOf(b.slug) < 0 ? 99 : ord.indexOf(b.slug)));
  });

  /* ---------- 語句（全1,775語句） ---------- */
  const TERMS = [], TERM_BY_KEY = {};
  function addTerms(srcId, chapterId, d) {
    if (!d || !d.terms) return;
    d.terms.forEach(t => {
      const slug = themeSlug(t.theme);
      const key = 't|' + srcId + '|' + t.id;
      const term = {
        key: key, ti: TERMS.length, id: String(t.id), src: srcId, chapter: chapterId,
        themeKey: chapterId + '-' + slug, themeSlug: slug,
        term: txt(t.term), reading: dash(t.reading), year: dash(t.year), desc: txt(t.desc),
        category: txt(t.category),
        page: t.sourcePage != null ? 'p.' + t.sourcePage : txt(t.sourcePages)
      };
      TERMS.push(term); TERM_BY_KEY[key] = term;
      const g = THEME_BY_KEY[term.themeKey];
      if (g) g.terms.push(term);
    });
  }
  addTerms('c1', 'ch1', RAW.c1);
  addTerms('c2a', 'ch2', RAW.c2a);
  addTerms('c2b', 'ch2', RAW.c2b);
  addTerms('c2c', 'ch2', RAW.c2c);
  addTerms('c3', 'ch3', RAW.c3);
  addTerms('rs', 'rs', RAW.rs);

  /* ---------- クイズ（全609問） ---------- */
  const QUIZZES = [], QUIZ_BY_KEY = {};
  const CIRCLED = '①②③④';
  function stripChoiceTail(text) {
    const s = String(text);
    const i = s.search(/[①②③④]/);
    return i > 0 ? s.slice(0, i).trim() : s.trim();
  }
  function parseEmbeddedChoices(question, answer) {
    const m = String(question).match(/^(.*?)\s*①\s*(.*?)\s*②\s*(.*?)\s*③\s*(.*?)\s*④\s*(.*)$/s);
    if (!m) return null;
    const choices = [m[2], m[3], m[4], m[5]].map(s => s.trim());
    const am = String(answer == null ? '' : answer).trim().match(/^([①②③④])\s*(.*)$/s);
    let idx = am ? CIRCLED.indexOf(am[1]) : -1;
    if (idx < 0 || idx > 3) {
      const a = am ? am[2].trim() : txt(answer);
      idx = choices.findIndex(c => c === a || (a && (c.indexOf(a) >= 0 || a.indexOf(c) >= 0)));
    }
    if (idx < 0) return null;
    return { prompt: m[1].trim(), choices: choices, answerIndex: idx };
  }
  function addQuizzes(srcId, chapterId, d) {
    if (!d || !d.quizPairs) return;
    d.quizPairs.forEach(q => {
      const slug = themeSlug(q.theme);
      const key = 'q|' + srcId + '|' + q.id;
      const rawType = txt(q.type);
      const isChoice = /4/.test(rawType) || (Array.isArray(q.choices) && q.choices.length >= 2);
      let item;
      if (isChoice) {
        let prompt = txt(q.question), choices = null, idx = -1;
        if (Array.isArray(q.choices) && q.choices.length >= 2) {
          choices = q.choices.map(c => txt(c));
          prompt = stripChoiceTail(prompt);
          if (typeof q.answerIndex === 'number' && q.answerIndex >= 0 && q.answerIndex < choices.length) idx = q.answerIndex;
          else {
            const a = txt(q.answer).replace(/^[①②③④]\s*/, '');
            idx = choices.findIndex(c => c === a || c === txt(q.answerText) || (a && (c.indexOf(a) >= 0 || a.indexOf(c) >= 0)));
          }
        } else {
          const emb = parseEmbeddedChoices(prompt, q.answer);
          if (emb) { prompt = emb.prompt; choices = emb.choices; idx = emb.answerIndex; }
        }
        if (!choices || idx < 0) {
          item = { type: 'flash', question: txt(q.question), choices: null, answerIndex: -1, answer: txt(q.answer).replace(/^[①②③④]\s*/, ''), explanation: txt(q.explanation) };
        } else {
          item = { type: 'choice', question: prompt, choices: choices, answerIndex: idx, answer: choices[idx], explanation: txt(q.explanation) };
        }
      } else {
        item = { type: 'flash', question: txt(q.question), choices: null, answerIndex: -1, answer: txt(q.answer), explanation: txt(q.explanation) };
      }
      const qz = Object.assign({ key: key, src: srcId, chapter: chapterId, themeKey: chapterId + '-' + slug, themeSlug: slug }, item);
      QUIZZES.push(qz); QUIZ_BY_KEY[key] = qz;
      const g = THEME_BY_KEY[qz.themeKey];
      if (g) g.quizCount++;
    });
  }
  addQuizzes('c1', 'ch1', RAW.c1);
  addQuizzes('c2a', 'ch2', RAW.c2a);
  addQuizzes('c2b', 'ch2', RAW.c2b);
  addQuizzes('c2c', 'ch2', RAW.c2c);
  addQuizzes('c3', 'ch3', RAW.c3);
  addQuizzes('rs', 'rs', RAW.rs);

  /* ============================================================
     状態
     ============================================================ */
  const state = {
    tab: 'lecture',            // lecture | quiz | card | list
    /* 講義 */
    lecChapter: 'ch1',
    lecTheme: 'ch1-t1',
    highlight: null,
    /* クイズ */
    quizChapter: 'all', quizTheme: 'all', quizFormat: 'mix', quizFilter: 'all', quizCount: 10,
    reviewAuto: false,
    /* カード */
    cardChapter: 'all', cardTheme: 'all', cardReview: false,
    /* 一覧 */
    listChapter: 'all', listTheme: 'all', listReview: false,
    search: '', limit: 60
  };

  /* ---------- 共通ヘルパー ---------- */
  function scrollTop() { try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); } }
  function wrongSet() { return new Set(APP.wrongList('world').map(x => x.key)); }
  function isStarred(key) { const f = (APP.state().flag && APP.state().flag.world) || {}; return !!f[key]; }
  function starBtn(key) { const on = isStarred(key); return `<button class="star ${on ? 'on' : ''}" type="button" data-star="${esc(key)}">${on ? '★ 苦手' : '☆ 苦手'}</button>`; }
  function bindStars(root) {
    UI.qsa('[data-star]', root).forEach(b => b.addEventListener('click', () => {
      const on = APP.toggleFlag('world', b.dataset.star);
      b.classList.toggle('on', on); b.textContent = on ? '★ 苦手' : '☆ 苦手';
    }));
  }
  function applyHighlight() {
    if (!state.highlight) return;
    const id = state.highlight; state.highlight = null;
    const el = document.getElementById(id);
    if (!el) return;
    setTimeout(() => {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { el.scrollIntoView(); }
      el.classList.add('ws-flash');
      el.style.boxShadow = '0 0 0 3px var(--brand)';
      setTimeout(() => { el.style.boxShadow = ''; el.classList.remove('ws-flash'); }, 1800);
    }, 60);
  }

  /* ============================================================
     📖 マジ講義
     ============================================================ */
  function tableHtml(tb) {
    const cols = Math.max(tb.headers.length, tb.rows.reduce((n, r) => Math.max(n, r.length), 0));
    if (!cols) return '';
    const head = tb.headers.length ? `<thead><tr>${tb.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : '';
    const body = `<tbody>${tb.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
    return `<div class="ws-table">
      <div class="ws-table-title">📊 ${esc(tb.title || '比較・整理')}</div>
      <div class="table-wrap"><table class="compare-table ws-cols-${cols}">${head}${body}</table></div>
      ${tb.note ? `<div class="ws-table-note">📝 ${esc(tb.note)}</div>` : ''}
    </div>`;
  }
  function keyTermsHtml(kts) {
    if (!kts || !kts.length) return '';
    return `<div class="chips ws-kts">${kts.map(k => `<span class="ws-kt" title="${esc(k.desc || '')}"><b>${esc(k.term)}</b>${k.year ? `<small>${esc(k.year)}</small>` : ''}${k.importance ? `<em>${esc(k.importance)}</em>` : ''}</span>`).join('')}</div>`;
  }
  function bulletHtml(b) {
    const sub = /^[\u3000\s]/.test(b) || /^[（(]?[①-⑩]/.test(b);
    return `<li${sub ? ' class="sub"' : ''}>${esc(b)}</li>`;
  }
  function termCard(t) {
    return `<article class="ws-term" id="ws-term-${t.ti}">
      <div class="ws-term-top">
        <span class="ws-term-name">${esc(t.term)}</span>
        ${t.reading ? `<span class="ws-term-reading">${esc(t.reading)}</span>` : ''}
      </div>
      ${t.year ? `<div class="ws-term-year">📅 ${esc(t.year)}</div>` : ''}
      <div class="ws-term-desc">${esc(t.desc)}</div>
      <div class="ws-term-foot">
        <span class="ws-term-meta">${esc([t.category, t.page].filter(Boolean).join(' ・ '))}</span>
        ${starBtn(t.key)}
      </div>
    </article>`;
  }

  function renderThemeBlock(g) {
    const ch = CHAPTER_BY_ID[g.chapter];
    const pages = [];
    g.parts.forEach(p => { if (p.pages && pages.indexOf(p.pages) < 0) pages.push(p.pages); });
    const pageRange = pages.join(' / ');
    const qaTotal = g.parts.reduce((n, p) => n + p.qaPairs.length, 0);

    const partsHtml = g.parts.map((p, pi) => {
      const paras = p.summary ? p.summary.split(/\n+/).map(s => s.trim()).filter(Boolean) : [];
      let secNo = 0;
      const secsHtml = p.sections.map(s => {
        secNo++;
        return `<div class="ws-sec" id="ws-sec-${g.key}-${secNo}">
          <h4 class="ws-sec-h"><span class="ws-sec-no">${secNo}</span><span class="ws-sec-t">${esc(s.heading)}</span>${s.page ? `<span class="ws-sec-page">${esc(s.page)}</span>` : ''}</h4>
          ${s.bullets.length ? `<ul class="ws-bullets">${s.bullets.map(bulletHtml).join('')}</ul>` : ''}
          ${s.tables.map(tableHtml).join('')}
          ${s.keyTerms.length ? `<div class="ws-kts-wrap"><div class="ws-kts-label">🔑 押さえる語句</div>${keyTermsHtml(s.keyTerms)}</div>` : ''}
        </div>`;
      }).join('');
      const partHead = g.parts.length > 1
        ? `<div class="ws-part-head"><span class="ws-part-dot" aria-hidden="true"></span><span>${esc(p.label || ('Part ' + (pi + 1)))}</span>${p.pages && p.pages !== p.label ? `<small>${esc(p.pages)}</small>` : ''}</div>`
        : '';
      return `<section class="ws-part">
        ${partHead}
        ${paras.length ? `<div class="lecture-note ws-summary k-core">
          <div class="ws-subhead" style="margin-top:0">📌 全体まとめ</div>
          ${paras.map(x => `<p>${esc(x)}</p>`).join('')}
        </div>` : ''}
        ${secsHtml ? `<div class="ws-subhead">🧭 整理セクション</div>${secsHtml}` : ''}
        ${p.qaPairs.length ? `<div class="ws-subhead">❓ なぜ？Q&amp;A</div>
          <div class="ws-qa-list">${p.qaPairs.map(qa => `<div class="ws-qa">
            <div class="ws-qa-q"><span class="q" aria-hidden="true">Q</span><span>${esc(qa.q)}</span></div>
            <div class="ws-qa-a"><span class="a" aria-hidden="true">A</span><span>${esc(qa.a)}</span></div>
          </div>`).join('')}</div>` : ''}
        ${p.note ? `<div class="ws-coverage-note">📝 ${esc(p.note)}</div>` : ''}
      </section>`;
    }).join('');

    return `<article class="ws-theme">
      <div class="ws-theme-head" id="ws-theme-${g.key}">
        <div class="ws-theme-kicker">${esc(ch.book)} ・ ${esc(ch.no)} ${esc(ch.name)} ・ ${esc(g.label)}</div>
        <h2>${esc(g.title)}</h2>
        <div class="gh-meta">
          ${pageRange ? `<span class="pill">📄 ${esc(pageRange)}</span>` : ''}
          <span class="pill">🔤 ${g.terms.length}語句</span>
          <span class="pill">⚡ ${g.quizCount}問</span>
          ${qaTotal ? `<span class="pill">❓ なぜ？Q ${qaTotal}</span>` : ''}
        </div>
        <div class="mt12"><button class="btn small primary" type="button" data-wsquiztheme="${esc(g.key)}">⚡ このテーマでクイズを解く →</button></div>
      </div>
      ${partsHtml}
      <div class="ws-subhead" id="ws-terms-${g.key}">📝 重要語句（${g.terms.length}）</div>
      <div class="ws-term-grid">${g.terms.map(termCard).join('') || '<div class="empty">このテーマの語句データはありません。</div>'}</div>
    </article>`;
  }

  function renderLectureTab(host, main) {
    const ch = CHAPTER_BY_ID[state.lecChapter] || CHAPTER_LIST[0];
    const themes = CHAPTER_THEMES[ch.id] || [];
    if (!themes.some(t => t.key === state.lecTheme)) state.lecTheme = themes.length ? themes[0].key : '';
    const g = THEME_BY_KEY[state.lecTheme];
    const gi = themes.indexOf(g);
    const chTerms = TERMS.filter(t => t.chapter === ch.id).length;
    const chQuiz = QUIZZES.filter(q => q.chapter === ch.id).length;

    host.innerHTML = `<div class="lecture">
      <div class="guide-hero">
        <div class="gh-kicker">📖 マジ講義 ・ 世界史／歴史総合</div>
        <h2>${esc(ch.book)} ${esc(ch.no)} ${esc(ch.name)}</h2>
        <p class="tagline">${esc(ch.overview)}</p>
        <div class="gh-meta">
          <span class="pill">📚 ${themes.length}テーマ</span>
          <span class="pill">🔤 ${chTerms}語句</span>
          <span class="pill">⚡ ${chQuiz}問</span>
          <span class="pill">📄 ${esc(ch.pages)}</span>
          ${(CHAPTER_FIGURES[ch.id] || []).length ? `<span class="pill">🖼 地図・年表 ${(CHAPTER_FIGURES[ch.id] || []).length}点</span>` : ''}
        </div>
      </div>

      <div class="lecture-block">
        <div class="setup-block">
          <div class="setup-label">📚 章を切り替える</div>
          <div class="chapter-chips ws-chchips" style="margin-bottom:0">
            ${CHAPTER_LIST.map(c => `<button class="chapter-chip ${c.id === ch.id ? 'active' : ''}" type="button" data-wsch="${c.id}">${esc(c.chip)} <b>${(CHAPTER_THEMES[c.id] || []).length}テーマ</b></button>`).join('')}
          </div>
        </div>
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">🗂 ${esc(ch.no)} のテーマ（タップで切り替え）</div>
          <div class="toc-scroll ws-toc" aria-label="テーマを選ぶ">
            ${themes.map(t => `<button class="toc-chip ${t.key === state.lecTheme ? 'on' : ''}" type="button" data-wstheme="${esc(t.key)}">${esc(t.label)}　${esc(t.title)} <b>${t.terms.length}</b></button>`).join('')}
          </div>
        </div>
      </div>

      ${(CHAPTER_FIGURES[ch.id] || []).length ? `<div class="section-head-row" id="ws-figs-${ch.id}" style="margin-top:8px"><h2 class="section-title" style="font-size:18px">🖼 図解でひと目で（歴史地図・年表）</h2><span class="section-sub">${(CHAPTER_FIGURES[ch.id] || []).length}点</span></div>
      <div class="hist-figs">${(CHAPTER_FIGURES[ch.id] || []).map(histFigureHtml).join('')}</div>` : ''}

      ${g ? renderThemeBlock(g) : '<div class="empty">この章のテーマがありません。</div>'}

      <div class="ws-pager">
        ${gi > 0 ? `<button class="btn" type="button" data-wstheme="${esc(themes[gi - 1].key)}">← ${esc(themes[gi - 1].label)}</button>` : '<span></span>'}
        ${gi >= 0 && gi < themes.length - 1 ? `<button class="btn primary" type="button" data-wstheme="${esc(themes[gi + 1].key)}">${esc(themes[gi + 1].label)} →</button>` : '<span></span>'}
      </div>
    </div>`;

    UI.qsa('[data-wsch]', host).forEach(b => b.addEventListener('click', () => {
      state.lecChapter = b.dataset.wsch;
      const ts = CHAPTER_THEMES[state.lecChapter] || [];
      state.lecTheme = ts.length ? ts[0].key : '';
      renderLectureTab(host, main); scrollTop();
    }));
    UI.qsa('[data-wstheme]', host).forEach(b => b.addEventListener('click', () => {
      state.lecTheme = b.dataset.wstheme; renderLectureTab(host, main); scrollTop();
    }));
    UI.qsa('[data-wsquiztheme]', host).forEach(b => b.addEventListener('click', () => {
      const t = THEME_BY_KEY[b.dataset.wsquiztheme];
      if (!t) return;
      state.quizChapter = t.chapter; state.quizTheme = t.key; state.quizFilter = 'all'; state.quizFormat = 'mix';
      state.tab = 'quiz'; render(main); scrollTop();
    }));
    bindStars(host);
    applyHighlight();
  }

  /* ============================================================
     ⚡ クイズ
     ============================================================ */
  function normAns(s) { return String(s || '').replace(/[\s\u3000（）()・,、。.「」『』]/g, '').toLowerCase(); }

  /* 一問一答 → 4択用の誤答3つ（同じテーマ → 同じ章 → 全体の順に、長さの近い答えから） */
  function flashDistractors(q) {
    const target = String(q.answer || '');
    const nt = normAns(target);
    const seen = new Set([nt]);
    const picked = [];
    function accept(x) {
      const a = String(x.answer || '');
      if (!a || a.length > 64) return false;
      const na = normAns(a);
      if (!na || seen.has(na)) return false;
      const t2 = normAns(target);
      if (a.indexOf(target) >= 0 || target.indexOf(a) >= 0) return false;
      if (t2 && na.indexOf(t2) >= 0) return false;
      return true;
    }
    const levels = [
      QUIZZES.filter(x => x.type === 'flash' && x.themeKey === q.themeKey),
      QUIZZES.filter(x => x.type === 'flash' && x.chapter === q.chapter),
      QUIZZES.filter(x => x.type === 'flash'),
      QUIZZES
    ];
    function tryPool(pool) {
      const cands = pool.filter(x => x.key !== q.key && accept(x));
      if (!cands.length) return;
      cands.sort((a, b) => Math.abs(a.answer.length - target.length) - Math.abs(b.answer.length - target.length));
      const top = UI.shuffle(cands.slice(0, 24));
      for (const x of top) {
        if (picked.length >= 3) break;
        if (!accept(x)) continue;
        seen.add(normAns(x.answer));
        picked.push(x.answer);
      }
    }
    /* 長い説明文の答え（20字以上）は、字の長さが近いものを全体から優先的に */
    if (target.length >= 20) tryPool(QUIZZES.filter(x => x.type === 'flash'));
    for (const pool of levels) {
      if (picked.length >= 3) break;
      tryPool(pool);
    }
    return picked.slice(0, 3);
  }

  function buildQuestion(q) {
    const th = THEME_BY_KEY[q.themeKey] || {};
    let choices, answerIndex;
    if (q.type === 'choice') {
      const arr = UI.shuffle(q.choices.map((c, i) => ({ c: c, ok: i === q.answerIndex })));
      choices = arr.map(x => x.c);
      answerIndex = arr.findIndex(x => x.ok);
      if (answerIndex < 0) answerIndex = 0;
    } else {
      const ds = flashDistractors(q);
      const arr = UI.shuffle([{ c: q.answer, ok: true }].concat(ds.map(c => ({ c: c, ok: false }))));
      choices = arr.map(x => x.c);
      answerIndex = arr.findIndex(x => x.ok);
    }
    const subParts = [];
    if (th.label) subParts.push(esc(th.label));
    if (th.title) subParts.push(esc(th.title));
    const sub = (subParts.length ? subParts.join(' ・ ') + ' — ' : '') + (q.type === 'choice' ? '4択' : '一問一答（4択）');
    return {
      key: q.key,
      prompt: esc(q.question),
      sub: sub,
      choices: choices.map(esc),
      answer: answerIndex,
      explain: `<span class="ec-answer">${esc(q.answer)}</span>${q.explanation ? '<br>' + esc(q.explanation) : ''}`,
      hint: `📖 マジ講義「${esc(th.label || '')} ${esc(th.title || '')}」`
    };
  }

  function quizBasePool() {
    let list = QUIZZES;
    if (state.quizChapter !== 'all') list = list.filter(q => q.chapter === state.quizChapter);
    if (state.quizTheme !== 'all') list = list.filter(q => q.themeKey === state.quizTheme);
    if (state.quizFormat === 'choice') list = list.filter(q => q.type === 'choice');
    else if (state.quizFormat === 'flash') list = list.filter(q => q.type === 'flash');
    return list;
  }
  function quizPool() {
    const base = quizBasePool();
    if (state.quizFilter && state.quizFilter !== 'all') return base.filter(q => UI.filterMatch('world', q.key, state.quizFilter));
    return base;
  }
  function buildQuestions() {
    const pool = quizPool();
    const picked = UI.sample(pool, UI.resolveCount(pool.length, state.quizCount));
    return picked.map(buildQuestion);
  }
  function reviewQuestions() {
    const keys = APP.wrongList('world').map(x => x.key);
    const out = [], seen = new Set();
    keys.forEach(k => {
      if (seen.has(k)) return;
      if (QUIZ_BY_KEY[k]) { seen.add(k); out.push(buildQuestion(QUIZ_BY_KEY[k])); return; }
      const t = TERM_BY_KEY[k];
      if (t) {
        const q = QUIZZES.find(x => !seen.has(x.key) && (x.answer === t.term || (x.choices && x.choices.indexOf(t.term) >= 0) || x.question.indexOf(t.term) >= 0));
        if (q) { seen.add(q.key); out.push(buildQuestion(q)); }
      }
    });
    return UI.sample(out, UI.resolveCount(out.length, state.quizCount));
  }
  function quizTitle() {
    if (state.quizTheme !== 'all' && THEME_BY_KEY[state.quizTheme]) return THEME_BY_KEY[state.quizTheme].label + ' クイズ';
    if (state.quizChapter === 'all') return '世界史・歴史総合 クイズ';
    return state.quizChapter === 'rs' ? '歴史総合 クイズ' : '世界史 ' + CHAPTER_BY_ID[state.quizChapter].no + ' クイズ';
  }

  function startQuiz(main, host, questions, title) {
    if (!questions.length) { UI.toast('出題できる問題がありません'); return; }
    const setup = UI.qs('.quiz-setup', host);
    const stage = UI.qs('#wsStage', host);
    if (!setup || !stage) return;
    main.classList.add('in-quiz'); setup.classList.add('hidden');
    scrollTop();
    UI.runQuiz(stage, {
      subject: 'world', title: title,
      questions: questions,
      onExit: () => { main.classList.remove('in-quiz'); stage.innerHTML = ''; renderQuizTab(host, main); }
    });
  }

  function chipsHtml(defs, current, attr) {
    return defs.map(([v, l]) => `<button class="chip ${current === v ? 'active' : ''}" type="button" ${attr}="${esc(v)}">${l}</button>`).join('');
  }

  function renderQuizTab(host, main) {
    if (state.quizChapter !== 'all' && !CHAPTER_BY_ID[state.quizChapter]) state.quizChapter = 'all';
    if (state.quizTheme !== 'all' && (!THEME_BY_KEY[state.quizTheme] || THEME_BY_KEY[state.quizTheme].chapter !== state.quizChapter)) state.quizTheme = 'all';

    const base = QUIZZES.filter(q => (state.quizChapter === 'all' || q.chapter === state.quizChapter) && (state.quizTheme === 'all' || q.themeKey === state.quizTheme));
    const choiceN = base.filter(q => q.type === 'choice').length;
    const flashN = base.filter(q => q.type === 'flash').length;
    const chapterDefs = [['all', `すべて（${QUIZZES.length}）`]].concat(CHAPTER_LIST.map(c => [c.id, `${esc(c.chip)}（${QUIZZES.filter(q => q.chapter === c.id).length}）`]));
    const themeOpts = state.quizChapter === 'all' ? [] : (CHAPTER_THEMES[state.quizChapter] || []);

    const pool = quizPool();
    const n = UI.resolveCount(pool.length, state.quizCount);
    const counts = UI.filterCounts('world', quizBasePool().map(q => q.key));

    host.innerHTML = `<div class="quiz-setup">
      <div class="lecture-block">
        <div class="setup-block">
          <div class="setup-label">📚 出題する章</div>
          <div class="chips">${chipsHtml(chapterDefs, state.quizChapter, 'data-wsqch')}</div>
        </div>
        ${state.quizChapter !== 'all' ? `<div class="setup-block">
          <div class="setup-label">🗂 テーマでしぼる</div>
          <label class="field"><select id="wsQuizTheme">
            <option value="all">すべてのテーマ（${base.length}問）</option>
            ${themeOpts.map(t => `<option value="${esc(t.key)}" ${state.quizTheme === t.key ? 'selected' : ''}>${esc(t.label)} ${esc(t.title)}（${QUIZZES.filter(q => q.themeKey === t.key).length}問）</option>`).join('')}
          </select></label>
        </div>` : ''}
        <div class="setup-block">
          <div class="setup-label">✍️ 出題形式</div>
          <div class="chips">
            <button class="chip ${state.quizFormat === 'mix' ? 'active' : ''}" type="button" data-wsformat="mix">混在（${choiceN + flashN}）</button>
            <button class="chip ${state.quizFormat === 'choice' ? 'active' : ''}" type="button" data-wsformat="choice">4択のみ（${choiceN}）</button>
            <button class="chip ${state.quizFormat === 'flash' ? 'active' : ''}" type="button" data-wsformat="flash">一問一答のみ（${flashN}）</button>
          </div>
          <p class="small muted mt8">一問一答は、ほかの答えから選択肢を自動生成して4択で出題します。</p>
        </div>
        <div class="setup-block">
          <div class="setup-label">🎯 出題対象</div>
          <div class="chips" id="wsFilterChips">${UI.filterChipsHtml('world', state.quizFilter, 'qfilter', counts)}</div>
          <div class="fl-hint">${UI.filterHintHtml('world')}</div>
        </div>
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">🔢 問題数</div>
          <div class="chips" id="wsCountChips">${UI.countChipsHtml(state.quizCount, 'qcount', [5, 10, 20])}</div>
        </div>
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${pool.length}</b> 問 ・ 出題 <b>${n}</b> 問</div>
          <div class="btn-row"><button class="btn primary big" id="wsQuizStart" type="button" ${pool.length ? '' : 'disabled'}>クイズ開始 →</button></div>
        </div>
        ${UI.filterEmptyNote(pool.length)}
      </div>
    </div><div id="wsStage"></div>`;

    const redraw = () => renderQuizTab(host, main);
    UI.qsa('[data-wsqch]', host).forEach(b => b.addEventListener('click', () => { state.quizChapter = b.dataset.wsqch; state.quizTheme = 'all'; redraw(); }));
    const tsel = UI.qs('#wsQuizTheme', host);
    if (tsel) tsel.addEventListener('change', () => { state.quizTheme = tsel.value; redraw(); });
    UI.qsa('[data-wsformat]', host).forEach(b => b.addEventListener('click', () => { state.quizFormat = b.dataset.wsformat; redraw(); }));
    UI.qsa('[data-qfilter]', host).forEach(b => b.addEventListener('click', () => { state.quizFilter = b.dataset.qfilter; redraw(); }));
    UI.qsa('[data-qcount]', host).forEach(b => b.addEventListener('click', () => { state.quizCount = b.dataset.qcount === 'all' ? 'all' : Number(b.dataset.qcount); redraw(); }));
    UI.qs('#wsQuizStart', host).addEventListener('click', () => {
      const qs = buildQuestions();
      if (!qs.length) { UI.toast('この条件に問題がありません'); return; }
      startQuiz(main, host, qs, quizTitle());
    });
  }

  /* ============================================================
     🃏 単語カード
     ============================================================ */
  function cardPool() {
    let list = TERMS;
    if (state.cardChapter !== 'all') list = list.filter(t => t.chapter === state.cardChapter);
    if (state.cardTheme !== 'all') list = list.filter(t => t.themeKey === state.cardTheme);
    if (state.cardReview) { const ks = wrongSet(); list = list.filter(t => ks.has(t.key)); }
    return list;
  }
  function termBack(t) {
    const th = THEME_BY_KEY[t.themeKey] || {};
    const ch = CHAPTER_BY_ID[t.chapter];
    return `<div class="answer" style="font-size:18px">${esc(t.desc)}</div>
      <div class="small muted" style="margin-top:4px">${esc(t.term)}${t.reading ? '（' + esc(t.reading) + '）' : ''}${t.year ? ' ・ ' + esc(t.year) : ''}</div>
      <h4>分類</h4><div>${esc(t.category || '—')}${t.page ? ' ・ ' + esc(t.page) : ''}</div>
      <h4>テーマ</h4><div>${esc(ch ? (ch.book + ' ' + ch.no + ' ' + ch.name) : '')} ／ ${esc(th.label || '')} ${esc(th.title || '')}</div>`;
  }

  function renderCardTab(host, main) {
    if (state.cardChapter !== 'all' && !CHAPTER_BY_ID[state.cardChapter]) state.cardChapter = 'all';
    if (state.cardTheme !== 'all' && (!THEME_BY_KEY[state.cardTheme] || THEME_BY_KEY[state.cardTheme].chapter !== state.cardChapter)) state.cardTheme = 'all';
    const chapterDefs = [['all', `すべて（${TERMS.length}）`]].concat(CHAPTER_LIST.map(c => [c.id, `${esc(c.chip)}（${TERMS.filter(t => t.chapter === c.id).length}）`]));
    const themeOpts = state.cardChapter === 'all' ? [] : (CHAPTER_THEMES[state.cardChapter] || []);
    const cnt = cardPool().length;

    host.innerHTML = `<div class="quiz-setup">
      <div class="lecture-block">
        <div class="setup-block">
          <div class="setup-label">📚 カードの章</div>
          <div class="chips">${chipsHtml(chapterDefs, state.cardChapter, 'data-wscch')}</div>
        </div>
        ${state.cardChapter !== 'all' ? `<div class="setup-block">
          <div class="setup-label">🗂 テーマでしぼる</div>
          <label class="field"><select id="wsCardTheme">
            <option value="all">すべてのテーマ（${TERMS.filter(t => t.chapter === state.cardChapter).length}語句）</option>
            ${themeOpts.map(t => `<option value="${esc(t.key)}" ${state.cardTheme === t.key ? 'selected' : ''}>${esc(t.label)} ${esc(t.title)}（${t.terms.length}）</option>`).join('')}
          </select></label>
        </div>` : ''}
        <div class="setup-block" style="margin-bottom:0">
          <div class="setup-label">⭐ 復習</div>
          <div class="chips"><button class="chip ${state.cardReview ? 'active' : ''}" type="button" data-wscrev>★ 苦手のみ</button></div>
        </div>
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${cnt}</b> 枚 ・ タップで裏返して「わかった／もう一度」</div>
          <div class="btn-row"><button class="btn primary big" id="wsCardStart" type="button">カードを始める →</button></div>
        </div>
      </div>
    </div><div id="wsCardStage"></div>`;

    const redraw = () => renderCardTab(host, main);
    UI.qsa('[data-wscch]', host).forEach(b => b.addEventListener('click', () => { state.cardChapter = b.dataset.wscch; state.cardTheme = 'all'; redraw(); }));
    const tsel = UI.qs('#wsCardTheme', host);
    if (tsel) tsel.addEventListener('change', () => { state.cardTheme = tsel.value; redraw(); });
    const rev = UI.qs('[data-wscrev]', host);
    if (rev) rev.addEventListener('click', () => { state.cardReview = !state.cardReview; redraw(); });
    UI.qs('#wsCardStart', host).addEventListener('click', () => {
      const list = cardPool();
      if (!list.length) { UI.toast('この条件にカードがありません'); return; }
      const cards = list.map(t => ({
        key: t.key, front: esc(t.term),
        hint: [t.reading, t.category, t.year].filter(Boolean).map(esc).join(' ・ '),
        back: termBack(t)
      }));
      const setup = UI.qs('.quiz-setup', host), stage = UI.qs('#wsCardStage', host);
      main.classList.add('in-quiz'); setup.classList.add('hidden');
      scrollTop();
      UI.runDeck(stage, {
        subject: 'world', title: '世界史・歴史総合 単語カード',
        cards: UI.shuffle(cards),
        onExit: () => { main.classList.remove('in-quiz'); setup.classList.remove('hidden'); stage.innerHTML = ''; }
      });
    });
  }

  /* ============================================================
     🔍 一覧・検索
     ============================================================ */
  function listFiltered() {
    const q = state.search.trim().toLowerCase();
    const ks = wrongSet();
    const out = [];
    TERMS.forEach(t => {
      if (state.listChapter !== 'all' && t.chapter !== state.listChapter) return;
      if (state.listTheme !== 'all' && t.themeKey !== state.listTheme) return;
      if (state.listReview && !ks.has(t.key)) return;
      const th = THEME_BY_KEY[t.themeKey] || {};
      const ch = CHAPTER_BY_ID[t.chapter];
      const meta = [ch ? ch.book + ' ' + ch.no : '', th.label, th.title, t.category, t.page].filter(Boolean).join(' ・ ');
      const hay = [t.term, t.reading, t.year, t.desc, t.category, th.label, th.title, ch ? ch.name : ''].join(' ').toLowerCase();
      if (q && hay.indexOf(q) < 0) return;
      out.push({ t: t, th: th, ch: ch, meta: meta });
    });
    return out;
  }

  // 検索<input>は含めず、結果部分だけを描く（inputは再描画で作り直さない）
  function listResultsHtml() {
    const q = state.search.trim();
    const all = listFiltered();
    const shown = all.slice(0, state.limit);
    return `<div class="small muted mt8">${all.length} 件ヒット${all.length > shown.length ? `（上位 ${shown.length} 件を表示）` : ''}</div>
      <div class="list mt12">
        ${shown.map(({ t, th, ch, meta }) => `<div class="row-item">
          <span class="idx">${t.ti + 1}</span>
          <div class="body">
            <div class="en"><span class="badge" style="font-size:var(--fs-caption);margin-right:var(--sp-1)">${esc(ch ? ch.short : '')}</span>${UI.hl(t.term, q)}${t.reading ? ` <span class="small muted" style="font-weight:600">${UI.hl(t.reading, q)}</span>` : ''}</div>
            ${t.year ? `<div class="ws-year-tag">📅 ${UI.hl(t.year, q)}</div>` : ''}
            <div class="ja">${UI.hl(t.desc, q)}</div>
            <div class="eq">${UI.hl(meta, q)}</div>
            <div class="chips" style="margin-top:var(--sp-2)"><button class="kb-list-open" type="button" data-open="${t.ti}">📖 講義で見る</button></div>
          </div>
          <div class="acts">${starBtn(t.key)}</div>
        </div>`).join('') || '<div class="empty">見つかりませんでした。別の言葉で検索してみてください。</div>'}
      </div>
      ${all.length > shown.length ? `<div class="center mt12"><button class="btn small" id="wsMore" type="button">もっと見る（＋60）</button></div>` : ''}`;
  }

  function bindListResults(box, main) {
    const more = UI.qs('#wsMore', box);
    if (more) more.addEventListener('click', () => { state.limit += 60; paintListResults(box, main); });
    UI.qsa('[data-open]', box).forEach(b => b.addEventListener('click', () => openInLecture(b.dataset.open, main)));
    bindStars(box);
  }

  function paintListResults(box, main) {
    box.innerHTML = listResultsHtml(); bindListResults(box, main);
  }

  function openInLecture(ti, main) {
    const t = TERMS[Number(ti)]; if (!t) return;
    state.tab = 'lecture'; state.lecChapter = t.chapter; state.lecTheme = t.themeKey;
    state.highlight = 'ws-term-' + t.ti;
    state.search = ''; state.limit = 60;
    render(main);
  }

  function renderListTab(host, main) {
    if (state.listChapter !== 'all' && !CHAPTER_BY_ID[state.listChapter]) state.listChapter = 'all';
    if (state.listTheme !== 'all' && (!THEME_BY_KEY[state.listTheme] || THEME_BY_KEY[state.listTheme].chapter !== state.listChapter)) state.listTheme = 'all';
    const themeOpts = state.listChapter === 'all' ? [] : (CHAPTER_THEMES[state.listChapter] || []);

    host.innerHTML = `<div class="lecture-block" style="margin-bottom:16px">
        <div class="setup-label" style="margin-bottom:8px">🎯 章・テーマでしぼる</div>
        <div class="chips">${chipsHtml([['all', `すべて（${TERMS.length}）`]].concat(CHAPTER_LIST.map(c => [c.id, `${esc(c.chip)}（${TERMS.filter(t => t.chapter === c.id).length}）`])), state.listChapter, 'data-wslch')}</div>
        <div class="kb-filters mt12">
          ${state.listChapter !== 'all' ? `<label class="field">テーマ
            <select id="wsListTheme">
              <option value="all">すべてのテーマ（${TERMS.filter(t => t.chapter === state.listChapter).length}語句）</option>
              ${themeOpts.map(t => `<option value="${esc(t.key)}" ${state.listTheme === t.key ? 'selected' : ''}>${esc(t.label)} ${esc(t.title)}（${t.terms.length}）</option>`).join('')}
            </select></label>` : ''}
          <div class="chips" style="align-items:center">
            <button class="chip ${state.listReview ? 'active' : ''}" type="button" data-wslistrev>★ 苦手のみ</button>
          </div>
        </div>
      </div>
      <div class="lecture-block">
        <input type="search" id="wsSearch" placeholder="横断検索（例：ハンムラビ、十字軍、ペリー、イスラーム、関ヶ原）" value="${esc(state.search)}" aria-label="世界史・歴史総合を検索" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
        <div id="wsListResults"></div>
      </div>`;

    const box = UI.qs('#wsListResults', host);
    paintListResults(box, main);
    UI.qsa('[data-wslch]', host).forEach(b => b.addEventListener('click', () => {
      state.listChapter = b.dataset.wslch; state.listTheme = 'all'; state.limit = 60; renderListTab(host, main);
    }));
    // IME未確定中は描画スキップ・確定時に1回だけ描画（input自体は再生成しない）
    UI.bindSearchInput(UI.qs('#wsSearch', host), (v) => { state.search = v; state.limit = 60; paintListResults(box, main); });
    const tsel = UI.qs('#wsListTheme', host);
    if (tsel) tsel.addEventListener('change', () => { state.listTheme = tsel.value; state.limit = 60; paintListResults(box, main); });
    const rev = UI.qs('[data-wslistrev]', host);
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
      { id: 'lecture', icon: '📖', label: 'マジ講義', sub: '全体まとめ・Q&A・語句' },
      { id: 'quiz', icon: '⚡', label: 'クイズ', sub: '4択・一問一答' },
      { id: 'card', icon: '🃏', label: '単語カード', sub: '表裏で確認' },
      { id: 'list', icon: '🔍', label: '一覧・検索', sub: '1,775語句' }
    ];

    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">WORLD HISTORY ・ 歴史総合</div><h1 class="kb-h1">🌍 世界史・歴史総合</h1><p>世界史 第1〜3章＋世界史の中の日本＋歴史総合 日本史編。全 <b>${TERMS.length.toLocaleString()}語句</b>・<b>${QUIZZES.length}問</b>。<b>マジ講義</b>で読んで、<b>クイズ</b>で確認。</p></div>
      </div>
      ${UI.modebar(modes, state.tab)}
      <div class="prog-slot">${UI.progressPanel('world')}</div>
      <div id="wsBody"></div>`;

    const body = UI.qs('#wsBody', main);
    UI.qsa('.mode-item', main).forEach(b => b.addEventListener('click', () => { state.tab = b.dataset.mode; render(main); scrollTop(); }));

    if (state.tab === 'lecture') renderLectureTab(body, main);
    else if (state.tab === 'quiz') {
      renderQuizTab(body, main);
      if (state.reviewAuto) {
        state.reviewAuto = false;
        const qs = reviewQuestions();
        if (qs.length) startQuiz(main, body, qs, '世界史・歴史総合 苦手復習');
        else UI.toast('苦手キューは空です');
      }
    } else if (state.tab === 'card') renderCardTab(body, main);
    else renderListTab(body, main);
  }

  /* ---------- 達成率プロバイダ（語句1,775＋クイズ609、1回正解／わかったで達成） ---------- */
  APP.registerProgress('world', function () {
    const termKeys = TERMS.map(t => String(t.key));
    const quizKeys = QUIZZES.map(q => String(q.key));
    const sections = CHAPTER_LIST.map(c => ({
      id: c.id,
      label: c.chip,
      keys: TERMS.filter(t => t.chapter === c.id).map(t => String(t.key)).concat(QUIZZES.filter(q => q.chapter === c.id).map(q => String(q.key)))
    }));
    return APP.buildProgress('world', termKeys.concat(quizKeys), sections, { unit: '項目' });
  });

  window.renderWorld = render;
  window.SEKAISHI_DATA = {
    CHAPTERS: CHAPTER_LIST, CHAPTER_THEMES: CHAPTER_THEMES, THEMES: THEMES,
    TERMS: TERMS, QUIZZES: QUIZZES, TERM_BY_KEY: TERM_BY_KEY, QUIZ_BY_KEY: QUIZ_BY_KEY, THEME_BY_KEY: THEME_BY_KEY,
    buildQuestion: buildQuestion,
    counts: {
      terms: TERMS.length, quiz: QUIZZES.length,
      choice: QUIZZES.filter(q => q.type === 'choice').length,
      flash: QUIZZES.filter(q => q.type === 'flash').length,
      themes: THEMES.length
    }
  };
})();
