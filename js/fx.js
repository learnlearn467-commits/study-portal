/* ============================================================
   fx.js — クイズ演出（紙吹雪・星・波紋リング・コンボピル・MASTEREDトースト）
             ＋ ポルンガ風ド派手効果音（Web Audio API シンセサイザー）
   ------------------------------------------------------------
   ・正解タップ位置から canvas パーティクル（紙吹雪／星／丸）と黄金の波紋が広がる
   ・コンボ数に応じて画面上部中央にピル型トースト（★ 4 COMBO! など）
   ・3回合格で習得した瞬間はゴールドの「★ MASTERED: WORD」＋豪華バースト
   ・演出モード切替（荘厳 / 通常 / オフ）は localStorage（esp_fx_v2）に保存
     効果音も演出モードと連動（荘厳＝フル編成／通常＝シンプル／オフ＝無音）
   ・prefers-reduced-motion のときはパーティクルを出さず安全に動作
   ・効果音は外部音声ファイル不要の Web Audio API シンセ。
     マスター GainNode → DynamicsCompressorNode で音割れを防止し、
     ディレイ＋ローパスの簡易リバーブで余韻を付ける。
     iOS Safari 向けに初回タップ／タッチ／キー入力で AudioContext.resume() する。
     効果音の ON/OFF は localStorage（esp_sfx_v1）に保存。
   ============================================================ */
(function () {
  'use strict';

  const FKEY = 'esp_fx_v2';
  const SKEY = 'esp_sfx_v1';
  const MODES = ['rich', 'normal', 'off'];
  const LABEL = { rich: '✨ 荘厳', normal: '✨ 通常', off: '🎬 オフ' };
  let mode = 'rich';
  try {
    const saved = localStorage.getItem(FKEY);
    if (saved && MODES.indexOf(saved) >= 0) mode = saved;
  } catch (e) { /* ignore */ }

  let sfxOn = true;
  try { if (localStorage.getItem(SKEY) === '0') sfxOn = false; } catch (e) { /* ignore */ }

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

  /* ============================================================
     効果音エンジン（Web Audio API シンセサイザー）
     ============================================================ */
  let actx = null, master = null, comp = null, wetIn = null, noiseBuf = null;
  let unlocked = false;
  let activeVoices = 0;
  let sePlays = 0;

  function getCtx() {
    if (actx) return actx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      actx = new AC();
      master = actx.createGain();
      master.gain.value = 0.82;
      comp = actx.createDynamicsCompressor();
      try {
        comp.threshold.value = -20; comp.knee.value = 24; comp.ratio.value = 8;
        comp.attack.value = 0.003; comp.release.value = 0.25;
      } catch (e) { /* ignore */ }
      master.connect(comp);
      comp.connect(actx.destination);
      /* ディレイ＋ローパス＋フィードバックで簡易リバーブ（きらめきの余韻） */
      const delay = actx.createDelay(0.6);
      delay.delayTime.value = 0.14;
      const damp = actx.createBiquadFilter();
      damp.type = 'lowpass'; damp.frequency.value = 4200;
      const fb = actx.createGain(); fb.gain.value = 0.28;
      wetIn = actx.createGain(); wetIn.gain.value = 0.34;
      wetIn.connect(delay);
      delay.connect(damp); damp.connect(fb); fb.connect(delay);
      delay.connect(master);
      return actx;
    } catch (e) { actx = null; return null; }
  }

  function syncMasterGain() {
    if (!actx || !master) return;
    const target = (mode === 'off' || !sfxOn) ? 0.0001 : 0.82;
    try { master.gain.setTargetAtTime(target, actx.currentTime, 0.02); }
    catch (e) { try { master.gain.value = target; } catch (e2) { /* ignore */ } }
  }

  /* 初回タップ／タッチ／キー入力で AudioContext をアンロック（iOS Safari 対策） */
  function unlockAudio() {
    const ac = getCtx();
    if (!ac) return;
    try { if (ac.state === 'suspended') ac.resume(); } catch (e) { /* ignore */ }
    if (!unlocked) {
      try {
        const b = ac.createBuffer(1, 1, 22050);
        const src = ac.createBufferSource();
        src.buffer = b; src.connect(ac.destination); src.start(0);
        unlocked = true;
      } catch (e) { /* ignore */ }
    }
  }
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(function (ev) {
    try { document.addEventListener(ev, unlockAudio, { capture: true, passive: true }); }
    catch (e) { try { document.addEventListener(ev, unlockAudio, true); } catch (e2) { /* ignore */ } }
  });

  function canPlay() {
    return mode !== 'off' && sfxOn && !!(window.AudioContext || window.webkitAudioContext);
  }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function richOn() { return mode === 'rich'; }

  function registerVoice(osc, nodes) {
    activeVoices++;
    osc.onended = function () {
      activeVoices = Math.max(0, activeVoices - 1);
      for (let i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) { /* ignore */ } }
    };
  }

  /* 1音を鳴らす（ADSR風エンベロープ＋任意のローパススイープ＋ウェット送り） */
  function voice(o) {
    const ac = actx;
    if (!ac) return;
    const t0 = ac.currentTime + (o.at || 0);
    const dur = Math.max(0.025, o.dur || 0.2);
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = o.type || 'sine';
    const f0 = Math.max(20, o.freq);
    osc.frequency.setValueAtTime(f0, t0);
    if (o.to) { try { osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + dur); } catch (e) { /* ignore */ } }
    if (o.detune) { try { osc.detune.setValueAtTime(o.detune, t0); } catch (e) { /* ignore */ } }

    const peak = Math.max(0.0002, o.vol == null ? 0.16 : o.vol);
    const attack = Math.min(dur * 0.45, o.attack == null ? 0.008 : o.attack);
    const release = Math.min(dur * 0.85, o.release == null ? dur * 0.55 : o.release);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.max(0.004, attack));
    if (o.sustain != null) {
      const sAt = Math.max(t0 + attack + 0.005, t0 + dur - release);
      try { g.gain.exponentialRampToValueAtTime(Math.max(0.0001, o.sustain), sAt); } catch (e) { /* ignore */ }
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    const nodes = [osc, g];
    let last = osc;
    if (o.filter) {
      const f = ac.createBiquadFilter();
      f.type = o.filter.type || 'lowpass';
      const from = o.filter.from || o.filter.freq || 1200;
      f.frequency.setValueAtTime(from, t0);
      if (o.filter.to) { try { f.frequency.exponentialRampToValueAtTime(o.filter.to, t0 + (o.filter.dur || dur)); } catch (e) { /* ignore */ } }
      if (o.filter.q != null) { try { f.Q.value = o.filter.q; } catch (e) { /* ignore */ } }
      last.connect(f); f.connect(g);
      nodes.push(f);
    } else {
      last.connect(g);
    }
    g.connect(master);

    const wetAmt = o.wet == null ? 0.35 : o.wet;
    if (wetAmt > 0 && wetIn) {
      const send = ac.createGain();
      send.gain.value = wetAmt;
      g.connect(send); send.connect(wetIn);
      nodes.push(send);
    }
    registerVoice(osc, nodes);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }

  /* MIDI番号で1音鳴らすラッパー */
  function chime(midi, at, dur, type, vol, wet, extra) {
    const o = Object.assign({ freq: mtof(midi), at: at, dur: dur, type: type, vol: vol, wet: wet }, extra || {});
    voice(o);
  }

  /* 鐘系FMベル（キャリア sine + モジュレータ sine） */
  function bell(midi, at, dur, vol, wet) {
    const ac = actx;
    if (!ac) return;
    const freq = mtof(midi);
    const t0 = ac.currentTime + (at || 0);
    const car = ac.createOscillator(), mod = ac.createOscillator();
    const modG = ac.createGain(), g = ac.createGain();
    car.type = 'sine'; mod.type = 'sine';
    car.frequency.setValueAtTime(freq, t0);
    mod.frequency.setValueAtTime(freq * 2.41, t0);
    try {
      modG.gain.setValueAtTime(Math.max(0.01, freq * 1.2), t0);
      modG.gain.exponentialRampToValueAtTime(0.001, t0 + Math.max(0.05, dur * 0.5));
    } catch (e) { /* ignore */ }
    mod.connect(modG); modG.connect(car.frequency);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol == null ? 0.09 : vol), t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.08, dur));
    car.connect(g); g.connect(master);
    const nodes = [car, mod, modG, g];
    const w = wet == null ? 0.5 : wet;
    if (w > 0 && wetIn) {
      const send = ac.createGain(); send.gain.value = w;
      g.connect(send); send.connect(wetIn);
      nodes.push(send);
    }
    registerVoice(car, nodes);
    car.start(t0); mod.start(t0);
    const end = t0 + Math.max(0.08, dur) + 0.06;
    car.stop(end); mod.stop(end);
  }

  function getNoise() {
    if (noiseBuf) return noiseBuf;
    const ac = getCtx(); if (!ac) return null;
    try {
      const len = Math.floor(ac.sampleRate * 0.7);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      let seed = 12345;
      for (let i = 0; i < len; i++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        d[i] = (seed / 0x7fffffff * 2 - 1) * (1 - i / len);
      }
    } catch (e) { noiseBuf = null; }
    return noiseBuf;
  }

  /* 高域のノイズ（シマー／スパークル感） */
  function shimmer(at, dur, vol, hpFreq, wet) {
    const ac = actx; if (!ac) return;
    const buf = getNoise(); if (!buf) return;
    const t0 = ac.currentTime + (at || 0);
    const d = Math.max(0.05, dur || 0.6);
    const src = ac.createBufferSource(); src.buffer = buf;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass';
    hp.frequency.setValueAtTime(hpFreq || 5200, t0);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol == null ? 0.045 : vol), t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    src.connect(hp); hp.connect(g); g.connect(master);
    const nodes = [src, hp, g];
    const w = wet == null ? 0.55 : wet;
    if (w > 0 && wetIn) {
      const send = ac.createGain(); send.gain.value = w;
      g.connect(send); send.connect(wetIn);
      nodes.push(send);
    }
    activeVoices++;
    src.onended = function () {
      activeVoices = Math.max(0, activeVoices - 1);
      for (let i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) { /* ignore */ } }
    };
    src.start(t0); src.stop(t0 + d + 0.05);
  }

  /* 高音キラキラ（短いベル／三角波ピングを散らす） */
  function sparkles(count, at, baseMidi, vol, wet) {
    const steps = [0, 7, 4, 12, 9, 16, 11, 19, 14, 24, 21, 28];
    for (let i = 0; i < count; i++) {
      const m = baseMidi + steps[i % steps.length];
      const t = (at || 0) + i * 0.034 + (i % 3) * 0.011;
      const v = Math.max(0.012, (vol || 0.04) * (1 - i * 0.03));
      chime(m, t, 0.15 + (i % 3) * 0.06, (i % 2) ? 'sine' : 'triangle', v, wet == null ? 0.6 : wet);
    }
  }

  /* シンセブラス風スウェル（ノコギリ波＋デチューン＋ローパス開閉） */
  function brassSwell(midis, at, dur, vol, wet) {
    const arr = midis || [];
    for (let i = 0; i < arr.length; i++) {
      const m = arr[i];
      const dets = [-6, 7];
      for (let j = 0; j < dets.length; j++) {
        voice({
          freq: mtof(m), at: (at || 0) + i * 0.01, dur: dur || 0.55, type: 'sawtooth',
          vol: (vol == null ? 0.045 : vol), detune: dets[j],
          attack: Math.min(0.18, (dur || 0.55) * 0.35),
          release: (dur || 0.55) * 0.55,
          wet: wet == null ? 0.42 : wet,
          filter: { type: 'lowpass', from: 420, to: 3800, dur: (dur || 0.55) * 0.7, q: 0.8 }
        });
      }
    }
  }

  /* ---------- 正解（通常 1〜2 combo）：明るい2〜3音キラキラチャイム ---------- */
  function seCorrect(comboN) {
    if (!canPlay()) return;
    const ac = getCtx(); if (!ac) return;
    unlockAudio();
    const n = Math.max(1, Number(comboN) || 1);
    sePlays++;
    if (n >= 15) return seGodlike();
    if (n >= 10) return seAmazing(n);
    if (n >= 5) return seFever(n);
    if (n >= 3) return seComboArp(n);
    const rich = richOn();
    const base = 84 + Math.min(1, n - 1) * 2; // C6 → D6
    if (rich) {
      chime(base, 0.00, 0.20, 'triangle', 0.15, 0.35);
      chime(base + 4, 0.055, 0.24, 'sine', 0.13, 0.45);
      chime(base + 7, 0.11, 0.34, 'sine', 0.13, 0.5);
      chime(base + 12, 0.11, 0.38, 'triangle', 0.055, 0.55);
      bell(base + 7, 0.10, 0.55, 0.065, 0.55);
      sparkles(3, 0.16, base + 12, 0.032, 0.6);
    } else {
      chime(base, 0.00, 0.14, 'triangle', 0.12, 0.22);
      chime(base + 7, 0.07, 0.24, 'sine', 0.105, 0.28);
    }
  }

  /* ---------- 3〜4 combo：上昇アルペジオ＋きらめき（コンボごとに全音ずつ上昇） ---------- */
  function seComboArp(comboN) {
    const rich = richOn();
    const tr = Math.min(6, (comboN - 3) * 2);
    const base = 72 + tr; // C5 + transpose
    const notes = rich ? [0, 4, 7, 12, 16] : [0, 4, 7, 12];
    for (let i = 0; i < notes.length; i++) {
      chime(base + notes[i], i * 0.055, i === notes.length - 1 ? 0.34 : 0.19,
        rich ? (i % 2 ? 'sine' : 'triangle') : 'triangle',
        rich ? 0.11 : 0.095, rich ? 0.42 : 0.22);
    }
    if (rich) {
      bell(base + 12, 0.19, 0.5, 0.055, 0.55);
      sparkles(5, 0.22, base + 19, 0.034, 0.6);
      shimmer(0.2, 0.4, 0.022, 6200, 0.6);
    } else {
      chime(base + 12, 0.19, 0.26, 'sine', 0.085, 0.25);
    }
  }

  /* ---------- 5〜9 combo（FEVER）：メジャー7th和音＋シンセブラス風スウェル＋きらめき ---------- */
  function seFever(comboN) {
    const rich = richOn();
    const tr = Math.min(4, comboN - 5);
    const root = 72 + tr; // C5+
    const chord = [0, 4, 7, 11]; // Cmaj7
    if (rich) {
      brassSwell([48 + tr, 55 + tr, 60 + tr, 64 + tr], 0.0, 0.62, 0.038, 0.4);
      for (let i = 0; i < chord.length; i++) {
        chime(root + chord[i], 0.045 + i * 0.012, 0.72, i === 3 ? 'sine' : 'triangle', 0.078, 0.52);
      }
      chime(root - 12, 0.04, 0.55, 'triangle', 0.065, 0.3);
      const arp = [0, 4, 7, 11, 12, 16];
      for (let i = 0; i < arp.length; i++) chime(root + 12 + arp[i], 0.05 + i * 0.042, 0.22, 'sine', 0.05, 0.55);
      bell(root + 19, 0.16, 0.75, 0.07, 0.6);
      sparkles(7, 0.24, root + 19, 0.036, 0.62);
      shimmer(0.22, 0.55, 0.04, 5600, 0.65);
    } else {
      for (let i = 0; i < chord.length; i++) chime(root + chord[i], 0.03 + i * 0.02, 0.45, 'triangle', 0.068, 0.28);
      const arp = [0, 4, 7, 12];
      for (let i = 0; i < arp.length; i++) chime(root + 12 + arp[i], 0.06 + i * 0.045, 0.2, 'sine', 0.06, 0.25);
      bell(root + 12, 0.2, 0.5, 0.055, 0.35);
    }
  }

  /* ---------- 10〜14 combo（AMAZING）：上昇ラン＋華やかな和音ヒット ---------- */
  function seAmazing(comboN) {
    const rich = richOn();
    const tr = Math.min(4, comboN - 10);
    const root = 72 + tr;
    if (rich) {
      const scale = [0, 2, 4, 5, 7, 9, 11, 12];
      for (let i = 0; i < scale.length; i++) {
        chime(root + scale[i], 0.02 + i * 0.042, 0.17, 'triangle', 0.072, 0.45);
      }
      const hitAt = 0.39;
      const chord = [0, 4, 7, 12, 14, 16];
      for (let i = 0; i < chord.length; i++) chime(root + 12 + chord[i], hitAt + i * 0.006, 0.6, i % 2 ? 'sine' : 'triangle', 0.062, 0.55);
      brassSwell([48 + tr, 55 + tr, 60 + tr, 67 + tr], hitAt, 0.72, 0.042, 0.45);
      chime(root - 12, hitAt, 0.7, 'triangle', 0.08, 0.35);
      bell(root + 24, hitAt + 0.02, 0.85, 0.075, 0.62);
      bell(root + 28, hitAt + 0.08, 0.65, 0.05, 0.65);
      sparkles(9, hitAt + 0.06, root + 24, 0.038, 0.65);
      shimmer(hitAt, 0.72, 0.05, 5200, 0.68);
    } else {
      const run = [0, 4, 7, 12, 16];
      for (let i = 0; i < run.length; i++) chime(root + run[i], 0.02 + i * 0.045, 0.17, 'triangle', 0.065, 0.25);
      const hitAt = 0.26;
      [0, 4, 7, 12].forEach(function (c, i) { chime(root + 12 + c, hitAt, 0.42, 'triangle', 0.065, 0.28); });
      bell(root + 24, hitAt + 0.02, 0.55, 0.06, 0.4);
    }
  }

  /* ---------- 15+ combo（GODLIKE）：壮麗なファンファーレ ---------- */
  function seGodlike() {
    const rich = richOn();
    if (rich) {
      /* 低音ルート */
      chime(36, 0.02, 1.05, 'triangle', 0.13, 0.3);
      chime(43, 0.02, 0.95, 'sawtooth', 0.045, 0.3, { filter: { type: 'lowpass', from: 180, to: 900, dur: 0.5 } });
      brassSwell([48, 55, 60], 0.0, 0.95, 0.04, 0.4);
      /* 輝かしい高音アルペジオ */
      const run = [72, 76, 79, 84, 88, 91, 96, 100, 103, 108];
      for (let i = 0; i < run.length; i++) {
        chime(run[i], 0.05 + i * 0.058, i === run.length - 1 ? 0.8 : 0.24, i % 2 ? 'sine' : 'triangle', 0.085, 0.55);
      }
      /* 和音ヒット＋余韻シマー */
      const hitAt = 0.68;
      [60, 64, 67, 72, 76, 79].forEach(function (m, i) {
        chime(m, hitAt + i * 0.008, 0.95, 'triangle', 0.065, 0.55);
      });
      brassSwell([36, 48, 55, 64, 67], hitAt, 1.0, 0.045, 0.5);
      bell(84, hitAt, 1.2, 0.085, 0.65);
      bell(91, hitAt + 0.06, 1.05, 0.065, 0.65);
      bell(96, hitAt + 0.12, 0.95, 0.05, 0.65);
      sparkles(12, hitAt + 0.1, 96, 0.04, 0.68);
      shimmer(hitAt, 1.15, 0.06, 4800, 0.72);
    } else {
      [72, 76, 79, 84, 88].forEach(function (m, i) { chime(m, 0.03 + i * 0.06, 0.28, 'triangle', 0.08, 0.3); });
      [84, 88, 91, 96].forEach(function (m) { chime(m, 0.36, 0.55, 'sine', 0.07, 0.35); });
      bell(88, 0.38, 0.7, 0.065, 0.45);
    }
  }

  /* ---------- 3回合格 MASTERED：キンッ→ジャラーン！黄金ファンファーレ ---------- */
  function seMastered() {
    if (!canPlay()) return;
    const ac = getCtx(); if (!ac) return;
    unlockAudio();
    sePlays++;
    const rich = richOn();
    /* キンッ（高域FMベル＋金属的な一撃） */
    if (rich) {
      bell(96, 0.0, 0.5, 0.15, 0.55);
      bell(103, 0.008, 0.3, 0.055, 0.5);
      chime(96, 0.0, 0.12, 'sine', 0.08, 0.35);
      shimmer(0.0, 0.16, 0.05, 7600, 0.5);
      /* ジャラーン（黄金の鐘アルペジオ＋ブラス＋高域スパークル） */
      const jAt = 0.2;
      const arp = [72, 76, 79, 84, 88, 91, 96, 100, 103];
      for (let i = 0; i < arp.length; i++) {
        const t = jAt + i * 0.032;
        bell(arp[i], t, 1.25 - i * 0.05, 0.075, 0.62);
        chime(arp[i], t, 0.5, i % 2 ? 'sine' : 'triangle', 0.055, 0.55);
      }
      brassSwell([48, 55, 60, 64, 67, 72], jAt, 1.15, 0.042, 0.5);
      chime(36, jAt, 1.15, 'triangle', 0.12, 0.35);
      bell(84, jAt + 0.3, 1.5, 0.08, 0.68);
      bell(91, jAt + 0.36, 1.35, 0.065, 0.68);
      sparkles(13, jAt + 0.2, 96, 0.042, 0.68);
      shimmer(jAt + 0.08, 1.35, 0.065, 5000, 0.72);
    } else {
      bell(91, 0.0, 0.35, 0.1, 0.35);
      const jAt = 0.16;
      [72, 76, 79, 84, 91].forEach(function (m, i) {
        bell(m, jAt + i * 0.045, 0.8, 0.065, 0.4);
        chime(m, jAt + i * 0.045, 0.3, 'triangle', 0.05, 0.35);
      });
    }
  }

  /* ---------- 不正解・分からない：軽快で凹みすぎない「ブブー／コツン」 ---------- */
  function seWrong(kind) {
    if (!canPlay()) return;
    const ac = getCtx(); if (!ac) return;
    unlockAudio();
    sePlays++;
    const rich = richOn();
    if (kind === 'dontknow') {
      /* コツン（木の軽い一撃） */
      voice({ freq: 520, to: 310, at: 0, dur: 0.12, type: 'sine', vol: rich ? 0.13 : 0.11, wet: 0.15, attack: 0.004, release: 0.1 });
      if (rich) voice({ freq: 260, to: 190, at: 0, dur: 0.07, type: 'triangle', vol: 0.06, wet: 0.08, attack: 0.003 });
      return;
    }
    /* ブブー（短く軽快な低めの2連音） */
    const v = rich ? 0.075 : 0.065;
    voice({ freq: 196, at: 0.0, dur: 0.085, type: 'square', vol: v, wet: 0.12, attack: 0.004, release: 0.05, filter: { type: 'lowpass', from: 900, to: 700, dur: 0.09, q: 0.8 } });
    voice({ freq: 174.6, at: 0.115, dur: 0.12, type: 'square', vol: v, wet: 0.12, attack: 0.004, release: 0.07, filter: { type: 'lowpass', from: 850, to: 620, dur: 0.12, q: 0.8 } });
    if (rich) voice({ freq: 98, at: 0.115, dur: 0.12, type: 'sine', vol: 0.06, wet: 0.08, attack: 0.004 });
  }

  /* ---------- セッション完了：正答率80%以上＝勝利ファンファーレ／100%＝さらに豪華 ---------- */
  function seComplete(pct) {
    if (!canPlay()) return;
    const ac = getCtx(); if (!ac) return;
    unlockAudio();
    sePlays++;
    const p = Math.max(0, Number(pct) || 0);
    const rich = richOn();
    if (p >= 100) {
      /* PERFECT：壮麗な100%ファンファーレ */
      if (rich) {
        chime(72, 0.0, 0.22, 'triangle', 0.09, 0.4);
        chime(76, 0.09, 0.22, 'triangle', 0.09, 0.4);
        chime(79, 0.18, 0.22, 'triangle', 0.09, 0.4);
        chime(84, 0.27, 0.3, 'triangle', 0.1, 0.45);
        brassSwell([48, 55, 60, 64], 0.0, 0.6, 0.038, 0.42);
        const hitAt = 0.42;
        const run = [72, 76, 79, 84, 88, 91, 96, 100, 103, 108];
        for (let i = 0; i < run.length; i++) chime(run[i], hitAt + i * 0.045, i === run.length - 1 ? 0.9 : 0.25, i % 2 ? 'sine' : 'triangle', 0.08, 0.55);
        const chordAt = 0.88;
        [60, 64, 67, 72, 76, 79, 84, 88].forEach(function (m, i) {
          bell(m, chordAt + i * 0.012, 1.5, 0.07, 0.65);
          chime(m, chordAt + i * 0.012, 0.95, 'triangle', 0.058, 0.55);
        });
        brassSwell([36, 48, 55, 64, 67, 72], chordAt, 1.35, 0.045, 0.5);
        chime(36, chordAt, 1.4, 'triangle', 0.13, 0.35);
        bell(96, chordAt + 0.15, 1.55, 0.075, 0.68);
        sparkles(14, chordAt + 0.12, 96, 0.042, 0.68);
        shimmer(chordAt, 1.45, 0.07, 4800, 0.72);
        shimmer(hitAt, 0.5, 0.045, 6200, 0.6);
      } else {
        [72, 76, 79, 84].forEach(function (m, i) { chime(m, i * 0.1, 0.25, 'triangle', 0.085, 0.3); });
        const hitAt = 0.45;
        [84, 88, 91, 96].forEach(function (m, i) { bell(m, hitAt + i * 0.02, 0.9, 0.065, 0.45); chime(m, hitAt, 0.6, 'triangle', 0.06, 0.35); });
        bell(84, hitAt, 0.95, 0.06, 0.45);
      }
    } else if (p >= 80) {
      /* 勝利ファンファーレ（タタタ・ターン） */
      if (rich) {
        chime(67, 0.0, 0.18, 'triangle', 0.09, 0.4);
        chime(71, 0.11, 0.18, 'triangle', 0.09, 0.4);
        chime(74, 0.22, 0.2, 'triangle', 0.095, 0.42);
        brassSwell([48, 55, 60], 0.0, 0.45, 0.036, 0.4);
        const hitAt = 0.37;
        [72, 76, 79, 84, 88].forEach(function (m, i) {
          chime(m, hitAt, 0.85, i % 2 ? 'sine' : 'triangle', 0.072, 0.55);
          bell(m + 12, hitAt + i * 0.015, 1.0, 0.055, 0.62);
        });
        brassSwell([48, 55, 60, 64, 67], hitAt, 0.95, 0.04, 0.48);
        chime(48, hitAt, 0.95, 'triangle', 0.09, 0.35);
        bell(91, hitAt + 0.04, 1.15, 0.065, 0.65);
        sparkles(9, hitAt + 0.08, 91, 0.036, 0.65);
        shimmer(hitAt, 1.0, 0.05, 5200, 0.68);
      } else {
        [67, 71, 74].forEach(function (m, i) { chime(m, i * 0.11, 0.17, 'triangle', 0.085, 0.25); });
        const hitAt = 0.36;
        [84, 88, 91].forEach(function (m) { chime(m, hitAt, 0.55, 'triangle', 0.07, 0.3); });
        bell(91, hitAt + 0.02, 0.65, 0.06, 0.4);
      }
    } else {
      /* 80%未満：やさしい完了チャイム */
      if (rich) {
        chime(76, 0.0, 0.35, 'triangle', 0.09, 0.4);
        chime(79, 0.12, 0.45, 'sine', 0.085, 0.45);
        bell(79, 0.12, 0.55, 0.045, 0.45);
      } else {
        chime(76, 0.0, 0.22, 'triangle', 0.075, 0.22);
        chime(79, 0.1, 0.28, 'sine', 0.07, 0.25);
      }
    }
  }

  /* ---------- 微細UI音（ボタンタップ等・控えめ） ---------- */
  function seUi() {
    if (!canPlay()) return;
    const ac = getCtx(); if (!ac) return;
    unlockAudio();
    sePlays++;
    if (richOn()) {
      voice({ freq: 1320, at: 0, dur: 0.055, type: 'sine', vol: 0.032, wet: 0.15, attack: 0.003, release: 0.045 });
      voice({ freq: 1980, at: 0.006, dur: 0.045, type: 'sine', vol: 0.018, wet: 0.15, attack: 0.003, release: 0.035 });
    } else {
      voice({ freq: 1200, at: 0, dur: 0.045, type: 'sine', vol: 0.025, wet: 0.1, attack: 0.003, release: 0.04 });
    }
  }

  function setSfx(on, silent) {
    sfxOn = !!on;
    try { localStorage.setItem(SKEY, sfxOn ? '1' : '0'); } catch (e) { /* ignore */ }
    syncMasterGain();
    const btns = document.querySelectorAll('[data-sfx-toggle]');
    for (let i = 0; i < btns.length; i++) btns[i].textContent = sfxOn ? '🔊 効果音 ON' : '🔇 効果音 OFF';
    if (!silent) { try { if (window.UI && UI.toast) UI.toast('効果音：' + (sfxOn ? 'ON' : 'OFF')); } catch (e) { } }
    return sfxOn;
  }
  function toggleSfx() { return setSfx(!sfxOn); }

  const se = {
    correct: seCorrect,
    wrong: seWrong,
    mastered: seMastered,
    complete: seComplete,
    ui: seUi,
    unlock: unlockAudio,
    enabled: function () { return sfxOn; },
    setEnabled: setSfx,
    toggle: toggleSfx,
    debug: function () {
      return {
        mode: mode, sfxOn: sfxOn, ctx: actx ? actx.state : 'none',
        plays: sePlays, activeVoices: activeVoices, unlocked: unlocked
      };
    }
  };

  /* ボタン／タップの微細UI音（控えめ・回答ボタン等は除く） */
  try {
    document.addEventListener('click', function (e) {
      const el = e.target && e.target.closest ? e.target.closest('button, .btn, .tab, .icon-btn, .pc-btn, .hero-btn-primary, .hero-btn-ghost, .mode-item, .bb-tab, .bb-bnav-item, .bb-btn') : null;
      if (!el) return;
      if (el.closest && el.closest('.choice, .bb-choice, .qn-dontknow, .bb-dontknow, [data-fx-toggle], [data-sfx-toggle], [data-logout], .rk-emoji-chip')) return;
      seUi();
    }, true);
  } catch (e) { /* ignore */ }

  function applyMode(next) {
    mode = next;
    try { localStorage.setItem(FKEY, mode); } catch (e) { /* ignore */ }
    const btns = document.querySelectorAll('[data-fx-toggle]');
    for (let i = 0; i < btns.length; i++) btns[i].textContent = LABEL[mode];
    if (mode === 'off') clear();
    syncMasterGain();
    try { if (window.UI && UI.toast) UI.toast('演出モード：' + ({ rich: '荘厳', normal: '通常', off: 'オフ' })[mode]); } catch (e) { }
  }
  function cycle() {
    const next = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
    applyMode(next);
  }

  /* 演出モード・効果音切替ボタンは動的DOMでも動くようイベント委譲 */
  try {
    document.addEventListener('click', function (e) {
      const t = e.target && e.target.closest ? e.target.closest('[data-fx-toggle]') : null;
      if (t) { e.preventDefault(); cycle(); return; }
      const s = e.target && e.target.closest ? e.target.closest('[data-sfx-toggle]') : null;
      if (s) { e.preventDefault(); toggleSfx(); }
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
    reduced: function () { return reduceMotion; },
    se: se,
    sfxEnabled: function () { return sfxOn; },
    setSfx: setSfx,
    toggleSfx: toggleSfx
  };
})();
