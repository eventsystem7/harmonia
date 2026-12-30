// שליפת פס הקול מתוך MOV או MP4 בלי להסתמך על הדפדפן: קוראים רק את הכותרות ואת דגימות ה-AAC, גם מקובץ ענק
(function (root) {
  const RATE = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
  const read = async (f, a, n) => new DataView(await f.slice(a, a + n).arrayBuffer());
  const name = (d, o) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
  const u64 = (d, o) => d.getUint32(o) * 4294967296 + d.getUint32(o + 4);
  function* boxes(d, a, z) {
    while (a + 8 <= z) { let n = d.getUint32(a), h = 8; const t = name(d, a + 4); if (n === 1) { n = u64(d, a + 8); h = 16; } else if (n === 0) n = z - a; if (n < h) return; yield { t, a: a + h, z: Math.min(z, a + n) }; a += n; }
  }
  const pick = (d, a, z, ...path) => { for (const p of path) { const b = [...boxes(d, a, z)].find(x => x.t === p); if (!b) return null; a = b.a; z = b.z; } return { a, z }; };
  // AudioSpecificConfig מתוך esds, גם כשהוא עטוף ב-wave של QuickTime
  function config(d, a, z) {
    for (let i = a; i + 8 < z; i++) if (name(d, i) === 'esds') {
      let p = i + 8; const len = () => { let n = 0, b; do { b = d.getUint8(p++); n = n << 7 | b & 127; } while (b & 128); return n; };
      while (p < z) { const tag = d.getUint8(p++), n = len(); if (tag === 3) { const fl = d.getUint8(p + 2); p += 3 + (fl & 128 ? 2 : 0) + (fl & 64 ? 1 + d.getUint8(p + 3) : 0) + (fl & 32 ? 2 : 0); } else if (tag === 4) p += 13; else if (tag === 5) { const v = d.getUint8(p) << 8 | d.getUint8(p + 1); return { obj: v >> 11, sr: v >> 7 & 15, ch: v >> 3 & 15 }; } else p += n; }
    }
    return null;
  }
  async function aac(file) {
    let at = 0, moov = null;
    for (let i = 0; i < 200 && at + 8 <= file.size; i++) { const d = await read(file, at, 16); if (d.byteLength < 8) break; let n = d.getUint32(0); const t = name(d, 4); if (n === 1) n = u64(d, 8); else if (n === 0) n = file.size - at; if (n < 8) break; if (t === 'moov') { moov = await read(file, at, n); break; } at += n; }
    if (!moov) return null;
    for (const tr of boxes(moov, 8, moov.byteLength)) {
      if (tr.t !== 'trak') continue; const st = pick(moov, tr.a, tr.z, 'mdia', 'minf', 'stbl'); if (!st) continue; const B = k => pick(moov, st.a, st.z, k), sd = B('stsd'); if (!sd || name(moov, sd.a + 12) !== 'mp4a') continue;
      const cf = config(moov, sd.a, sd.z), sz = B('stsz'), sc = B('stsc'), co = B('stco'), c6 = B('co64'); if (!cf || !sz || !sc || !(co || c6) || cf.sr > 12) continue;
      const fix = moov.getUint32(sz.a + 4), n = moov.getUint32(sz.a + 8), size = i => fix || moov.getUint32(sz.a + 12 + 4 * i), nc = moov.getUint32((co || c6).a + 4), off = i => (co ? moov.getUint32(co.a + 8 + 4 * i) : u64(moov, c6.a + 8 + 8 * i)), ns = moov.getUint32(sc.a + 4), run = i => [moov.getUint32(sc.a + 8 + 12 * i), moov.getUint32(sc.a + 12 + 12 * i)];
      if (!n) continue; const parts = []; let s = 0;
      for (let c = 0, r = 0; c < nc && s < n; c++) {
        while (r + 1 < ns && run(r + 1)[0] <= c + 1) r++; const per = run(r)[1]; let o = off(c), tot = 0; const from = s; for (let k = 0; k < per && s + k < n; k++) tot += size(s + k);
        parts.push({ o, tot, from, cnt: Math.min(per, n - s) }); s += parts.at(-1).cnt;
      }
      // השהיית הפתיחה של הקידוד, כדי שהשמע יישאר מסונכרן עם התמונה
      const el = pick(moov, tr.a, tr.z, 'edts', 'elst'), mh = pick(moov, tr.a, tr.z, 'mdia', 'mdhd'); let lead = 0;
      if (el && mh) { const v = moov.getUint8(el.a), k = moov.getUint32(el.a + 4), ts = moov.getUint32(mh.a + (moov.getUint8(mh.a) ? 20 : 12)); for (let i = 0, o = el.a + 8; i < k; i++, o += v ? 20 : 12) { const m = v ? u64(moov, o + 8) : moov.getInt32(o + 4); if (m >= 0 && m < 1e9) { lead = m / ts; break; } } }
      let total = 0; for (let i = 0; i < n; i++) total += size(i) + 7; const out = new Uint8Array(total); let w = 0;
      for (let i = 0; i < parts.length; i += 64) {
        const g = await Promise.all(parts.slice(i, i + 64).map(p => file.slice(p.o, p.o + p.tot).arrayBuffer().then(b => ({ p, b: new Uint8Array(b) }))));
        for (const { p, b } of g) { let q = 0; for (let k = 0; k < p.cnt; k++) { const m = size(p.from + k), L = m + 7, obj = Math.max(1, Math.min(4, cf.obj)) - 1; out.set([0xff, 0xf1, obj << 6 | cf.sr << 2 | cf.ch >> 2, (cf.ch & 3) << 6 | L >> 11, L >> 3 & 255, (L & 7) << 5 | 31, 0xfc], w); out.set(b.subarray(q, q + m), w + 7); w += L; q += m; } }
      }
      return { data: out.buffer, rate: RATE[cf.sr], channels: cf.ch, frames: n, lead: lead < .5 ? lead : 0 };
    }
    return null;
  }
  const api = { aac }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Demux = api;
})(typeof self !== 'undefined' ? self : this);
