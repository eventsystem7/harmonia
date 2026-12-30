// חיבור לחשבונות. שני הערכים ציבוריים. לא לשים כאן מפתח סודי
window.HARMONIA = { url: '__URL__', key: '__KEY__' };
try { if (sessionStorage.getItem('hz-out')) { sessionStorage.removeItem('hz-out'); ['bz1', 'bznum'].forEach(k => localStorage.removeItem(k)); } } catch {}
