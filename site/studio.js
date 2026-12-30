// צלילי אולפן: דגימות של כלים אמיתיים (CC0). כל כלי נטען רק כשצריך אותו
(function (root) {
  const LIST = [
    ['bouzouki', 'בוזוקי', 'מיתרי מתכת זוגיים שהוקלטו באולפן, בגוון שמכוון לבוזוקי שלך', 1], ['mandolin', 'מנדולינה', 'מיתרי מתכת זוגיים שהוקלטו באולפן, קרוב למנדולינה', 1], ['oud', 'עוד', 'מיתרי ניילון זוגיים שהוקלטו באולפן, קרוב לעוד', 1],
    ['steel', 'גיטרה אקוסטית', 'גיטרת מרטין אמיתית, מיתרי מתכת'], ['nylon', 'גיטרה קלאסית', 'גיטרה ספרדית אמיתית, מיתרי ניילון'], ['banjo', "בנג'ו", "בנג'ו אמיתי"], ['bass', 'בס חשמלי', 'גיטרת בס אמיתית, פריטה באצבע'],
    ['violin', 'כינור', 'כינור סולו אמיתי, בקשת', 0, 1], ['cello', "צ'לו", "קבוצת צ'לו אמיתית, בקשת", 0, 1], ['flute', 'חליל צד', 'חליל אמיתי', 0, 1], ['clarinet', 'קלרינט', 'קלרינט אמיתי', 0, 1], ['trumpet', 'חצוצרה', 'חצוצרה אמיתית', 0, 1], ['piano', 'פסנתר', 'פסנתר כנף סטיינווי אמיתי'],
  ].map(([id, name, d, near, sus]) => ({ id, name, d, near: !!near, sus: !!sus }));
  const of = tun => ({ guitar: 'steel', dropd: 'steel', gflat: 'steel', dadgad: 'steel', bass: 'bass', bass5: 'bass', uke: 'nylon', mando: 'mandolin', banjo: 'banjo', oud: 'oud', violin: 'violin', other: 'piano' }[tun] || 'bouzouki');
  const got = {}, wait = {};
  const script = id => new Promise((ok, no) => { if (root.SND?.[id]) return ok(); const s = document.createElement('script'); s.src = `snd-${id}.js`; s.onload = ok; s.onerror = () => { s.remove(); no(Error('snd ' + id)); }; document.head.append(s); });
  function load(id) {
    return (wait[id] ??= (async () => {
      await script(id); const oc = new (root.OfflineAudioContext || root.webkitOfflineAudioContext)(1, 1, 44100), out = [];
      for (const [m, s] of root.SND[id]) {
        const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
        const buf = await new Promise((ok, no) => { const p = oc.decodeAudioData(u.buffer, ok, no); p?.catch?.(no); }), x = buf.getChannelData(0);
        // כל דפדפן מוסיף שקט אחר בתחילת הקובץ, לכן מאתרים את הפריטה עצמה
        let mx = 0; for (let i = 0; i < Math.min(x.length, 22050); i++) mx = Math.max(mx, Math.abs(x[i])); let k = 0; while (k < x.length && Math.abs(x[k]) < mx * .04) k++;
        out.push({ m, buf, off: Math.max(0, k / buf.sampleRate - .003) });
      }
      delete root.SND[id]; return (got[id] = out);
    })().catch(e => { delete wait[id]; throw e; }));
  }
  const near = (L, m) => L.reduce((a, b) => (Math.abs(b.m - m) < Math.abs(a.m - m) ? b : a));
  root.Studio = { LIST, of, load, get: id => got[id], near, info: id => LIST.find(x => x.id === id) };
})(self);
