// Munim Ji server: serves the app and the agent API on one port (3000).
// Starts with no keys: without LLM_API_KEY it runs in "basic" mode and the browser uses its rules.
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { load, reset, dataFile } from './store.js';
import { addCredit, runTool, list_unpaid, get_balance } from './tools.js';
import { aiEnabled, runAgent, readSms, modelName } from './agent.js';
import { provider } from './llm.js';
import { LANGS } from './i18n.js';
import { speechEnabled, speechProvider, synthesize, transcribe } from './speech.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = path.join(ROOT, 'munim-ji.html');

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '32kb' }));
  app.use(express.static(path.join(ROOT, 'public')));   // logo.png and other static files

  const mode = () => (aiEnabled() ? 'ai' : 'basic');

  app.get('/api/state', (req, res) => {
    const db = load();
    res.json({
      meta: { mode: mode(), provider: aiEnabled() ? provider() : null, model: aiEnabled() ? modelName() : null, speech: speechProvider() },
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

  // Voice adapter (Sarvam AI). Without SPEECH_API_KEY: 501, and the browser uses its own voice.
  app.post('/api/speech/tts', async (req, res) => {
    if (!speechEnabled()) return res.status(501).json({ error: 'speech key not set' });
    const b = req.body || {};
    const text = String(b.text || '').trim();
    if (!text) return res.status(400).json({ error: 'text required' });
    try {
      const out = await synthesize(text, LANGS.includes(b.lang) ? b.lang : 'en');
      res.type(out.mime).send(out.audio);
    } catch (e) {
      console.error('tts error:', e && e.message);
      res.status(502).json({ error: 'tts_unavailable' });
    }
  });

  app.post('/api/speech/stt', express.raw({ type: () => true, limit: '3mb' }), async (req, res) => {
    if (!speechEnabled()) return res.status(501).json({ error: 'speech key not set' });
    if (!req.body || !req.body.length) return res.status(400).json({ error: 'audio required' });
    try {
      res.json(await transcribe(req.body, req.get('content-type') || 'audio/webm'));
    } catch (e) {
      console.error('stt error:', e && e.message);
      res.status(502).json({ error: 'stt_unavailable' });
    }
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
    console.log(`Munim Ji on http://localhost:${port}  (mode: ${aiEnabled() ? `ai, ${provider()} ${modelName()}` : 'basic: AI key not set'}; voice: ${speechProvider()})`);
    console.log(`Ledger: ${dataFile()}`);
  });
}
