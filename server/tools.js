// The agent's tools. Every number the agent speaks comes from here, read from the real ledger.
// Each tool validates its own input (model output is untrusted) and returns plain JSON.
import { load, save } from './store.js';
import { reminderText } from './i18n.js';

const CATEGORIES = ['chit', 'personal', 'other'];

export const monthKey = d => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`;
};

/* ---------- name matching (same idea as the browser: exact, close, or not a member) ---------- */
const norm = s => String(s || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
function lev(a, b) {
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
const sim = (a, b) => (!a || !b) ? 0 : 1 - lev(a, b) / Math.max(a.length, b.length);
const soundKey = s => norm(s).replace(/\s+/g, '').replace(/x/g, 'ks').replace(/w/g, 'v').replace(/(sh|ch|z)/g, 's')
  .replace(/ph/g, 'f').replace(/[aeiouy]+/g, 'a').replace(/h/g, '').replace(/(.)\1+/g, '$1');

/** { member, exact } for the closest member (score ≥ 0.75), else null. */
export function findMember(name) {
  const n = norm(name);
  if (!n) return null;
  let best = null;
  for (const m of load().members) {
    const full = norm(m.name), first = full.split(' ')[0];
    if (n === full || n === first) return { member: m, exact: true };
    const score = Math.max(sim(n, full), sim(n, first), sim(soundKey(n), soundKey(full)), sim(soundKey(n), soundKey(first)));
    if (!best || score > best.score) best = { member: m, score, exact: false };
  }
  return best && best.score >= 0.75 ? best : null;
}

/* ---------- helpers ---------- */
function periodRange(period, now = new Date()) {
  const p = String(period || 'this_month').toLowerCase();
  const start = new Date(now), end = new Date(now);
  if (/^\d{4}-\d{2}$/.test(p)) {
    const [y, m] = p.split('-').map(Number);
    return { label: p, from: new Date(y, m - 1, 1), to: new Date(y, m, 1) };
  }
  if (p === 'today') { start.setHours(0, 0, 0, 0); end.setTime(start.getTime() + 864e5); return { label: 'today', from: start, to: end }; }
  if (p === 'this_week') { start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); return { label: 'this_week', from: start, to: new Date(start.getTime() + 7 * 864e5) }; }
  if (p === 'last_month') return { label: 'last_month', from: new Date(now.getFullYear(), now.getMonth() - 1, 1), to: new Date(now.getFullYear(), now.getMonth(), 1) };
  if (p === 'all') return { label: 'all', from: new Date(0), to: new Date(8.64e15) };
  return { label: 'this_month', from: new Date(now.getFullYear(), now.getMonth(), 1), to: new Date(now.getFullYear(), now.getMonth() + 1, 1) };
}

const publicPayment = p => ({
  id: p.id, received_at: p.receivedAt, from: p.from, amount: p.amount, status: p.status,
  category: p.category, member: p.member, for_whom: p.forWhom, period: p.period, notes: p.notes,
});

/* ---------- tools ---------- */
export function get_balance() {
  const { account } = load();
  return { balance: account.balance, as_of: account.updatedAt, currency: 'INR' };
}

export function get_total_received({ period } = {}) {
  const r = periodRange(period);
  const by = { chit: 0, personal: 0, other: 0, unassigned: 0 };
  let total = 0, count = 0;
  for (const p of load().payments) {
    const t = new Date(p.receivedAt);
    if (t < r.from || t >= r.to) continue;
    total += p.amount; count++;
    by[p.category || 'unassigned'] += p.amount;
  }
  return { period: r.label, total, count, by_category: by };
}

export function list_unpaid({ month } = {}) {
  const m = /^\d{4}-\d{2}$/.test(String(month || '')) ? month : monthKey(new Date());
  const db = load();
  const rows = db.members.map(mem => {
    const paid = db.payments.filter(p => p.category === 'chit' && p.member === mem.name && p.period === m).reduce((s, p) => s + p.amount, 0);
    return { name: mem.name, due: mem.due, paid, pending: Math.max(0, mem.due - paid) };
  }).filter(r => r.pending > 0);
  return { month: m, count: rows.length, total_pending: rows.reduce((s, r) => s + r.pending, 0), members: rows };
}

export function list_members() {
  return { members: load().members.map(m => ({ name: m.name, monthly_due: m.due })) };
}

export function list_recent_payments({ n } = {}) {
  const k = Math.min(20, Math.max(1, parseInt(n, 10) || 5));
  return { payments: load().payments.slice(-k).reverse().map(publicPayment) };
}

/** The payment to edit: by id, or else the newest payment from a payer named by the owner. */
function findPayment(db, { id, payer } = {}) {
  if (id) return db.payments.find(x => x.id === id) || null;
  const want = String(payer || '').toLowerCase().trim();
  if (!want) return null;
  const hits = db.payments.filter(x => {
    const from = String(x.from || '').toLowerCase().trim();
    return from && (from === want || from.includes(want) || want.includes(from) || lev(from, want) <= 2);
  });
  return hits.sort((a, b) => String(b.receivedAt).localeCompare(String(a.receivedAt)))[0] || null;
}

export function mark_payment({ id, ids, scope, payer, category, member, for_whom, period, note } = {}, actions = []) {
  // "All payments" = every payment received this month (the owner confirms the count before this is used).
  if (scope === 'all_this_month' && !(Array.isArray(ids) && ids.length)) {
    const now = monthKey(new Date());
    ids = load().payments.filter(p => monthKey(p.receivedAt) === now).map(p => p.id);
    if (!ids.length) return { error: 'no_payments_this_month' };
  }
  // Several payments at once (e.g. "send p1 to p7 to Satish"): the same marking for each one.
  if (Array.isArray(ids) && ids.length) {
    const results = ids.slice(0, 50).map(x => mark_payment({ id: String(x), category, member, for_whom, period, note }, actions));
    return { ok: results.every(r => r.ok), count: results.filter(r => r.ok).length, results };
  }
  const db = load();
  const p = findPayment(db, { id, payer });
  if (!p) return { error: 'payment_not_found', id: id || null, payer: payer || null };
  if (!CATEGORIES.includes(category)) return { error: 'bad_category', allowed: CATEGORIES };

  let memberName = null, forWhom = null;
  if (category === 'chit') {
    const m = findMember(member || p.from);
    if (!m) return { error: 'not_a_member', said: member || p.from, members: db.members.map(x => x.name), hint: 'Ask the owner whose chit installment this is.' };
    if (!m.exact) return { error: 'unsure_member', said: member || p.from, closest: m.member.name, hint: `Ask: did they mean ${m.member.name}?` };
    memberName = m.member.name;
  } else if (category === 'other') {
    if (!for_whom || !String(for_whom).trim()) return { error: 'for_whom_missing', hint: 'Ask the owner who this money is for.' };
    const m = findMember(for_whom);
    forWhom = m && m.exact ? m.member.name : String(for_whom).trim().slice(0, 60);
  }
  const per = /^\d{4}-\d{2}$/.test(String(period || '')) ? period : monthKey(p.receivedAt);

  const wasAssigned = p.status === 'assigned';
  Object.assign(p, { status: 'assigned', category, member: memberName, forWhom, period: per });
  // A correction replaces the old note; a first marking adds to the notes.
  if (note && String(note).trim()) {
    const text = String(note).trim().slice(0, 200);
    if (wasAssigned) p.notes = [text]; else p.notes.push(text);
  }
  save();
  actions.push({ type: 'payment_marked', id: p.id }, { type: 'ledger_changed' });
  return { ok: true, corrected: wasAssigned, payment: publicPayment(p) };
}

export function add_note({ id, text } = {}, actions = []) {
  const p = load().payments.find(x => x.id === id);
  if (!p) return { error: 'payment_not_found', id };
  if (!text || !String(text).trim()) return { error: 'empty_note' };
  p.notes.push(String(text).trim().slice(0, 200));
  save();
  actions.push({ type: 'ledger_changed' });
  return { ok: true, payment: publicPayment(p) };
}

export function prepare_whatsapp_reminder({ member, lang } = {}, actions = []) {
  const m = findMember(member);
  if (!m) return { error: 'not_a_member', said: member, members: load().members.map(x => x.name) };
  if (!m.exact) return { error: 'unsure_member', said: member, closest: m.member.name, hint: `Ask: did they mean ${m.member.name}?` };
  const row = list_unpaid().members.find(r => r.name === m.member.name);
  if (!row) return { error: 'already_paid', member: m.member.name };
  const text = reminderText(lang, m.member.name.split(' ')[0], row.pending);
  const link = `https://wa.me/${m.member.phone}?text=${encodeURIComponent(text)}`;
  actions.push({ type: 'whatsapp', member: m.member.name, phone: m.member.phone, text, link });
  return { ok: true, member: m.member.name, pending: row.pending, prepared: true,
           note: 'A WhatsApp button is now on the owner\'s screen. Nothing is sent until the owner taps Send.' };
}

/** Store a credit that arrived by SMS. Returns the stored payment. */
/** The owner says a member has paid this month (cash or outside the bank SMS): record it so the reminder list is right. */
export function record_member_payment({ member, amount, period, note } = {}, actions = []) {
  const db = load();
  const m = findMember(member);
  if (!m) return { error: 'not_a_member', said: member || null, members: db.members.map(x => x.name) };
  if (!m.exact) return { error: 'unsure_member', said: member, closest: m.member.name, hint: `Ask: did they mean ${m.member.name}?` };
  const per = /^\d{4}-\d{2}$/.test(String(period || '')) ? period : monthKey(new Date());
  const paid = db.payments.filter(p => p.category === 'chit' && p.member === m.member.name && p.period === per).reduce((s, p) => s + p.amount, 0);
  const amt = Number(amount) > 0 ? Math.round(Number(amount)) : Math.max(0, m.member.due - paid);
  if (!amt) return { error: 'already_paid', member: m.member.name, paid };
  const p = {
    id: 'p' + db.nextId++, receivedAt: new Date().toISOString(), from: m.member.name, amount: amt,
    sms: 'recorded by the owner by voice', status: 'assigned', category: 'chit', member: m.member.name,
    forWhom: null, period: per, notes: note ? [String(note).trim().slice(0, 200)] : [],
  };
  db.payments.push(p);
  save();
  actions.push({ type: 'ledger_changed' });
  return { ok: true, member: m.member.name, amount: amt, period: per, payment: publicPayment(p) };
}

export function addCredit({ from, amount, sms, balanceAfter }) {
  const db = load();
  const p = {
    id: 'p' + db.nextId++, receivedAt: new Date().toISOString(), from, amount, sms,
    status: 'new', category: null, member: null, forWhom: null, period: null, notes: [],
  };
  db.payments.push(p);
  db.account.balance = balanceAfter != null ? balanceAfter : db.account.balance + amount;
  db.account.updatedAt = p.receivedAt;
  save();
  return p;
}

export const TOOL_IMPLS = { get_balance, get_total_received, list_unpaid, list_members, list_recent_payments, mark_payment, add_note, prepare_whatsapp_reminder, record_member_payment };

/** Run a tool by name with untrusted input. Never throws. */
export function runTool(name, input, actions) {
  const fn = TOOL_IMPLS[name];
  if (!fn) return { error: 'unknown_tool', name };
  try {
    return fn(input && typeof input === 'object' ? input : {}, actions);
  } catch (e) {
    return { error: 'tool_failed', message: String(e && e.message || e).slice(0, 200) };
  }
}
