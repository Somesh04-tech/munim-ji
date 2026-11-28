// LLM provider choice for the Munim Ji agent.
//   LLM_PROVIDER=anthropic (default) → Claude through Anthropic's official SDK
//   LLM_PROVIDER=gemini | groq | openrouter | openai | ollama → any OpenAI-compatible chat API
// The agent loop speaks one message shape (content blocks with tool_use / tool_result); for
// OpenAI-compatible providers this file translates requests and responses to chat completions.
import Anthropic from '@anthropic-ai/sdk';

const PRESETS = {
  anthropic:  { model: 'claude-opus-5-5' },
  gemini:     { baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-3.8-flash' },   // free key: aistudio.google.com
  groq:       { baseURL: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-120b' },                      // free key: console.groq.com
  openrouter: { baseURL: 'https://openrouter.ai/api/v1', model: 'openai/gpt-oss-120b' },                       // set LLM_MODEL to any model, e.g. a ":free" one
  openai:     { baseURL: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  ollama:     { baseURL: 'http://localhost:11434/v1', model: 'qwen3', keyless: true },                         // local; in Docker use http://host.docker.internal:11434/v1
};

export const provider = () => {
  const p = String(process.env.LLM_PROVIDER || 'anthropic').toLowerCase().trim();
  return PRESETS[p] ? p : 'anthropic';
};
export const modelName = () => process.env.LLM_MODEL || PRESETS[provider()].model;
export const llmEnabled = () => !!process.env.LLM_API_KEY || !!PRESETS[provider()].keyless;

const TIMEOUT_MS = 25000;
let cached = null, cachedFor = '';

/** A client with .beta.messages.create(params) for whichever provider is configured. */
export function getLlmClient() {
  if (!llmEnabled()) return null;
  const key = [provider(), process.env.LLM_API_KEY, process.env.LLM_BASE_URL].join('|');
  if (cached && cachedFor === key) return cached;
  cachedFor = key;
  cached = provider() === 'anthropic'
    ? new Anthropic({ apiKey: process.env.LLM_API_KEY, timeout: TIMEOUT_MS, maxRetries: 1 })
    : openAICompatClient({
        baseURL: (process.env.LLM_BASE_URL || PRESETS[provider()].baseURL).replace(/\/$/, ''),
        apiKey: process.env.LLM_API_KEY || 'none',
      });
  return cached;
}

/* ---------------- OpenAI-compatible adapter ---------------- */

/** Our request (system, tools with input_schema, content-block messages) → chat completions body. */
export function toChatRequest(params) {
  const messages = [];
  if (params.system) messages.push({ role: 'system', content: String(params.system) });
  for (const m of params.messages || []) {
    if (typeof m.content === 'string') { messages.push({ role: m.role, content: m.content }); continue; }
    if (m.role === 'assistant') {
      const text = m.content.filter(b => b.type === 'text').map(b => b.text).join(' ').trim();
      const calls = m.content.filter(b => b.type === 'tool_use').map(b => ({
        id: b.id, type: 'function', function: { name: b.name, arguments: JSON.stringify(b.input || {}) },
      }));
      messages.push({ role: 'assistant', content: text || null, ...(calls.length ? { tool_calls: calls } : {}) });
      continue;
    }
    // user turn with tool results (and possibly text)
    for (const b of m.content) {
      if (b.type === 'tool_result') {
        const content = typeof b.content === 'string' ? b.content : JSON.stringify(b.content);
        messages.push({ role: 'tool', tool_call_id: b.tool_use_id, content: b.is_error ? 'ERROR: ' + content : content });
      } else if (b.type === 'text') {
        messages.push({ role: 'user', content: b.text });
      }
    }
  }
  const body = { model: params.model, messages, max_tokens: Math.min(params.max_tokens || 2048, 4096) };
  if (params.tools && params.tools.length) {
    body.tools = params.tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.input_schema } }));
    body.tool_choice = 'auto';
  }
  return body;
}

/** Chat completions response → our response shape ({ content blocks, stop_reason }). */
export function fromChatResponse(json) {
  const choice = json && json.choices && json.choices[0];
  if (!choice) throw new Error('llm: empty response');
  const msg = choice.message || {};
  const content = [];
  if (msg.content && String(msg.content).trim()) content.push({ type: 'text', text: String(msg.content) });
  for (const [i, c] of (msg.tool_calls || []).entries()) {
    let input = {};
    try { input = JSON.parse(c.function && c.function.arguments || '{}') || {}; } catch { input = {}; }
    content.push({ type: 'tool_use', id: c.id || `call_${Date.now()}_${i}`, name: c.function && c.function.name, input });
  }
  const stop = content.some(b => b.type === 'tool_use') ? 'tool_use'
    : choice.finish_reason === 'content_filter' ? 'refusal'
    : choice.finish_reason === 'length' ? 'max_tokens' : 'end_turn';
  return { content, stop_reason: stop, model: json.model };
}

export function openAICompatClient({ baseURL, apiKey }) {
  const create = async (params) => {
    const r = await fetch(`${baseURL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(toChatRequest(params)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!r.ok) throw new Error(`llm ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return fromChatResponse(await r.json());
  };
  return { beta: { messages: { create } }, messages: { create } };
}
