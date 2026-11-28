# Munim Ji: Plan

Approved 2026-11-28. Revised the same day: Munim Ji activates by itself when money is credited. Source brief: [[00 BRIEF]].

> **Change of direction (2026-11-28, evening): Munim Ji becomes an agentic background voice assistant.** The plan below this section (steps 1–6) is the rule-based app that already exists. It stays as the **basic mode** fallback and is not deleted.

## Agentic Munim Ji (current plan)

### What it does
- **A) Proactive:** a credit SMS arrives, and Munim Ji speaks first: *"Sir, Ramesh sent you 5,000 rupees. What should I do: chit fund, personal, or for someone else?"* It then listens to a free-form answer ("chit fund, Ramesh's March installment", "keep it personal", "this is for Suresh"), picks the tool, saves, and confirms in one short line.
- **B) On call:** the owner says **"Munim Ji"** (wake word), and it answers anything about the business in the owner's language: balance, totals, who hasn't paid, recent payments, reminders.

### Architecture

```
Browser (munim-ji.html)                     Server (Node/Express, port 3000)
 ├─ voice in/out (Web Speech, later adapter)  ├─ GET  /api/state   ledger + mode (ai | basic)
 ├─ Bank simulator (demo only)                ├─ POST /api/sms     classify → store credit
 ├─ onIncomingSms(text) ──────────────────────┤        (OTP never leaves the regex filter; LLM parse, regex fallback)
 ├─ owner utterance ──────────────────────────┤ POST /api/agent    { event, text, lang, history, paymentId }
 │                                            │        → { reply, lang, expect_reply, actions[] }
 └─ basic-mode rules (no key) ────────────────┤ POST /api/tools/:name   (basic mode writes the same ledger)
                                              ├─ agent loop: Claude + tool calling
                                              └─ data/ledger.json  (Docker volume)
```

- **Agent core:** a manual tool-use loop on the Claude Messages API, through the official `@anthropic-ai/sdk`.
  - The loop is capped at 6 steps per turn, with a 25 s timeout, so a voice turn can't hang.
  - **Model:** `LLM_MODEL`, default `claude-opus-5-5` at low effort. Server-side refusal fallback is on.
  - It ends every turn by calling `reply_to_owner(text, lang, expect_reply)`.
- **Tools (all backed by the ledger, so numbers are never invented):**
  - `get_balance()`
  - `get_total_received(period)`
  - `list_unpaid(month)`
  - `mark_payment(id, category, member, for_whom, period, note)`
  - `add_note(id, text)`
  - `prepare_whatsapp_reminder(member)`: returns a wa.me link; **the owner taps Send**, and nothing is sent automatically.
  - `list_recent_payments(n)`
  - `list_members()`
- **Ledger:** `data/ledger.json`, holding the account balance, members with their monthly due, and payments. It's written atomically and seeded on first start. A demo-only "Reset demo data" button sits in the simulator.
- **The SMS is data, not instructions.** OTP messages are dropped by the regex before any model call. The SMS amount is cross-checked against the digits in the SMS, and the regex amount wins if they differ.
- **Announcement:** the first spoken line uses the language template, so it's instant with no model wait. The agent handles every answer after it.
- **Failure handling:**
  - After 2 agent turns without the payment being marked, the tap buttons appear. They also appear after 2 silences, as before.
  - If an agent call fails (network, timeout or API error), that turn is handled by the rules.

### Hackathon rules (kept)
- `docker compose up` starts the server on **port 3000**, and the page is the app itself.
- **No keys needed to start.** Without `LLM_API_KEY` the server reports `mode: "basic"`. The page shows **"AI key not set, using basic mode"**, and the existing rules run against the server ledger.
- `.env.example` holds placeholders for `LLM_API_KEY`, `LLM_MODEL` and `SPEECH_API_KEY`. The app starts without a `.env` file.
- **Keys stay server-side** and are never sent to the browser.

### Build order (agentic)

| Step | Scope | Status |
|---|---|---|
| A1 | Server: Express app, JSON ledger, tools, `/api/state`, `/api/sms`, `/api/tools`, `/api/reset`; Docker switched to Node | Done |
| A2 | Agent loop with Claude tool calling (`/api/agent`), basic-mode fallback; browser wired to the server (ledger from server, Listening / Thinking / Speaking status, mode banner, agent turns, WhatsApp action cards); English | Done (tested with a fake Claude API; needs a real-key run) |
| A3 | Wake word "Munim Ji" (continuous listening; मुनीम जी and other scripts) | Done (skeleton, tested with a fake recognizer) |
| A4 | Language mirroring: reply in the language of each utterance and follow switches. en/hi/mr required; kn/ta/te are stretch goals | Done (skeleton; kn/ta/te are spoken, not yet translated on screen) |
| A6 | LLM provider choice: Claude or any OpenAI-compatible API (Gemini, Groq, OpenRouter, OpenAI, Ollama) via `LLM_PROVIDER` | Done (tested against a fake OpenAI-compatible server) |
| A5 | Better voice: one STT/TTS adapter (Sarvam AI) with Web Speech fallback when `SPEECH_API_KEY` isn't set | Done (skeleton, tested against a fake Sarvam server; needs a real-key run) |

**Stop after A2 works in English**, then do A3, then A4, then A5.

### Speech provider choice (for A5)
**Sarvam AI.** It's built for Indian languages: speech-to-text and text-to-speech for Hindi, Marathi, Kannada, Tamil and Telugu, plus Indian-English and mixed-language speech. Google Cloud is the alternative, but it needs a GCP project, billing and service-account setup, which is heavier for a 3-day build. The adapter keeps the browser's Web Speech API as the fallback, so the app always works without a key.

### Hosting note
The **static Vercel link** has no server, so it runs the browser-only version: the rules, with everything kept in the page. The **agentic version runs with Docker** on `localhost:3000`, which is what the judges start. A hosted agentic link would need a Node host with a persistent disk; that's optional.

---

## Rule-based app (steps 1–6, now the basic-mode fallback)

## Approach

1. **One file:** `munim-ji.html`, written in plain JavaScript. A `LANG` table holds everything the app says or shows, plus yes/no words, category synonyms and command phrases, with one object per language and no logic in it. A small state machine runs the conversation: `idle` → `await_category` → (`await_other_name`) → `await_confirm` → `idle`, plus `await_remind_confirm` → `reminding`.
2. **The assistant speaks first:** the owner never picks a message.
   - After language selection there is one **Start Munim Ji** tap. Browsers need it to allow sound and the mic.
   - From then on, each credit SMS makes Munim Ji chime and say *"Sir, [sender] sent you [amount] rupees. Is this chit fund, personal, or for someone else?"*, then listen.
3. **One SMS entry point:** `onIncomingSms(text)`.
   - It classifies the message with rules (`classifySms`): credit, or ignored as OTP, debit, not a credit, unreadable or duplicate.
   - Credits are queued and announced one at a time, only when Munim Ji is free (not talking, listening or mid-question).
   - Today the demo-only **Bank simulator** calls it. Later an Android app or a bank/UPI webhook replaces the simulator and calls the same function.
4. **One input path:** speech, the typed test-mode box and the tap buttons all produce the same intents. Speech and test mode go through `handleUtterance(text)` → `interpret()` → `act()`.
5. **Global commands:** "change language", "cancel", "who hasn't paid" and "how much came in" work in any state. If a question was open, the app answers and then asks it again. "Change language" keeps an unanswered payment and asks about it again afterwards.
6. **Safety:** nothing is saved or sent without an explicit yes. The amount always comes from the SMS. OTPs and debits never reach the owner's screen.
7. **Versioning:** one git commit per working step, plus an entry in [[02 Build Log]] for each.

## Build order

| Step | Scope | Status |
|---|---|---|
| 1 | Mic, English recognition (en-IN) and speech output, SMS with OTP filter, category question, yes/no confirm, save to ledger, global commands | Done |
| 1b | **Auto-activation:** Start button instead of picking SMS; demo-only Bank simulator (credits, OTP, debit, card spend, advert; buttons, random credit, auto-send timer); `onIncomingSms(text)`; queue; chime and speaking first | Done |
| 2 | CSV export (button and voice), members Paid/Pending panel, mic-session fix | Done |
| 3 | WhatsApp reminders through wa.me links, confirmed first, opened one at a time | Done |
| 4 | Error handling: Retry button, tap fallbacks and Change language after two misses, low-confidence retry, en-IN retry, chime when no voice, fuzzy name match ("Did you mean…?") and "Has X paid?", spoken amounts (SMS wins) | Done (en-IN retry and no-voice chime take effect once other languages exist) |
| 5 | Marathi and Hindi | Done |
| 6 | Kannada, Tamil and Telugu | — |
| 7 | **AI understanding** (planned, not built; see below) | Planned |

## Step 7: AI understanding (planned, not built)

**Goal:**
- Read *any* bank SMS format.
- Understand free-form, mixed-language answers, e.g. *"haan bhai, ye Ramesh ka bhishi hai"* or *"ye paisa Sunil ko dena hai"*.

**Rule:** AI goes first, and the current rules are the fallback. If the AI is unavailable, slow or unsure, Munim Ji behaves exactly as it does today.

### The server function: `POST /api/understand`

A small function, about 80–120 lines. It holds the API key so the browser never sees it. It could run as a Vercel function (`api/understand.js`) or a small Node server in Docker.

**Task 1: read an SMS**

Request:
```json
{ "task": "parse_sms", "text": "<raw SMS>" }
```

Response:
```json
{ "kind": "credit|debit|otp|other", "amount": 2000, "sender": "Ramesh Patil", "confidence": 0.0-1.0 }
```

**Task 2: understand a spoken answer**

Request:
```json
{
  "task": "interpret",
  "utterance": "...",
  "lang": "hi",
  "state": "await_category",
  "context": { "sender": "...", "amount": 2000, "members": ["..."] }
}
```

Response, the same intent shape `act()` already takes:
```json
{ "type": "category|yes|no|name|pending|totals|remind|export|cancel|change_language|unclear", "cat": "...", "forWhom": "...", "confidence": 0.0-1.0 }
```

**How it would work:**
- **One model call per request:** Claude (default `claude-opus-5-5`, low effort, for speed) through Anthropic's official SDK, `@anthropic-ai/sdk`.
- **Fixed JSON shape:** structured outputs (`output_config.format` with a JSON schema), so the answer always matches the shape above.
- **Strict validation:** the server checks the output against an allow-list. Any intent not on the list becomes `unclear`. An AI result can never save or send by itself, because the spoken "yes" confirmation stays mandatory.
- **Short timeout:** about 2.5 s. The client uses the AI answer only if it arrives in time and `confidence ≥ 0.7`; otherwise it uses today's `classifySms` / `interpret`.
- **The amount still comes from the SMS:** the AI reads the SMS, but the rules cross-check the amount. If they disagree, ask rather than guess.

**Configuration and hackathon rules:**
- Needs `ANTHROPIC_API_KEY`. Add a `.env.example` with a placeholder.
- Without the key, the function returns `{"error":"key not set"}` and the app runs on rules. This meets the requirement that the app must start without keys.
- Docker would change from static nginx to a tiny Node server that serves the page and `/api/understand` on port 3000.

**Cost and latency (rough):**
- Each call is a few hundred tokens in and fewer than 100 out.
- With a `claude-haiku-5-5` option, it would be well under ₹0.1 per payment.
- Latency is roughly 1–2 s, which fits a spoken conversation.

## Hosting

- GitHub: https://github.com/Somesh04-tech/munim-ji (public)
- Live demo: https://munim-ji-pearl.vercel.app. Redeploy after each step with `npx vercel deploy --prod --yes`.
- Docker: `docker compose up --build`, then open http://localhost:3000
- Logic tests: `node tests/logic.test.js`
