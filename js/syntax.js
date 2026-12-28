/* ============================================================
   syntax.js — 統語論・生成文法ラボ（マジ講義 / クイズ）
     マジ講義の中に：概念ミニ講義・樹形図ビューア・用語集
   ============================================================ */
(function () {
  'use strict';

  const D = window.SYNTAX_DATA;
  const SG = window.SYNTAX_GUIDES || { cards: {}, glossary: [], trees: {} };
  const state = { tab: 'lecture', lecSub: 'cards', cardIdx: 0, treeIdx: 0, variant: 0, glossQ: '', glossTag: 'all', quizScope: 'quiz', quizCount: 10, filter: 'all' };

  /* ---------- 樹形図レイアウト ---------- */
  function layout(nodes, edges) {
    const children = {}; const hasParent = {};
    edges.forEach(([p, c]) => { (children[p] = children[p] || []).push(c); hasParent[c] = true; });
    const roots = nodes.filter(n => !hasParent[n.id]).map(n => n.id);
    const pos = {}; let leaf = 0; let maxDepth = 0;
    function walk(id, depth) {
      maxDepth = Math.max(maxDepth, depth);
      const kids = children[id] || [];
      if (!kids.length) { pos[id] = { x: leaf++, depth }; return pos[id].x; }
      const xs = kids.map(k => walk(k, depth + 1));
      const x = (Math.min(...xs) + Math.max(...xs)) / 2;
      pos[id] = { x, depth };
      return x;
    }
    roots.forEach(r => walk(r, 0));
    return { pos, leaves: leaf, maxDepth };
  }

  function svgFor(tree) {
    const words = tree.words || {};
    const L = layout(tree.nodes, tree.edges);
    const xGap = 96, yGap = 84, padX = 46, padTop = 26, padBottom = 20;
    const W = Math.max(560, L.leaves * xGap + padX * 2);
    const H = (L.maxDepth + 1) * yGap + padTop + padBottom + 22;
    const px = id => padX + L.pos[id].x * xGap + (W - (L.leaves - 1) * xGap - padX * 2) / 2;
    const py = id => padTop + L.pos[id].depth * yGap;

    let s = `<svg class="tree-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${UI.esc(tree.sentence || tree.title)}">`;
    tree.edges.forEach(([p, c]) => {
      const x1 = px(p), y1 = py(p) + 16, x2 = px(c), y2 = py(c) - 14;
      const my = (y1 + y2) / 2;
      s += `<path class="tedge" d="M${x1.toFixed(1)} ${y1.toFixed(1)} C${x1.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
    });
    tree.nodes.forEach(n => {
      const x = px(n.id), y = py(n.id);
      if (n.kind === 'trace') {
        s += `<g class="tree-node" data-id="${UI.esc(n.id)}"><text class="ttrace-label" x="${x}" y="${y + 5}" text-anchor="middle">${UI.esc(n.label)}</text><rect x="${x - 16}" y="${y - 15}" width="32" height="26" fill="transparent"/></g>`;
        return;
      }
      if (n.kind === 'w') {
        const w = words[n.id] || n.label;
        s += `<g class="tree-node" data-id="${UI.esc(n.id)}"><text class="tword-label" x="${x}" y="${y + 5}" text-anchor="middle">${UI.esc(w)}</text><rect x="${x - Math.max(30, w.length * 4.6)}" y="${y - 18}" width="${Math.max(60, w.length * 9.2)}" height="30" fill="transparent"/></g>`;
        return;
      }
      if (n.kind === 'supp') {
        const w = Math.max(120, n.label.length * 7.6 + 22);
        s += `<g class="tree-node" data-id="${UI.esc(n.id)}"><rect x="${x - w / 2}" y="${y - 17}" width="${w}" height="34" rx="9" fill="var(--warn-soft)" stroke="var(--warn)" stroke-width="1.6" stroke-dasharray="5 4"/><text class="tnode-label" x="${x}" y="${y + 4}" text-anchor="middle" style="font-size:11.5px">${UI.esc(n.label)}</text></g>`;
        return;
      }
      const w = Math.max(34, n.label.length * 9 + 18);
      s += `<g class="tree-node" data-id="${UI.esc(n.id)}"><rect x="${x - w / 2}" y="${y - 15}" width="${w}" height="28" rx="8" fill="var(--brand-soft)" stroke="var(--line)" stroke-width="1.2"/><text class="tnode-label" x="${x}" y="${y + 5}" text-anchor="middle">${UI.esc(n.label)}</text></g>`;
    });
    s += '</svg>';
    return { svg: s, L };
  }

  /* ============================================================
     マジ講義 ① 概念ミニ講義
     ============================================================ */
  function renderConceptLecture(host) {
    const i = Math.max(0, Math.min(D.cards.length - 1, state.cardIdx));
    const c = D.cards[i];
    const g = (SG.cards && SG.cards[c.id]) || {};
    host.innerHTML = `<div class="concept-lecture">
      <div class="concept-nav" role="tablist" aria-label="概念を選ぶ">
        ${D.cards.map((x, xi) => `<button class="${xi === i ? 'on' : ''}" type="button" data-ci="${xi}">${xi + 1}. ${UI.esc(x.title.split('（')[0])}</button>`).join('')}
      </div>

      <div class="cl-hero">
        <div class="cl-en">${i + 1} / ${D.cards.length} ・ ${UI.esc(c.en)}</div>
        <h2>${UI.esc(c.title)}</h2>
        ${g.subtitle ? `<div class="cl-sub">${UI.esc(g.subtitle)}</div>` : ''}
        ${g.hook ? `<div class="cl-hook"><b>たとえると：</b>${UI.esc(g.hook)}</div>` : ''}
      </div>

      <div class="cl-section">
        <div class="cl-sec-title"><span class="num">1</span>なぜこの概念が生まれたか</div>
        <div class="lecture-block"><p class="cl-why">${UI.esc(g.why || c.idea)}</p></div>
      </div>

      <div class="cl-section">
        <div class="cl-sec-title"><span class="num">2</span>具体例と非文 * の対比</div>
        <div class="cl-exs">
          ${(g.examples || []).map(ex => `<div class="cl-ex ${ex.ok ? 'ok' : 'ng'}">
            <span class="mark" aria-hidden="true">${ex.ok ? '○' : '×'}</span>
            <div>
              <div class="ce-en">${UI.esc(ex.en)}</div>
              <div class="ce-ja">${UI.esc(ex.ja)}</div>
              ${ex.note ? `<div class="ce-note">💡 ${UI.esc(ex.note)}</div>` : ''}
            </div>
          </div>`).join('')}
        </div>
        <div class="cl-block" style="margin-top:var(--sp-3)">
          <div class="cb-t">📌 テキストの代表例</div>
          <div class="cb-b"><b>${UI.esc(c.ex_en)}</b><br>${UI.esc(c.ex_ja)}<br><span class="muted">💡 直感：${UI.esc(c.intuition)}</span></div>
        </div>
      </div>

      <div class="cl-section">
        <div class="cl-sec-title"><span class="num">3</span>構造・ルールの丁寧な解説</div>
        <div class="cl-blocks">
          ${(g.structure || []).map(b => `<div class="cl-block"><div class="cb-t">${UI.esc(b.t)}</div><div class="cb-b">${UI.esc(b.body)}</div></div>`).join('')}
          ${!(g.structure && g.structure.length) ? `<div class="cl-block"><div class="cb-b">${UI.esc(c.idea)}</div></div>` : ''}
        </div>
        ${(SG.glossary || []).filter(x => (x.see || []).includes(c.id)).length ? `<div class="term-links">
          <span class="small muted" style="width:100%;margin-top:var(--sp-3)">📚 この講義の重要用語（押すと用語集へ）</span>
          ${(SG.glossary || []).filter(x => (x.see || []).includes(c.id)).map(x => `<button class="chip" type="button" data-gloss="${UI.esc(x.term)}">${UI.esc(x.term)}</button>`).join('')}
        </div>` : ''}
      </div>

      <div class="cl-section">
        <div class="cl-sec-title"><span class="num">4</span>学校英文法・『ビジュアル英文解釈』とのつながり</div>
        <div class="cl-school">${UI.esc(g.school || '')}</div>
      </div>

      <div class="cl-section">
        <div class="cl-sec-title"><span class="num">5</span>よくある誤解</div>
        <div class="cl-mis">
          ${(g.misconceptions || []).map(m => `<div class="cl-mis-item"><div class="q">${UI.esc(m.q)}</div><div class="a">${UI.esc(m.a)}</div></div>`).join('') || '<div class="empty">この項目の誤解メモはありません。</div>'}
        </div>
      </div>

      <div class="cl-section">
        <div class="cl-sec-title"><span class="num">6</span>確認ミニ問</div>
        <div class="mini-check-card">
          <div class="q">${UI.esc(c.check.q)}</div>
          <div class="choices">
            ${c.check.choices.map((ch, ci) => `<button class="choice" data-ki="${ci}" type="button"><span class="k" aria-hidden="true">${'ABCD'[ci]}</span><span>${UI.esc(ch)}</span></button>`).join('')}
          </div>
          <div class="mt8" id="mcExp"></div>
        </div>
      </div>

      <div class="concept-pager">
        <button class="btn" type="button" id="clPrev" ${i === 0 ? 'disabled' : ''}>← 前の概念</button>
        <button class="btn primary" type="button" id="clNext" ${i === D.cards.length - 1 ? 'disabled' : ''}>次の概念 →</button>
      </div>
    </div>`;

    host.querySelectorAll('[data-ci]').forEach(b => b.addEventListener('click', () => { state.cardIdx = +b.dataset.ci; renderConceptLecture(host); }));
    host.querySelectorAll('[data-gloss]').forEach(b => b.addEventListener('click', () => {
      state.lecSub = 'glossary'; state.glossQ = b.dataset.gloss; state.glossTag = 'all';
      const outer = document.getElementById('synBody');
      if (outer) renderLecture(outer);
      try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    }));
    const prev = UI.qs('#clPrev', host), next = UI.qs('#clNext', host);
    if (prev) prev.addEventListener('click', () => { state.cardIdx = Math.max(0, i - 1); renderConceptLecture(host); });
    if (next) next.addEventListener('click', () => { state.cardIdx = Math.min(D.cards.length - 1, i + 1); renderConceptLecture(host); });

    const card = host.querySelector('.mini-check-card');
    card.querySelectorAll('.choice').forEach(btn => btn.addEventListener('click', () => {
      const k = +btn.dataset.ki;
      card.querySelectorAll('.choice').forEach(b => { b.disabled = true; const bk = +b.dataset.ki; if (bk === c.check.answer) b.classList.add('correct'); else if (b === btn && k !== c.check.answer) b.classList.add('wrong'); else b.classList.add('dim'); });
      const ok = k === c.check.answer;
      UI.qs('#mcExp', card).innerHTML = `<div class="explain-card ${ok ? 'good' : 'bad'}"><div class="ec-head">${ok ? '✅ 正解！' : '❌ ざんねん…'}</div><div class="ec-body">${UI.esc(c.check.explain)}</div></div>`;
      APP.recordAnswer('syntax', 'card-' + c.id, ok);
    }));
  }

  /* ============================================================
     マジ講義 ② 樹形図ビューア
     ============================================================ */
  function renderTreeView(host) {
    const tr = D.trees[state.treeIdx];
    const variantTree = tr.variants ? tr.variants[state.variant] : null;
    const cur = variantTree || tr;
    const { svg } = svgFor(cur);
    const tg = (SG.trees && SG.trees[tr.id]) || {};
    const tgCur = variantTree && tg.variants ? tg.variants[state.variant] : tg;

    host.innerHTML = `
      <div class="chips mb12" id="treeChips">${D.trees.map((t, i) => `<button class="chip ${i === state.treeIdx ? 'active' : ''}" data-ti="${i}" type="button">${UI.esc(t.title.split('（')[0])}</button>`).join('')}</div>
      <div class="card">
        <div style="display:flex;justify-content:space-between;gap:var(--sp-3);flex-wrap:wrap;align-items:flex-start">
          <div>
            <h2 style="font-size:19px">${UI.esc(tr.title)}</h2>
            <p class="soft mt8" style="font-size:15.5px"><b>${UI.esc(cur.sentence || tr.sentence)}</b></p>
            ${variantTree ? `<p class="small" style="color:var(--brand-600);font-weight:800">${UI.esc(variantTree.gloss)}</p>` : ''}
          </div>
          ${tr.variants ? `<div class="seg" id="varSeg">${tr.variants.map((v, i) => `<button data-vi="${i}" class="${i === state.variant ? 'active' : ''}" type="button">${i === 0 ? '構造① 道具の読み' : '構造② 所有の読み'}</button>`).join('')}</div>` : ''}
        </div>
        <p class="small soft mt8" style="line-height:1.8">${UI.esc(cur.note || tr.note)}</p>
        <div class="tree-wrap mt12" id="treeWrap">${svg}</div>
        <div class="legend">
          <span><i style="background:var(--brand-soft);border-color:var(--line)"></i>句（XP / X′）</span>
          <span>語（主要部・指定部など）</span>
          <span><em class="l-tr">tᵢ</em> 痕跡（移動元）</span>
          <span><i class="l-supp"></i>補足節（CGEL supplement）</span>
          <span class="muted">← 節点をタップすると役割が出ます</span>
        </div>
        <div class="info-panel" id="nodeInfo"><span class="t">節点をタップ</span><br>各節点の名前と統語論的な役割（主要部・指定部・補部・付加詞・痕跡など）を表示します。</div>
      </div>

      ${tgCur ? `<div class="tree-guide">
        <h3>🌟 この樹形図の見どころ</h3>
        <p class="tg-lead">${UI.esc(tgCur.point || tg.point || '')}</p>
        <div class="tg-hint">下のボタンを押すと、その節点が光って説明が出ます 👇</div>
        <div class="tg-points">
          ${(tgCur.points || tg.points || []).map(pt => `<button class="tg-point" type="button" data-picknode="${UI.esc(pt.node)}"><span class="tg-node">${UI.esc(pt.node)}</span><span>${UI.esc(pt.t)}</span></button>`).join('')}
        </div>
      </div>` : ''}`;

    host.querySelectorAll('#treeChips .chip').forEach(b => b.addEventListener('click', () => { state.treeIdx = +b.dataset.ti; state.variant = 0; renderTreeView(host); }));
    const vs = UI.qs('#varSeg', host);
    if (vs) vs.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { state.variant = +b.dataset.vi; renderTreeView(host); }));
    const info = UI.qs('#nodeInfo', host);

    function selectNode(id, scroll) {
      const n = cur.nodes.find(x => x.id === id);
      if (!n) return;
      const wd = (cur.words && cur.words[id]) || null;
      host.querySelectorAll('.tree-node').forEach(x => x.classList.toggle('sel', x.dataset.id === id));
      info.innerHTML = `<span class="t">${UI.esc(wd || n.label)}${wd && wd !== n.label ? ` <span class="muted" style="font-weight:600">（${UI.esc(n.label)}）</span>` : ''}</span><br>${UI.esc(n.info || '—')}`;
      if (scroll) info.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    host.querySelectorAll('.tree-node').forEach(g => g.addEventListener('click', () => selectNode(g.dataset.id, false)));
    host.querySelectorAll('[data-picknode]').forEach(b => b.addEventListener('click', () => selectNode(b.dataset.picknode, true)));
  }

  /* ============================================================
     マジ講義 ③ 用語集
     ============================================================ */
  const TAG_LABELS = [
    ['all', 'すべて'],
    ['c1', '① 構成素'], ['c2', '② Xバー'], ['c3', '③ θ役割'], ['c4', '④ 束縛'], ['c5', '⑤ 移動'], ['c6', '⑥ 曖昧性'], ['c7', '⑦ 文法の見方']
  ];
  function glossaryFiltered() {
    const q = state.glossQ.trim().toLowerCase();
    return (SG.glossary || []).filter(it => {
      if (state.glossTag !== 'all' && !(it.see || []).includes(state.glossTag)) return false;
      if (!q) return true;
      return ((it.term || '') + ' ' + (it.yomi || '') + ' ' + (it.en || '') + ' ' + (it.body || '')).toLowerCase().includes(q);
    });
  }
  function renderGlossary(host) {
    // 検索<input>は静的部分に1回だけ描き、件数と用語リスト(#glossList)だけを差し替える
    host.innerHTML = `<div class="lecture">
      <div class="guide-hero" style="padding:var(--sp-4) var(--sp-5)">
        <div class="gh-kicker">📚 用語集 GLOSSARY</div>
        <h2 style="font-size:20px">分からない言葉に出会ったらここへ</h2>
        <p class="tagline" style="font-size:14px">${(SG.glossary || []).length}語。読み方（よみ）と短い説明つき。検索して、関連するミニ講義へ飛べます。</p>
      </div>
      <div class="glossary-search"><input type="search" id="glossQ" placeholder="用語を検索（例：c統御、痕跡、theta、補部…）" value="${UI.esc(state.glossQ)}" aria-label="用語を検索" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div>
      <div class="glossary-tags">${TAG_LABELS.map(([k, l]) => `<button class="chip ${state.glossTag === k ? 'active' : ''}" type="button" data-gtag="${k}">${l}</button>`).join('')}</div>
      <div class="small muted mb12" id="glossCount"></div>
      <div class="glossary-list" id="glossList"></div>
    </div>`;
    const listEl = UI.qs('#glossList', host);
    const countEl = UI.qs('#glossCount', host);
    const paintList = () => {
      const list = glossaryFiltered();
      countEl.textContent = `${list.length} 語`;
      listEl.innerHTML = list.map(it => `<div class="gloss-item">
          <div class="gt"><b>${UI.esc(it.term)}</b>${it.yomi ? `<span class="gy">（${UI.esc(it.yomi)}）</span>` : ''}${it.en ? `<span class="gen">${UI.esc(it.en)}</span>` : ''}</div>
          <div class="gb">${UI.esc(it.body)}</div>
          ${it.see && it.see.length ? `<div class="gsee">${it.see.map(cid => { const idx = D.cards.findIndex(c => c.id === cid); if (idx < 0) return ''; return `<button type="button" data-seecard="${idx}">📖 ミニ講義「${idx + 1}. ${UI.esc(D.cards[idx].title.split('（')[0])}」を読む →</button>`; }).join('')}</div>` : ''}
        </div>`).join('') || '<div class="empty">見つかりませんでした。</div>';
      listEl.querySelectorAll('[data-seecard]').forEach(b => b.addEventListener('click', () => { state.lecSub = 'cards'; state.cardIdx = +b.dataset.seecard; renderLecture(UI.qs('#synBody')); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
    };
    paintList();
    // IME未確定中は描画スキップ・確定時に1回だけ描画（input自体は再生成しない）
    UI.bindSearchInput(UI.qs('#glossQ', host), (v) => { state.glossQ = v; paintList(); });
    host.querySelectorAll('[data-gtag]').forEach(b => b.addEventListener('click', () => {
      state.glossTag = b.dataset.gtag;
      host.querySelectorAll('[data-gtag]').forEach(x => x.classList.toggle('active', x === b));
      paintList();
    }));
  }

  /* ============================================================
     マジ講義タブ（サブ切替）
     ============================================================ */
  function renderLecture(host) {
    host.innerHTML = `
      <div class="sub-seg" id="lecSubSeg" role="tablist" aria-label="マジ講義の種類">
        <button type="button" data-sub="cards" class="${state.lecSub === 'cards' ? 'on' : ''}">🧠 概念ミニ講義</button>
        <button type="button" data-sub="tree" class="${state.lecSub === 'tree' ? 'on' : ''}">🌳 樹形図ビューア</button>
        <button type="button" data-sub="glossary" class="${state.lecSub === 'glossary' ? 'on' : ''}">📚 用語集</button>
      </div>
      <div id="lecBody"></div>`;
    host.querySelectorAll('#lecSubSeg button').forEach(b => b.addEventListener('click', () => { state.lecSub = b.dataset.sub; renderLecture(host); }));
    const body = UI.qs('#lecBody', host);
    if (state.lecSub === 'cards') renderConceptLecture(body);
    else if (state.lecSub === 'tree') renderTreeView(body);
    else renderGlossary(body);
  }

  /* ============================================================
     クイズタブ
     ============================================================ */
  function allQuizItems() {
    const out = [];
    D.quiz.forEach((q, i) => out.push({
      key: 'q' + i, prompt: UI.esc(q.q), sub: '統語論ミニクイズ',
      choices: q.choices.map(UI.esc), answer: q.a, explain: UI.esc(q.ex)
    }));
    D.cards.forEach(c => out.push({
      key: 'card-' + c.id, prompt: UI.esc(c.check.q), sub: `確認ミニ問 ・ ${UI.esc(c.title)}`,
      choices: c.check.choices.map(UI.esc), answer: c.check.answer, explain: UI.esc(c.check.explain)
    }));
    return out;
  }
  function scopedItems() {
    if (state.quizScope === 'card') return allQuizItems().filter(q => q.key.startsWith('card-'));
    if (state.quizScope === 'all') return allQuizItems();
    return allQuizItems().filter(q => q.key.startsWith('q'));
  }
  function filteredScopedItems() {
    const base = scopedItems();
    if (state.filter && state.filter !== 'all') return base.filter(q => UI.filterMatch('syntax', q.key, state.filter));
    return base;
  }

  function renderQuizTab(host, main) {
    const qItems = allQuizItems().filter(q => q.key.startsWith('q'));
    const cItems = allQuizItems().filter(q => q.key.startsWith('card-'));
    const baseItems = scopedItems();
    const counts = UI.filterCounts('syntax', baseItems.map(q => q.key));
    const pool = filteredScopedItems();
    const poolN = pool.length;
    const cnt = UI.resolveCount(poolN, state.quizCount);
    host.innerHTML = `<div class="quiz-setup">
      <div class="lecture-block">
        <div class="setup-block">
          <div class="setup-label">📏 出題する問題</div>
          <div class="chips" id="sScopeChips">
            <button class="chip ${state.quizScope === 'quiz' ? 'active' : ''}" data-scope="quiz" type="button">ミニクイズ（${qItems.length}問）</button>
            <button class="chip ${state.quizScope === 'card' ? 'active' : ''}" data-scope="card" type="button">確認ミニ問（${cItems.length}問）</button>
            <button class="chip ${state.quizScope === 'all' ? 'active' : ''}" data-scope="all" type="button">ぜんぶ（${qItems.length + cItems.length}問）</button>
          </div>
        </div>
        <div class="setup-block">
          <div class="setup-label">🎯 出題対象</div>
          <div class="chips" id="sFilterChips">${UI.filterChipsHtml('syntax', state.filter, 'qfilter', counts)}</div>
          <div class="fl-hint">${UI.filterHintHtml('syntax')}</div>
        </div>
        <div class="setup-block">
          <div class="setup-label">🔢 問題数</div>
          <div class="chips" id="sCountChips">${UI.countChipsHtml(state.quizCount, 'qcount', [5, 10, 14])}</div>
        </div>
        <div class="setup-summary">
          <div class="ss-text">対象 <b>${poolN}</b> 問 ・ 出題 <b>${cnt}</b> 問（毎回ランダム）</div>
          <div class="btn-row">
            <button class="btn big" id="sGuideBtn" type="button">📖 マジ講義を読む</button>
            <button class="btn primary big" id="sStart" type="button" ${poolN ? '' : 'disabled'}>クイズ開始 →</button>
          </div>
        </div>
        ${UI.filterEmptyNote(poolN)}
      </div>
    </div><div id="synStage"></div>`;
    const setup = UI.qs('.quiz-setup', host);
    const stage = UI.qs('#synStage', host);
    host.querySelectorAll('[data-scope]').forEach(b => b.addEventListener('click', () => { state.quizScope = b.dataset.scope; renderQuizTab(host, main); }));
    host.querySelectorAll('[data-qfilter]').forEach(b => b.addEventListener('click', () => { state.filter = b.dataset.qfilter; renderQuizTab(host, main); }));
    host.querySelectorAll('[data-qcount]').forEach(b => b.addEventListener('click', () => { state.quizCount = b.dataset.qcount === 'all' ? 'all' : Number(b.dataset.qcount); renderQuizTab(host, main); }));
    UI.qs('#sGuideBtn', host).addEventListener('click', () => { state.tab = 'lecture'; render(main); });
    UI.qs('#sStart', host).addEventListener('click', () => {
      const pool = filteredScopedItems();
      if (!pool.length) { UI.toast('該当する問題はまだありません'); return; }
      const n = UI.resolveCount(pool.length, state.quizCount);
      const qs = UI.shuffle(pool).slice(0, n);
      main.classList.add('in-quiz'); setup.classList.add('hidden'); try { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
      UI.runQuiz(stage, { subject: 'syntax', title: '統語論ミニクイズ', questions: qs, onExit: () => { main.classList.remove('in-quiz'); stage.innerHTML = ''; renderQuizTab(host, main); } });
    });
  }

  function renderReviewQuiz(host, main) {
    const keys = new Set(APP.wrongList('syntax').map(w => w.key));
    const qs = allQuizItems().filter(q => keys.has(String(q.key)));
    host.innerHTML = '<div id="synStage"></div>';
    const stage = UI.qs('#synStage', host);
    if (!qs.length) { host.innerHTML = '<div class="empty">苦手キューは空です。まずはクイズで5問解いてみよう。</div><div class="center mt16"><button class="btn primary" id="sToSetup">クイズ設定へ</button></div>'; UI.qs('#sToSetup', host).addEventListener('click', () => { state.tab = 'quiz'; render(main); }); return; }
    main.classList.add('in-quiz');
    UI.runQuiz(stage, { subject: 'syntax', title: '統語論 ・ 苦手復習', questions: UI.shuffle(qs), onExit: () => { main.classList.remove('in-quiz'); stage.innerHTML = ''; renderQuizTab(host, main); } });
  }

  /* ============================================================
     ルーター
     ============================================================ */
  function render(main, query) {
    const review = query && query.mode === 'review';
    if (query && query.tab) {
      const t = query.tab;
      if (t === 'quiz') state.tab = 'quiz';
      else if (t === 'lecture' || t === 'guide') state.tab = 'lecture';
      else if (t === 'tree' || t === 'glossary' || t === 'cards') { state.tab = 'lecture'; state.lecSub = t; }
    }
    if (review) state.tab = 'quiz';

    const modes = [
      { id: 'lecture', icon: '📖', label: 'マジ講義', sub: '超入門ミニ講義・樹形図・用語集' },
      { id: 'quiz', icon: '⚡', label: 'クイズ', sub: 'ミニクイズ・確認ミニ問' }
    ];
    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">SYNTAX LAB</div><h1>🌳 統語論・生成文法ラボ</h1><p>知識ゼロからでOK。<b>マジ講義</b>で「言葉のレゴブロック」を眺めて、<b>クイズ</b>で確認しよう。</p></div>
      </div>
      ${UI.modebar(modes, state.tab)}
      <div class="prog-slot">${UI.progressPanel('syntax')}</div>
      <div id="synBody"></div>`;
    const body = UI.qs('#synBody', main);
    UI.qsa('.mode-item', main).forEach(b => b.addEventListener('click', () => { state.tab = b.dataset.mode; render(main); }));
    if (state.tab === 'lecture') renderLecture(body);
    else if (review) renderReviewQuiz(body, main);
    else renderQuizTab(body, main);
  }

  /* ---------- 達成率プロバイダ（ミニクイズ14問＋確認ミニ問7問、1回正解で達成） ---------- */
  APP.registerProgress('syntax', function () {
    const qKeys = D.quiz.map((q, i) => 'q' + i);
    const cKeys = D.cards.map(c => 'card-' + c.id);
    const sections = [
      { id: 'quiz', label: 'ミニクイズ', keys: qKeys },
      { id: 'card', label: '確認ミニ問', keys: cKeys }
    ];
    return APP.buildProgress('syntax', qKeys.concat(cKeys), sections, { unit: '問' });
  });

  window.renderSyntax = render;
})();
