/* FINSMART – browser-side data layer (replaces the Express + MongoDB backend).
   Mirrors the original REST API so app.js works unchanged. Data lives in this
   browser's localStorage; passwords are salted + hashed with PBKDF2 (WebCrypto). */
(() => {
  const KEY = 'finsmart:data:v1', SESSION = 'finsmart:session:v1', SESSION_MS = 7 * 864e5;
  const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'];

  const fail = (msg, status = 400) => { const e = new Error(msg); e.status = status; throw e; };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const nowISO = () => new Date().toISOString();
  const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.users) return d; } catch {} return { users: [], tx: [], budgets: [], goals: [] }; };
  const save = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { fail('Could not save – browser storage is full or disabled.', 500); } };

  const num = v => (v === '' || v == null ? NaN : Number(v));
  const validDate = v => { if (!v) return null; const d = new Date(v); return isNaN(d) ? null : d; };
  const passOk = p => typeof p === 'string' && p.length >= 8 && /[a-z]/i.test(p) && /\d/.test(p);
  const emailOk = e => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  const monthKey = d => new Date(d).toISOString().slice(0, 7);
  const safeUser = u => ({ id: u.id, name: u.name, email: u.email, currency: u.currency });

  /* ---- password hashing ---- */
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function hashPw(pw, salt) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: 150000 }, key, 256));
  }
  const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));

  /* ---- session ---- */
  const startSession = u => localStorage.setItem(SESSION, JSON.stringify({ id: u.id, exp: Date.now() + SESSION_MS }));
  function current(db) {
    let s; try { s = JSON.parse(localStorage.getItem(SESSION)); } catch {}
    const u = s && s.exp > Date.now() && db.users.find(x => x.id === s.id);
    if (!u) fail('Please log in to continue.', 401);
    return u;
  }

  /* ---- helpers ---- */
  function txBody(b) {
    const amount = num(b.amount), date = validDate(b.date);
    if (!['income', 'expense'].includes(b.type)) fail('Choose income or expense.');
    if (!(amount > 0)) fail('Amount must be greater than zero.');
    if (!b.category || !String(b.category).trim()) fail('Choose a category.');
    if (!date) fail('Enter a valid date.');
    return { type: b.type, amount, category: String(b.category).trim().slice(0, 40), description: String(b.description || '').trim().slice(0, 200), date: date.toISOString() };
  }
  const byDateDesc = (a, b) => (b.date.localeCompare(a.date)) || b.createdAt.localeCompare(a.createdAt);

  function budgetsWithSpent(db, user, month) {
    const start = new Date(month + '-01T00:00:00Z'), end = new Date(start); end.setUTCMonth(end.getUTCMonth() + 1);
    const spent = {};
    db.tx.filter(t => t.user === user && t.type === 'expense' && new Date(t.date) >= start && new Date(t.date) < end)
      .forEach(t => spent[t.category] = (spent[t.category] || 0) + t.amount);
    return db.budgets.filter(b => b.user === user && b.month === month)
      .map(b => ({ ...b, spent: spent[b.category] || 0, remaining: b.limit - (spent[b.category] || 0) }));
  }

  function summary(db, user) {
    const now = new Date(), mk = monthKey(now);
    const all = db.tx.filter(t => t.user === user).sort(byDateDesc);
    const sum = (arr, t) => arr.filter(x => x.type === t).reduce((a, x) => a + x.amount, 0);
    const inMonth = all.filter(t => monthKey(t.date) === mk);
    const weekStart = d => { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x; };
    const series = (keys, keyOf) => keys.map(k => { const r = all.filter(t => keyOf(new Date(t.date)) === k.key); return { label: k.label, income: sum(r, 'income'), expense: sum(r, 'expense') }; });
    const weeks = [...Array(8)].map((_, i) => { const d = weekStart(now); d.setUTCDate(d.getUTCDate() - 7 * (7 - i)); return { key: d.toISOString().slice(0, 10), label: d.toISOString().slice(5, 10) }; });
    const months = [...Array(12)].map((_, i) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (11 - i), 1)); return { key: monthKey(d), label: d.toLocaleString('en', { month: 'short', timeZone: 'UTC' }) }; });
    const years = [...Array(5)].map((_, i) => { const y = String(now.getUTCFullYear() - (4 - i)); return { key: y, label: y }; });
    const cats = arr => Object.entries(arr.filter(t => t.type === 'expense').reduce((a, t) => (a[t.category] = (a[t.category] || 0) + t.amount, a), {})).map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total);
    const wk = weekStart(now).toISOString().slice(0, 10);
    return {
      month: mk,
      totals: { income: sum(all, 'income'), expense: sum(all, 'expense'), balance: sum(all, 'income') - sum(all, 'expense') },
      monthly: { income: sum(inMonth, 'income'), expense: sum(inMonth, 'expense'), savings: sum(inMonth, 'income') - sum(inMonth, 'expense') },
      series: { weekly: series(weeks, d => weekStart(d).toISOString().slice(0, 10)), monthly: series(months, monthKey), yearly: series(years, d => String(d.getUTCFullYear())) },
      categories: { weekly: cats(all.filter(t => t.date.slice(0, 10) >= wk)), monthly: cats(inMonth), yearly: cats(all.filter(t => new Date(t.date).getUTCFullYear() === now.getUTCFullYear())) },
      recent: all.slice(0, 6),
      budgets: budgetsWithSpent(db, user, mk),
      goals: db.goals.filter(g => g.user === user).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4)
    };
  }

  /* ---- router ---- */
  async function handle(path, method = 'GET', body = {}) {
    if (!window.crypto || !crypto.subtle) fail('This browser needs HTTPS (or localhost) to run FINSMART securely.', 500);
    const url = new URL(path, 'http://local'), p = url.pathname, q = Object.fromEntries(url.searchParams), db = load();
    let m;

    /* auth */
    if (p === '/auth/register' && method === 'POST') {
      const { name, email, password } = body;
      if (!name || name.trim().length < 2) fail('Enter your full name.');
      if (!emailOk(email)) fail('Enter a valid email address.');
      if (!passOk(password)) fail('Password needs 8+ characters with a letter and a number.');
      if (db.users.some(u => u.email === email.trim().toLowerCase())) fail('That email is already registered.', 409);
      const salt = newSalt();
      const u = { id: uid(), name: name.trim().slice(0, 80), email: email.trim().toLowerCase(), salt, hash: await hashPw(password, salt), currency: 'INR', createdAt: nowISO() };
      db.users.push(u); save(db); startSession(u); return safeUser(u);
    }
    if (p === '/auth/login' && method === 'POST') {
      const { email, password } = body;
      const u = emailOk(email) && typeof password === 'string' ? db.users.find(x => x.email === email.trim().toLowerCase()) : null;
      if (!u || (await hashPw(password, u.salt)) !== u.hash) fail('Incorrect email or password.', 401);
      startSession(u); return safeUser(u);
    }
    if (p === '/auth/logout' && method === 'POST') { localStorage.removeItem(SESSION); return { ok: true }; }

    const user = current(db);   // everything below needs a logged-in user

    if (p === '/auth/me') return safeUser(user);
    if (p === '/auth/profile' && method === 'PUT') {
      const { name, email, currency } = body;
      if (!name || name.trim().length < 2) fail('Enter your full name.');
      if (!emailOk(email)) fail('Enter a valid email address.');
      if (!CURRENCIES.includes(currency)) fail('Unsupported currency.');
      if (db.users.some(u => u.email === email.trim().toLowerCase() && u.id !== user.id)) fail('That email is already in use.', 409);
      Object.assign(user, { name: name.trim(), email: email.trim().toLowerCase(), currency }); save(db); return safeUser(user);
    }
    if (p === '/auth/password' && method === 'PUT') {
      const { current: cur, next } = body;
      if ((await hashPw(cur || '', user.salt)) !== user.hash) fail('Current password is incorrect.', 401);
      if (!passOk(next)) fail('New password needs 8+ characters with a letter and a number.');
      user.salt = newSalt(); user.hash = await hashPw(next, user.salt); save(db); return { ok: true };
    }

    /* transactions */
    if (p === '/transactions' && method === 'GET') {
      let list = db.tx.filter(t => t.user === user.id);
      if (['income', 'expense'].includes(q.type)) list = list.filter(t => t.type === q.type);
      if (q.category) list = list.filter(t => t.category === q.category);
      if (q.from) list = list.filter(t => new Date(t.date) >= new Date(q.from));
      if (q.to) list = list.filter(t => new Date(t.date) <= new Date(q.to));
      if (q.q) { const s = q.q.toLowerCase(); list = list.filter(t => t.description.toLowerCase().includes(s) || t.category.toLowerCase().includes(s)); }
      return list.sort(byDateDesc).slice(0, 500);
    }
    if (p === '/transactions' && method === 'POST') {
      const t = { _id: uid(), user: user.id, ...txBody(body), createdAt: nowISO(), updatedAt: nowISO() };
      db.tx.push(t); save(db); return t;
    }
    if ((m = p.match(/^\/transactions\/([^/]+)$/))) {
      const t = db.tx.find(x => x._id === m[1] && x.user === user.id); if (!t) fail('Transaction not found.', 404);
      if (method === 'PUT') { Object.assign(t, txBody(body), { updatedAt: nowISO() }); save(db); return t; }
      if (method === 'DELETE') { db.tx = db.tx.filter(x => x !== t); save(db); return { ok: true }; }
    }

    /* budgets */
    if (p === '/budgets' && method === 'GET') return budgetsWithSpent(db, user.id, /^\d{4}-\d{2}$/.test(q.month) ? q.month : monthKey(new Date()));
    if (p === '/budgets' && method === 'POST') {
      const { category, month } = body, limit = num(body.limit);
      if (!category) fail('Choose a category.');
      if (!(limit > 0)) fail('Limit must be greater than zero.');
      if (!/^\d{4}-\d{2}$/.test(month || '')) fail('Choose a month.');
      let b = db.budgets.find(x => x.user === user.id && x.category === category && x.month === month);
      if (b) { b.limit = limit; b.updatedAt = nowISO(); }
      else { b = { _id: uid(), user: user.id, category, month, limit, createdAt: nowISO(), updatedAt: nowISO() }; db.budgets.push(b); }
      save(db); return b;
    }
    if ((m = p.match(/^\/budgets\/([^/]+)$/)) && method === 'DELETE') {
      const b = db.budgets.find(x => x._id === m[1] && x.user === user.id); if (!b) fail('Budget not found.', 404);
      db.budgets = db.budgets.filter(x => x !== b); save(db); return { ok: true };
    }

    /* goals */
    if (p === '/goals' && method === 'GET') return db.goals.filter(g => g.user === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (p === '/goals' && method === 'POST') {
      const target = num(body.target), saved = num(body.saved) || 0, d = validDate(body.deadline);
      if (!body.name || !body.name.trim()) fail('Name your goal.');
      if (!(target > 0)) fail('Target must be greater than zero.');
      const g = { _id: uid(), user: user.id, name: body.name.trim().slice(0, 80), target, saved: Math.max(0, saved), createdAt: nowISO(), updatedAt: nowISO() };
      if (d) g.deadline = d.toISOString();
      db.goals.push(g); save(db); return g;
    }
    if ((m = p.match(/^\/goals\/([^/]+)\/contribute$/)) && method === 'POST') {
      const amount = num(body.amount);
      if (!(amount > 0)) fail('Contribution must be greater than zero.');
      const g = db.goals.find(x => x._id === m[1] && x.user === user.id); if (!g) fail('Goal not found.', 404);
      g.saved += amount; g.updatedAt = nowISO(); save(db); return g;
    }
    if ((m = p.match(/^\/goals\/([^/]+)$/)) && method === 'DELETE') {
      const g = db.goals.find(x => x._id === m[1] && x.user === user.id); if (!g) fail('Goal not found.', 404);
      db.goals = db.goals.filter(x => x !== g); save(db); return { ok: true };
    }

    if (p === '/summary' && method === 'GET') return summary(db, user.id);
    fail('Not found.', 404);
  }

  window.LocalAPI = { handle };
})();
