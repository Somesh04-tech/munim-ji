# Munim Ji: Plan

Approved 2026-11-28. Source brief: [[00 BRIEF]].

## Approach

1. **One file:** `munim-ji.html`, written in plain JavaScript. A `LANG` table holds everything the app says or shows, plus yes/no words, category synonyms and command phrases, with one object per language and no logic in it. A small state machine runs the conversation: `idle` → `await_category` → (`await_other_name`) → `await_confirm` → `idle`.
2. **One input path:** speech, the typed test-mode box and the tap buttons all produce the same intents. Speech and test mode go through `handleUtterance(text)` → `interpret()` → `act()`. Tap buttons build the intent directly.
3. **Global commands:** "change language", "cancel", "who hasn't paid" and "how much came in" work in any state. If a question was open, the app answers and then asks that question again.
4. **Safety:** nothing is saved without an explicit yes. The amount always comes from the SMS.
5. **Versioning:** the folder is a git repository, with one commit per working step. Each step gets an entry in [[02 Build Log]].

## Build order

| Step | Scope | Status |
|---|---|---|
| 1 | Mic, English recognition (en-IN) and speech output, simulated SMS with OTP filter, category question, yes/no confirm, save to ledger, global commands | Done |
| 2 | CSV export (button and voice), members Paid/Pending panel, mic-session fix | Done |
| 3 | WhatsApp reminders through wa.me links, confirmed first, opened one at a time | Done |
| 4 | Error handling: Retry button, tap fallbacks after two misses, en-IN retry, chime when no voice, fuzzy name match ("Did you mean…?"), spoken amounts | — |
| 5 | Marathi and Hindi | — |
| 6 | Kannada, Tamil and Telugu | — |

Step 1 already includes basic versions of "who hasn't paid" and totals, because they must work as global commands.

## Hosting

- GitHub: https://github.com/Somesh04-tech/munim-ji (public)
- Live demo: https://munim-ji-pearl.vercel.app. Redeploy after each step with `npx vercel deploy --prod --yes`.
- Logic tests: `node tests/logic.test.js`
