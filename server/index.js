// Munim Ji server: serves the app and the agent API on one port (3000).
// Starts with no keys: without LLM_API_KEY it runs in "basic" mode and the browser uses its rules.
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { load, reset, dataFile } from './store.js';
import { addCredit, runTool, list_unpaid, get_balance } from './tools.js';
import { aiEnabled, runAgent, readSms, MODEL } from './agent.js';
import { LANGS } from './i18n.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = path.join(ROOT, 'munim-ji.html');

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  const mode = () => (aiEnabled() ? 'ai' : 'basic');

  app.get('/api/state', (req, res) => {
    const db = load();
    res.json({
      meta: { mode: mode(), model: aiEnabled() ? MODEL : null, speech: process.env.SPEECH_API_KEY ? 'provider' : 'browser' },
      account: get_balance(),
      members: db.members.map(m => ({ name: m.name, phone: m.phone, due: m.due })),
      payments: db.payments,
      unpaid: list_unpaid(),
    });
  });

  // Every bank SMS enters here (from the browser's onIncomingSms). OTPs never reach a model.
  app.post('/api/sms', async (req, res) => {
    const text = String(req.body && req.body.text || '').slice(0, 1000);
    if (!text.trim()) return res.status(400).json({ error: 'text required' });
    if (load().payments.some(p => p.sms === text)) return res.json({ kind: 'ignored', reason: 'duplicate' });
    const r = await readSms(text);
    if (r.kind !== 'credit') return res.json({ kind: 'ignored', reason: r.reason, via: r.via });
    const p = addCredit({ from: r.name, amount: r.amount, sms: text, balanceAfter: r.balanceAfter });
    res.json({ kind: 'credit', via: r.via, payment: p });
  });

  // One agent turn. Without a key, answers { mode: 'basic' } and the browser uses its rules.
  app.post('/api/agent', async (req, res) => {
    if (!aiEnabled()) return res.json({ mode: 'basic' });
    const b = req.body || {};
    const lang = LANGS.includes(b.lang) ? b.lang : 'en';
    const text = String(b.text || '').trim();
    if (!text) return res.status(400).json({ error: 'text required' });
    const payment = b.paymentId ? load().payments.find(p => p.id === b.paymentId) || null : null;
    const history = Array.isArray(b.history) ? b.history.filter(h => h && typeof h.text === 'string') : [];
    try {
      const out = await runAgent({ text, lang, history, payment });
      res.json({ mode: 'ai', ...out });
    } catch (e) {
      console.error('agent error:', e && e.message);
      res.json({ mode: 'error', error: 'agent_unavailable' });   // the browser falls back to rules for this turn
    }
  });

  // Basic mode writes the same ledger through these (only the write tools the rules need).
  const BASIC_TOOLS = ['mark_payment', 'add_note'];
  app.post('/api/tools/:name', (req, res) => {
    if (!BASIC_TOOLS.includes(req.params.name)) return res.status(404).json({ error: 'unknown tool' });
    const actions = [];
    res.json({ result: runTool(req.params.name, req.body || {}, actions), actions });
  });

  // Demo only: start the ledger over.
  app.post('/api/reset', (req, res) => { reset(); res.json({ ok: true }); });

  app.get(['/', '/munim-ji', '/munim-ji.html'], (req, res) => res.sendFile(PAGE));
  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  load();
  createApp().listen(port, () => {
    console.log(`Munim Ji on http://localhost:${port}  (mode: ${aiEnabled() ? 'ai, model ' + MODEL : 'basic: AI key not set'})`);
    console.log(`Ledger: ${dataFile()}`);
  });
}
