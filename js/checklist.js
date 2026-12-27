/* ============================================================
   checklist.js — 試験・学習チェックリスト
   ============================================================ */
(function () {
  'use strict';

  const CATS = ['英語', '数学', '国語', '社会', '理科', '試験', 'その他'];

  function render(main) {
    const st = APP.state();
    const list = st.checklist;
    const done = list.filter(c => c.done).length;

    main.innerHTML = `
      <div class="page-head">
        <div><div class="kicker">CHECKLIST</div><h1>✅ 試験・学習チェックリスト</h1><p>やることを書いて、チェックして保存。データはこの端末に残ります。</p></div>
      </div>

      <div class="card mb16">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <span class="soft small">完了 ${done} / ${list.length}</span><span class="small muted">${list.length - done} 件のこり</span>
        </div>
        <div class="bar" style="background:var(--bg-soft);margin-top:8px"><i style="width:${list.length ? Math.round(done / list.length * 100) : 0}%;background:linear-gradient(90deg,var(--brand),var(--brand-2))"></i></div>
        <div class="controls mt16">
          <label class="field grow">やることを追加
            <input type="text" id="chkText" placeholder="例：英文解釈 第24問をやる">
          </label>
          <label class="field">カテゴリ
            <select id="chkCat">${CATS.map(c => `<option value="${c}">${c}</option>`).join('')}</select>
          </label>
          <button class="btn primary" id="chkAdd" type="button">追加</button>
        </div>
      </div>

      <div class="grid" id="chkList">
        ${CATS.map(cat => {
          const items = list.filter(c => c.cat === cat);
          if (!items.length) return '';
          return `<div class="card">
            <div class="sec-title" style="margin:0 0 8px"><h2>${UI.esc(cat)} <span class="small muted">${items.filter(i => i.done).length}/${items.length}</span></h2></div>
            <div class="list">
              ${items.map(c => `<div class="check-item ${c.done ? 'done' : ''}">
                <input type="checkbox" data-cid="${c.id}" ${c.done ? 'checked' : ''} aria-label="完了">
                <div class="txt"><span class="cat">${UI.esc(c.cat)}</span><span class="txt-body" contenteditable="true" data-edit="${c.id}">${UI.esc(c.text)}</span></div>
                <button class="del" data-del="${c.id}" title="削除" type="button">✕</button>
              </div>`).join('')}
            </div>
          </div>`;
        }).join('')}
      </div>`;

    const add = () => {
      const t = UI.qs('#chkText', main).value.trim();
      if (!t) { UI.toast('内容を入れてね'); return; }
      APP.addCheck(t, UI.qs('#chkCat', main).value);
      UI.toast('追加しました'); render(main);
    };
    UI.qs('#chkAdd', main).addEventListener('click', add);
    UI.qs('#chkText', main).addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
    UI.qsa('input[data-cid]', main).forEach(cb => cb.addEventListener('change', () => { APP.toggleCheck(cb.dataset.cid); render(main); }));
    UI.qsa('[data-del]', main).forEach(b => b.addEventListener('click', () => { if (confirm('この項目を削除しますか？')) { APP.removeCheck(b.dataset.del); render(main); } }));
    UI.qsa('[data-edit]', main).forEach(el => el.addEventListener('blur', () => {
      const v = el.textContent.trim(); if (v) APP.editCheck(el.dataset.edit, v);
    }));
  }

  window.renderChecklist = render;
})();
