const $ = id => document.getElementById(id);
const rupee = n => '₹' + n.toLocaleString('en-IN');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const tx = $('tx').elements;
const keywords = { Food: /zomato|swiggy|food|lunch|dinner|tea/i, Travel: /bus|uber|ola|train|petrol|metro/i, Study: /book|notes|course|fees/i, Shopping: /amazon|flipkart|clothes/i, Bills: /recharge|bill|rent|wifi/i };
let data, editing = null;
const ymd = d => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
$('month').value = ymd(new Date()).slice(0, 7);
tx.date.value = ymd(new Date());

async function api(url, method = 'GET', body) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('token') }, body: body && JSON.stringify(body) });
  if (res.status === 401) { location.replace('index.html'); return new Promise(() => {}); }
  const out = await res.json();
  if (!res.ok) { toast(out.error); throw new Error(out.error); }
  return out;
}
const name = id => data.categories.find(c => c.id === id).name;
const inMonth = m => data.transactions.filter(t => t.date.startsWith(m));
const total = (list, type) => Math.round(list.filter(t => t.type === type).reduce((s, t) => s + t.amount, 0) * 100) / 100;
const shift = (m, by) => { const [y, mo] = m.split('-').map(Number); return ymd(new Date(y, mo - 1 + by, 1)).slice(0, 7); };
const bar = (label, value, max, color = '') => `<div>${label}</div><div class="bar"><i style="width:${Math.min(100, value / max * 100 || 0)}%;background:${color}"></i></div>`;

function render() {
  const m = $('month').value, list = inMonth(m);
  const income = total(list, 'income'), spent = total(list, 'expense');
  $('summary').innerHTML = [['Income', income, 'income'], ['Expenses', spent, 'expense'], ['Balance', Math.round((income - spent) * 100) / 100, '']]
    .map(([l, v, c]) => `<div class="card">${l}<div class="big ${c}">${rupee(v)}</div></div>`).join('');
  const cats = data.categories.map(c => ({ ...c, spent: total(list.filter(t => t.category_id === c.id), 'expense') }));
  $('bycat').innerHTML = cats.filter(c => c.spent).map(c => bar(`${esc(c.name)} ${rupee(c.spent)} (${Math.round(c.spent / spent * 100)}%)`, c.spent, spent)).join('') || 'No expenses yet';

  const tips = [], diff = Math.round(spent - total(inMonth(shift(m, -1)), 'expense'));
  if (diff) tips.push(`You spent ${rupee(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than last month.`);
  const today = new Date(), days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  if (m === ymd(today).slice(0, 7) && spent) {
    const soFar = total(list.filter(t => t.date <= ymd(today)), 'expense');
    tips.push(`Forecast for month end: ${rupee(Math.round(soFar / today.getDate() * days))}.`);
  }
  $('limits').innerHTML = data.budgets.filter(b => b.month === m).map(b => {
    const c = cats.find(c => c.id === b.category_id), used = c.spent / b.amount;
    if (used > 1) tips.push(`${c.name} is over budget. Try cutting back.`);
    else if (used >= 0.8) tips.push(`You have used ${Math.round(used * 100)}% of your ${c.name} budget.`);
    return `<div class="card">${bar(`<b>${esc(c.name)}</b><br>${rupee(c.spent)} of ${rupee(b.amount)}`, c.spent, b.amount, used > 1 ? 'var(--expense)' : used >= 0.8 ? '#d97706' : 'var(--income)')}</div>`;
  }).join('') || 'No budgets set for this month';
  $('insights').innerHTML = tips.map(t => { const over = /over budget/.test(t); return `<div class="card ${over ? 'danger' : ''}"><span class="icon">${over ? '🚨' : /used/.test(t) ? '⚠️' : '💡'}</span>${esc(t)}</div>`; }).join('');
  const colors = ['#facc15', '#a1a1aa', '#ca8a04', '#52525b', '#fde68a', '#d4d4d8', '#854d0e'];
  let at = 0; const used = cats.filter(c => c.spent);
  const stops = used.map((c, i) => `${colors[i % 7]} ${at}% ${at += c.spent / spent * 100}%`);
  $('pie').innerHTML = used.length ? `<div class="donut" style="background:conic-gradient(${stops})"></div><div class="legend">${used.map((c, i) => `<span style="border-left:12px solid ${colors[i % 7]};padding-left:6px">${esc(c.name)} ${rupee(c.spent)} (${Math.round(c.spent / spent * 100)}%)</span>`).join('')}</div>` : 'No expenses yet';

  const q = $('search').value.toLowerCase(), f = +$('filter').value;
  $('list').innerHTML = list.filter(t => (t.note || '').toLowerCase().includes(q) && (!f || t.category_id === f)).map(t =>
    `<div class="item"><span>${esc(t.note) || '-'}<br><small>${t.date} · ${esc(t.mode)} · ${esc(name(t.category_id))}</small></span><b class="${t.type}">${t.type === 'income' ? '+' : '−'}${rupee(t.amount)}</b><button data-edit="${t.id}">Edit</button><button data-del="${t.id}">Delete</button></div>`).join('') || 'No transactions';

  const months = [-3, -2, -1, 0].map(i => shift(m, i)), values = months.map(x => total(inMonth(x), 'expense'));
  $('trend').innerHTML = `<div class="columns">${months.map((x, i) => `<div>${rupee(values[i])}<i style="height:${values[i] / Math.max(...values, 1) * 240}px"></i>${x}</div>`).join('')}</div>`;
  enhance(list, cats, income, spent, m);
  extras();
}
async function load() {
  data = await api('/api/data');
  const options = data.categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  for (const s of [tx.category_id, $('budget').elements.category_id]) { const old = s.value; s.innerHTML = options; if (old) s.value = old; }
  const f = $('filter').value;
  $('filter').innerHTML = '<option value="0">All categories</option>' + options;
  $('filter').value = f || '0';
  const h = new Date().getHours();
  $('hello').innerHTML = `${h < 12 ? '🌅 Good morning' : h < 17 ? '☀️ Good afternoon' : '🌙 Good evening'},<br>${esc(data.user.name)}<br><small>Every rupee counts</small>`;
  render();
  chips();
}
const pick = n => { const c = data.categories.find(c => c.name === n); if (c) tx.category_id.value = c.id; };
tx.note.oninput = () => pick(Object.keys(keywords).find(k => keywords[k].test(tx.note.value)));
tx.type.onchange = () => pick(tx.type.value === 'income' ? 'Income' : 'Other');
$('tx').onsubmit = async e => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  body.category_id = +body.category_id; body.amount = +body.amount;
  await api('/api/transactions' + (editing ? '/' + editing : ''), editing ? 'PUT' : 'POST', body);
  toast('Saved successfully');
  $('month').value = body.date.slice(0, 7);
  e.target.reset();
  await load();
  toast('Transaction saved');
};
$('tx').onreset = () => { editing = null; setTimeout(() => tx.date.value = ymd(new Date())); };
$('list').onclick = async e => {
  const { edit, del } = e.target.dataset;
  if (del && await ask('Delete this entry?')) { await api('/api/transactions/' + del, 'DELETE'); toast('Entry deleted'); load(); }
  if (edit) {
    const t = data.transactions.find(t => t.id === +edit);
    for (const k of ['note', 'amount', 'type', 'category_id', 'date', 'mode']) tx[k].value = t[k];
    editing = t.id;
    scrollTo(0, 0);
  }
};
$('budget').onsubmit = async e => {
  e.preventDefault();
  const f = e.target.elements;
  await api('/api/budgets', 'POST', { category_id: +f.category_id.value, amount: +f.amount.value, month: $('month').value });
  f.amount.value = '';
  toast('Budget saved');
  load();
};
$('export').onclick = () => {
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [['Date', 'Note', 'Category', 'Type', 'Mode', 'Amount'], ...inMonth($('month').value).map(t => [t.date, t.note, name(t.category_id), t.type, t.mode, t.amount])];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' }));
  a.download = `expenses-${$('month').value}.csv`;
  a.click();
};
function show() {
  const page = location.hash.slice(1) || 'dashboard';
  scrollTo(0, 0);
  document.querySelectorAll('section').forEach(s => s.hidden = s.id !== page);
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('active', a.hash === '#' + page));
}
onhashchange = show;
$('month').onchange = $('search').oninput = $('filter').onchange = render;
$('logout').onclick = () => { localStorage.removeItem('token'); location.href = 'index.html'; };
show();
load();
function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text;
  document.body.append(t); setTimeout(() => t.remove(), 3000);
}

function enhance(list, cats, income, spent, m) {
  const icons = { Food: '🍔', Travel: '🚌', Study: '📚', Shopping: '🛍️', Bills: '🧾', Income: '💰', Other: '📦' };
  const meter = (pct, color) => `<div class="bar"><i style="width:${Math.min(100, pct)}%;background:${color}"></i></div>`;
  const pct = income ? Math.round(spent / income * 100) : 0;
  $('hero').innerHTML = `<small>MONEY LEFT THIS MONTH</small><div class="huge">${rupee(income - spent)}</div>You spent ${pct}% of your income${meter(pct, 'var(--primary)')}`;
  ['↓ Money you received', '↑ Money you spent', '= Income minus expenses'].forEach((t, i) => $('summary').children[i].insertAdjacentHTML('beforeend', `<small>${t}</small>`));
  $('bycat').innerHTML = '';
  const row = (t, buttons) => `<div class="item"><em>${icons[name(t.category_id)] || '📦'}</em><span><b>${esc(t.note) || '-'}</b><br><small>${t.date} · ${esc(t.mode)}</small></span><u>${esc(name(t.category_id))}</u><b class="${t.type}">${t.type === 'income' ? '+' : '−'}${rupee(t.amount)}</b>${buttons ? `<button data-edit="${t.id}">✏️ Edit</button><button data-del="${t.id}">🗑️ Delete</button>` : ''}</div>`;
  $('recent').innerHTML = list.slice(0, 3).map(t => row(t)).join('') || 'No entries yet';
  const q = $('search').value.toLowerCase(), f = +$('filter').value;
  $('list').innerHTML = list.filter(t => (t.note || '').toLowerCase().includes(q) && (!f || t.category_id === f)).map(t => row(t, true)).join('') || 'No entries yet';
  const set = data.budgets.filter(b => b.month === m), limit = set.reduce((s, b) => s + b.amount, 0);
  const used = set.reduce((s, b) => s + cats.find(c => c.id === b.category_id).spent, 0);
  $('total').innerHTML = `<small>TOTAL BUDGET</small><div class="huge">${rupee(used)} <small>of ${rupee(limit)}</small></div>${meter(used / limit * 100 || 0, 'var(--primary)')}`;
  const now = new Date(), left = m === ymd(now).slice(0, 7) ? new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1 : 0;
  $('limits').innerHTML = set.map(b => {
    const c = cats.find(c => c.id === b.category_id), p = Math.round(c.spent / b.amount * 100), rest = b.amount - c.spent;
    const [status, color] = p > 100 ? ['🔴 Over budget', '#ef4444'] : p >= 80 ? ['🟡 Almost full', '#facc15'] : ['🟢 Safe', '#22c55e'];
    return `<div class="card"><h2>${icons[c.name] || '📦'} ${esc(c.name)}</h2><b>${status}</b><div class="huge">${p}%</div>${meter(p, color)}Spent ${rupee(c.spent)} of ${rupee(b.amount)}<p>${rest < 0 ? `You crossed the limit by ${rupee(-rest)}` : `${rupee(rest)} left${left ? `, about ${rupee(Math.floor(rest / left))} a day` : ''}`}</p></div>`;
  }).join('') || 'No budgets set yet';
}

let by = 'month';
function period(date, type) {
  if (type === 'day') return date;
  if (type === 'month') return date.slice(0, 7);
  if (type === 'year') return date.slice(0, 4);
  const d = new Date(date + 'T00:00:00');
  d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  return 'Week of ' + ymd(d);
}
function groups(type) {
  const g = {};
  data.transactions.forEach(t => (g[period(t.date, type)] ||= []).push(t));
  return g;
}
const lines = list => list.map(t => `<div class="item"><span>${esc(t.note) || '-'}<br><small>${t.date} · ${esc(name(t.category_id))}</small></span><b class="${t.type}">${rupee(t.amount)}</b></div>`).join('') || 'No entries';
function extras() {
  const g = groups(by);
  $('past').innerHTML = Object.keys(g).sort().reverse().map((k, i) => `<details class="card" ${i ? '' : 'open'}><summary><b>${k}</b><span class="income">+${rupee(total(g[k], 'income'))}</span><span class="expense">−${rupee(total(g[k], 'expense'))}</span></summary>${lines(g[k])}</details>`).join('') || '<div class="card">No history yet</div>';
  compare();
}
function compare() {
  if (!data.transactions.length) return $('result').innerHTML = '<div class="card">Add a transaction to start comparing.</div>';
  const type = $('by').value, g = groups(type), keys = Object.keys(g).sort().reverse();
  ['first', 'second'].forEach((id, i) => {
    const old = $(id).value;
    $(id).innerHTML = keys.map(k => `<option>${k}</option>`).join('');
    $(id).value = keys.includes(old) ? old : keys[1 - i] || keys[0];
  });
  if (!keys.length) return $('result').innerHTML = '<div class="card">Add some entries first.</div>';
  const a = g[$('first').value] || [], b = g[$('second').value] || [], x = total(a, 'expense'), y = total(b, 'expense');
  const rows = data.categories.map(c => {
    const pick = l => l.filter(t => t.category_id === c.id && t.type === 'expense');
    return { c, l: [...pick(a), ...pick(b)], x: total(pick(a), 'expense'), y: total(pick(b), 'expense') };
  }).filter(r => r.x || r.y);
  const max = Math.max(...rows.flatMap(r => [r.x, r.y]), 1), top = [...rows].sort((p, q) => (q.y - q.x) - (p.y - p.x))[0];
  const line = (v, color) => `<div class="bar"><i style="width:${v / max * 100}%;background:${color}"></i></div>`;
  $('result').innerHTML = `<div class="card"><div class="huge">${y >= x ? '▲' : '▼'} ${rupee(Math.abs(y - x))}</div>You spent ${y >= x ? 'more' : 'less'} in ${$('second').value} than in ${$('first').value}.${top && top.y > top.x ? ` Biggest increase: <b>${esc(top.c.name)}</b>.` : ''}</div>` +
    rows.map(r => `<details class="card"><summary><b>${esc(r.c.name)}</b><span>${rupee(r.x)} → ${rupee(r.y)}</span></summary>${line(r.x, '#a1a1aa')}${line(r.y, '#facc15')}${lines(r.l)}</details>`).join('');
}
$('tabs').onclick = e => { if (!e.target.dataset.by) return; by = e.target.dataset.by; [...$('tabs').children].forEach(b => b.classList.toggle('on', b === e.target)); extras(); };
$('by').onchange = () => { $('first').value = $('second').value = ''; compare(); };
$('first').onchange = $('second').onchange = compare;
function chips() {
  $('chips').innerHTML = [...tx.category_id.options].map(o => `<button type="button" data-cat="${o.value}" class="${o.value === tx.category_id.value ? 'on' : ''}">${o.text}</button>`).join('');
  [...$('kind').children].forEach(b => b.classList.toggle('on', b.dataset.kind === tx.type.value));
}
$('chips').onclick = e => { if (e.target.dataset.cat) { tx.category_id.value = e.target.dataset.cat; chips(); } };
$('kind').onclick = e => { if (e.target.dataset.kind) { tx.type.value = e.target.dataset.kind; tx.type.onchange(); chips(); } };
$('tx').addEventListener('input', chips);
$('tx').addEventListener('reset', () => setTimeout(chips));
$('list').addEventListener('click', e => { if (e.target.dataset.edit) chips(); });
$('summary').onclick = () => location.hash = 'transactions';
$('hero').onclick = () => location.hash = 'history';
$('insights').onclick = () => location.hash = 'budgets';
$('pie').onclick = () => location.hash = 'compare';
function ask(text) {
  const d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog"><h3>${esc(text)}</h3><button value="no">Cancel</button> <button class="primary" value="yes">Delete</button></form>`;
  document.body.append(d); d.showModal();
  return new Promise(done => d.onclose = () => { done(d.returnValue === 'yes'); d.remove(); });
}
function ask(text) {
  const d = document.createElement('dialog');
  d.innerHTML = `<h3>${text}</h3><form method="dialog" class="row"><button value="no">Cancel</button><button value="yes" class="primary">Yes, delete</button></form>`;
  document.body.append(d); d.showModal();
  return new Promise(done => d.onclose = () => { done(d.returnValue === 'yes'); d.remove(); });
}
