/* ============================================================
   syntax.js — 統語論・生成文法ラボ
   ============================================================ */
(function () {
  'use strict';

  const D = window.SYNTAX_DATA;
  const state = { tab: 'tree', treeIdx: 0, variant: 0, cardIdx: null };

  /* ---------- 樹形図レイアウト ---------- */
  function layout(nodes, edges, words) {
    const byId = {}; nodes.forEach(n => byId[n.id] = n);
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
    return { pos, leaves: leaf, maxDepth, byId, children };
  }

  function svgFor(tree) {
    const words = tree.words || {};
    const L = layout(tree.nodes, tree.edges, words);
    const xGap = 96, yGap = 82, padX = 46, padTop = 26, padBottom = 20;
    const W = Math.max(560, L.leaves * xGap + padX * 2);
    const H = (L.maxDepth + 1) * yGap + padTop + padBottom + 22;
    const px = id => padX + L.pos[id].x * xGap + (W - (L.leaves - 1) * xGap - padX * 2) / 2;
    const py = id => padTop + L.pos[id].depth * yGap;

    let s = `<svg class="tree-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${UI.esc(tree.sentence || tree.title)}">`;
    // edges
    tree.edges.forEach(([p, c]) => {
      const x1 = px(p), y1 = py(p) + 16, x2 = px(c), y2 = py(c) - 14;
      const my = (y1 + y2) / 2;
      s += `<path class="tedge" d="M${x1.toFixed(1)} ${y1.toFixed(1)} C${x1.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
    });
    // nodes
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
      // phrase
      const w = Math.max(34, n.label.length * 9 + 18);
      s += `<g class="tree-node" data-id="${UI.esc(n.id)}"><rect x="${x - w / 2}" y="${y - 15}" width="${w}" height="28" rx="8" fill="var(--brand-soft)" stroke="var(--line)" stroke-width="1.2"/><text class="tnode-label" x="${x}" y="${y + 5}" text-anchor="middle">${UI.esc(n.label)}</text></g>`;
    });
    s += '</svg>';
    return { svg: s, L };
  }

  /* ---------- ビューア ---------- */
  function renderTreeTab(host) {
    const tr = D.trees[state.treeIdx];
    const variantTree = tr.variants ? tr.variants[state.variant] : null;
    const cur = variantTree || tr;
    const { svg } = svgFor(cur);
    host.innerHTML = `
      <div class="chips mb12" id="treeChips">${D.trees.map((t, i) => `<button class="chip ${i === state.treeIdx ? 'active' : ''}" data-ti="${i}" type="button">${UI.esc(t.title.split('（')[0])}</button>`).join('')}</div>
      <div class="card">
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start">
          <div>
            <h2 style="font-size:17px">${UI.esc(tr.title)}</h2>
            <p class="soft mt8" style="font-size:15px"><b>${UI.esc(cur.sentence || tr.sentence)}</b></p>
            ${variantTree ? `<p class="small" style="color:var(--brand);font-weight:700">${UI.esc(variantTree.gloss)}</p>` : ''}
          </div>
          ${tr.variants ? `<div class="seg" id="varSeg">${tr.variants.map((v, i) => `<button data-vi="${i}" class="${i === state.variant ? 'active' : ''}" type="button">${i === 0 ? '構造① 道具の読み' : '構造② 所有の読み'}</button>`).join('')}</div>` : ''}
        </div>
        <p class="small soft mt8">${UI.esc(cur.note || tr.note)}</p>
        <div class="tree-wrap mt12" id="treeWrap">${svg}</div>
        <div class="legend">
          <span><i style="background:var(--brand-soft);border-color:var(--line)"></i>句（XP / X′）</span>
          <span><i style="border:none;background:none"></i>語（主要部・指定部など）</span>
          <span><em class="l-tr">tᵢ</em> 痕跡（移動元）</span>
          <span><i class="l-supp"></i>補足節（CGEL supplement）</span>
          <span class="muted">← 節点をタップすると役割が出ます</span>
        </div>
        <div class="info-panel" id="nodeInfo"><span class="t">節点をタップ</span><br>各節点の名前と統語論的な役割（主要部・指定部・補部・付加詞・痕跡など）を表示します。</div>
      </div>`;
    host.querySelectorAll('#treeChips .chip').forEach(b => b.addEventListener('click', () => { state.treeIdx = +b.dataset.ti; state.variant = 0; renderTreeTab(host); }));
    const vs = UI.qs('#varSeg', host);
    if (vs) vs.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { state.variant = +b.dataset.vi; renderTreeTab(host); }));
    const info = UI.qs('#nodeInfo', host);
    host.querySelectorAll('.tree-node').forEach(g => g.addEventListener('click', () => {
      const id = g.dataset.id;
      const n = cur.nodes.find(x => x.id === id);
      if (!n) return;
      const wd = (cur.words && cur.words[id]) || null;
      host.querySelectorAll('.tree-node').forEach(x => x.classList.remove('sel'));
      g.classList.add('sel');
      info.innerHTML = `<span class="t">${UI.esc(wd || n.label)}${wd && wd !== n.label ? ` <span class="muted" style="font-weight:600">（${UI.esc(n.label)}）</span>` : ''}</span><br>${UI.esc(n.info || '—')}`;
    }));
  }

  /* ---------- 概念カード ---------- */
  function renderCardsTab(host) {
    host.innerHTML = `
      <div class="grid">
        ${D.cards.map((c, i) => `
        <div class="concept" data-ci="${i}">
          <div class="en">${UI.esc(c.en.toUpperCase())}</div>
          <h3>${i + 1}. ${UI.esc(c.title)}</h3>
          <div class="idea">${UI.esc(c.idea)}</div>
          <div class="ex"><div class="e">${UI.esc(c.ex_en)}</div><div class="j">${UI.esc(c.ex_ja)}</div></div>
          <div class="intu">💡 直感：${UI.esc(c.intuition)}</div>
          <div class="mini-check">
            <div class="q">✓ ${UI.esc(c.check.q)}</div>
            <div class="choices">
              ${c.check.choices.map((ch, ci) => `<button class="choice" data-ci="${i}" data-ki="${ci}" type="button"><span class="k">${'ABCD'[ci]}</span><span>${UI.esc(ch)}</span></button>`).join('')}
            </div>
            <div class="mt8" data-exp="${i}"></div>
          </div>
        </div>`).join('')}
      </div>`;
    host.querySelectorAll('.mini-check .choice').forEach(btn => btn.addEventListener('click', () => {
      const c = D.cards[+btn.dataset.ci]; const k = +btn.dataset.ki;
      const card = btn.closest('.concept');
      card.querySelectorAll('.mini-check .choice').forEach(b => { b.disabled = true; const bk = +b.dataset.ki; if (bk === c.check.answer) b.classList.add('correct'); if (b === btn && k !== c.check.answer) b.classList.add('wrong'); });
      const exp = card.querySelector(`[data-exp="${btn.dataset.ci}"]`);
      exp.innerHTML = `<div class="explain ${k === c.check.answer ? 'good' : 'bad'}"><b>${k === c.check.answer ? '正解！' : 'おしい…'}</b> ${UI.esc(c.check.explain)}</div>`;
      APP.recordAnswer('syntax', 'card-' + c.id, k === c.check.answer);
    }));
  }

  /* ---------- クイズ ---------- */
  function renderQuizTab(host) {
    const qs = D.quiz.map((q, i) => ({
      key: 'q' + i, prompt: UI.esc(q.q), sub: '統語論ミニクイズ',
      choices: q.choices.map(UI.esc), answer: q.a, explain: UI.esc(q.ex)
    }));
    UI.runQuiz(host, { subject: 'syntax', title: '統語論ミニクイズ', questions: UI.shuffle(qs), onExit: () => { state.tab = 'cards'; render(host.closest('main')); } });
  }

  function render(main, query) {
    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">SYNTAX LAB</div><h1>🌳 統語論・生成文法ラボ</h1><p>樹形図ビューア・コア概念7つ・ミニクイズ14問。英語の文が「どう組み立っているか」を眺めるおまけコーナー。</p></div>
      </div>
      <div class="seg mb16" id="synTabs">
        <button data-tab="tree" class="${state.tab === 'tree' ? 'active' : ''}">樹形図ビューア</button>
        <button data-tab="cards" class="${state.tab === 'cards' ? 'active' : ''}">コア概念カード</button>
        <button data-tab="quiz" class="${state.tab === 'quiz' ? 'active' : ''}">ミニクイズ</button>
      </div>
      <div id="synBody"></div>`;
    const body = UI.qs('#synBody', main);
    main.querySelectorAll('#synTabs button').forEach(b => b.addEventListener('click', () => { state.tab = b.dataset.tab; render(main); }));
    if (state.tab === 'tree') renderTreeTab(body);
    else if (state.tab === 'cards') renderCardsTab(body);
    else renderQuizTab(body);
  }

  window.renderSyntax = render;
})();
