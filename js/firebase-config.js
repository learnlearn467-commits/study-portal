/* ============================================================
   firebase-config.js — Firebase 公開設定 & 匿名認証 / Firestore 接続
   ------------------------------------------------------------
   ・下の FIREBASE_CONFIG は「クライアントに公開する前提の公開識別子」
     （apiKey など）。Firestore の保護はセキュリティルール側で行う。
     秘密鍵・サービスアカウント JSON は絶対にここに置かない。
   ・SDK は CDN から動的 import（使うときだけ読み込む）。
     オフライン / file:// などで読み込めないときは throw し、
     呼び出し側（ranking.js）はローカル専用モードに切り替える。
   ============================================================ */
(function () {
  'use strict';

  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyBKvcOk5b8do3fVBnTp1CiVD9h_X9_maak',
    authDomain: 'ryota-study-portal.firebaseapp.com',
    projectId: 'ryota-study-portal',
    storageBucket: 'ryota-study-portal.firebasestorage.app',
    messagingSenderId: '957565400481',
    appId: '1:957565400481:web:99655a914810c0918fc7e0'
  };
  const SDK_BASE = 'https://www.gstatic.com/firebasejs/10.14.1';
  const REQUEST_TIMEOUT_MS = 12000;

  /* ---------- 状態 ---------- */
  let app = null, auth = null, db = null, mods = null, uid = null;
  let initPromise = null;

  function usable() {
    if (typeof window === 'undefined') return false;
    if (location.protocol !== 'https:' && location.protocol !== 'http:') return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    return true;
  }

  function withTimeout(promise, ms, label) {
    return new Promise((resolve, reject) => {
      let done = false;
      const timer = setTimeout(() => {
        if (done) return; done = true;
        reject(new Error((label || 'request') + ' timeout'));
      }, ms);
      promise.then(
        (v) => { if (done) return; done = true; clearTimeout(timer); resolve(v); },
        (e) => { if (done) return; done = true; clearTimeout(timer); reject(e); }
      );
    });
  }

  /* ---------- SDK 読み込み & 匿名認証 ---------- */
  function init() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      if (!usable()) throw new Error('cloud unavailable (offline or local file)');
      const [appMod, authMod, fsMod] = await Promise.all([
        import(SDK_BASE + '/firebase-app.js'),
        import(SDK_BASE + '/firebase-auth.js'),
        import(SDK_BASE + '/firebase-firestore.js')
      ]);
      app = appMod.getApps && appMod.getApps().length ? appMod.getApps()[0] : appMod.initializeApp(FIREBASE_CONFIG);
      auth = authMod.getAuth(app);
      try { await authMod.setPersistence(auth, authMod.browserLocalPersistence); } catch (e) { /* ignore */ }

      // 保存済みの匿名ユーザーがいればそれを使い、いなければ新規に匿名発行する
      let user = await new Promise((resolve) => {
        let settled = false;
        let stop = null;
        try {
          stop = authMod.onAuthStateChanged(auth, (u) => {
            if (settled) return; settled = true;
            if (typeof stop === 'function') stop();
            resolve(u || null);
          }, () => {
            if (settled) return; settled = true;
            if (typeof stop === 'function') stop();
            resolve(null);
          });
        } catch (e) { resolve(null); }
      });
      if (!user) {
        if (auth.currentUser) user = auth.currentUser;
        else {
          const cred = await withTimeout(authMod.signInAnonymously(auth), REQUEST_TIMEOUT_MS, 'auth');
          user = cred && cred.user;
        }
      }
      if (!user || !user.uid) throw new Error('anonymous sign-in failed');
      uid = user.uid;
      db = fsMod.getFirestore(app);
      mods = { appMod, authMod, fsMod };
      return uid;
    })();
    initPromise.catch(() => { initPromise = null; });
    return initPromise;
  }

  /* ---------- Firestore 操作 ----------
     データモデル: rooms/{roomId}/members/{uid}
     roomId = 合い言葉（正規化後）の SHA-256 hex（64文字）
     uid    = Firebase 匿名認証の uid（ルールで本人以外の上書きを禁止） */
  async function saveMember(roomId, data) {
    await init();
    const { fsMod } = mods;
    const ref = fsMod.doc(db, 'rooms', roomId, 'members', uid);
    await withTimeout(fsMod.setDoc(ref, data), REQUEST_TIMEOUT_MS, 'save');
    return uid;
  }

  async function listMembers(roomId) {
    await init();
    const { fsMod } = mods;
    const col = fsMod.collection(db, 'rooms', roomId, 'members');
    const snap = await withTimeout(fsMod.getDocs(col), REQUEST_TIMEOUT_MS, 'list');
    const out = [];
    snap.forEach((d) => { out.push(Object.assign({ id: d.id }, d.data() || {})); });
    return out;
  }

  async function deleteMe(roomId) {
    await init();
    const { fsMod } = mods;
    const ref = fsMod.doc(db, 'rooms', roomId, 'members', uid);
    await withTimeout(fsMod.deleteDoc(ref), REQUEST_TIMEOUT_MS, 'delete');
    return true;
  }

  /* ---------- 合い言葉 → ルームID（SHA-256 hex） ---------- */
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);
  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  function sha256Fallback(bytes) {
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const len = bytes.length;
    const bitLen = len * 8;
    const padded = new Uint8Array((((len + 9 + 63) >> 6) << 6));
    padded.set(bytes);
    padded[len] = 0x80;
    const dv = new DataView(padded.buffer);
    dv.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(padded.length - 4, bitLen >>> 0, false);
    const w = new Uint32Array(64);
    for (let off = 0; off < padded.length; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    let out = '';
    for (let i = 0; i < 8; i++) out += H[i].toString(16).padStart(8, '0');
    return out;
  }
  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    const esc = unescape(encodeURIComponent(str));
    const out = new Uint8Array(esc.length);
    for (let i = 0; i < esc.length; i++) out[i] = esc.charCodeAt(i);
    return out;
  }
  async function sha256Hex(str) {
    const bytes = toUtf8Bytes(String(str));
    try {
      if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
        const buf = await crypto.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { /* fall through to JS implementation */ }
    return sha256Fallback(bytes);
  }

  /* ---------- 端末間クラウド同期（rooms/{roomId}/sync/{profileKey}）----------
     ・同じ「合い言葉＋ニックネーム」の端末は別々の匿名UIDになるため、
       roomId（合い言葉のSHA-256）＋profileKey（合い言葉とニックネームから作るSHA-256）
       の場所に 1 つの同期ドキュメントを共有する。
     ・データは JSON 文字列として保存し、1 ドキュメント上限（1MB）を確実に超えないよう
       150,000 文字ごとに分割。1 つ目は本体 data、2 つ目以降は parts/{i} に置く。
     ・読み取り→マージ→書き込みはトランザクションで行い、同時更新でも相手のデータを消さない。 */
  const SYNC_CHUNK_CHARS = 150000;
  const SYNC_MAX_PARTS = 80;

  function splitChunks(text, size) {
    const out = [];
    for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
    if (!out.length) out.push('');
    return out;
  }

  async function syncTransaction(roomId, profileKey, decide) {
    await init();
    const { fsMod } = mods;
    const baseRef = fsMod.doc(db, 'rooms', roomId, 'sync', profileKey);
    const partsCol = fsMod.collection(db, 'rooms', roomId, 'sync', profileKey, 'parts');
    return await withTimeout(fsMod.runTransaction(db, async (tx) => {
      const snap = await tx.get(baseRef);
      let remote = null;
      if (snap.exists()) {
        const m = snap.data() || {};
        const nParts = Math.max(0, Math.min(SYNC_MAX_PARTS, Number(m.parts) || 0));
        let text = String(m.data == null ? '' : m.data);
        for (let i = 1; i <= nParts; i++) {
          const ps = await tx.get(fsMod.doc(partsCol, String(i)));
          if (!ps.exists()) throw new Error('sync remote incomplete: missing part ' + i);
          text += String((ps.data() || {}).data == null ? '' : ps.data().data);
        }
        remote = { text: text, updatedAt: Number(m.updatedAt) || 0, parts: nParts };
      }
      const decision = await decide(remote);
      if (decision && decision.action === 'write') {
        const chunks = splitChunks(String(decision.text || ''), SYNC_CHUNK_CHARS);
        const nParts = chunks.length - 1;
        if (nParts > SYNC_MAX_PARTS) throw new Error('sync payload too large');
        const oldParts = snap.exists() ? Math.max(0, Math.min(SYNC_MAX_PARTS, Number((snap.data() || {}).parts) || 0)) : 0;
        tx.set(baseRef, {
          v: 1,
          updatedAt: Math.floor(Number(decision.updatedAt) || Date.now()),
          parts: nParts,
          data: chunks[0]
        });
        for (let i = 1; i <= nParts; i++) {
          tx.set(fsMod.doc(partsCol, String(i)), { v: 1, data: chunks[i] });
        }
        for (let i = nParts + 1; i <= oldParts; i++) {
          tx.delete(fsMod.doc(partsCol, String(i)));
        }
      }
      return { exists: !!remote, wrote: !!(decision && decision.action === 'write'), updatedAt: remote ? remote.updatedAt : 0 };
    }), 25000, 'sync');
  }

  /* クラウド上の同期データを削除（テスト後始末・将来の「クラウド同期を消す」用） */
  async function deleteSyncData(roomId, profileKey) {
    await init();
    const { fsMod } = mods;
    const baseRef = fsMod.doc(db, 'rooms', roomId, 'sync', profileKey);
    const partsCol = fsMod.collection(db, 'rooms', roomId, 'sync', profileKey, 'parts');
    const snap = await withTimeout(fsMod.getDoc(baseRef), REQUEST_TIMEOUT_MS, 'getSync');
    if (!snap.exists()) return false;
    const nParts = Math.max(0, Math.min(SYNC_MAX_PARTS, Number((snap.data() || {}).parts) || 0));
    const batch = fsMod.writeBatch(db);
    for (let i = 1; i <= nParts; i++) batch.delete(fsMod.doc(partsCol, String(i)));
    batch.delete(baseRef);
    await withTimeout(batch.commit(), REQUEST_TIMEOUT_MS, 'deleteSync');
    return true;
  }

  /* 読み取りのみ（検査・デバッグ用） */
  async function readSyncData(roomId, profileKey) {
    await init();
    const { fsMod } = mods;
    const baseRef = fsMod.doc(db, 'rooms', roomId, 'sync', profileKey);
    const partsCol = fsMod.collection(db, 'rooms', roomId, 'sync', profileKey, 'parts');
    const snap = await withTimeout(fsMod.getDoc(baseRef), REQUEST_TIMEOUT_MS, 'getSync');
    if (!snap.exists()) return null;
    const m = snap.data() || {};
    const nParts = Math.max(0, Math.min(SYNC_MAX_PARTS, Number(m.parts) || 0));
    let text = String(m.data == null ? '' : m.data);
    for (let i = 1; i <= nParts; i++) {
      const ps = await withTimeout(fsMod.getDoc(fsMod.doc(partsCol, String(i))), REQUEST_TIMEOUT_MS, 'getSyncPart');
      if (!ps.exists()) throw new Error('sync remote incomplete: missing part ' + i);
      text += String((ps.data() || {}).data == null ? '' : ps.data().data);
    }
    return { text: text, updatedAt: Number(m.updatedAt) || 0, parts: nParts };
  }

  window.RankingCloud = {
    config: FIREBASE_CONFIG,
    available: usable,
    init,
    currentUid: () => uid,
    saveMember,
    listMembers,
    deleteMe,
    sha256Hex,
    syncTransaction,
    deleteSyncData,
    readSyncData,
    SYNC_CHUNK_CHARS,
    _sha256Fallback: sha256Fallback
  };
})();
