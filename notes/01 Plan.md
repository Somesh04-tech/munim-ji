# Munim Ji: Plan

Approved 2026-11-28. Revised the same day: Munim Ji activates by itself when money is credited. Source brief: [[00 BRIEF]].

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
