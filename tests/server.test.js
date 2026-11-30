// Run: node tests/server.test.js
// Server tests with no API key: HTTP endpoints in basic mode, the tools against a temp ledger,
// and the agent loop driven by a scripted fake Claude client.
import fs from 'fs';
import os from 'os';
import path from 'path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'munim-test-'));
delete process.env.LLM_API_KEY;

const { createApp } = await import('../server/index.js');
const { reset } = await import('../server/store.js');
const tools = await import('../server/tools.js');
const { runAgent, readSms } = await import('../server/agent.js');

let fail = 0;
const eq = (a, b, m) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) { fail++; console.log('FAIL', m, '\n got ', JSON.stringify(a), '\n want', JSON.stringify(b)); } };

/* ---------- HTTP in basic mode (no key) ---------- */
reset();
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
const get = p => fetch(base + p).then(r => r.json());

const st = await get('/api/state');
eq([st.meta.mode, st.members.length, st.account.balance, st.unpaid.count], ['basic', 8, 48500, 8], 'state in basic mode');
eq((await fetch(base + '/')).status, 200, 'page served at /');

eq(await post('/api/sms', { text: '482913 is your OTP for a transaction of Rs 5,000. Do not share.' }), { kind: 'ignored', reason: 'otp', via: 'rules' }, 'OTP ignored');
eq((await post('/api/sms', { text: 'Rs 1,250.00 debited from A/c XX1234 to VPA shop@ybl.' })).reason, 'debit', 'debit ignored');
const sms1 = 'Rs 2000 credited to A/c XX1234 from RAMESH PATIL via UPI. Ref 412345678901.';
const c1 = await post('/api/sms', { text: sms1 });
eq([c1.kind, c1.payment.from, c1.payment.amount, c1.payment.status], ['credit', 'Ramesh Patil', 2000, 'new'], 'credit stored');
eq((await post('/api/sms', { text: sms1 })).reason, 'duplicate', 'duplicate ignored');
eq((await get('/api/state')).account.balance, 50500, 'balance goes up by the credit');
eq(await post('/api/agent', { event: 'owner_utterance', text: 'hello', lang: 'en' }), { mode: 'basic' }, 'agent says basic without a key');
const mk = await post('/api/tools/mark_payment', { id: c1.payment.id, category: 'chit' });
eq([mk.result.ok, mk.result.payment.member, mk.actions.map(a => a.type)], [true, 'Ramesh Patil', ['payment_marked', 'ledger_changed']], 'basic-mode write');
eq((await fetch(base + '/api/tools/reset', { method: 'POST' })).status, 404, 'only whitelisted tools over HTTP');
server.close();

/* ---------- tools ---------- */
reset();
const p = tools.addCredit({ from: 'Priya Sharma', amount: 2000, sms: 'x' });
eq(tools.mark_payment({ id: p.id, category: 'chit', member: 'priya' }).payment.member, 'Priya Sharma', 'chit by first name');
eq(tools.mark_payment({ id: p.id, category: 'chit', member: 'vyankatesh' }).error, 'unsure_member', 'close name needs confirmation');
eq(tools.mark_payment({ id: p.id, category: 'chit', member: 'Anil' }).error, 'not_a_member', 'unknown member');
eq(tools.mark_payment({ id: p.id, category: 'other' }).error, 'for_whom_missing', 'other needs for_whom');
eq(tools.mark_payment({ id: 'p999', category: 'personal' }).error, 'payment_not_found', 'bad id');
eq(tools.mark_payment({ id: p.id, category: 'gift' }).error, 'bad_category', 'bad category');
eq(tools.mark_payment({ id: p.id, category: 'chit', member: 'Priya Sharma', note: 'March installment', period: '2026-03' }).payment.period, '2026-03', 'installment period');
eq(tools.list_unpaid().count, 8, 'March installment does not count for this month');
tools.mark_payment({ id: p.id, category: 'chit', member: 'Priya Sharma' });
const u = tools.list_unpaid();
eq([u.count, u.total_pending, u.members.some(m => m.name === 'Priya Sharma')], [7, 14000, false], 'unpaid list');
eq(tools.get_total_received({ period: 'this_month' }).by_category.chit, 2000, 'totals by category');
const acts = [];
const wa = tools.prepare_whatsapp_reminder({ member: 'Kavita', lang: 'hi' }, acts);
eq([wa.ok, acts[0].type, acts[0].link.startsWith('https://wa.me/919800000008?text='), acts[0].text.startsWith('नमस्कार Kavita')], [true, 'whatsapp', true, true], 'WhatsApp reminder in Hindi');
eq(tools.prepare_whatsapp_reminder({ member: 'Priya Sharma' }).error, 'already_paid', 'no reminder for someone who paid');
eq(tools.runTool('rm_rf', {}).error, 'unknown_tool', 'unknown tool');

/* ---------- agent loop with a scripted fake Claude ---------- */
function fakeApi(script) {
  const calls = [];
  return { calls, beta: { messages: { create: async (params) => { calls.push(structuredClone(params)); const next = script.shift(); if (!next) throw new Error('script empty'); return next; } } } };
}
const toolUse = (id, name, input) => ({ type: 'tool_use', id, name, input });
reset();
const pay = tools.addCredit({ from: 'Ramesh Patil', amount: 5000, sms: 'x' });

// 1) Free-form answer → mark_payment → confirm
let api = fakeApi([
  { stop_reason: 'tool_use', content: [toolUse('t1', 'mark_payment', { id: pay.id, category: 'chit', member: 'Ramesh Patil', note: 'March installment' })] },
  { stop_reason: 'tool_use', content: [toolUse('t2', 'reply_to_owner', { text: "Done sir, marked as Ramesh's March chit installment.", lang: 'en', expect_reply: false })] },
]);
let out = await runAgent({ text: "chit fund, Ramesh's March installment", lang: 'en', payment: pay, api, model: 'claude-opus-5-5' });
eq([out.reply, out.expect_reply, out.actions.map(a => a.type)], ["Done sir, marked as Ramesh's March chit installment.", false, ['payment_marked', 'ledger_changed']], 'agent marks the payment');
eq(tools.list_recent_payments({ n: 1 }).payments[0].notes, ['March installment'], 'note saved in the ledger');
eq([api.calls[0].tools.length, api.calls[0].output_config.effort, api.calls[0].fallbacks, api.calls[0].betas], [10, 'low', 'default', ['server-side-fallback-2026-07-01']], 'request shape');
eq(api.calls[0].messages.at(-1).content.includes(`Payment waiting: id=${pay.id}`), true, 'payment context sent');
eq(api.calls[1].messages.at(-1).content[0].type, 'tool_result', 'tool result fed back');

// 2) A reply sent next to a failed tool is not delivered; the model must reply again
reset();
const pay2 = tools.addCredit({ from: 'Suresh Kumar', amount: 500, sms: 'y' });
api = fakeApi([
  { stop_reason: 'tool_use', content: [toolUse('a', 'mark_payment', { id: pay2.id, category: 'other' }), toolUse('b', 'reply_to_owner', { text: 'Done sir.', lang: 'en', expect_reply: false })] },
  { stop_reason: 'tool_use', content: [toolUse('c', 'reply_to_owner', { text: 'Sir, who is this money for?', lang: 'en', expect_reply: true })] },
]);
out = await runAgent({ text: 'someone else', payment: pay2, api, model: 'claude-haiku-5-5' });
eq([out.reply, out.expect_reply, out.actions.length], ['Sir, who is this money for?', true, 0], 'no false "Done" after a failed tool');
eq(api.calls[0].fallbacks, undefined, 'no fallbacks param for models without it');

// 3) Question → tool → answer from the tool's numbers
api = fakeApi([
  { stop_reason: 'tool_use', content: [toolUse('x', 'get_balance', {})] },
  { stop_reason: 'tool_use', content: [toolUse('y', 'reply_to_owner', { text: 'Sir, it is 49,000 rupees.', lang: 'en', expect_reply: false })] },
]);
out = await runAgent({ text: "what's my account balance?", api, model: 'claude-opus-5-5' });
eq(JSON.parse(api.calls[1].messages.at(-1).content[0].content).balance, 49000, 'balance tool reads the ledger (48,500 + 500)');

// 4) Plain text with no reply tool still works; refusal or empty → error so the browser falls back
api = fakeApi([{ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Sir, which month?' }] }]);
out = await runAgent({ text: 'totals', api, model: 'claude-opus-5-5' });
eq([out.reply, out.expect_reply], ['Sir, which month?', true], 'plain-text reply');
api = fakeApi([{ stop_reason: 'refusal', content: [] }]);
let threw = false; try { await runAgent({ text: 'x', api, model: 'claude-opus-5-5' }); } catch { threw = true; }
eq(threw, true, 'refusal → error → rules fallback');

// 5) History is passed, and starts with a user turn
api = fakeApi([{ stop_reason: 'tool_use', content: [toolUse('h', 'reply_to_owner', { text: 'ok', lang: 'en', expect_reply: false })] }]);
await runAgent({ text: 'personal', history: [{ role: 'assistant', text: 'Sir, Ramesh sent you 5,000 rupees. What should I do?' }], api, model: 'claude-opus-5-5' });
eq(api.calls[0].messages.map(m => m.role), ['user', 'assistant', 'user'], 'history roles');

/* ---------- SMS reading: LLM first, rules as the safety net ---------- */
const smsApi = input => fakeApi([{ stop_reason: 'tool_use', content: [toolUse('s', 'record_sms', input)] }]);
eq(await readSms('482913 is your OTP for Rs 2000 credited', { api: smsApi({ kind: 'credit', amount: 2000, sender: 'X', balance_after: 0 }) }),
   { kind: 'ignored', reason: 'otp', via: 'rules' }, 'OTP never reaches the model');
eq(await readSms('Money arrived: 3500/- from Anita Rao to your account XX12', { api: smsApi({ kind: 'credit', amount: 3500, sender: 'Anita Rao', balance_after: 0 }) }),
   { kind: 'credit', amount: 3500, name: 'Anita Rao', balanceAfter: null, via: 'ai' }, 'LLM reads an unusual format');
eq((await readSms('Money arrived from Anita Rao to your account', { api: smsApi({ kind: 'credit', amount: 9999, sender: 'Anita Rao', balance_after: 0 }) })).kind,
   'ignored', 'LLM amount not in the SMS digits is rejected');
eq((await readSms('Rs 2000 credited to A/c XX1234 from RAMESH PATIL via UPI.', { api: smsApi({ kind: 'credit', amount: 20000, sender: 'Ramesh', balance_after: 0 }) })).amount,
   2000, 'regex amount wins over a different LLM amount');

/* ---------- voice adapter (Sarvam) ---------- */
{
  const http = await import('http');
  const seen = [];
  const fakeSarvam = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      seen.push({ url: req.url, key: req.headers['api-subscription-key'], type: req.headers['content-type'], body: body.toString('latin1') });
      res.writeHead(200, { 'content-type': 'application/json' });
      if (req.url === '/text-to-speech') res.end(JSON.stringify({ request_id: 'r1', audios: [Buffer.from('FAKEMP3').toString('base64')] }));
      else res.end(JSON.stringify({ request_id: 'r2', transcript: 'मेरा बैलेंस कितना है', language_code: 'hi-IN' }));
    });
  }).listen(0);
  await new Promise(r => fakeSarvam.on('listening', r));

  const srv = createApp().listen(0);
  const b = `http://127.0.0.1:${srv.address().port}`;
  delete process.env.SPEECH_API_KEY;
  eq((await fetch(b + '/api/speech/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'hi' }) })).status, 501, 'tts without key → 501');
  eq((await fetch(b + '/api/state').then(r => r.json())).meta.speech, 'browser', 'voice = browser without key');

  process.env.SPEECH_API_KEY = 'fake-speech-key';
  process.env.SARVAM_BASE_URL = `http://127.0.0.1:${fakeSarvam.address().port}`;
  eq((await fetch(b + '/api/state').then(r => r.json())).meta.speech, 'sarvam', 'voice = sarvam with key');
  const tts = await fetch(b + '/api/speech/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'जी सर', lang: 'hi' }) });
  eq([tts.status, tts.headers.get('content-type'), Buffer.from(await tts.arrayBuffer()).toString()], [200, 'audio/mpeg', 'FAKEMP3'], 'tts returns decoded audio');
  const sent = JSON.parse(Buffer.from(seen[0].body, 'latin1').toString('utf8'));
  eq([seen[0].key, sent.language_code, sent.model, sent.output_audio_codec, sent.text], ['fake-speech-key', 'hi-IN', 'bulbul:v3', 'mp3', 'जी सर'], 'tts request matches Sarvam API');
  const stt = await fetch(b + '/api/speech/stt', { method: 'POST', headers: { 'Content-Type': 'audio/webm;codecs=opus' }, body: Buffer.from('FAKEWEBM') }).then(r => r.json());
  eq(stt, { text: 'मेरा बैलेंस कितना है', lang: 'hi' }, 'stt returns text + detected language');
  eq([seen[1].url, /multipart\/form-data/.test(seen[1].type), /name="model"\r\n\r\nsaaras:v4/.test(seen[1].body), /name="language_code"\r\n\r\nunknown/.test(seen[1].body), /filename="speech.webm"/.test(seen[1].body)],
     ['/speech-to-text', true, true, true, true], 'stt request: multipart, saaras:v4, auto-detect language');
  srv.close(); fakeSarvam.close();
  delete process.env.SPEECH_API_KEY; delete process.env.SARVAM_BASE_URL;
}

/* ---------- OpenAI-compatible providers (Gemini, Groq, OpenRouter, OpenAI, Ollama) ---------- */
{
  const http = await import('http');
  const { openAICompatClient, toChatRequest } = await import('../server/llm.js');
  const bodies = [];
  const script = [
    { choices: [{ finish_reason: 'tool_calls', message: { content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'get_balance', arguments: '{}' } }] } }] },
    { choices: [{ finish_reason: 'tool_calls', message: { content: null, tool_calls: [{ id: 'c2', type: 'function', function: { name: 'reply_to_owner', arguments: JSON.stringify({ text: 'Sir, it is 48,500 rupees.', lang: 'en', expect_reply: false }) } }] } }] },
  ];
  const fakeOpenAI = http.createServer((req, res) => {
    let b = ''; req.on('data', c => b += c);
    req.on('end', () => { bodies.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(b) }); res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(script.shift())); });
  }).listen(0);
  await new Promise(r => fakeOpenAI.on('listening', r));
  reset();
  const api = openAICompatClient({ baseURL: `http://127.0.0.1:${fakeOpenAI.address().port}/v1beta/openai`, apiKey: 'gem-key' });
  const out = await runAgent({ text: "what's my balance?", api, model: 'gemini-3.8-flash' });
  eq([out.reply, out.expect_reply], ['Sir, it is 48,500 rupees.', false], 'agent works over an OpenAI-compatible API');
  const first = bodies[0], second = bodies[1];
  eq([first.url, first.auth, first.body.model, first.body.messages[0].role, first.body.tools[0].type, first.body.tool_choice, !!first.body.tools.find(x => x.function.name === 'mark_payment').function.parameters.properties.category],
     ['/v1beta/openai/chat/completions', 'Bearer gem-key', 'gemini-3.8-flash', 'system', 'function', 'auto', true], 'chat request: system, function tools, auth');
  const tm = second.body.messages.at(-1), am = second.body.messages.at(-2);
  eq([am.role, am.tool_calls[0].id, tm.role, tm.tool_call_id, JSON.parse(tm.content).balance], ['assistant', 'c1', 'tool', 'c1', 48500], 'tool call and tool result round-trip');
  eq(toChatRequest({ model: 'm', messages: [{ role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x', is_error: true, content: '{"error":"bad"}' }] }] }).messages[0].content, 'ERROR: {"error":"bad"}', 'tool errors are marked');
  fakeOpenAI.close();

  const llm = await import('../server/llm.js');
  process.env.LLM_PROVIDER = 'gemini'; delete process.env.LLM_MODEL; delete process.env.LLM_API_KEY;
  eq([llm.provider(), llm.modelName(), llm.llmEnabled()], ['gemini', 'gemini-3.8-flash', false], 'gemini preset, needs a key');
  process.env.LLM_PROVIDER = 'ollama';
  eq([llm.modelName(), llm.llmEnabled()], ['qwen3', true], 'ollama needs no key');
  process.env.LLM_PROVIDER = 'nonsense';
  eq(llm.provider(), 'anthropic', 'unknown provider → anthropic');
  delete process.env.LLM_PROVIDER;
}

console.log(fail ? fail + ' failures' : 'all passed');
process.exitCode = fail ? 1 : 0;
