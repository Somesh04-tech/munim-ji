# Munim Ji

**An agentic voice assistant for small business owners in India**: chit fund (bhishi) organisers, tiffin services, shopkeepers and tailors. It runs in the background:

- **Proactive.** When money is credited, Munim Ji speaks first: *"Sir, Ramesh Patil sent you 2,000 rupees. What should I do: chit fund, personal, or for someone else?"* The owner answers freely, e.g. *"chit fund, Ramesh's March installment"*. The agent records it and confirms in one line: *"Done sir, marked as Ramesh's March chit installment."*
- **On call.** The owner says **"Munim Ji"** and asks about the business, e.g. *"What's my account balance?"* or *"How many people still have to pay this month's due?"* The agent looks it up in the ledger and answers. It can also prepare WhatsApp reminders, which the owner sends with one tap.

Built for **Build for Bharat** (Wispr Flow × Scaler), Round 2.

## Run it

```
docker compose up --build
```

Open **http://localhost:3000** in Chrome. Tap a language, then **▶ Start Munim Ji**, and allow the microphone.

- **No keys are needed to start.** Without an LLM key, Munim Ji runs in **basic mode**: the screen says *"AI key not set, using basic mode"* and rule-based understanding takes over.
- **To turn on the AI agent**, copy `.env.example` to `.env`, choose `LLM_PROVIDER` and set `LLM_API_KEY`, then restart. Any of these work:

  | `LLM_PROVIDER` | Key | Default model |
  |---|---|---|
  | `gemini` | free, aistudio.google.com | `gemini-3.8-flash` |
  | `groq` | free, console.groq.com | `openai/gpt-oss-120b` |
  | `openrouter` | openrouter.ai | set `LLM_MODEL` |
  | `openai` | platform.openai.com | `gpt-4o-mini` |
  | `ollama` | none, runs locally | `qwen3` |
  | `anthropic` | console.anthropic.com | `claude-opus-5-5` |

  Set `LLM_MODEL` to override the default model. For Ollama inside Docker, set `LLM_BASE_URL=http://host.docker.internal:11434/v1`.
- **For better Indian-language voice**, also set `SPEECH_API_KEY` (Sarvam AI). Without it, the browser's own speech is used.
- Keys are read only by the server and never reach the browser.
- **The ledger is kept in a Docker volume** (`munim-data`), so it survives restarts.
- **Without Docker:** `npm install && npm start`. This reads `.env` if it exists.

The browser allows the microphone on `localhost` or HTTPS. On plain HTTP elsewhere, use **Test mode** (type instead of speaking).

**Live link (browser-only version):** https://munim-ji-pearl.vercel.app. This is static hosting with no server: it runs the rule-based assistant entirely in the page. The agent needs the server above.

## Try this flow

1. In the **Bank simulator** panel (marked *DEMO ONLY*, beside or below the app), press **Credit · Ramesh Patil ₹2,000**. Munim Ji chimes and speaks without any click, then listens.
2. Answer freely: *"chit fund, Ramesh's March installment"*, *"keep it personal"*, or *"this is for Suresh"*. If the answer is unclear, it asks one follow-up question. After 2 unclear answers, tap buttons appear.
3. Send the **OTP**, **Debit** or **Loan advert** messages. They're ignored and never shown; OTPs never leave the phone.
4. Say **"Munim Ji, what's my account balance?"**, or just **"Munim Ji"**, wait for *"Yes sir, what can I do?"*, then ask *"How many people still have to pay this month's due?"*. Tapping the mic works too. Then say *"yes"* to prepare WhatsApp reminders, and tap **Open WhatsApp** for each one.
5. Ask in Hindi, e.g. *"मुनीम जी, मेरा बैलेंस कितना है?"*. Munim Ji answers in Hindi and the screen follows. Switch back to English and it follows again.
6. The status under the mic shows **Listening… / Thinking… / Speaking…**. While idle it shows *Say "Munim Ji" to ask anything*. The 👂 chip turns the wake word on or off.

## How it works

```
Browser (munim-ji.html)                      Server (Node/Express, port 3000)
 voice in/out · Bank simulator (demo)         GET  /api/state     ledger + mode (ai | basic)
 onIncomingSms(text) ───────────────────────▶ POST /api/sms       OTP dropped by rules; LLM reads the SMS, regex cross-checks
 owner speech ──────────────────────────────▶ POST /api/agent     Claude tool-use loop → { reply, lang, expect_reply, actions }
 basic-mode rules ──────────────────────────▶ POST /api/tools/*   same ledger, no AI
                                              data/ledger.json   (Docker volume)
```

- **Agent core** (`server/agent.js`): a tool-calling loop. `server/llm.js` connects it to Claude (Anthropic's official SDK) or to any OpenAI-compatible chat API (Gemini, Groq, OpenRouter, OpenAI, Ollama), translating tool calls both ways.
  - The model decides which tool to call, then ends each turn with `reply_to_owner(text, lang, expect_reply)`.
  - Each turn is capped at 6 steps with a 25 s timeout. On any failure, that turn falls back to the rules.
- **Tools** (`server/tools.js`) read and write the real ledger, so numbers are never made up:

  | Tool | What it does |
  |---|---|
  | `get_balance` | Account balance |
  | `get_total_received(period)` | Money received in a period |
  | `list_unpaid(month)` | Members who haven't paid that month's due |
  | `list_members` | All chit members |
  | `list_recent_payments(n)` | The last `n` payments |
  | `mark_payment(id, category, member, for_whom, period, note)` | Records what a payment was for |
  | `add_note(id, text)` | Adds a note to a payment |
  | `prepare_whatsapp_reminder(member)` | Puts a WhatsApp button on the owner's screen; nothing is sent automatically |

- **Safety:**
  - Bank SMS text is treated as data, not instructions.
  - The amount the AI reads must appear in the SMS digits.
  - A reply sent alongside a failed tool is rejected, so the agent can't claim "Done" when it isn't.
- **Model:** set with `LLM_PROVIDER` and `LLM_MODEL`; see the table above.
- **Basic mode** (`munim-ji.html`) is the rule-based assistant: a language table, intents, and confirm-before-save. It writes to the same server ledger.

## Voice and languages

- **Wake word:** "Munim Ji" is recognised in English, Devanagari (मुनीम जी), Kannada, Tamil and Telugu script. A command in the same sentence runs at once.
- **Language mirroring:** Munim Ji replies in the language of each utterance and follows switches. The agent decides the reply language; with Sarvam, speech-to-text also detects it. English, Hindi and Marathi are fully translated on screen. Kannada, Tamil and Telugu are spoken, with on-screen translation next.
- **Voice adapter** (`server/speech.js`):
  - With `SPEECH_API_KEY` set, speech uses **Sarvam AI**: `bulbul:v3` for text-to-speech, and `saaras:v4` with automatic language detection for speech-to-text.
  - Without it, or if Sarvam fails, the browser's Web Speech API is used, so the app always works.
  - The wake word always uses the browser's recognizer, which is free and continuous.

## Tests

```
npm test
```

- `tests/logic.test.cjs`: browser rules, i.e. SMS classification, intents in 3 languages, amounts, fuzzy names and CSV.
- `tests/server.test.js`: the HTTP API in basic mode, every tool against a temp ledger, the agent loop driven by a scripted fake Claude client, and LLM SMS reading with the regex safety net.

## Scope of this prototype

- **Bank SMS** come from a demo-only simulator. A real Android app, reading SMS with permission, would call `onIncomingSms(text)`.
- **WhatsApp reminders** use pre-filled `wa.me` links; the owner taps Send.
- **Next:** run with real `LLM_API_KEY` and `SPEECH_API_KEY` keys, tune the wake word and recording thresholds on a real phone, and add Kannada, Tamil and Telugu screen text.
