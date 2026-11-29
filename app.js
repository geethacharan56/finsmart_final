const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const CATS = { expense: ['Food', 'Rent', 'Transport', 'Utilities', 'Shopping', 'Health', 'Entertainment', 'Education', 'Other'], income: ['Salary', 'Business', 'Investments', 'Gifts', 'Other'] };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let me = null, charts = [];
const fmt = n => new Intl.NumberFormat(undefined, { style: 'currency', currency: me?.currency || 'INR', maximumFractionDigits: 2 }).format(n || 0);
const day = d => new Date(d).toISOString().slice(0, 10);
const icons = () => lucide.createIcons();
async function api(path, method = 'GET', body) {
  try { return await LocalAPI.handle(path, method, body || {}); }
  catch (e) { if (e.status === 401 && me) { me = null; showAuth('login'); } throw new Error(e.message || 'Something went wrong.'); }
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(t.t); t.t = setTimeout(() => t.style.display = 'none', 2800); }
function countUp(el, to) { const t0 = performance.now(); (function f(t) { const p = Math.min((t - t0) / 800, 1); el.textContent = fmt(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); })(t0); }
function animateBars() { requestAnimationFrame(() => $$('.bar i[data-w]').forEach(b => b.style.width = Math.min(+b.dataset.w, 100) + '%')); }
const cleanup = () => { charts.forEach(c => c.destroy()); charts = []; };
function chart(id, cfg) {
  Chart.defaults.color = '#a1a1a1'; Chart.defaults.borderColor = '#292929'; Chart.defaults.font.family = 'Manrope';
  charts.push(new Chart($(id), { ...cfg, options: { responsive: true, maintainAspectRatio: false, animation: { duration: 900 }, ...cfg.options } }));
}
const PAL = ['#D4AF37', '#F1D98A', '#A98B2A', '#7a7a7a', '#c9c3a8', '#8c6f1c', '#5c5c5c', '#e8d9a0', '#3d3d3d'];
const skeleton = () => `<div class="grid g4">${'<div class="skel"></div>'.repeat(4)}</div><div class="skel" style="height:300px;margin-top:1rem"></div>`;
const empty = (t, s) => `<div class="empty"><b>${t}</b><p>${s}</p></div>`;

/* ---------- Auth ---------- */
let mode = 'login';
function showAuth(m) { mode = m; $('#shell').style.display = 'none'; $('#auth').hidden = false; setMode(m); }
function setMode(m) {
  mode = m; $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  $('#nameF').hidden = m !== 'register'; $('#authBtn').textContent = m === 'login' ? 'Log in' : 'Create account'; $('#authErr').textContent = '';
}
$$('.tabs button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
$('#eye').onclick = () => { const i = $('[name=password]'); i.type = i.type === 'password' ? 'text' : 'password'; };
$('#authForm').onsubmit = async e => {
  e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), err = $('#authErr');
  if (mode === 'register' && f.name.trim().length < 2) return err.textContent = 'Enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return err.textContent = 'Enter a valid email address.';
  if (mode === 'register' && !(f.password.length >= 8 && /[a-z]/i.test(f.password) && /\d/.test(f.password))) return err.textContent = 'Password needs 8+ characters with a letter and a number.';
  if (!f.password) return err.textContent = 'Enter your password.';
  $('#authBtn').disabled = true;
  try { me = await api('/auth/' + mode, 'POST', f); e.target.reset(); enter(); location.hash = '#dashboard'; }
  catch (x) { err.textContent = x.message; } finally { $('#authBtn').disabled = false; }
};
function enter() {
  $('#auth').hidden = true; $('#shell').style.display = 'block';
  $('#hello').textContent = 'Welcome, ' + me.name.split(' ')[0]; $('#avatar').textContent = me.name[0].toUpperCase(); route();
}
$('#logout').onclick = async e => { e.preventDefault(); await api('/auth/logout', 'POST').catch(() => {}); me = null; cleanup(); showAuth('login'); location.hash = '#login'; };

/* ---------- Shell ---------- */
$('#burger').onclick = () => $('#side').classList.toggle('open');
$('#bell').onclick = () => $('#pop').classList.toggle('open');
$('#mClose').onclick = () => $('#modal').classList.remove('open');
$('#modal').onclick = e => { if (e.target.id === 'modal') e.target.classList.remove('open'); };
function modal(title, html, onSubmit) {
  $('#mTitle').textContent = title; const f = $('#mForm'); f.innerHTML = html + '<div class="err"></div><button class="btn gold-bg" style="width:100%">Save</button>';
  f.onsubmit = async e => { e.preventDefault(); const btn = $('button', f); btn.disabled = true;
    try { await onSubmit(Object.fromEntries(new FormData(f))); $('#modal').classList.remove('open'); } catch (x) { $('.err', f).textContent = x.message; } finally { btn.disabled = false; } };
  $('#modal').classList.add('open'); icons();
}
const opts = (list, sel) => list.map(c => `<option ${c === sel ? 'selected' : ''}>${c}</option>`).join('');
function notify(budgets) {
  const alerts = budgets.filter(b => b.spent / b.limit >= 0.8).map(b => `${esc(b.category)}: ${b.spent >= b.limit ? 'over budget' : Math.round(b.spent / b.limit * 100) + '% used'}`);
  $('#bellN').hidden = !alerts.length; $('#bellN').textContent = alerts.length;
  $('#pop').innerHTML = alerts.length ? alerts.map(a => `<p>${a}</p>`).join('') : '<p class="muted">No budget alerts.</p>';
}

/* ---------- Router ---------- */
const views = { dashboard, transactions, budgets, goals, analytics, settings };
async function route() {
  if (!me) return; cleanup();
  const r = (location.hash.slice(1) in views) ? location.hash.slice(1) : 'dashboard';
  $$('.side a[data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === r)); $('#side').classList.remove('open');
  $('#view').innerHTML = skeleton();
  try { await views[r](); } catch (x) { $('#view').innerHTML = `<div class="card empty"><b>Couldn't load this page</b><p>${esc(x.message)}</p><button class="btn" onclick="route()">Try again</button></div>`; }
  icons(); animateBars();
}
window.addEventListener('hashchange', () => { if (!me) { const h = location.hash.slice(1); if (h === 'register' || h === 'login') setMode(h); } else route(); });

/* ---------- Dashboard ---------- */
const txRows = (list, actions) => list.length ? `<div class="tw"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Amount</th>${actions ? '<th></th>' : ''}</tr></thead><tbody>${list.map(t => `<tr><td>${day(t.date)}</td><td>${esc(t.description) || '–'}</td><td>${esc(t.category)}</td><td class="${t.type === 'income' ? 'ok' : 'red'}">${t.type === 'income' ? '+' : '−'}${fmt(t.amount)}</td>${actions ? `<td style="white-space:nowrap"><button class="btn sm" data-edit="${t._id}">Edit</button> <button class="btn sm danger" data-del="${t._id}">Delete</button></td>` : ''}</tr>`).join('')}</tbody></table></div>` : empty('No transactions yet', 'Add your first income or expense to see it here.');
const budgetBar = b => { const p = b.spent / b.limit * 100; return `<div style="margin-bottom:1rem"><div class="row"><b>${esc(b.category)}</b><span class="muted">${fmt(b.spent)} / ${fmt(b.limit)}</span></div><div class="bar"><i data-w="${p}" class="${p >= 100 ? 'over' : p >= 80 ? 'warn' : ''}"></i></div><small class="${b.remaining < 0 ? 'red' : 'muted'}">${b.remaining < 0 ? fmt(-b.remaining) + ' over' : fmt(b.remaining) + ' remaining'}</small></div>`; };
const goalBar = g => { const p = g.saved / g.target * 100; return `<div style="margin-bottom:1rem"><div class="row"><b>${esc(g.name)}</b><span class="${p >= 100 ? 'ok' : 'gold'}">${Math.round(p)}%</span></div><div class="bar"><i data-w="${p}"></i></div><small class="muted">${fmt(g.saved)} of ${fmt(g.target)}</small></div>`; };

async function dashboard() {
  const s = await api('/summary'); notify(s.budgets);
  const m = s.series.monthly.slice(-6);
  $('#view').innerHTML = `<div class="head"><h2>Dashboard</h2><button class="btn gold-bg" id="add"><i data-lucide="plus"></i>Add transaction</button></div>
  <div class="grid g4">${[['wallet', 'Available balance', s.totals.balance], ['trending-up', 'Total income', s.totals.income], ['trending-down', 'Total expenses', s.totals.expense], ['piggy-bank', 'Savings this month', s.monthly.savings]].map(([i, l, v]) => `<div class="card stat"><small><i data-lucide="${i}" class="gold" width="16"></i>${l}</small><b class="gold" data-n="${v}">${fmt(0)}</b></div>`).join('')}</div>
  <div class="grid g2" style="margin-top:1rem"><div class="card"><h3>Monthly expenses</h3><div class="chart"><canvas id="c1"></canvas></div></div><div class="card"><h3>Income vs expenses</h3><div class="chart"><canvas id="c2"></canvas></div></div>
  <div class="card"><h3>Spending by category (this month)</h3>${s.categories.monthly.length ? '<div class="chart"><canvas id="c3"></canvas></div>' : empty('No spending this month', 'Expenses you add will be grouped here.')}</div>
  <div class="card"><h3>Budget progress</h3>${s.budgets.length ? s.budgets.map(budgetBar).join('') : empty('No budgets set', 'Create one in Budgets.')}</div>
  <div class="card"><h3>Savings goals</h3>${s.goals.length ? s.goals.map(goalBar).join('') : empty('No goals yet', 'Create one in Savings goals.')}</div>
  <div class="card"><h3>Recent transactions</h3>${txRows(s.recent)}</div></div>`;
  $$('[data-n]').forEach(el => countUp(el, +el.dataset.n)); $('#add').onclick = () => txModal();
  chart('#c1', { type: 'bar', data: { labels: m.map(x => x.label), datasets: [{ data: m.map(x => x.expense), backgroundColor: '#D4AF37', borderRadius: 4 }] }, options: { plugins: { legend: { display: false } } } });
  chart('#c2', { type: 'bar', data: { labels: m.map(x => x.label), datasets: [{ label: 'Income', data: m.map(x => x.income), backgroundColor: '#F1D98A', borderRadius: 4 }, { label: 'Expenses', data: m.map(x => x.expense), backgroundColor: '#5c5c5c', borderRadius: 4 }] } });
  if (s.categories.monthly.length) chart('#c3', { type: 'doughnut', data: { labels: s.categories.monthly.map(c => c.category), datasets: [{ data: s.categories.monthly.map(c => c.total), backgroundColor: PAL, borderColor: '#151515' }] }, options: { plugins: { legend: { position: 'right' } } } });
}

/* ---------- Transactions ---------- */
function txModal(t) {
  const type = t?.type || 'expense';
  modal(t ? 'Edit transaction' : 'Add transaction', `<label>Type<select name="type" id="tType">${opts(['expense', 'income'], type)}</select></label>
  <label>Amount<input name="amount" type="number" step="0.01" min="0.01" value="${t?.amount || ''}"></label>
  <label>Category<select name="category" id="tCat">${opts(CATS[type], t?.category)}</select></label>
  <label>Description<input name="description" maxlength="200" value="${esc(t?.description)}"></label>
  <label>Date<input name="date" type="date" value="${t ? day(t.date) : day(new Date())}"></label>`,
    async d => { await api(t ? '/transactions/' + t._id : '/transactions', t ? 'PUT' : 'POST', d); toast(t ? 'Transaction updated' : 'Transaction added'); route(); });
  $('#tType').onchange = e => $('#tCat').innerHTML = opts(CATS[e.target.value]);
}
async function transactions() {
  $('#view').innerHTML = `<div class="head"><h2>Transactions</h2><button class="btn gold-bg" id="add"><i data-lucide="plus"></i>Add transaction</button></div>
  <div class="filters"><input id="fq" placeholder="Search description or category"><select id="ft"><option value="">All types</option><option>income</option><option>expense</option></select>
  <select id="fc"><option value="">All categories</option>${opts([...new Set([...CATS.expense, ...CATS.income])])}</select><input id="ff" type="date" aria-label="From"><input id="fto" type="date" aria-label="To"></div>
  <div class="card" id="list"></div>`;
  $('#add').onclick = () => txModal(); let list = [], timer;
  const load = async () => {
    const q = new URLSearchParams({ q: $('#fq').value, type: $('#ft').value, category: $('#fc').value, from: $('#ff').value, to: $('#fto').value });
    for (const [k, v] of [...q]) if (!v) q.delete(k);
    list = await api('/transactions?' + q); $('#list').innerHTML = txRows(list, true); icons();
    $$('[data-edit]').forEach(b => b.onclick = () => txModal(list.find(t => t._id === b.dataset.edit)));
    $$('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Delete this transaction?')) return; try { await api('/transactions/' + b.dataset.del, 'DELETE'); toast('Transaction deleted'); load(); } catch (x) { toast(x.message); } });
  };
  $$('.filters input,.filters select').forEach(el => el.oninput = () => { clearTimeout(timer); timer = setTimeout(() => load().catch(x => toast(x.message)), 250); });
  await load();
}

/* ---------- Budgets ---------- */
async function budgets() {
  const month = new Date().toISOString().slice(0, 7), list = await api('/budgets?month=' + month); notify(list);
  $('#view').innerHTML = `<div class="head"><h2>Budgets · ${month}</h2><button class="btn gold-bg" id="add"><i data-lucide="plus"></i>Set budget</button></div>
  <div class="card">${list.length ? list.map(b => `<div class="row" style="align-items:flex-start"><div style="flex:1">${budgetBar(b)}</div><button class="btn sm danger" data-del="${b._id}">Delete</button></div>`).join('') : empty('No budgets for this month', 'Set a spending limit for a category to start tracking.')}</div>`;
  $('#add').onclick = () => modal('Set monthly budget', `<label>Category<select name="category">${opts(CATS.expense)}</select></label><label>Monthly limit<input name="limit" type="number" min="1" step="0.01"></label><input type="hidden" name="month" value="${month}">`,
    async d => { await api('/budgets', 'POST', d); toast('Budget saved'); route(); });
  $$('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Delete this budget?')) return; await api('/budgets/' + b.dataset.del, 'DELETE'); toast('Budget deleted'); route(); });
}

/* ---------- Goals ---------- */
async function goals() {
  const list = await api('/goals'), done = list.filter(g => g.saved >= g.target), going = list.filter(g => g.saved < g.target);
  const card = g => `<div class="card">${goalBar(g)}${g.deadline ? `<small class="muted">Target date ${day(g.deadline)}</small><br>` : ''}<div style="margin-top:.8rem;display:flex;gap:.5rem"><button class="btn sm" data-add="${g._id}">Add savings</button><button class="btn sm danger" data-del="${g._id}">Delete</button></div></div>`;
  $('#view').innerHTML = `<div class="head"><h2>Savings goals</h2><button class="btn gold-bg" id="add"><i data-lucide="plus"></i>New goal</button></div>
  <h3 style="margin-bottom:.8rem">Ongoing</h3><div class="grid g2">${going.map(card).join('') || `<div class="card">${empty('No ongoing goals', 'Create a goal to start saving toward it.')}</div>`}</div>
  <h3 style="margin:1.5rem 0 .8rem">Completed</h3><div class="grid g2">${done.map(card).join('') || `<div class="card">${empty('Nothing completed yet', 'Finished goals appear here.')}</div>`}</div>`;
  $('#add').onclick = () => modal('New savings goal', `<label>Goal name<input name="name" maxlength="80"></label><label>Target amount<input name="target" type="number" min="1" step="0.01"></label><label>Already saved<input name="saved" type="number" min="0" step="0.01" value="0"></label><label>Target date (optional)<input name="deadline" type="date"></label>`,
    async d => { await api('/goals', 'POST', d); toast('Goal created'); route(); });
  $$('[data-add]').forEach(b => b.onclick = () => modal('Add savings', '<label>Amount<input name="amount" type="number" min="0.01" step="0.01"></label>',
    async d => { await api(`/goals/${b.dataset.add}/contribute`, 'POST', d); toast('Contribution recorded'); route(); }));
  $$('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Delete this goal?')) return; await api('/goals/' + b.dataset.del, 'DELETE'); toast('Goal deleted'); route(); });
}

/* ---------- Analytics ---------- */
async function analytics() {
  const s = await api('/summary'); notify(s.budgets); let p = 'monthly';
  $('#view').innerHTML = `<div class="head"><h2>Analytics</h2><select id="per" style="width:auto"><option value="weekly">Weekly</option><option value="monthly" selected>Monthly</option><option value="yearly">Yearly</option></select></div>
  <div class="grid g2"><div class="card"><h3>Income vs expenses</h3><div class="chart"><canvas id="a1"></canvas></div></div><div class="card"><h3>Spending by category</h3><div id="catbox"></div></div>
  <div class="card"><h3>Category totals</h3><div id="cattbl"></div></div></div>`;
  const draw = () => {
    cleanup(); const sr = s.series[p], cs = s.categories[p];
    chart('#a1', { type: 'bar', data: { labels: sr.map(x => x.label), datasets: [{ label: 'Income', data: sr.map(x => x.income), backgroundColor: '#F1D98A', borderRadius: 4 }, { label: 'Expenses', data: sr.map(x => x.expense), backgroundColor: '#5c5c5c', borderRadius: 4 }] } });
    $('#catbox').innerHTML = cs.length ? '<div class="chart"><canvas id="a2"></canvas></div>' : empty('No spending in this period', 'Try another period.');
    if (cs.length) chart('#a2', { type: 'pie', data: { labels: cs.map(c => c.category), datasets: [{ data: cs.map(c => c.total), backgroundColor: PAL, borderColor: '#151515' }] }, options: { plugins: { legend: { position: 'right' } } } });
    const tot = cs.reduce((a, c) => a + c.total, 0);
    $('#cattbl').innerHTML = cs.length ? `<div class="tw"><table><tbody>${cs.map(c => `<tr><td>${esc(c.category)}</td><td>${fmt(c.total)}</td><td class="gold">${Math.round(c.total / tot * 100)}%</td></tr>`).join('')}</tbody></table></div>` : empty('Nothing to show', 'Add expenses to see category totals.');
  };
  $('#per').onchange = e => { p = e.target.value; draw(); }; draw();
}

/* ---------- Settings ---------- */
async function settings() {
  $('#view').innerHTML = `<div class="head"><h2>Settings</h2></div><div class="grid g2">
  <form class="card" id="pf" novalidate><h3>Profile and preferences</h3><label>Full name<input name="name" value="${esc(me.name)}"></label><label>Email<input name="email" type="email" value="${esc(me.email)}"></label>
  <label>Currency<select name="currency">${['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'].map(c => `<option ${c === me.currency ? 'selected' : ''}>${c}</option>`).join('')}</select></label><div class="err"></div><button class="btn gold-bg">Save changes</button></form>
  <form class="card" id="pw" novalidate><h3>Change password</h3><label>Current password<input name="current" type="password" autocomplete="current-password"></label><label>New password<input name="next" type="password" autocomplete="new-password"></label><div class="err"></div><button class="btn gold-bg">Update password</button></form></div>`;
  const wire = (id, fn, ok) => $(id).onsubmit = async e => { e.preventDefault(); const er = $('.err', e.target); er.textContent = '';
    try { await fn(Object.fromEntries(new FormData(e.target))); e.target.reset?.(); toast(ok); } catch (x) { er.textContent = x.message; } };
  $('#pf').onsubmit = async e => { e.preventDefault(); const er = $('.err', e.target); er.textContent = ''; try { me = await api('/auth/profile', 'PUT', Object.fromEntries(new FormData(e.target))); $('#hello').textContent = 'Welcome, ' + me.name.split(' ')[0]; $('#avatar').textContent = me.name[0].toUpperCase(); toast('Profile saved'); } catch (x) { er.textContent = x.message; } };
  wire('#pw', d => api('/auth/password', 'PUT', d), 'Password updated');
}

/* ---------- Boot ---------- */
(async () => {
  icons();
  try { me = await api('/auth/me'); enter(); } catch { showAuth(location.hash === '#register' ? 'register' : 'login'); }
})();
