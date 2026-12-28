/* ============================================================
   fx.js — クイズ演出（紙吹雪・星・波紋リング・コンボピル・MASTEREDトースト）
   ------------------------------------------------------------
   ・正解タップ位置から canvas パーティクル（紙吹雪／星／丸）と黄金の波紋が広がる
   ・コンボ数に応じて画面上部中央にピル型トースト（★ 4 COMBO! など）
   ・3回合格で習得した瞬間はゴールドの「★ MASTERED: WORD」＋豪華バースト
   ・演出モード切替（荘厳 / 通常 / オフ）は localStorage（esp_fx_v2）に保存
   ・prefers-reduced-motion のときはパーティクルを出さず安全に動作
   ============================================================ */
(function () {
  'use strict';

  const FKEY = 'esp_fx_v2';
  const MODES = ['rich', 'normal', 'off'];
  const LABEL = { rich: '✨ 荘厳', normal: '✨ 通常', off: '🎬 オフ' };
  let mode = 'rich';
  try {
    const saved = localStorage.getItem(FKEY);
    if (saved && MODES.indexOf(saved) >= 0) mode = saved;
  } catch (e) { /* ignore */ }

  let reduceMotion = false;
  try { reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { }

  let canvas = null, ctx = null, dpr = 1, W = 0, H = 0, raf = null, lastT = 0;
  const parts = [];
  const ripples = [];
  let pillTimer = null;

  function ensureCanvas() {
    if (canvas && document.body.contains(canvas)) return;
    canvas = document.getElementById('fxCanvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'fxCanvas';
      canvas.className = 'fx-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
    }
    ctx = canvas.getContext('2d');
    resize();
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  try { window.addEventListener('resize', resize); } catch (e) { }

  function ensurePill() {
    let p = document.getElementById('fxPill');
    if (!p) {
      p = document.createElement('div');
      p.id = 'fxPill';
      p.className = 'fx-pill';
      p.setAttribute('role', 'status');
      p.setAttribute('aria-live', 'polite');
      document.body.appendChild(p);
    }
    return p;
  }

  function showPill(kind, main, sub) {
    const p = ensurePill();
    p.className = 'fx-pill ' + kind;
    p.innerHTML = '<span class="fx-star" aria-hidden="true">★</span><span class="fx-pill-tx"><b></b>' + (sub ? '<small></small>' : '') + '</span>';
    p.querySelector('b').textContent = main;
    if (sub) p.querySelector('small').textContent = sub;
    p.classList.remove('show');
    void p.offsetWidth;
    p.classList.add('show');
    clearTimeout(pillTimer);
    pillTimer = setTimeout(() => p.classList.remove('show'), kind === 'mastered' ? 2400 : 1700);
  }

  function combo(n) {
    if (mode === 'off' || reduceMotion) return;
    if (!n || n < 3) return;
    let main, sub;
    if (n >= 15) { main = 'GODLIKE ' + n + ' COMBO!'; sub = '神域の連続正解'; }
    else if (n >= 10) { main = 'AMAZING ' + n + ' COMBO!'; sub = '絶好調！止まらない'; }
    else if (n >= 5) { main = n + ' COMBO FEVER!'; sub = '絶好調！止まらない'; }
    else { main = n + ' COMBO!'; sub = 'ナイス連続正解'; }
    showPill(n >= 10 ? 'fever' : 'combo', main, sub);
  }

  function mastered(word) {
    if (mode === 'off') return;
    showPill('mastered', 'MASTERED: ' + String(word || '').toUpperCase(), '3回合格 — 習得！');
  }

  function starPath(c, x, y, r, spikes) {
    c.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const rad = i % 2 === 0 ? r : r * 0.38;
      const a = i * Math.PI / spikes - Math.PI / 2;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
  }

  function burst(x, y, opts) {
    if (mode === 'off' || reduceMotion) return;
    const o = opts || {};
    try { ensureCanvas(); } catch (e) { return; }
    if (!ctx) return;
    const cx = (typeof x === 'number' && isFinite(x)) ? x : W / 2;
    const cy = (typeof y === 'number' && isFinite(y)) ? y : H * 0.4;
    let intensity = 1;
    if (o.combo >= 15) intensity = 1.5;
    else if (o.combo >= 10) intensity = 1.3;
    else if (o.combo >= 5) intensity = 1.15;
    if (o.mastered) intensity *= 2;
    if (mode === 'normal') intensity *= 0.6;
    const count = Math.round(44 * intensity);
    const colors = ['#fbbf24', '#f59e0b', '#14b8a6', '#38bdf8', '#f472b6', '#a855f7', '#22c55e', '#ef4444', '#fde047'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = (2.2 + Math.random() * 8.5) * (0.8 + intensity * 0.25);
      const kind = Math.random();
      const gold = !!o.mastered && Math.random() < 0.55;
      parts.push({
        x: cx + (Math.random() - 0.5) * 30,
        y: cy + (Math.random() - 0.5) * 30,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 1.5,
        g: 0.15 + Math.random() * 0.12,
        drag: 0.985,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.4,
        size: 4 + Math.random() * 8,
        color: gold ? (Math.random() < 0.5 ? '#fbbf24' : '#f59e0b') : colors[(Math.random() * colors.length) | 0],
        shape: kind < 0.36 ? 'rect' : kind < 0.72 ? 'star' : 'circle',
        life: 1,
        decay: 0.006 + Math.random() * 0.007
      });
    }
    if (parts.length > 420) parts.splice(0, parts.length - 420);
    ripples.push({ x: cx, y: cy, r: 10, maxR: (o.mastered ? 330 : 190) * (0.85 + Math.random() * 0.3), life: 1, w: o.mastered ? 7.5 : 4.5, gold: !!o.mastered });
    ripples.push({ x: cx, y: cy, r: 4, maxR: (o.mastered ? 240 : 130), life: 1, w: 3, gold: false });
    if (ripples.length > 12) ripples.splice(0, ripples.length - 12);
    if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); }
  }

  function frame(t) {
    if (!ctx) { raf = null; return; }
    const dt = Math.min(34, Math.max(8, t - lastT)) / 16.67;
    lastT = t;
    ctx.clearRect(0, 0, W, H);

    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += (rp.maxR - rp.r) * 0.085 * dt;
      rp.life -= 0.016 * dt;
      if (rp.life <= 0) { ripples.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, rp.life) * 0.9;
      ctx.strokeStyle = rp.gold ? '#f5b301' : '#fcd34d';
      ctx.lineWidth = rp.w;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, Math.max(1, rp.r), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vx *= Math.pow(p.drag, dt);
      p.vy = (p.vy + p.g) * 0.992;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.life -= p.decay * dt;
      if (p.life <= 0 || p.y > H + 40) { parts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      if (p.shape === 'rect') {
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
      } else if (p.shape === 'star') {
        ctx.rotate(p.rot * 0.5);
        starPath(ctx, 0, 0, p.size * 1.35, 4);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (parts.length || ripples.length) {
      raf = requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, W, H);
      raf = null;
    }
  }

  function burstAt(el, opts) {
    if (!el || !el.getBoundingClientRect) return;
    try {
      const r = el.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, opts);
    } catch (e) { /* ignore */ }
  }

  function clear() {
    parts.length = 0;
    ripples.length = 0;
    if (ctx) ctx.clearRect(0, 0, W, H);
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    const p = document.getElementById('fxPill');
    if (p) p.classList.remove('show');
  }

  function toggleHtml(extraClass) {
    return '<button type="button" class="fx-mode-btn ' + (extraClass || '') + '" data-fx-toggle aria-label="演出モード切替">' + LABEL[mode] + '</button>';
  }

  function applyMode(next) {
    mode = next;
    try { localStorage.setItem(FKEY, mode); } catch (e) { /* ignore */ }
    const btns = document.querySelectorAll('[data-fx-toggle]');
    for (let i = 0; i < btns.length; i++) btns[i].textContent = LABEL[mode];
    if (mode === 'off') clear();
    try { if (window.UI && UI.toast) UI.toast('演出モード：' + ({ rich: '荘厳', normal: '通常', off: 'オフ' })[mode]); } catch (e) { }
  }
  function cycle() {
    const next = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
    applyMode(next);
  }

  /* 演出モード切替ボタンは動的DOMでも動くようイベント委譲 */
  try {
    document.addEventListener('click', function (e) {
      const t = e.target && e.target.closest ? e.target.closest('[data-fx-toggle]') : null;
      if (t) { e.preventDefault(); cycle(); }
    });
  } catch (e) { }

  window.FX = {
    mode: function () { return mode; },
    setMode: applyMode,
    cycle: cycle,
    combo: combo,
    mastered: mastered,
    burst: burst,
    burstAt: burstAt,
    clear: clear,
    toggleHtml: toggleHtml,
    reduced: function () { return reduceMotion; }
  };
})();
